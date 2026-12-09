'use strict';

// Build-time pure-JS lexer & call-graph async transformer for rule-sources/yingxia/sites/*.js.
// Converts synchronous req() / sleepSync() calls into native async/await with ZERO child_process,
// ZERO eval/new Function at runtime, and ZERO external npm packages.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const EXISTING_SITE_KEYS = [
  'bttwoo',
  'hdmoli',
  'hongniu',
  'nuomi',
  'xfdmnext',
  'girigirilove',
  '7sefun',
  'shiyin',
];

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return', 'case', 'throw', 'typeof', 'void', 'delete',
  'in', 'instanceof', 'new', 'of', 'else', 'do', 'await', 'yield',
]);

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function tokenizeJs(src) {
  const tokens = [];
  const len = src.length;
  let i = 0;
  let prevSig = null;
  const tplBraceStack = [];

  const pushSig = (type, value, start, end) => {
    const tok = { type, value, start, end };
    tokens.push(tok);
    prevSig = tok;
    return tok;
  };

  const canStartRegex = () => {
    if (!prevSig) return true;
    if (prevSig.type === 'ident') return REGEX_PRECEDING_KEYWORDS.has(prevSig.value);
    if (prevSig.type === 'punct') {
      const v = prevSig.value;
      if (v === ')' || v === ']' || v === '}' || v === '++' || v === '--') return false;
      return true;
    }
    return false;
  };

  while (i < len) {
    const ch = src[i];

    // Whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Line comment
    if (ch === '/' && src[i + 1] === '/') {
      i += 2;
      while (i < len && src[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    // String literal
    if (ch === "'" || ch === '"') {
      const start = i;
      const quote = src[i++];
      while (i < len && src[i] !== quote) {
        if (src[i] === '\\') i += 2;
        else i++;
      }
      if (i < len) i++;
      pushSig('string', src.slice(start, i), start, i);
      continue;
    }

    // Template literal start
    if (ch === '`') {
      const start = i;
      i++;
      while (i < len) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src[i] === '`') {
          i++;
          pushSig('template', src.slice(start, i), start, i);
          break;
        }
        if (src[i] === '$' && src[i + 1] === '{') {
          i += 2;
          pushSig('tpl_head', src.slice(start, i), start, i);
          tplBraceStack.push(0);
          break;
        }
        i++;
      }
      continue;
    }

    // Regex literal
    if (ch === '/' && canStartRegex()) {
      const start = i;
      i++;
      let inClass = false;
      while (i < len) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src[i] === '[') {
          inClass = true;
          i++;
          continue;
        }
        if (src[i] === ']') {
          inClass = false;
          i++;
          continue;
        }
        if (src[i] === '/' && !inClass) {
          i++;
          while (i < len && /[a-z]/i.test(src[i])) i++;
          break;
        }
        i++;
      }
      pushSig('regex', src.slice(start, i), start, i);
      continue;
    }

    // Number literal
    if ((ch >= '0' && ch <= '9') || (ch === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
      const start = i;
      if (ch === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
        i += 2;
        while (i < len && /[0-9a-fA-F_]/.test(src[i])) i++;
      } else {
        while (i < len && /[0-9._]/.test(src[i])) i++;
        if (src[i] === 'e' || src[i] === 'E') {
          i++;
          if (src[i] === '+' || src[i] === '-') i++;
          while (i < len && /[0-9_]/.test(src[i])) i++;
        }
      }
      pushSig('number', src.slice(start, i), start, i);
      continue;
    }

    // Identifier / keyword
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(src[i])) i++;
      pushSig('ident', src.slice(start, i), start, i);
      continue;
    }

    // Track braces inside template literal expressions `${ ... }`
    if (ch === '{') {
      if (tplBraceStack.length > 0) {
        tplBraceStack[tplBraceStack.length - 1]++;
      }
      pushSig('punct', '{', i, i + 1);
      i++;
      continue;
    }

    if (ch === '}') {
      if (tplBraceStack.length > 0) {
        if (tplBraceStack[tplBraceStack.length - 1] === 0) {
          // Resuming template literal body after `${ ... }`
          tplBraceStack.pop();
          const start = i;
          i++;
          while (i < len) {
            if (src[i] === '\\') {
              i += 2;
              continue;
            }
            if (src[i] === '`') {
              i++;
              pushSig('tpl_tail', src.slice(start, i), start, i);
              break;
            }
            if (src[i] === '$' && src[i + 1] === '{') {
              i += 2;
              pushSig('tpl_mid', src.slice(start, i), start, i);
              tplBraceStack.push(0);
              break;
            }
            i++;
          }
          continue;
        }
        tplBraceStack[tplBraceStack.length - 1]--;
      }
      pushSig('punct', '}', i, i + 1);
      i++;
      continue;
    }

    // Multi-char punctuators
    const three = src.slice(i, i + 3);
    if (three === '===' || three === '!==' || three === '>>>' || three === '...') {
      pushSig('punct', three, i, i + 3);
      i += 3;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (
      two === '==' || two === '!=' || two === '<=' || two === '>=' ||
      two === '&&' || two === '||' || two === '??' || two === '=>' ||
      two === '++' || two === '--' || two === '<<' || two === '>>' ||
      two === '+=' || two === '-=' || two === '*=' || two === '/=' ||
      two === '%=' || two === '?.'
    ) {
      pushSig('punct', two, i, i + 2);
      i += 2;
      continue;
    }

    pushSig('punct', ch, i, i + 1);
    i++;
  }

  return tokens;
}

function findMatchingToken(tokens, openIdx, openVal, closeVal) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i].type === 'punct' && tokens[i].value === openVal) depth++;
    else if (tokens[i].type === 'punct' && tokens[i].value === closeVal) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function transformSiteSource(rawSrc, siteKey) {
  let src = String(rawSrc || '').replace(/\r\n/g, '\n');

  // 1. Convert ESM import from './_common.js' into destructuring from __common
  src = src.replace(
    /^\s*import\s*\{([^}]+)\}\s*from\s*['"]\.\/_common\.js['"]\s*;?\s*$/gm,
    (_, bindings) => {
      const mapped = bindings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => {
          const m = item.match(/^(\w+)\s+as\s+(\w+)$/);
          return m ? `${m[1]}: ${m[2]}` : item;
        })
        .join(', ');
      return `const { ${mapped} } = __common;`;
    }
  );

  // 2. Convert `export default { ... };` to `return { ... };`
  src = src.replace(/^\s*export\s+default\s+/gm, 'return ');

  // 3. Tokenize and analyze top-level function declarations + call graph
  const tokens = tokenizeJs(src);
  const functions = [];
  let braceDepth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'punct' && tok.value === '{') {
      braceDepth++;
      continue;
    }
    if (tok.type === 'punct' && tok.value === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      continue;
    }

    if (braceDepth === 0 && tok.type === 'ident' && tok.value === 'function') {
      const prev = tokens[i - 1];
      const isAsync = Boolean(prev && prev.type === 'ident' && prev.value === 'async');
      const nameTok = tokens[i + 1];
      const parenTok = tokens[i + 2];
      if (!nameTok || nameTok.type !== 'ident' || !parenTok || parenTok.value !== '(') continue;
      const closeParen = findMatchingToken(tokens, i + 2, '(', ')');
      if (closeParen < 0 || !tokens[closeParen + 1] || tokens[closeParen + 1].value !== '{') continue;
      const openBrace = closeParen + 1;
      const closeBrace = findMatchingToken(tokens, openBrace, '{', '}');
      if (closeBrace < 0) continue;

      const calls = new Set();
      for (let j = openBrace + 1; j < closeBrace; j++) {
        const t = tokens[j];
        const next = tokens[j + 1];
        const prevT = tokens[j - 1];
        if (
          t.type === 'ident' &&
          next && next.type === 'punct' && next.value === '(' &&
          (!prevT || (prevT.value !== '.' && prevT.value !== '?.' && prevT.value !== 'function'))
        ) {
          calls.add(t.value);
        }
      }

      functions.push({
        name: nameTok.value,
        isAsync,
        declStart: isAsync ? prev.start : tok.start,
        fnKeywordStart: tok.start,
        openBrace,
        closeBrace,
        declEnd: tokens[closeBrace].end,
        calls,
      });

      i = closeBrace;
    }
  }

  // 4. Compute transitive closure of async functions starting from req & sleepSync
  const asyncNames = new Set(['req', 'sleepSync']);
  let changed = true;
  while (changed) {
    changed = false;
    for (const fn of functions) {
      if (asyncNames.has(fn.name)) continue;
      for (const callee of fn.calls) {
        if (asyncNames.has(callee)) {
          asyncNames.add(fn.name);
          changed = true;
          break;
        }
      }
    }
  }

  // 5. Collect non-overlapping edits
  const edits = [];
  const skippedRanges = [];

  for (const fn of functions) {
    if (fn.name === 'sleepSync') {
      edits.push({
        start: fn.declStart,
        end: fn.declEnd,
        text: 'async function sleepSync(ms) { return await __runtime.sleep(ms); }',
      });
      skippedRanges.push([fn.declStart, fn.declEnd]);
      continue;
    }
    if (asyncNames.has(fn.name) && !fn.isAsync) {
      edits.push({
        start: fn.fnKeywordStart,
        end: fn.fnKeywordStart,
        text: 'async ',
      });
    }
  }

  const inSkipped = (pos) =>
    skippedRanges.some(([s, e]) => pos >= s && pos <= e);

  // Wrap every call to an async function in `(await fn(...))`
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== 'ident' || !asyncNames.has(t.value)) continue;
    if (inSkipped(t.start)) continue;
    const next = tokens[i + 1];
    if (!next || next.type !== 'punct' || next.value !== '(') continue;
    const prev = tokens[i - 1];
    if (prev && (prev.value === '.' || prev.value === '?.' || prev.value === 'function' || prev.value === 'await')) {
      continue;
    }
    const closeParen = findMatchingToken(tokens, i + 1, '(', ')');
    if (closeParen < 0) continue;

    edits.push({ start: t.start, end: t.start, text: '(await ' });
    edits.push({ start: tokens[closeParen].end, end: tokens[closeParen].end, text: ')' });
  }

  // Sort edits in reverse document order. For identical offsets, apply replacements before insertions.
  edits.sort((a, b) => {
    if (b.start !== a.start) return b.start - a.start;
    if (b.end !== a.end) return b.end - a.end;
    return 0;
  });

  let transformed = src;
  for (const e of edits) {
    transformed = transformed.slice(0, e.start) + e.text + transformed.slice(e.end);
  }

  const fnName = `create_${siteKey.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  const wrapped = [
    `function ${fnName}(__runtime, __common) {`,
    '  const { req, pdfa, pdfh, pd, local, base64Encode, base64Decode } = __runtime;',
    transformed,
    '}',
  ].join('\n');

  // Compile-check at build time
  try {
    new vm.Script(`(${wrapped})`, { filename: `${siteKey}.transformed.js` });
  } catch (err) {
    throw new Error(`Transformed site ${siteKey} failed syntax check: ${err.message}`);
  }

  return { fnName, code: wrapped };
}

function transformCommonSource(rawSrc) {
  const src = String(rawSrc || '').replace(/\r\n/g, '\n');
  const exportNames = [];
  const cleaned = src.replace(
    /^\s*export\s+(const|let|var|function)\s+([A-Za-z0-9_$]+)/gm,
    (_, kind, name) => {
      exportNames.push(name);
      return `${kind} ${name}`;
    }
  );
  const wrapped = [
    'function createCommon() {',
    cleaned,
    `  return { ${exportNames.join(', ')} };`,
    '}',
  ].join('\n');

  new vm.Script(`(${wrapped})`, { filename: '_common.transformed.js' });
  return wrapped;
}

function generateCompiledSitesModule(repoRoot) {
  const yingxiaSitesDir = path.join(repoRoot, 'rule-sources', 'yingxia', 'sites');
  const outPath = path.join(repoRoot, 'rule-sources', 'catpaw', 'src', 'runtime', 'yingxia_compiled.js');

  const commonRaw = fs.readFileSync(path.join(yingxiaSitesDir, '_common.js'), 'utf8');
  const commonCode = transformCommonSource(commonRaw);

  const siteParts = [];
  const exportsMap = [];

  for (const key of EXISTING_SITE_KEYS) {
    const sitePath = path.join(yingxiaSitesDir, `${key}.js`);
    const raw = fs.readFileSync(sitePath, 'utf8');
    const { fnName, code } = transformSiteSource(raw, key);
    siteParts.push(code);
    exportsMap.push(`  ${JSON.stringify(key)}: ${fnName},`);
  }

  const output = [
    "'use strict';",
    '// AUTO-GENERATED by src/runtime/transform_yingxia.js from rule-sources/yingxia/sites/*.js.',
    '// Pure Node.js 18 async CommonJS — non-blocking native HTTP/HTTPS, zero dynamic codegen.',
    '',
    commonCode,
    '',
    siteParts.join('\n\n'),
    '',
    'module.exports = {',
    '  createCommon,',
    '  sites: {',
    exportsMap.join('\n'),
    '  },',
    '};',
    '',
  ].join('\n');

  // Verify full module syntax
  new vm.Script(`(function(exports, require, module) {\n${output}\n})`, {
    filename: 'yingxia_compiled.js',
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, 'utf8');
  return outPath;
}

module.exports = {
  EXISTING_SITE_KEYS,
  tokenizeJs,
  transformSiteSource,
  transformCommonSource,
  generateCompiledSitesModule,
};
