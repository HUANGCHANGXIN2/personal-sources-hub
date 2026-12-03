#!/usr/bin/env node
/**
 * Full verification suite for idj-venera (idj1 comic plugins & subscription)
 * and idj-legado (cleaned Legado book/rss/replace sources).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const VENERA_DIR = path.join(REPO_ROOT, 'rule-sources', 'idj-venera');
const LEGADO_DIR = path.join(REPO_ROOT, 'rule-sources', 'idj-legado');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failures++;
  }
}

function isValidDomainRule(raw) {
  const s = String(raw || '').toLowerCase().trim();
  const wild = s.startsWith('*.');
  const d = wild ? s.slice(2) : s;
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d) && /[a-z]/.test(d);
}

function cmpSemver(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const l = pa[i] || 0;
    const r = pb[i] || 0;
    if (l !== r) return l < r ? -1 : 1;
  }
  return 0;
}

function sha256Base64(buf) {
  return 'sha256-' + crypto.createHash('sha256').update(buf).digest('base64');
}

function installMockHost(httpResponder) {
  const kv = new Map();
  let nodeSeq = 0;
  const mockNode = (id) => Object.freeze({
    text: () => '',
    html: () => '',
    outerHtml: () => '',
    attr: () => '',
    select: () => [],
    selectFirst: () => null,
    _id: id,
  });

  const host = {
    version: { app: '1.6.50', spec: 'idj1' },
    has: () => true,
    http: {
      async request(o) {
        if (httpResponder) return await httpResponder(o);
        return { status: 200, url: String(o.url || ''), headers: {}, body: '{}' };
      },
      async get(url, o) { return this.request(Object.assign({}, o || {}, { url: String(url), method: 'GET' })); },
      async post(url, body, o) { return this.request(Object.assign({}, o || {}, { url: String(url), method: 'POST', body })); },
      allowed: () => true,
    },
    html: {
      parse(text) {
        // Minimal mock HTML parser for unit tests on baozi
        if (httpResponder && httpResponder.__htmlParser) return httpResponder.__htmlParser(text);
        return mockNode(++nodeSeq);
      },
    },
    url: {
      resolve(base, rel) {
        try { return new globalThis.URL(rel, base).toString(); } catch { return rel; }
      },
      encodeForm(obj) {
        return Object.keys(obj || {}).map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(obj[k] ?? '')}`).join('&');
      },
    },
    crypto: {
      md5: (s, o = {}) => crypto.createHash('md5').update(Buffer.from(String(s), o.in === 'hex' ? 'hex' : 'utf8')).digest(o.out === 'base64' ? 'base64' : 'hex'),
      sha1: (s, o = {}) => crypto.createHash('sha1').update(Buffer.from(String(s), o.in === 'hex' ? 'hex' : 'utf8')).digest(o.out === 'base64' ? 'base64' : 'hex'),
      sha256: (s, o = {}) => crypto.createHash('sha256').update(Buffer.from(String(s), o.in === 'hex' ? 'hex' : 'utf8')).digest(o.out === 'base64' ? 'base64' : 'hex'),
      sha512: (s, o = {}) => crypto.createHash('sha512').update(Buffer.from(String(s), o.in === 'hex' ? 'hex' : 'utf8')).digest(o.out === 'base64' ? 'base64' : 'hex'),
      hmac: (alg, key, data, o = {}) => {
        const k = Buffer.from(String(key), o.keyEncoding === 'hex' ? 'hex' : o.keyEncoding === 'base64' ? 'base64' : 'utf8');
        const d = Buffer.from(String(data), o.in === 'hex' ? 'hex' : o.in === 'base64' ? 'base64' : 'utf8');
        return crypto.createHmac(alg, k).update(d).digest(o.out === 'base64' ? 'base64' : 'hex');
      },
      aes: (o = {}) => {
        const enc = o.op === 'encrypt';
        const mode = (o.mode || 'cbc').toLowerCase();
        const k = Buffer.from(String(o.key || ''), o.keyEncoding === 'hex' ? 'hex' : o.keyEncoding === 'base64' ? 'base64' : 'utf8');
        const alg = `aes-${k.length * 8}-${mode}`;
        const iv = mode === 'ecb' ? null : Buffer.from(String(o.iv || ''), o.ivEncoding === 'hex' ? 'hex' : o.ivEncoding === 'base64' ? 'base64' : 'utf8');
        const d = Buffer.from(String(o.data || ''), o.in === 'hex' ? 'hex' : o.in === 'base64' ? 'base64' : 'utf8');
        const c = enc ? crypto.createCipheriv(alg, k, iv) : crypto.createDecipheriv(alg, k, iv);
        const out = Buffer.concat([c.update(d), c.final()]);
        return out.toString(o.out === 'base64' ? 'base64' : o.out === 'utf8' ? 'utf8' : 'hex');
      },
      rsa: () => '',
      randomHex: (n) => crypto.randomBytes(Math.max(1, n | 0)).toString('hex'),
    },
    codec: {
      base64Encode: (s, o = {}) => Buffer.from(String(s), o.from === 'hex' ? 'hex' : 'utf8').toString('base64'),
      base64Decode: (s, o = {}) => Buffer.from(String(s), 'base64').toString(o.to === 'hex' ? 'hex' : 'utf8'),
      hexEncode: (s, o = {}) => Buffer.from(String(s), o.from === 'base64' ? 'base64' : 'utf8').toString('hex'),
      convert: (s, from, to) => Buffer.from(String(s), from === 'base64' ? 'base64' : from === 'hex' ? 'hex' : 'utf8').toString(to === 'base64' ? 'base64' : to === 'hex' ? 'hex' : 'utf8'),
      gunzip: (b64) => '',
      unpackPacker: (js) => js,
    },
    m3u8: { parse: () => ({}) },
    storage: {
      get: (k) => kv.get(String(k)),
      set: (k, v) => kv.set(String(k), v),
      remove: (k) => kv.delete(String(k)),
    },
    settings: {},
    error: (code, message) => { const e = new Error(String(message ?? code)); e.code = String(code); return e; },
    log: () => {},
  };
  globalThis.host = Object.freeze(host);
}

async function verifyVenera() {
  console.log('--- Verifying idj-venera ---');
  // Match idj_sandbox.c: no Proxy intrinsic in QuickJS plugin sandbox
  globalThis.Proxy = undefined;
  const subPath = path.join(VENERA_DIR, 'subscription.json');
  assert(fs.existsSync(subPath), 'subscription.json missing');
  const sub = JSON.parse(fs.readFileSync(subPath, 'utf8'));
  assert(Array.isArray(sub.plugins) && sub.plugins.length > 0, 'subscription.plugins must be non-empty array');
  assert(Array.isArray(sub.cms), 'subscription.cms must be array');
  assert(sub.sites === undefined && sub.spider === undefined && sub.lives === undefined, 'subscription must not look like TVBox');

  installMockHost();

  let loadedCount = 0;
  for (const entry of sub.plugins) {
    const manifestPath = path.resolve(VENERA_DIR, entry.manifest);
    assert(fs.existsSync(manifestPath), `Manifest not found for ${entry.id}: ${entry.manifest}`);
    const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    // Match PluginManifest.problems()
    assert(m.schema === 1, `${entry.id}: schema !== 1`);
    assert(m.id === entry.id, `${entry.id}: id mismatch`);
    assert(m.version === entry.version, `${entry.id}: version mismatch`);
    assert(m.type === 'comic' && entry.type === 'comic', `${entry.id}: type !== comic`);
    assert(typeof m.adult === 'boolean' && m.adult === entry.adult, `${entry.id}: adult mismatch`);
    assert(m.id.length <= 100 && /^[a-z0-9]+(\.[a-z0-9-]+){2,}$/.test(m.id), `${entry.id}: invalid reverse-domain id`);
    assert(m.name && m.name.trim().length > 0 && m.name.length <= 40, `${entry.id}: invalid name`);
    assert(/^\d+\.\d+\.\d+$/.test(m.version), `${entry.id}: version must be x.y.z`);
    assert(m.author && m.author.name && m.author.name.trim().length > 0, `${entry.id}: author.name required`);
    assert(cmpSemver(m.minAppVersion, '1.6.50') <= 0, `${entry.id}: minAppVersion > 1.6.50`);
    assert(/^[A-Za-z0-9_-]+\.js$/.test(m.entry), `${entry.id}: invalid entry`);
    assert(Array.isArray(m.permissions?.http) && m.permissions.http.length > 0, `${entry.id}: permissions.http empty`);
    for (const d of [...m.permissions.http, ...(m.permissions.media || [])]) {
      assert(isValidDomainRule(d), `${entry.id}: invalid domain rule '${d}'`);
      const core = d.toLowerCase().replace(/^\*\./, '');
      assert(!['cdn.jsdelivr.net', 'github.com', 'localhost'].includes(core), `${entry.id}: unexpected host '${d}'`);
      assert(!/^(div|span|p|a|li|ul|img|button)\./.test(core), `${entry.id}: CSS selector leaked into domains '${d}'`);
      assert(!/^v?\d+\./.test(core), `${entry.id}: version string leaked into domains '${d}'`);
    }
    assert(m.capabilities?.includes('detail') && m.capabilities?.includes('pages'), `${entry.id}: comic must declare detail & pages`);
    for (const s of m.settings || []) {
      assert(/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(s.key), `${entry.id}: invalid setting key '${s.key}'`);
      assert(['text', 'select', 'secret'].includes(s.type), `${entry.id}: invalid setting type '${s.type}'`);
      if (s.type === 'select') assert(Array.isArray(s.options) && s.options.length > 0, `${entry.id}: select setting missing options`);
    }
    assert(m.update?.url?.startsWith('https://'), `${entry.id}: update.url must be https`);

    const jsPath = path.join(path.dirname(manifestPath), m.entry);
    assert(fs.existsSync(jsPath), `${entry.id}: missing main.js`);
    const jsBytes = fs.readFileSync(jsPath);
    const jsText = jsBytes.toString('utf8');
    const actualHash = sha256Base64(jsBytes);
    assert(m.integrity?.files?.[m.entry] === actualHash, `${entry.id}: integrity hash mismatch`);

    // Bundle check
    const slug = m.id.replace(/^com\.venera\./, '');
    const bundlePath = path.join(VENERA_DIR, 'bundles', `${slug}.idjplugin`);
    assert(fs.existsSync(bundlePath), `${entry.id}: missing .idjplugin bundle`);
    const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
    assert(bundle.manifest?.integrity?.files?.[m.entry] === actualHash, `${entry.id}: bundle manifest hash mismatch`);
    assert(bundle.files?.[m.entry] === jsText, `${entry.id}: bundle files mismatch`);

    // Static forbidden check (no eval, new Function, require, import ... from, window., new Proxy, or undeclared global document.)
    assert(!/\beval\s*\(/.test(jsText), `${entry.id}: forbidden eval( found`);
    assert(!/\bnew\s+Function\s*\(/.test(jsText), `${entry.id}: forbidden new Function( found`);
    assert(!/\bnew\s+Proxy\b/.test(jsText), `${entry.id}: forbidden new Proxy found (unsupported in idj QuickJS sandbox)`);
    assert(!/\brequire\s*\(/.test(jsText), `${entry.id}: forbidden require( found`);
    assert(!/^\s*import\s+/m.test(jsText), `${entry.id}: forbidden import statement found`);
    assert(!/\bwindow\./.test(jsText), `${entry.id}: forbidden window. found`);
    if (/\bdocument\./.test(jsText)) {
      assert(/\b(?:let|const|var)\s+document\s*=/.test(jsText), `${entry.id}: global document. found without local declaration`);
    }

    // Dynamic ESM load & init({}) check
    const mod = await import(pathToFileURL(jsPath).href + `?t=${Date.now()}`);
    const exp = mod.default;
    assert(exp && typeof exp === 'object', `${entry.id}: default export must be object`);
    for (const fn of ['init', 'home', 'category', 'search', 'detail', 'pages']) {
      assert(typeof exp[fn] === 'function', `${entry.id}: missing exported function ${fn}()`);
    }
    await exp.init({});
    loadedCount++;
  }
  console.log(`Loaded & validated ${loadedCount} idj1 comic plugins.`);

  // Unit test JM stripes transform, Baozi HTML flow (no Proxy), and Goda multiPartPage + v2.apikk.top
  await testJMUnit();
  await testBaoziUnit();
  await testGodaUnit();
}

async function testJMUnit() {
  const encJM = (obj, tokenparam) => {
    const time = String(tokenparam || '').split(',')[0];
    const keyHex = crypto.createHash('md5').update(`${time}185Hcomic3PAPP7R`).digest('hex');
    const c = crypto.createCipheriv('aes-256-ecb', Buffer.from(keyHex, 'utf8'), null);
    const out = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]).toString('base64');
    return JSON.stringify({ data: out });
  };
  installMockHost(async (o) => {
    const url = String(o.url || '');
    if (url.includes('newsvr-2025.txt')) {
      return { status: 404, url, headers: {}, body: '' };
    }
    const tp = o.headers?.tokenparam;
    if (url.includes('/chapter?id=270000')) {
      return {
        status: 200,
        url,
        headers: {},
        body: encJM({ images: ['00001.webp', '00002.gif'] }, tp),
      };
    }
    return { status: 200, url, headers: {}, body: encJM({ img_host: 'https://cdn-msp.jmapinodeudzn.net' }, tp) };
  });
  const jmPath = path.join(VENERA_DIR, 'plugins', 'jm', 'main.js');
  const mod = await import(pathToFileURL(jmPath).href + `?jmtest=${Date.now()}`);
  const res = await mod.default.pages({ chapterId: '270000', mangaId: '100' });
  assert(Array.isArray(res.images) && res.images.length === 2, 'JM mock pages should return 2 images');
  assert(res.images[0].transform?.type === 'stripes' && res.images[0].transform?.segments > 1, 'JM non-gif image must emit stripes transform');
  assert(res.images[1].transform === undefined, 'JM gif image must not emit stripes transform');
  console.log('JM pages() AES-ECB + stripes transform test passed:', res.images[0].transform);
}

async function testBaoziUnit() {
  const htmlParser = () => {
    const mk = (txt, attrs = {}) => ({
      text: () => txt,
      html: () => '',
      outerHtml: () => '',
      attr: (k) => attrs[k] || '',
      select: (sel) => {
        if (sel.includes('tag-list')) return [mk('热血')];
        if (sel.includes('chapter-items')) return [mk('第1话'), mk('第2话')];
        return [];
      },
      selectFirst: (sel) => {
        if (sel.includes('comics-detail__title')) return mk('测试漫画');
        if (sel.includes('comics-detail__author')) return mk('测试作者');
        if (sel.includes('comics-detail__desc')) return mk('测试简介');
        if (sel.includes('amp-img')) return mk('', { src: 'https://static-tw.baozimh.com/cover/test.jpg' });
        return null;
      },
    });
    return mk('');
  };
  const responder = async (o) => ({ status: 200, url: o.url, headers: {}, body: '<html></html>' });
  responder.__htmlParser = htmlParser;
  installMockHost(responder);
  const baoziPath = path.join(VENERA_DIR, 'plugins', 'baozi', 'main.js');
  const mod = await import(pathToFileURL(baoziPath).href + `?baozitest=${Date.now()}`);
  const detail = await mod.default.detail({ id: 'test-comic' });
  assert(detail.title === '测试漫画', 'Baozi detail title mismatch');
  assert(detail.author === '测试作者', 'Baozi detail author mismatch');
  assert(detail.chapters.length === 2, 'Baozi detail chapters mismatch');
  console.log('Baozi detail() HTML adapter test passed:', detail.title, detail.chapters.length, 'chapters');
}

async function testGodaUnit() {
  const mk = (txt, outer = '') => ({
    text: () => txt,
    html: () => '',
    outerHtml: () => outer,
    attr: () => '',
    select: (sel) => {
      if (sel.includes('slicarda')) return [mk('测试GoDa', '<a class="slicarda" href="/manga/test-goda"><img src="https://c-nd3-1.6wm.top/cover.jpg"><h3>测试GoDa</h3></a>')];
      return [];
    },
    selectFirst: (sel) => {
      if (sel.includes('pb-unit-md')) return mk('', '<div class="pb-unit-md"></div>');
      if (sel === 'h3') return mk('测试GoDa');
      if (sel === 'img') return mk('', '<img src="https://c-nd3-1.6wm.top/cover.jpg">');
      return null;
    },
  });
  const responder = async (o) => ({ status: 200, url: o.url, headers: {}, body: '<html></html>' });
  responder.__htmlParser = () => mk('');
  installMockHost(responder);
  const mf = JSON.parse(fs.readFileSync(path.join(VENERA_DIR, 'plugins', 'goda', 'manifest.json'), 'utf8'));
  assert(mf.permissions.http.includes('*.apikk.top') || mf.permissions.http.includes('v2.apikk.top'), 'goda manifest missing v2.apikk.top');
  const godaPath = path.join(VENERA_DIR, 'plugins', 'goda', 'main.js');
  const mod = await import(pathToFileURL(godaPath).href + `?godatest=${Date.now()}`);
  const home = await mod.default.home({});
  assert(home.items.length === 1 && home.items[0].title === '测试GoDa', 'goda multiPartPage home items mismatch');
  assert(home.items[0].cover === 'https://c-nd3-1.6wm.top/cover.jpg', 'goda outerHtml attribute parsing mismatch');
  console.log('Goda multiPartPage + no-Proxy attr test passed:', home.items[0]);
}

function verifyLegado() {
  console.log('--- Verifying idj-legado ---');
  const indexPath = path.join(LEGADO_DIR, 'index.json');
  assert(fs.existsSync(indexPath), 'idj-legado/index.json missing');
  const idx = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  assert(idx.skipped_categories?.httpTTS && idx.skipped_categories?.theme && idx.skipped_categories?.readConfig, 'skipped_categories missing');

  const files = ['book-sources-curated.json', 'book-sources-text.json', 'book-sources-media.json', 'rss-sources.json', 'replace-rules.json'];
  for (const fn of files) {
    const p = path.join(LEGADO_DIR, fn);
    assert(fs.existsSync(p), `Missing ${fn}`);
    const stat = fs.statSync(p);
    assert(stat.size < 20 * 1024 * 1024, `${fn} exceeds 20 MB (${stat.size} bytes)`);
    const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert(Array.isArray(arr) && arr.length > 0, `${fn} must be non-empty array`);

    if (fn.startsWith('book-sources-')) {
      for (const s of arr) {
        assert(typeof s.bookSourceUrl === 'string' && s.bookSourceUrl.trim().length > 0, `${fn}: empty bookSourceUrl`);
        assert([0, 1, 2, 3, 4].includes(s.bookSourceType ?? 0), `${fn}: invalid bookSourceType ${s.bookSourceType}`);
        assert(Boolean(s.searchUrl || s.exploreUrl || s.mainJs), `${fn}: missing searchUrl/exploreUrl/mainJs on ${s.bookSourceUrl}`);
        if (fn === 'book-sources-curated.json' || fn === 'book-sources-text.json') {
          assert((s.bookSourceType ?? 0) === 0, `${fn}: expected bookSourceType 0`);
        }
        if (fn === 'book-sources-curated.json') {
          const raw = JSON.stringify(s);
          assert(!raw.includes('Packages.android.') && !raw.includes('Packages.dalvik.'), `${fn}: contains unsupported Packages.android`);
        }
      }
      if (fn === 'book-sources-curated.json' || fn === 'book-sources-text.json') {
        const qd = arr.find((s) => s.bookSourceUrl === 'https://m.qidian.com');
        assert(Boolean(qd), `${fn}: missing https://m.qidian.com Qidian source`);
        assert(!JSON.stringify(qd).includes('startBrowserAwait'), `${fn}: Qidian source must not call startBrowserAwait`);
      }
    } else if (fn === 'rss-sources.json') {
      for (const s of arr) {
        assert(typeof s.sourceUrl === 'string' && s.sourceUrl.trim().length > 0, `${fn}: empty sourceUrl`);
        assert(s.httpTTS === undefined && s.theme === undefined, `${fn}: unexpected foreign fields`);
      }
    } else if (fn === 'replace-rules.json') {
      for (const r of arr) {
        assert(typeof r.pattern === 'string' && r.pattern.length > 0, `${fn}: empty pattern`);
      }
    }
    console.log(`${fn}: ${arr.length} valid entries (${(stat.size / 1024).toFixed(1)} KB)`);
  }
}

await verifyVenera();
verifyLegado();

if (failures > 0) {
  console.error(`\nTotal failures: ${failures}`);
  process.exit(1);
}
console.log('\nALL CHECKS PASSED.');
