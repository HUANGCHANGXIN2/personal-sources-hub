#!/usr/bin/env node
'use strict';

// Pure-Node zero-dependency CommonJS bundler for rule-sources/catpaw/.
// 1. Compiles rule-sources/yingxia/sites/*.js into async Node 18 CommonJS (zero sync I/O / zero child_process).
// 2. Recursively traces all local relative require() calls from src/index.js into a single standalone index.js.
// 3. Rewrites relative require() calls to internal __r() calls so index.js has ZERO non-builtin require() calls.
// 4. Emits index.js, index.js.md5, index.config.js, and index.config.js.md5.

import crypto from 'crypto';
import fs from 'fs';
import { builtinModules, createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CATPAW_DIR = __dirname;
const REPO_ROOT = path.resolve(CATPAW_DIR, '..', '..');

const require = createRequire(import.meta.url);
const {
  generateCompiledSitesModule,
  tokenizeJs,
} = require('./src/runtime/transform_yingxia.js');

const BUILTINS = new Set(builtinModules.concat(builtinModules.map((m) => `node:${m}`)));
const FORBIDDEN_BUILTINS = new Set(['child_process', 'node:child_process']);

function md5Hex(bufOrStr) {
  return crypto.createHash('md5').update(bufOrStr).digest('hex');
}

function toModuleId(absPath) {
  const rel = path.relative(CATPAW_DIR, absPath).split(path.sep).join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
}

function resolveLocalFile(fromAbsPath, spec) {
  const base = path.resolve(path.dirname(fromAbsPath), spec);
  const candidates = [
    base,
    `${base}.js`,
    `${base}.cjs`,
    `${base}.json`,
    path.join(base, 'index.js'),
    path.join(base, 'index.cjs'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return cand;
    }
  }
  return null;
}

function unquoteStringLiteral(raw) {
  if (!raw || raw.length < 2) return '';
  const quote = raw[0];
  if (quote === '"') {
    try {
      return JSON.parse(raw);
    } catch (_) {}
  }
  return raw.slice(1, -1).replace(/\\(.)/g, '$1');
}

function processModule(absPath, moduleMap) {
  const modId = toModuleId(absPath);
  if (moduleMap.has(modId)) return;

  // Placeholder to avoid infinite recursion on circular requires
  moduleMap.set(modId, '');

  if (absPath.endsWith('.json')) {
    const jsonText = fs.readFileSync(absPath, 'utf8');
    JSON.parse(jsonText); // validate JSON
    moduleMap.set(modId, `module.exports = ${jsonText.trim()};`);
    return;
  }

  const src = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
  const tokens = tokenizeJs(src);
  const replacements = [];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    // Check for forbidden WebAssembly identifier usage
    if (t.type === 'ident' && t.value === 'WebAssembly') {
      throw new Error(`Forbidden WebAssembly usage detected in ${modId}`);
    }

    if (t.type !== 'ident' || t.value !== 'require') continue;
    const prev = tokens[i - 1];
    if (prev && (prev.value === '.' || prev.value === '?.')) continue;
    const lp = tokens[i + 1];
    const arg = tokens[i + 2];
    const rp = tokens[i + 3];
    if (!lp || lp.value !== '(' || !arg || !rp || rp.value !== ')') continue;

    if (arg.type !== 'string') {
      throw new Error(`Non-literal require() found in ${modId} at offset ${t.start}`);
    }

    const spec = unquoteStringLiteral(arg.value);

    if (spec.startsWith('./') || spec.startsWith('../')) {
      const targetAbs = resolveLocalFile(absPath, spec);
      if (targetAbs) {
        const targetId = toModuleId(targetAbs);
        processModule(targetAbs, moduleMap);
        replacements.push({
          start: t.start,
          end: rp.end,
          text: `__r(${JSON.stringify(targetId)})`,
        });
      } else {
        // Optional missing module (e.g., before sibling workers finish); emit __missing()
        replacements.push({
          start: t.start,
          end: rp.end,
          text: `__missing(${JSON.stringify(spec)})`,
        });
      }
      continue;
    }

    if (FORBIDDEN_BUILTINS.has(spec)) {
      throw new Error(`Forbidden builtin require(${JSON.stringify(spec)}) in ${modId}`);
    }

    if (!BUILTINS.has(spec)) {
      throw new Error(`Forbidden non-builtin external dependency require(${JSON.stringify(spec)}) in ${modId}`);
    }
  }

  replacements.sort((a, b) => b.start - a.start);
  let rewritten = src;
  for (const r of replacements) {
    rewritten = rewritten.slice(0, r.start) + r.text + rewritten.slice(r.end);
  }

  // Strip leading shebang if present
  rewritten = rewritten.replace(/^#!.*\n/, '');

  moduleMap.set(modId, rewritten);
}

function buildConfigFile() {
  return [
    "'use strict';",
    '',
    '// Personal Sources Hub · CatPawOpen Runtime Configuration',
    '// SECURITY: Leave all cloud-drive cookies/tokens empty here.',
    '// Configure Quark / UC credentials at runtime via the in-app Config Center (/website) or catvod.json.',
    'module.exports = {',
    "  name: 'Personal Sources Hub · CatPawOpen',",
    '  danmaku: {',
    "    proxy: 'https://danmu.hcxdm26.dpdns.org/danmu2026x',",
    '  },',
    '  quark: {',
    "    cookie: '',",
    '  },',
    '  uc: {',
    "    cookie: '',",
    "    token: '',",
    '  },',
    '  wogg: {',
    "    url: '',",
    '  },',
    '};',
    '',
  ].join('\n');
}

function build() {
  // Step 1: Compile existing 8 yingxia sites into pure async CommonJS
  const compiledPath = generateCompiledSitesModule(REPO_ROOT);
  console.log(`[build] Compiled yingxia sites -> ${path.relative(REPO_ROOT, compiledPath)}`);

  // Step 2: Crawl module dependency graph starting from src/index.js
  const entryAbs = path.join(CATPAW_DIR, 'src', 'index.js');
  const moduleMap = new Map();
  processModule(entryAbs, moduleMap);

  const entryId = toModuleId(entryAbs);
  const moduleEntries = [];
  for (const [id, code] of moduleMap.entries()) {
    moduleEntries.push(
      `  ${JSON.stringify(id)}: function (module, exports, __r, __missing) {\n${code}\n  }`
    );
  }

  const bundle = [
    "'use strict';",
    '// Personal Sources Hub · CatPawOpen Standalone Bundle (Node.js 18+ CommonJS)',
    '// Auto-generated by rule-sources/catpaw/build.mjs — ZERO external runtime dependencies.',
    '',
    'const __modules = {',
    moduleEntries.join(',\n'),
    '};',
    '',
    'const __cache = Object.create(null);',
    '',
    'function __missing(spec) {',
    '  const err = new Error("Cannot find module \'" + spec + "\'");',
    "  err.code = 'MODULE_NOT_FOUND';",
    '  throw err;',
    '}',
    '',
    'function __r(id) {',
    '  if (__cache[id]) return __cache[id].exports;',
    '  const factory = __modules[id];',
    '  if (!factory) return __missing(id);',
    '  const mod = { exports: {} };',
    '  __cache[id] = mod;',
    '  factory(mod, mod.exports, __r, __missing);',
    '  return mod.exports;',
    '}',
    '',
    `const __entry = __r(${JSON.stringify(entryId)});`,
    'module.exports = __entry;',
    '',
  ].join('\n');

  // Step 3: Syntax & hygiene verification on final bundle
  new vm.Script(`(function(exports, require, module, __filename, __dirname) {\n${bundle}\n})`, {
    filename: 'rule-sources/catpaw/index.js',
  });

  // Verify every single require('...') in the emitted bundle is a Node builtin
  const bundleTokens = tokenizeJs(bundle);
  const foundBuiltins = new Set();
  for (let i = 0; i < bundleTokens.length; i++) {
    const t = bundleTokens[i];
    if (t.type !== 'ident' || t.value !== 'require') continue;
    const prev = bundleTokens[i - 1];
    if (prev && (prev.value === '.' || prev.value === '?.')) continue;
    const lp = bundleTokens[i + 1];
    const arg = bundleTokens[i + 2];
    const rp = bundleTokens[i + 3];
    if (!lp || lp.value !== '(' || !arg || arg.type !== 'string' || !rp || rp.value !== ')') {
      continue;
    }
    const spec = unquoteStringLiteral(arg.value);
    if (FORBIDDEN_BUILTINS.has(spec) || !BUILTINS.has(spec)) {
      throw new Error(`Bundle audit failed: non-builtin or forbidden require(${JSON.stringify(spec)})`);
    }
    foundBuiltins.add(spec);
  }

  // Step 4: Write index.js, index.js.md5, index.config.js, index.config.js.md5
  const indexPath = path.join(CATPAW_DIR, 'index.js');
  const indexMd5Path = path.join(CATPAW_DIR, 'index.js.md5');
  const configPath = path.join(CATPAW_DIR, 'index.config.js');
  const configMd5Path = path.join(CATPAW_DIR, 'index.config.js.md5');

  const configContent = buildConfigFile();
  const indexMd5 = md5Hex(bundle);
  const configMd5 = md5Hex(configContent);

  fs.writeFileSync(indexPath, bundle, 'utf8');
  fs.writeFileSync(indexMd5Path, indexMd5, 'utf8');
  fs.writeFileSync(configPath, configContent, 'utf8');
  fs.writeFileSync(configMd5Path, configMd5, 'utf8');

  console.log(`[build] Bundled ${moduleMap.size} modules -> rule-sources/catpaw/index.js (${Buffer.byteLength(bundle)} bytes)`);
  console.log(`[build] Node built-ins used: ${Array.from(foundBuiltins).sort().join(', ')}`);
  console.log(`[build] index.js.md5        = ${indexMd5}`);
  console.log(`[build] index.config.js.md5 = ${configMd5}`);
}

build();
