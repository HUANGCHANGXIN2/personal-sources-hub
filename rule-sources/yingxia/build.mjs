#!/usr/bin/env node
// [INPUT]: 读取 rule-sources/yingxia/src/sites/*.js 及其相对依赖；仅依赖 Node.js 18+ 内置模块
// [OUTPUT]: 编译生成单文件 ESM 产物至 rule-sources/yingxia/sites/<name>.js，支持 --check 漂移校验
// [POS]: rule-sources/yingxia/ 的唯一构建入口，被开发流与 scripts/validate_all.py 调用
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const YINGXIA_DIR = __dirname;
const SRC_DIR = path.join(YINGXIA_DIR, 'src');
const SRC_SITES_DIR = path.join(SRC_DIR, 'sites');
const OUT_SITES_DIR = path.join(YINGXIA_DIR, 'sites');

const IMPORT_RE = /^[ \t]*import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]\s*;?[ \t]*$/gm;

function toModVar(absPath) {
    const rel = path.relative(SRC_DIR, absPath).replace(/\\/g, '/').replace(/\.js$/, '');
    return '__m_' + rel.replace(/[^a-zA-Z0-9_]/g, '_');
}

function toRelPosix(fromDir, absPath) {
    const rel = path.relative(fromDir, absPath).replace(/\\/g, '/');
    return rel.startsWith('.') ? rel : `./${rel}`;
}

function parseSpecifiers(raw) {
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((part) => {
            const m = part.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
            if (!m) {
                throw new Error(`Unsupported import specifier: ${part}`);
            }
            return { imported: m[1], local: m[2] || m[1] };
        });
}

function isInside(childPath, parentDir) {
    const rel = path.relative(parentDir, childPath);
    return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function bundleEntry(entryAbs) {
    const visited = new Set();
    const visiting = new Set();
    const order = [];
    const extImports = new Map(); // outRelSpec -> { aliasPrefix, names: Set<string> }
    const moduleRecords = new Map();

    function getExtBucket(outRelSpec) {
        if (!extImports.has(outRelSpec)) {
            extImports.set(outRelSpec, {
                prefix: `__ext_${extImports.size}_`,
                names: new Set(),
            });
        }
        return extImports.get(outRelSpec);
    }

    function visit(absPath) {
        if (visited.has(absPath)) return;
        if (visiting.has(absPath)) {
            throw new Error(`Circular dependency detected at ${absPath}`);
        }
        visiting.add(absPath);

        const raw = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
        const strippedHeader = raw.replace(/^(?:\/\/[^\n]*\n)+/, '');
        const bindings = [];

        const withoutImports = strippedHeader.replace(IMPORT_RE, (_full, specRaw, fromSpec) => {
            if (!fromSpec.startsWith('.')) {
                throw new Error(`Non-relative import '${fromSpec}' is forbidden in ${absPath}`);
            }
            const resolved = path.resolve(path.dirname(absPath), fromSpec);
            const targetAbs = fs.existsSync(resolved) ? resolved : `${resolved}.js`;
            if (!fs.existsSync(targetAbs)) {
                throw new Error(`Cannot resolve import '${fromSpec}' from ${absPath}`);
            }

            const specs = parseSpecifiers(specRaw);
            if (isInside(targetAbs, SRC_DIR)) {
                visit(targetAbs);
                const depVar = toModVar(targetAbs);
                const fields = specs.map((s) => (s.imported === s.local ? s.imported : `${s.imported}: ${s.local}`));
                bindings.push(`const { ${fields.join(', ')} } = ${depVar};`);
            } else if (isInside(targetAbs, OUT_SITES_DIR)) {
                const outRelSpec = toRelPosix(OUT_SITES_DIR, targetAbs);
                const bucket = getExtBucket(outRelSpec);
                const pairs = [];
                for (const s of specs) {
                    bucket.names.add(s.imported);
                    pairs.push(`${s.local} = ${bucket.prefix}${s.imported}`);
                }
                bindings.push(`const ${pairs.join(', ')};`);
            } else {
                throw new Error(`Import target outside src/ and sites/ is forbidden: ${targetAbs}`);
            }
            return '';
        });

        const exportedNames = [];
        let hasDefault = false;

        let body = withoutImports
            .replace(/^export\s+(async\s+function|function)\s+([A-Za-z_$][\w$]*)/gm, (_m, kw, name) => {
                exportedNames.push(name);
                return `${kw} ${name}`;
            })
            .replace(/^export\s+(const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (_m, kw, name) => {
                exportedNames.push(name);
                return `${kw} ${name}`;
            })
            .replace(/^export\s+default\s+/gm, () => {
                hasDefault = true;
                return 'const __default = ';
            })
            .trim();

        const returnFields = exportedNames.slice();
        if (hasDefault) returnFields.push('default: __default');

        const indentedLines = [
            ...bindings,
            ...(bindings.length ? [''] : []),
            ...body.split('\n'),
            '',
            `return { ${returnFields.join(', ')} };`,
        ].map((line) => (line ? `    ${line}` : ''));

        moduleRecords.set(absPath, {
            varName: toModVar(absPath),
            relLabel: path.relative(YINGXIA_DIR, absPath).replace(/\\/g, '/'),
            code: indentedLines.join('\n'),
        });

        visiting.delete(absPath);
        visited.add(absPath);
        order.push(absPath);
    }

    visit(entryAbs);

    const extLines = [];
    for (const [spec, bucket] of extImports.entries()) {
        const sorted = Array.from(bucket.names).sort();
        const items = sorted.map((n) => `${n} as ${bucket.prefix}${n}`);
        extLines.push(`import { ${items.join(', ')} } from '${spec}';`);
    }

    const entryRel = path.relative(YINGXIA_DIR, entryAbs).replace(/\\/g, '/');
    const entryVar = toModVar(entryAbs);
    const sections = [
        `// AUTO-GENERATED by rule-sources/yingxia/build.mjs from ${entryRel}`,
        '// DO NOT EDIT DIRECTLY — edit rule-sources/yingxia/src/ and run `node rule-sources/yingxia/build.mjs`.',
        '',
        ...extLines,
        '',
    ];

    for (const absPath of order) {
        const rec = moduleRecords.get(absPath);
        sections.push(`// --- ${rec.relLabel} ---`);
        sections.push(`const ${rec.varName} = (() => {`);
        sections.push(rec.code);
        sections.push('})();');
        sections.push('');
    }

    sections.push(`export default ${entryVar}.default;`);
    sections.push('');

    const output = sections.join('\n');

    // Verify valid ESM syntax using Node's native parser
    execFileSync(process.execPath, ['--input-type=module', '--check'], {
        input: output,
        stdio: ['pipe', 'pipe', 'pipe'],
    });

    return output;
}

function main() {
    const checkOnly = process.argv.includes('--check');
    if (!fs.existsSync(SRC_SITES_DIR)) {
        console.log('[yingxia-build] No src/sites/ entries found.');
        return;
    }

    const entries = fs
        .readdirSync(SRC_SITES_DIR)
        .filter((f) => f.endsWith('.js') && !f.startsWith('_'))
        .sort();

    let driftCount = 0;
    for (const fn of entries) {
        const entryAbs = path.join(SRC_SITES_DIR, fn);
        const outAbs = path.join(OUT_SITES_DIR, fn);
        const compiled = bundleEntry(entryAbs);

        if (checkOnly) {
            const current = fs.existsSync(outAbs) ? fs.readFileSync(outAbs, 'utf8') : null;
            if (current !== compiled) {
                console.error(
                    `[yingxia-build] DRIFT: rule-sources/yingxia/sites/${fn} is out of sync with src/. ` +
                        'Run `node rule-sources/yingxia/build.mjs`.'
                );
                driftCount += 1;
            } else {
                console.log(`[yingxia-build] OK: sites/${fn} matches src/ (${Buffer.byteLength(compiled)} bytes)`);
            }
        } else {
            fs.writeFileSync(outAbs, compiled, 'utf8');
            console.log(`[yingxia-build] Built sites/${fn} (${Buffer.byteLength(compiled)} bytes)`);
        }
    }

    if (checkOnly && driftCount > 0) {
        process.exit(1);
    }
}

main();
