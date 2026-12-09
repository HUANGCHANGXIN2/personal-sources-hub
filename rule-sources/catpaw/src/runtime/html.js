'use strict';

// Pure-JS HTML5-tolerant parser & CSS selector engine implementing pdfa / pdfh / pd.
// Zero external dependencies, zero native addons, pure JavaScript (Node 18 --jitless safe).

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title']);

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '\u00a9',
  reg: '\u00ae',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  middot: '\u00b7',
  laquo: '\u00ab',
  raquo: '\u00bb',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
};

function decodeEntities(str) {
  const s = String(str || '');
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === '#') {
      const cp = code[1] === 'x' || code[1] === 'X'
        ? parseInt(code.slice(2), 16)
        : parseInt(code.slice(1), 10);
      if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff) {
        try {
          return String.fromCodePoint(cp);
        } catch (_) {
          return m;
        }
      }
      return m;
    }
    const named = NAMED_ENTITIES[code.toLowerCase()];
    return named !== undefined ? named : m;
  });
}

function parseAttributes(rawAttrStr) {
  const attrs = Object.create(null);
  const s = rawAttrStr || '';
  const len = s.length;
  let i = 0;

  while (i < len) {
    while (i < len && /\s/.test(s[i])) i++;
    if (i >= len) break;
    if (s[i] === '/' || s[i] === '>') {
      i++;
      continue;
    }

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(s[i])) i++;
    const name = s.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }

    while (i < len && /\s/.test(s[i])) i++;
    let value = '';
    if (i < len && s[i] === '=') {
      i++;
      while (i < len && /\s/.test(s[i])) i++;
      if (i < len && (s[i] === '"' || s[i] === "'")) {
        const quote = s[i++];
        const valStart = i;
        while (i < len && s[i] !== quote) i++;
        value = decodeEntities(s.slice(valStart, i));
        if (i < len && s[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(s[i])) i++;
        value = decodeEntities(s.slice(valStart, i));
      }
    }
    if (attrs[name] === undefined) {
      attrs[name] = value;
    }
  }

  return attrs;
}

function findTagClose(html, start) {
  const len = html.length;
  let quote = '';
  for (let i = start; i < len; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

function parseHtml(html) {
  const src = String(html || '');
  const len = src.length;
  const root = {
    type: 'root',
    tag: '#document',
    attrs: Object.create(null),
    children: [],
    parent: null,
    start: 0,
    innerStart: 0,
    innerEnd: len,
    end: len,
    src,
  };

  const stack = [root];
  let pos = 0;

  while (pos < len) {
    const lt = src.indexOf('<', pos);
    if (lt < 0) {
      if (pos < len) {
        stack[stack.length - 1].children.push({
          type: 'text',
          data: src.slice(pos),
          parent: stack[stack.length - 1],
        });
      }
      break;
    }

    if (lt > pos) {
      stack[stack.length - 1].children.push({
        type: 'text',
        data: src.slice(pos, lt),
        parent: stack[stack.length - 1],
      });
    }

    // Comment
    if (src.startsWith('<!--', lt)) {
      const endComment = src.indexOf('-->', lt + 4);
      pos = endComment >= 0 ? endComment + 3 : len;
      continue;
    }

    // DOCTYPE / declaration / CDATA / processing instruction
    if (src[lt + 1] === '!' || src[lt + 1] === '?') {
      const gt = src.indexOf('>', lt + 2);
      pos = gt >= 0 ? gt + 1 : len;
      continue;
    }

    // Closing tag
    if (src[lt + 1] === '/') {
      const gt = src.indexOf('>', lt + 2);
      if (gt < 0) {
        pos = len;
        break;
      }
      const closeTag = src.slice(lt + 2, gt).trim().toLowerCase().split(/\s/)[0];
      let matchIdx = -1;
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].tag === closeTag) {
          matchIdx = k;
          break;
        }
      }
      if (matchIdx >= 1) {
        for (let k = stack.length - 1; k >= matchIdx; k--) {
          const closing = stack.pop();
          closing.innerEnd = lt;
          closing.end = k === matchIdx ? gt + 1 : lt;
        }
      }
      pos = gt + 1;
      continue;
    }

    // Start tag check: must begin with ASCII letter
    const nextCh = src[lt + 1] || '';
    if (!/[a-zA-Z]/.test(nextCh)) {
      stack[stack.length - 1].children.push({
        type: 'text',
        data: '<',
        parent: stack[stack.length - 1],
      });
      pos = lt + 1;
      continue;
    }

    let nameEnd = lt + 1;
    while (nameEnd < len && /[a-zA-Z0-9:-]/.test(src[nameEnd])) nameEnd++;
    const tag = src.slice(lt + 1, nameEnd).toLowerCase();
    const gt = findTagClose(src, nameEnd);
    if (gt < 0) {
      stack[stack.length - 1].children.push({
        type: 'text',
        data: src.slice(lt),
        parent: stack[stack.length - 1],
      });
      break;
    }

    let rawAttrs = src.slice(nameEnd, gt);
    const selfClosing = rawAttrs.trimEnd().endsWith('/');
    if (selfClosing) {
      rawAttrs = rawAttrs.trimEnd().slice(0, -1);
    }

    // Auto-close direct unclosed <li> when encountering sibling <li>
    if (tag === 'li' && stack.length > 1 && stack[stack.length - 1].tag === 'li') {
      const prevLi = stack.pop();
      prevLi.innerEnd = lt;
      prevLi.end = lt;
    }

    const parent = stack[stack.length - 1];
    const el = {
      type: 'element',
      tag,
      attrs: parseAttributes(rawAttrs),
      classList: null,
      children: [],
      parent,
      start: lt,
      innerStart: gt + 1,
      innerEnd: gt + 1,
      end: gt + 1,
      src,
    };
    parent.children.push(el);
    pos = gt + 1;

    if (selfClosing || VOID_TAGS.has(tag)) {
      continue;
    }

    if (RAW_TEXT_TAGS.has(tag)) {
      const closeRe = new RegExp(`</${tag}\\s*>`, 'ig');
      closeRe.lastIndex = pos;
      const m = closeRe.exec(src);
      if (m) {
        if (m.index > pos) {
          el.children.push({
            type: 'text',
            data: src.slice(pos, m.index),
            parent: el,
          });
        }
        el.innerEnd = m.index;
        el.end = m.index + m[0].length;
        pos = el.end;
      } else {
        if (pos < len) {
          el.children.push({
            type: 'text',
            data: src.slice(pos),
            parent: el,
          });
        }
        el.innerEnd = len;
        el.end = len;
        pos = len;
      }
      continue;
    }

    stack.push(el);
  }

  // Close any remaining unclosed elements at EOF
  while (stack.length > 1) {
    const unclosed = stack.pop();
    unclosed.innerEnd = len;
    unclosed.end = len;
  }

  return root;
}

function getOuterHtml(node) {
  if (!node) return '';
  if (node.type === 'text') return node.data || '';
  return node.src.slice(node.start, node.end);
}

function getInnerHtml(node) {
  if (!node) return '';
  if (node.type === 'text') return node.data || '';
  return node.src.slice(node.innerStart, node.innerEnd);
}

function getText(node) {
  if (!node) return '';
  if (node.type === 'text') return decodeEntities(node.data || '');
  if (node.type === 'element' && (node.tag === 'script' || node.tag === 'style')) {
    return '';
  }
  let out = '';
  const children = node.children || [];
  for (let i = 0; i < children.length; i++) {
    out += getText(children[i]);
  }
  return out;
}

function getClassList(el) {
  if (el.classList !== null) return el.classList;
  const cls = el.attrs.class;
  el.classList = cls ? cls.trim().split(/\s+/).filter(Boolean) : [];
  return el.classList;
}

// --- CSS Selector Parser & Matcher ---

function splitTopLevel(str, delim) {
  const parts = [];
  let cur = '';
  let bracket = 0;
  let paren = 0;
  let quote = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      cur += ch;
      if (ch === quote && str[i - 1] !== '\\') quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '[') {
      bracket++;
      cur += ch;
    } else if (ch === ']') {
      bracket = Math.max(0, bracket - 1);
      cur += ch;
    } else if (ch === '(') {
      paren++;
      cur += ch;
    } else if (ch === ')') {
      paren = Math.max(0, paren - 1);
      cur += ch;
    } else if (ch === delim && bracket === 0 && paren === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur || parts.length) parts.push(cur);
  return parts;
}

function parseCompound(token) {
  const compound = {
    tag: null,
    id: null,
    classes: [],
    attrs: [],
    pseudos: [],
  };

  let i = 0;
  const len = token.length;

  while (i < len) {
    const ch = token[i];
    if (ch === '*') {
      compound.tag = '*';
      i++;
    } else if (ch === '#') {
      i++;
      const start = i;
      while (i < len && !/[.#[:\s]/.test(token[i])) i++;
      compound.id = token.slice(start, i);
    } else if (ch === '.') {
      i++;
      const start = i;
      while (i < len && !/[.#[:\s]/.test(token[i])) {
        if (token[i] === '\\' && i + 1 < len) i += 2;
        else i++;
      }
      compound.classes.push(token.slice(start, i).replace(/\\(.)/g, '$1'));
    } else if (ch === '[') {
      i++;
      while (i < len && /\s/.test(token[i])) i++;
      const nameStart = i;
      while (i < len && !/[\s=~|^$*\]]/.test(token[i])) i++;
      const name = token.slice(nameStart, i).toLowerCase();
      while (i < len && /\s/.test(token[i])) i++;

      let op = null;
      let val = '';
      let caseInsensitive = false;

      if (i < len && token[i] !== ']') {
        if (token[i] === '=') {
          op = '=';
          i++;
        } else if (token[i + 1] === '=' && '~|^$*'.includes(token[i])) {
          op = token[i] + '=';
          i += 2;
        }
        while (i < len && /\s/.test(token[i])) i++;
        if (i < len && (token[i] === '"' || token[i] === "'")) {
          const quote = token[i++];
          const valStart = i;
          while (i < len && token[i] !== quote) i++;
          val = token.slice(valStart, i);
          if (i < len && token[i] === quote) i++;
        } else {
          const valStart = i;
          while (i < len && !/[\s\]]/.test(token[i])) i++;
          val = token.slice(valStart, i);
        }
        while (i < len && /\s/.test(token[i])) i++;
        if (i < len && (token[i] === 'i' || token[i] === 'I')) {
          caseInsensitive = true;
          i++;
        }
      }
      while (i < len && token[i] !== ']') i++;
      if (i < len && token[i] === ']') i++;
      if (name) {
        compound.attrs.push({ name, op, val, caseInsensitive });
      }
    } else if (ch === ':') {
      i++;
      if (token[i] === ':') i++;
      const nameStart = i;
      while (i < len && /[a-zA-Z0-9_-]/.test(token[i])) i++;
      const name = token.slice(nameStart, i).toLowerCase();
      let arg = '';
      if (i < len && token[i] === '(') {
        i++;
        let depth = 1;
        const argStart = i;
        while (i < len && depth > 0) {
          if (token[i] === '(') depth++;
          else if (token[i] === ')') depth--;
          if (depth > 0) i++;
        }
        arg = token.slice(argStart, i).trim();
        if (i < len && token[i] === ')') i++;
      }
      if (name) compound.pseudos.push({ name, arg });
    } else {
      const start = i;
      while (i < len && !/[.#[:\s]/.test(token[i])) i++;
      const tag = token.slice(start, i).toLowerCase();
      if (tag) compound.tag = tag;
    }
  }

  return compound;
}

function parseComplexSelector(raw) {
  const s = String(raw || '').trim();
  const tokens = [];
  let cur = '';
  let bracket = 0;
  let paren = 0;
  let quote = '';
  let pendingCombinator = null;

  const flushCur = () => {
    if (cur) {
      if (pendingCombinator && tokens.length > 0) {
        tokens.push({ type: 'combinator', value: pendingCombinator });
      }
      tokens.push({ type: 'compound', value: parseCompound(cur) });
      cur = '';
      pendingCombinator = null;
    }
  };

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === quote && s[i - 1] !== '\\') quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '[') {
      bracket++;
      cur += ch;
    } else if (ch === ']') {
      bracket = Math.max(0, bracket - 1);
      cur += ch;
    } else if (ch === '(') {
      paren++;
      cur += ch;
    } else if (ch === ')') {
      paren = Math.max(0, paren - 1);
      cur += ch;
    } else if (bracket === 0 && paren === 0 && (ch === '>' || ch === '+' || ch === '~')) {
      flushCur();
      pendingCombinator = ch;
    } else if (bracket === 0 && paren === 0 && /\s/.test(ch)) {
      flushCur();
      if (!pendingCombinator && tokens.length > 0) {
        pendingCombinator = ' ';
      }
    } else {
      cur += ch;
    }
  }
  flushCur();
  return tokens;
}

function elementSiblings(el) {
  if (!el || !el.parent) return [];
  return el.parent.children.filter((c) => c.type === 'element');
}

function matchesCompound(el, comp) {
  if (!el || el.type !== 'element') return false;
  if (comp.tag && comp.tag !== '*' && el.tag !== comp.tag) return false;
  if (comp.id !== null && el.attrs.id !== comp.id) return false;

  if (comp.classes.length > 0) {
    const cls = getClassList(el);
    for (let i = 0; i < comp.classes.length; i++) {
      if (!cls.includes(comp.classes[i])) return false;
    }
  }

  for (let i = 0; i < comp.attrs.length; i++) {
    const a = comp.attrs[i];
    const has = Object.prototype.hasOwnProperty.call(el.attrs, a.name);
    if (!has) return false;
    if (!a.op) continue;
    let actual = String(el.attrs[a.name] || '');
    let expected = String(a.val || '');
    if (a.caseInsensitive) {
      actual = actual.toLowerCase();
      expected = expected.toLowerCase();
    }
    if (a.op === '=' && actual !== expected) return false;
    if (a.op === '*=' && !actual.includes(expected)) return false;
    if (a.op === '^=' && !actual.startsWith(expected)) return false;
    if (a.op === '$=' && !actual.endsWith(expected)) return false;
    if (a.op === '~=' && !actual.trim().split(/\s+/).includes(expected)) return false;
    if (a.op === '|=' && actual !== expected && !actual.startsWith(expected + '-')) return false;
  }

  for (let i = 0; i < comp.pseudos.length; i++) {
    const p = comp.pseudos[i];
    if (p.name === 'first-child') {
      const sibs = elementSiblings(el);
      if (sibs[0] !== el) return false;
    } else if (p.name === 'last-child') {
      const sibs = elementSiblings(el);
      if (sibs[sibs.length - 1] !== el) return false;
    } else if (p.name === 'nth-child') {
      const sibs = elementSiblings(el);
      const idx = sibs.indexOf(el) + 1;
      const n = parseInt(p.arg, 10);
      if (Number.isFinite(n) && idx !== n) return false;
    } else if (p.name === 'not') {
      const inner = parseCompound(p.arg);
      if (matchesCompound(el, inner)) return false;
    }
  }

  return true;
}

function collectDescendants(node, out) {
  const children = node.children || [];
  for (let i = 0; i < children.length; i++) {
    const c = children[i];
    if (c.type === 'element') {
      out.push(c);
      collectDescendants(c, out);
    }
  }
}

function querySingleComplex(roots, rawSelector) {
  const tokens = parseComplexSelector(rawSelector);
  if (!tokens.length) return [];

  let current = [];
  const firstComp = tokens[0].value;
  for (let i = 0; i < roots.length; i++) {
    const all = [];
    collectDescendants(roots[i], all);
    for (let j = 0; j < all.length; j++) {
      if (matchesCompound(all[j], firstComp)) {
        current.push(all[j]);
      }
    }
  }

  // Apply post-collection positional pseudos (:eq, :first, :last) on first compound
  current = applyPositionalPseudos(current, firstComp.pseudos);

  for (let t = 1; t + 1 < tokens.length; t += 2) {
    const comb = tokens[t].value;
    const nextComp = tokens[t + 1].value;
    const next = [];
    const seen = new Set();

    for (let i = 0; i < current.length; i++) {
      const node = current[i];
      if (comb === ' ') {
        const desc = [];
        collectDescendants(node, desc);
        for (let j = 0; j < desc.length; j++) {
          if (!seen.has(desc[j]) && matchesCompound(desc[j], nextComp)) {
            seen.add(desc[j]);
            next.push(desc[j]);
          }
        }
      } else if (comb === '>') {
        const children = node.children || [];
        for (let j = 0; j < children.length; j++) {
          const c = children[j];
          if (c.type === 'element' && !seen.has(c) && matchesCompound(c, nextComp)) {
            seen.add(c);
            next.push(c);
          }
        }
      } else if (comb === '+' || comb === '~') {
        const sibs = elementSiblings(node);
        const idx = sibs.indexOf(node);
        if (idx >= 0) {
          const limit = comb === '+' ? Math.min(sibs.length, idx + 2) : sibs.length;
          for (let j = idx + 1; j < limit; j++) {
            const s = sibs[j];
            if (!seen.has(s) && matchesCompound(s, nextComp)) {
              seen.add(s);
              next.push(s);
            }
          }
        }
      }
    }

    current = applyPositionalPseudos(next, nextComp.pseudos);
    if (!current.length) break;
  }

  return current;
}

function applyPositionalPseudos(list, pseudos) {
  let out = list;
  for (let i = 0; i < pseudos.length; i++) {
    const p = pseudos[i];
    if (p.name === 'eq') {
      let n = parseInt(p.arg, 10);
      if (Number.isFinite(n)) {
        if (n < 0) n = out.length + n;
        out = n >= 0 && n < out.length ? [out[n]] : [];
      }
    } else if (p.name === 'first') {
      out = out.length ? [out[0]] : [];
    } else if (p.name === 'last') {
      out = out.length ? [out[out.length - 1]] : [];
    }
  }
  return out;
}

function querySelectorAll(roots, selectorList) {
  const parts = splitTopLevel(String(selectorList || ''), ',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return [];

  const result = [];
  const seen = new Set();
  for (let i = 0; i < parts.length; i++) {
    const matched = querySingleComplex(roots, parts[i]);
    for (let j = 0; j < matched.length; j++) {
      if (!seen.has(matched[j])) {
        seen.add(matched[j]);
        result.push(matched[j]);
      }
    }
  }
  return result;
}

function selectBySteps(root, steps) {
  let nodes = [root];
  for (let i = 0; i < steps.length; i++) {
    const step = String(steps[i] || '').trim();
    if (!step) continue;
    const eqMatch = step.match(/^eq\((-?\d+)\)$/i);
    if (eqMatch) {
      let idx = parseInt(eqMatch[1], 10);
      if (idx < 0) idx = nodes.length + idx;
      nodes = idx >= 0 && idx < nodes.length ? [nodes[idx]] : [];
      continue;
    }
    nodes = querySelectorAll(nodes, step);
    if (!nodes.length) break;
  }
  return nodes;
}

function pdfa(html, rule) {
  if (!html || !rule) return [];
  const root = parseHtml(html);
  const steps = String(rule).split('&&').map((s) => s.trim()).filter(Boolean);
  if (!steps.length) return [];
  const matched = selectBySteps(root, steps);
  return matched.map(getOuterHtml);
}

function pdfh(html, rule) {
  if (!html || !rule) return '';
  const root = parseHtml(html);
  const rawParts = String(rule).split('&&');
  if (rawParts.length === 1) {
    const nodes = selectBySteps(root, [rawParts[0]]);
    return nodes.length ? getOuterHtml(nodes[0]) : '';
  }

  const target = rawParts[rawParts.length - 1].trim();
  const selectorSteps = rawParts.slice(0, -1).map((s) => s.trim()).filter(Boolean);
  const nodes = selectorSteps.length ? selectBySteps(root, selectorSteps) : [root];
  if (!nodes.length) return '';

  const lowerTarget = target.toLowerCase();
  if (lowerTarget === 'text') {
    return nodes.map(getText).join(' ').replace(/\s+/g, ' ').trim();
  }
  if (lowerTarget === 'html') {
    return getInnerHtml(nodes[0]);
  }
  if (lowerTarget === 'outerhtml') {
    return getOuterHtml(nodes[0]);
  }

  // Attribute lookup on first matched element (or first child element if root)
  let el = nodes[0];
  if (el.type === 'root') {
    el = (el.children || []).find((c) => c.type === 'element') || null;
  }
  if (!el || !el.attrs) return '';
  const attrVal = el.attrs[lowerTarget];
  return attrVal !== undefined ? String(attrVal) : '';
}

function pd(html, rule, baseUrl) {
  const val = String(pdfh(html, rule) || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('//')) return 'https:' + val;
  if (!baseUrl) return val;
  try {
    return new URL(val, String(baseUrl)).href;
  } catch (_) {
    const base = String(baseUrl).replace(/\/+$/, '');
    return `${base}${val.startsWith('/') ? val : '/' + val}`;
  }
}

module.exports = {
  parseHtml,
  pdfa,
  pdfh,
  pd,
  decodeEntities,
};
