
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = false;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://picacomic.com";

const APP = Object.freeze({ version: '1.6.0', locale: 'zh_CN' });
const UI = Object.freeze({
  showMessage: (msg) => host.log('[UI]', String(msg == null ? '' : msg)),
  showDialog: () => {},
  showLoading: () => 'loading',
  cancelLoading: () => {},
  launchUrl: () => {},
});

function randomInt(min, max) {
  const lo = Math.ceil(Number(min) || 0);
  const hi = Math.floor(Number(max) || 0);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}
function randomDouble(min, max) {
  const lo = Number(min) || 0;
  const hi = Number(max) || 1;
  return Math.random() * (hi - lo) + lo;
}
function createUuid() {
  if (host.crypto && typeof host.crypto.randomHex === 'function') {
    const h = host.crypto.randomHex(16);
    if (h && h.length >= 32) {
      return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function setTimeout(fn, _ms) {
  if (typeof fn === 'function') Promise.resolve().then(() => { try { fn(); } catch (_) {} });
  return 1;
}
function clearTimeout(_id) {}

function btoa(str) {
  return host.codec.base64Encode(String(str == null ? '' : str));
}
function atob(str) {
  return host.codec.base64Decode(String(str == null ? '' : str));
}

class URLSearchParams {
  constructor(init) {
    this._pairs = [];
    if (typeof init === 'string') {
      const s = init.startsWith('?') ? init.slice(1) : init;
      if (s) {
        for (const part of s.split('&')) {
          if (!part) continue;
          const idx = part.indexOf('=');
          const k = decodeURIComponent((idx >= 0 ? part.slice(0, idx) : part).replace(/\+/g, ' '));
          const v = decodeURIComponent((idx >= 0 ? part.slice(idx + 1) : '').replace(/\+/g, ' '));
          this._pairs.push([k, v]);
        }
      }
    } else if (init && typeof init === 'object') {
      for (const k of Object.keys(init)) this._pairs.push([String(k), String(init[k])]);
    }
  }
  append(k, v) { this._pairs.push([String(k), String(v)]); }
  set(k, v) {
    const ks = String(k);
    this._pairs = this._pairs.filter((p) => p[0] !== ks);
    this._pairs.push([ks, String(v)]);
  }
  get(k) { const f = this._pairs.find((p) => p[0] === String(k)); return f ? f[1] : null; }
  getAll(k) { return this._pairs.filter((p) => p[0] === String(k)).map((p) => p[1]); }
  has(k) { return this._pairs.some((p) => p[0] === String(k)); }
  delete(k) { this._pairs = this._pairs.filter((p) => p[0] !== String(k)); }
  toString() {
    return this._pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  }
}

class URL {
  constructor(input, base) {
    const resolved = base ? host.url.resolve(String(base), String(input)) : String(input || '');
    this.href = resolved;
    const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^\/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/.exec(resolved);
    this.protocol = m ? `${m[1]}:` : 'https:';
    this.host = m ? m[2] : '';
    const colon = this.host.indexOf(':');
    this.hostname = colon >= 0 ? this.host.slice(0, colon) : this.host;
    this.port = colon >= 0 ? this.host.slice(colon + 1) : '';
    this.origin = `${this.protocol}//${this.host}`;
    this.pathname = m ? (m[3] || '/') : '/';
    this.search = m ? (m[4] || '') : '';
    this.hash = m ? (m[5] || '') : '';
    this.searchParams = new URLSearchParams(this.search);
  }
  toString() {
    const q = this.searchParams.toString();
    return `${this.origin}${this.pathname}${q ? '?' + q : ''}${this.hash}`;
  }
}

function __idj_utf8Encode(str) {
  const s = String(str == null ? '' : str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if ((c & 0xfc00) === 0xd800 && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
      const cp = 0x10000 + ((c & 0x3ff) << 10) + (s.charCodeAt(++i) & 0x3ff);
      out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return new Uint8Array(out);
}

function __idj_utf8Decode(bytes) {
  if (typeof bytes === 'string') return bytes;
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let out = '';
  for (let i = 0; i < u.length; ) {
    const b0 = u[i++];
    if (b0 < 0x80) { out += String.fromCharCode(b0); }
    else if (b0 < 0xe0) { const b1 = u[i++] & 0x3f; out += String.fromCharCode(((b0 & 0x1f) << 6) | b1); }
    else if (b0 < 0xf0) {
      const b1 = u[i++] & 0x3f, b2 = u[i++] & 0x3f;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
    } else {
      const b1 = u[i++] & 0x3f, b2 = u[i++] & 0x3f, b3 = u[i++] & 0x3f;
      const cp = (((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function __idj_bytesToHex(bytes) {
  if (typeof bytes === 'string') return host.codec.hexEncode(bytes);
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let hex = '';
  for (let i = 0; i < u.length; i++) hex += u[i].toString(16).padStart(2, '0');
  return hex;
}

function __idj_hexToBytes(hex) {
  const s = String(hex || '').replace(/\s+/g, '');
  const u = new Uint8Array(Math.floor(s.length / 2));
  for (let i = 0; i < u.length; i++) u[i] = parseInt(s.substr(i * 2, 2), 16) || 0;
  return u;
}

function __idj_toHostInput(val) {
  if (typeof val === 'string') return { data: val, enc: 'utf8' };
  return { data: __idj_bytesToHex(val), enc: 'hex' };
}

const Convert = Object.freeze({
  encodeUtf8: (s) => __idj_utf8Encode(s),
  decodeUtf8: (b) => __idj_utf8Decode(b),
  encodeBase64: (b) => {
    if (typeof b === 'string') return host.codec.base64Encode(b);
    return host.codec.convert(__idj_bytesToHex(b), 'hex', 'base64');
  },
  decodeBase64: (s) => __idj_hexToBytes(host.codec.convert(String(s || ''), 'base64', 'hex')),
  hexEncode: (b) => __idj_bytesToHex(b),
  hexDecode: (s) => __idj_hexToBytes(s),
  md5: (b) => {
    const inp = __idj_toHostInput(b);
    return __idj_hexToBytes(host.crypto.md5(inp.data, { in: inp.enc, out: 'hex' }));
  },
  sha1: (b) => {
    const inp = __idj_toHostInput(b);
    return __idj_hexToBytes(host.crypto.sha1(inp.data, { in: inp.enc, out: 'hex' }));
  },
  sha256: (b) => {
    const inp = __idj_toHostInput(b);
    return __idj_hexToBytes(host.crypto.sha256(inp.data, { in: inp.enc, out: 'hex' }));
  },
  sha512: (b) => {
    const inp = __idj_toHostInput(b);
    return __idj_hexToBytes(host.crypto.sha512(inp.data, { in: inp.enc, out: 'hex' }));
  },
  hmac: (key, data, alg) => {
    const k = __idj_toHostInput(key);
    const d = __idj_toHostInput(data);
    return __idj_hexToBytes(host.crypto.hmac(String(alg || 'sha256').toLowerCase(), k.data, d.data, { keyEncoding: k.enc, in: d.enc, out: 'hex' }));
  },
  hmacString: (key, data, alg) => {
    const k = __idj_toHostInput(key);
    const d = __idj_toHostInput(data);
    return host.crypto.hmac(String(alg || 'sha256').toLowerCase(), k.data, d.data, { keyEncoding: k.enc, in: d.enc, out: 'hex' });
  },
  decryptAesEcb: (data, key) => {
    const d = __idj_toHostInput(data);
    const k = __idj_toHostInput(key);
    const hex = host.crypto.aes({ op: 'decrypt', mode: 'ecb', data: d.data, in: d.enc, key: k.data, keyEncoding: k.enc, out: 'hex' });
    return __idj_hexToBytes(hex);
  },
  decryptAesCbc: (data, key, iv) => {
    const d = __idj_toHostInput(data);
    const k = __idj_toHostInput(key);
    const v = __idj_toHostInput(iv);
    const hex = host.crypto.aes({ op: 'decrypt', mode: 'cbc', data: d.data, in: d.enc, key: k.data, keyEncoding: k.enc, iv: v.data, ivEncoding: v.enc, out: 'hex' });
    return __idj_hexToBytes(hex);
  },
  encryptAesCbc: (data, key, iv) => {
    const d = __idj_toHostInput(data);
    const k = __idj_toHostInput(key);
    const v = __idj_toHostInput(iv);
    const hex = host.crypto.aes({ op: 'encrypt', mode: 'cbc', data: d.data, in: d.enc, key: k.data, keyEncoding: k.enc, iv: v.data, ivEncoding: v.enc, out: 'hex' });
    return __idj_hexToBytes(hex);
  },
});

function __idj_decodeHtmlEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function __idj_parseAttrs(node) {
  const attrs = Object.create(null);
  let tag = '';
  try {
    const outer = node.outerHtml() || '';
    const m = /^<\s*[a-zA-Z0-9:-]+([\s\S]*?)>/.exec(outer.trim());
    if (m) tag = m[1] || '';
  } catch (_) {}
  if (tag) {
    const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let mm;
    while ((mm = re.exec(tag)) !== null) {
      const k = mm[1];
      const v = mm[2] !== undefined ? mm[2] : mm[3] !== undefined ? mm[3] : mm[4] !== undefined ? mm[4] : '';
      attrs[k] = __idj_decodeHtmlEntities(v);
    }
  }
  const common = ['href', 'src', 'data-src', 'data-original', 'class', 'id', 'alt', 'title', 'value', 'style', 'name', 'content', 'data-bid'];
  for (let i = 0; i < common.length; i++) {
    const k = common[i];
    if (attrs[k] === undefined) {
      try {
        const v = node.attr(k);
        if (v !== '' && v != null) attrs[k] = v;
      } catch (_) {}
    }
  }
  return attrs;
}

function __idj_wrapEl(node) {
  if (!node) return null;
  let cachedAttrs = null;
  return {
    get text() { return node.text(); },
    get innerHTML() { return node.html(); },
    get outerHTML() { return node.outerHtml(); },
    get attributes() {
      if (!cachedAttrs) cachedAttrs = __idj_parseAttrs(node);
      return cachedAttrs;
    },
    get id() { return node.attr('id') || ''; },
    get classNames() {
      const c = node.attr('class') || '';
      return c ? c.trim().split(/\s+/) : [];
    },
    get children() {
      try {
        const doc = host.html.parse('<div>' + node.html() + '</div>');
        return doc.select('body > div > *').map(__idj_wrapEl);
      } catch (_) {
        return [];
      }
    },
    attr: (k) => { const v = node.attr(String(k)); return v === '' ? null : v; },
    querySelector: (sel) => {
      try { return __idj_wrapEl(node.selectFirst(String(sel))); } catch (_) { return null; }
    },
    querySelectorAll: (sel) => {
      try { return node.select(String(sel)).map(__idj_wrapEl); } catch (_) { return []; }
    },
    getElementById: (id) => {
      try { return __idj_wrapEl(node.selectFirst('#' + String(id))); } catch (_) { return null; }
    },
    dispose: () => {},
  };
}

class HtmlDocument {
  constructor(html) {
    this._root = host.html.parse(String(html == null ? '' : html));
  }
  querySelector(sel) {
    try { return __idj_wrapEl(this._root.selectFirst(String(sel))); } catch (_) { return null; }
  }
  querySelectorAll(sel) {
    try { return this._root.select(String(sel)).map(__idj_wrapEl); } catch (_) { return []; }
  }
  getElementById(id) {
    try { return __idj_wrapEl(this._root.selectFirst('#' + String(id))); } catch (_) { return null; }
  }
  get text() { return this._root.text(); }
  get innerHTML() { return this._root.html(); }
  dispose() {}
}

class Cookie {
  constructor(o) { Object.assign(this, o || {}); }
}

function __idj_domainKey(urlOrDomain) {
  const s = String(urlOrDomain || '').toLowerCase();
  const m = /^https?:\/\/([^\/:?#]+)/.exec(s);
  return (m ? m[1] : s).replace(/^\.+/, '');
}

function __idj_mergeCookies(url, headers) {
  const h = Object.assign({}, headers || {});
  const hostKey = __idj_domainKey(url);
  const pairs = [];
  for (const dom of Object.keys(__idj_cookieJar)) {
    if (hostKey === dom || hostKey.endsWith('.' + dom)) {
      const map = __idj_cookieJar[dom];
      for (const k of Object.keys(map)) pairs.push(`${k}=${map[k]}`);
    }
  }
  if (pairs.length > 0 && !h['Cookie'] && !h['cookie']) {
    h['Cookie'] = pairs.join('; ');
  }
  return h;
}

const Network = Object.freeze({
  async sendRequest(method, url, headers, data) {
    const reqHeaders = __idj_mergeCookies(url, headers);
    const opt = {
      url: String(url),
      method: String(method || 'GET').toUpperCase(),
      headers: reqHeaders,
      cloudflare: __idj_cfEnabled ? 'auto' : undefined,
    };
    if (data !== undefined && data !== null) {
      opt.body = typeof data === 'string' ? data : JSON.stringify(data);
    }
    const res = await host.http.request(opt);
    return {
      status: res.status || 200,
      body: res.body == null ? '' : String(res.body),
      headers: res.headers || {},
    };
  },
  get(url, headers) { return this.sendRequest('GET', url, headers); },
  post(url, headers, data) { return this.sendRequest('POST', url, headers, data); },
  put(url, headers, data) { return this.sendRequest('PUT', url, headers, data); },
  patch(url, headers, data) { return this.sendRequest('PATCH', url, headers, data); },
  delete(url, headers, data) { return this.sendRequest('DELETE', url, headers, data); },
  setCookies(urlOrDomain, cookies) {
    const dom = __idj_domainKey(urlOrDomain);
    if (!__idj_cookieJar[dom]) __idj_cookieJar[dom] = Object.create(null);
    for (const c of (cookies || [])) {
      if (c && c.name != null) __idj_cookieJar[c.domain ? __idj_domainKey(c.domain) : dom][String(c.name)] = String(c.value == null ? '' : c.value);
    }
  },
  getCookies(urlOrDomain) {
    const dom = __idj_domainKey(urlOrDomain);
    const out = [];
    for (const d of Object.keys(__idj_cookieJar)) {
      if (dom === d || dom.endsWith('.' + d)) {
        for (const k of Object.keys(__idj_cookieJar[d])) out.push(new Cookie({ name: k, value: __idj_cookieJar[d][k], domain: d }));
      }
    }
    return out;
  },
  deleteCookies(urlOrDomain) {
    const dom = __idj_domainKey(urlOrDomain);
    for (const d of Object.keys(__idj_cookieJar)) {
      if (dom === d || dom.endsWith('.' + d)) delete __idj_cookieJar[d];
    }
  },
});

async function fetch(url, init) {
  const opts = init || {};
  const res = await Network.sendRequest(opts.method || 'GET', url, opts.headers || {}, opts.body);
  return {
    status: res.status,
    ok: res.status >= 200 && res.status < 300,
    headers: {
      get: (k) => {
        const lk = String(k).toLowerCase();
        for (const key of Object.keys(res.headers || {})) {
          if (key.toLowerCase() === lk) return res.headers[key];
        }
        return null;
      }
    },
    text: async () => res.body,
    json: async () => JSON.parse(res.body),
  };
}

class Comic {
  constructor(o) { Object.assign(this, o || {}); }
}
class ComicDetails {
  constructor(o) { Object.assign(this, o || {}); }
}
class Comment {
  constructor(o) { Object.assign(this, o || {}); }
}
class ImageLoadingConfig {
  constructor(o) { Object.assign(this, o || {}); }
}
class PageJumpTarget {
  constructor(o) { Object.assign(this, o || {}); }
}

class ComicSource {
  get isLogged() { return false; }
  loadSetting(key) {
    if (host.settings && Object.prototype.hasOwnProperty.call(host.settings, key) && host.settings[key] !== undefined && host.settings[key] !== '') {
      const val = host.settings[key];
      const def = this.settings && this.settings[key];
      if (def && def.type === 'switch') return val === true || val === 'true';
      return val;
    }
    const def = this.settings && this.settings[key];
    return def ? def.default : undefined;
  }
  saveSetting(_k, _v) {}
  loadData(key) {
    try {
      const v = host.storage.get(String(key));
      if (v !== undefined && v !== null) return v;
    } catch (_) {}
    return __idj_memStore[key];
  }
  saveData(key, val) {
    __idj_memStore[key] = val;
    try { host.storage.set(String(key), val); } catch (_) {}
  }
  deleteData(key) {
    delete __idj_memStore[key];
    try { host.storage.remove(String(key)); } catch (_) {}
  }
  translate(str) { return str; }
}

function __idj_absUrl(raw, src) {
  if (!raw || typeof raw !== 'string') return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  if (/^https?:\/\//i.test(s)) return s;
  const base = (src && src.baseUrl) || __idj_baseFallback || '';
  if (s.startsWith('//')) return 'https:' + s;
  if (base) {
    try { return host.url.resolve(base, s); } catch (_) {}
  }
  return undefined;
}

const __idj_allowedImgHeaders = new Set(['referer', 'user-agent', 'origin', 'accept', 'accept-language']);

function __idj_pickHeaders(h) {
  if (!h || typeof h !== 'object') return undefined;
  const out = {};
  let has = false;
  for (const k of Object.keys(h)) {
    if (__idj_allowedImgHeaders.has(String(k).toLowerCase()) && h[k] != null && h[k] !== '') {
      out[k] = String(h[k]);
      has = true;
    }
  }
  return has ? out : undefined;
}

function __idj_coverHeaders(cover, src) {
  if (!cover || !src || !src.comic || typeof src.comic.onThumbnailLoad !== 'function') return undefined;
  try {
    const cfg = src.comic.onThumbnailLoad(cover);
    if (cfg && typeof cfg.then === 'function') return undefined;
    return __idj_pickHeaders(cfg && cfg.headers);
  } catch (_) {
    return undefined;
  }
}

function __idj_wrapError(e) {
  if (e && typeof e === 'object' && typeof e.code === 'string' && e.code.startsWith('E_')) return e;
  const msg = String(e && e.message ? e.message : e || '未知错误');
  if (/\b(403|429|503|401|404)\b/.test(msg) || /status code/i.test(msg)) {
    return host.error('E_HTTP', msg);
  }
  return host.error('E_PARSE', msg);
}

function __idj_normComic(c, src) {
  if (!c || typeof c !== 'object') return null;
  const id = c.id == null ? '' : String(c.id).trim();
  const title = c.title == null ? '' : String(c.title).trim();
  if (!id || !title) return null;
  const out = { id, title };
  const cover = __idj_absUrl(c.cover, src);
  if (cover) {
    out.cover = cover;
    const ch = __idj_coverHeaders(cover, src);
    if (ch) out.coverHeaders = ch;
  }
  const author = c.subTitle || c.author;
  if (author) out.author = String(author).trim();
  if (Array.isArray(c.tags) && c.tags.length) out.tags = c.tags.map(String).filter(Boolean);
  const rem = c.description || c.remarks;
  if (rem) out.remarks = String(rem).trim();
  return out;
}

function __idj_extractExploreItems(res, src) {
  if (!res) return { items: [], hasMore: false };
  // 1) multiPartPage: [ { title, comics: [...] }, ... ] OR plain Comic[]
  if (Array.isArray(res)) {
    const items = [];
    for (const entry of res) {
      if (entry && Array.isArray(entry.comics)) {
        for (const x of entry.comics) {
          const item = __idj_normComic(x, src);
          if (item) items.push(item);
        }
      } else {
        const item = __idj_normComic(entry, src);
        if (item) items.push(item);
      }
    }
    return { items, hasMore: false };
  }
  // 2) multiPageComicList: { comics: [...], maxPage? }
  if (Array.isArray(res.comics)) {
    const items = res.comics.map((x) => __idj_normComic(x, src)).filter(Boolean);
    const maxPage = Number(res.maxPage);
    return { items, hasMore: maxPage ? maxPage > 1 : items.length > 0 };
  }
  // 3) mixed: { data: [ Comic | Comic[] | { comics: [...] }, ... ], maxPage? }
  if (Array.isArray(res.data)) {
    const items = [];
    for (const part of res.data) {
      if (Array.isArray(part)) {
        for (const x of part) {
          const item = __idj_normComic(x, src);
          if (item) items.push(item);
        }
      } else if (part && Array.isArray(part.comics)) {
        for (const x of part.comics) {
          const item = __idj_normComic(x, src);
          if (item) items.push(item);
        }
      } else {
        const item = __idj_normComic(part, src);
        if (item) items.push(item);
      }
    }
    const maxPage = Number(res.maxPage);
    return { items, hasMore: maxPage ? maxPage > 1 : false };
  }
  // 4) singlePageWithMultiPart: { "分区名": [Comic, ...] }
  const all = [];
  for (const k of Object.keys(res)) {
    const v = res[k];
    if (Array.isArray(v)) {
      for (const x of v) {
        const item = __idj_normComic(x, src);
        if (item) all.push(item);
      }
    }
  }
  return { items: all, hasMore: false };
}

function __idj_defaultCategoryOptions(src) {
  if (!src.categoryComics || !Array.isArray(src.categoryComics.optionList)) return [];
  return src.categoryComics.optionList.map((opt) => {
    if (opt && Array.isArray(opt.options) && opt.options.length) {
      return String(opt.options[0]).split('-')[0];
    }
    return '';
  });
}

function __idj_defaultSearchOptions(src) {
  if (!src.search || !Array.isArray(src.search.optionList)) return [];
  return src.search.optionList.map((opt) => {
    if (opt && Array.isArray(opt.options) && opt.options.length) {
      return String(opt.options[0]).split('-')[0];
    }
    return '';
  });
}

function __idj_collectCategories(src) {
  const cats = [];
  if (Array.isArray(src.explore)) {
    src.explore.forEach((ex, i) => {
      if (ex && ex.title) cats.push({ id: `exp:${i}`, name: String(ex.title) });
    });
  }
  if (src.category && Array.isArray(src.category.parts) && src.categoryComics && typeof src.categoryComics.load === 'function') {
    for (const part of src.category.parts) {
      if (!part) continue;
      const items = Array.isArray(part.categories) ? part.categories : [];
      for (const c of items) {
        if (!c) continue;
        if (typeof c === 'string') {
          cats.push({ id: `cat:${encodeURIComponent(c)}::`, name: c });
        } else if (c.target && c.target.page === 'category') {
          const catName = c.target.attributes && c.target.attributes.category ? String(c.target.attributes.category) : String(c.label || '');
          const param = c.target.attributes && c.target.attributes.param != null ? String(c.target.attributes.param) : '';
          if (catName) cats.push({ id: `cat:${encodeURIComponent(catName)}::${encodeURIComponent(param)}`, name: String(c.label || catName) });
        }
      }
    }
  }
  return cats;
}

function __idj_parseTransform(cfg) {
  if (!cfg || typeof cfg !== 'object') return undefined;
  if (typeof cfg.modifyImage === 'string' && cfg.modifyImage.includes('image.height')) {
    const m = /const\s+num\s*=\s*(\d+)/.exec(cfg.modifyImage);
    if (m) {
      const segs = parseInt(m[1], 10);
      if (segs > 1) return { type: 'stripes', segments: segs };
    }
  }
  return undefined;
}

function __idj_wrapSource(src) {
  let __idj_inited = false;
  let __idj_initPromise = null;
  async function __idj_ensureInit() {
    if (__idj_inited) return;
    if (!__idj_initPromise) {
      __idj_initPromise = (async () => {
        if (typeof src.init === 'function') {
          try { await src.init(); } catch (e) { host.log('init warning:', String(e)); }
        }
        __idj_inited = true;
      })();
    }
    await __idj_initPromise;
  }
  return {
    async init() {
      await __idj_ensureInit();
    },
    async home() {
      await __idj_ensureInit();
      const categories = __idj_collectCategories(src);
      let items = [];
      if (Array.isArray(src.explore) && src.explore.length && typeof src.explore[0].load === 'function') {
        try {
          const res = await src.explore[0].load(1);
          items = __idj_extractExploreItems(res, src).items;
        } catch (e) {
          throw __idj_wrapError(e);
        }
      }
      return { categories, items };
    },
    async category({ id, page }) {
      await __idj_ensureInit();
      const p = Math.max(1, Number(page) || 1);
      const sid = String(id || '');
      try {
        if (sid.startsWith('exp:')) {
          const idx = parseInt(sid.slice(4), 10) || 0;
          const ex = src.explore && src.explore[idx];
          if (!ex || typeof ex.load !== 'function') throw host.error('E_NOT_FOUND', '分类不存在');
          const res = await ex.load(p);
          if (res && Array.isArray(res.comics)) {
            const items = res.comics.map((x) => __idj_normComic(x, src)).filter(Boolean);
            const maxPage = Number(res.maxPage);
            return { items, page: p, hasMore: maxPage ? p < maxPage : items.length > 0 };
          }
          const extracted = __idj_extractExploreItems(res, src);
          const maxPage = res && Number(res.maxPage);
          return { items: extracted.items, page: p, hasMore: maxPage ? p < maxPage : false };
        }
        if (sid.startsWith('cat:') && src.categoryComics && typeof src.categoryComics.load === 'function') {
          const rest = sid.slice(4);
          const sep = rest.indexOf('::');
          const catName = decodeURIComponent(sep >= 0 ? rest.slice(0, sep) : rest);
          const param = sep >= 0 ? decodeURIComponent(rest.slice(sep + 2)) : '';
          const res = await src.categoryComics.load(catName, param || null, __idj_defaultCategoryOptions(src), p);
          const items = ((res && res.comics) || []).map((x) => __idj_normComic(x, src)).filter(Boolean);
          const maxPage = res && Number(res.maxPage);
          return { items, page: p, hasMore: maxPage ? p < maxPage : items.length > 0 };
        }
      } catch (e) {
        throw __idj_wrapError(e);
      }
      throw host.error('E_NOT_FOUND', '未知分类');
    },
    async search({ keyword, page }) {
      await __idj_ensureInit();
      if (!src.search) throw host.error('E_UNSUPPORTED', '不支持搜索');
      const kw = String(keyword || '');
      const p = Math.max(1, Number(page) || 1);
      const opts = __idj_defaultSearchOptions(src);
      try {
        let res;
        if (typeof src.search.load === 'function') {
          res = await src.search.load(kw, opts, p);
        } else if (typeof src.search.loadNext === 'function') {
          const ck = `${kw}::${p}`;
          const nextToken = p === 1 ? null : __idj_searchCursor[ck];
          if (p > 1 && nextToken === undefined) return { items: [], page: p, hasMore: false };
          res = await src.search.loadNext(kw, opts, nextToken);
          if (res && res.next) __idj_searchCursor[`${kw}::${p + 1}`] = res.next;
          const items = ((res && res.comics) || []).map((x) => __idj_normComic(x, src)).filter(Boolean);
          return { items, page: p, hasMore: Boolean(res && res.next) };
        } else {
          throw host.error('E_UNSUPPORTED', '不支持搜索');
        }
        const items = ((res && res.comics) || []).map((x) => __idj_normComic(x, src)).filter(Boolean);
        const maxPage = res && Number(res.maxPage);
        return { items, page: p, hasMore: maxPage ? p < maxPage : items.length > 0 };
      } catch (e) {
        throw __idj_wrapError(e);
      }
    },
    async detail({ id }) {
      await __idj_ensureInit();
      if (!src.comic || typeof src.comic.loadInfo !== 'function') throw host.error('E_UNSUPPORTED', '不支持详情');
      let d;
      try {
        d = await src.comic.loadInfo(String(id));
      } catch (e) {
        throw __idj_wrapError(e);
      }
      if (!d) throw host.error('E_NOT_FOUND', '漫画不存在');
      const tags = [];
      let author = '';
      if (d.tags && typeof d.tags === 'object') {
        const iter = d.tags instanceof Map ? Array.from(d.tags.entries()) : Object.entries(d.tags);
        for (const [ns, vals] of iter) {
          const list = Array.isArray(vals) ? vals : [vals];
          if (/^(作者|author|artist)$/i.test(String(ns)) && list.length && !author) {
            author = String(list[0]);
          }
          for (const v of list) {
            if (v && !tags.includes(String(v))) tags.push(String(v));
          }
        }
      }
      const chapters = [];
      if (d.chapters) {
        const entries = d.chapters instanceof Map ? Array.from(d.chapters.entries()) : Object.entries(d.chapters);
        for (const [k, v] of entries) {
          if (v instanceof Map || (v && typeof v === 'object' && !Array.isArray(v))) {
            const sub = v instanceof Map ? Array.from(v.entries()) : Object.entries(v);
            for (const [epId, epTitle] of sub) {
              chapters.push({ id: String(epId), name: `[${k}] ${epTitle}` });
            }
          } else {
            chapters.push({ id: String(k), name: String(v) });
          }
        }
      }
      const out = {
        title: String(d.title || ''),
        desc: d.description ? String(d.description) : '',
        chapters,
      };
      const cover = __idj_absUrl(d.cover, src);
      if (cover) {
        out.cover = cover;
        const ch = __idj_coverHeaders(cover, src);
        if (ch) out.coverHeaders = ch;
      }
      if (author) out.author = author;
      if (tags.length) out.tags = tags;
      return out;
    },
    async pages({ chapterId, mangaId }) {
      await __idj_ensureInit();
      if (!src.comic || typeof src.comic.loadEp !== 'function') throw host.error('E_UNSUPPORTED', '不支持阅读');
      const cid = String(mangaId || '');
      const eid = String(chapterId || '');
      let res;
      try {
        res = await src.comic.loadEp(cid, eid);
      } catch (e) {
        throw __idj_wrapError(e);
      }
      const rawImgs = (res && res.images) || [];
      const images = [];
      for (const raw of rawImgs) {
        const url = __idj_absUrl(typeof raw === 'string' ? raw : (raw && raw.url), src);
        if (!url) continue;
        const item = { url };
        if (typeof src.comic.onImageLoad === 'function') {
          try {
            const cfg = await src.comic.onImageLoad(url, cid, eid);
            const hdrs = __idj_pickHeaders(cfg && cfg.headers);
            if (hdrs) item.headers = hdrs;
            const tf = __idj_parseTransform(cfg);
            if (tf) item.transform = tf;
          } catch (_) {}
        }
        images.push(item);
      }
      return { images };
    },
  };
}


// === Original Venera Source: picacg.js ===
class Picacg extends ComicSource {
    name = "Picacg"

    key = "picacg"

    version = "1.0.6"

    minAppVersion = "1.0.0"

    url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/picacg.js"

    static defaultApiUrl = "https://picaapi.picacomic.com"

    apiKey = "C69BAF41DA5ABD1FFEDC6D2FEA56B";

    createSignature(path, nonce, time, method) {
        let data = path + time + nonce + method + this.apiKey
        let key = '~d}$Q7$eIni=V)9\\RK/P.RM4;9[7|@/CA}b~OW!3?EV`:<>M7pddUBL5n|0/*Cn'
        let s = Convert.encodeUtf8(key)
        let h = Convert.encodeUtf8(data.toLowerCase())
        return Convert.hmacString(s, h, 'sha256')
    }

    buildHeaders(method, path, token) {
        let uuid = createUuid()
        let nonce = uuid.replace(/-/g, '')
        let time = (new Date().getTime() / 1000).toFixed(0)
        let signature = this.createSignature(path, nonce, time, method.toUpperCase())
        return {
            "api-key": "C69BAF41DA5ABD1FFEDC6D2FEA56B",
            "accept": "application/vnd.picacomic.com.v1+json",
            "app-channel": this.loadSetting('appChannel') || "3",
            "authorization": token ?? "",
            "time": time,
            "nonce": nonce,
            "app-version": "2.2.1.3.3.4",
            "app-uuid": "defaultUuid",
            "image-quality": this.loadSetting('imageQuality') || "original",
            "app-platform": "android",
            "app-build-version": "45",
            "Content-Type": "application/json; charset=UTF-8",
            "user-agent": "okhttp/3.8.1",
            "version": "v1.5.4",
            "signature": signature,
            "http_client": "dart:io",
        }
    }

    account = {
        reLogin: async () => {
            if(!this.isLogged) {
                throw new Error('Not logged in');
            }
            let account = this.loadData('account')
            if(!Array.isArray(account)) {
                throw new Error('Failed to reLogin: Invalid account data');
            }
            let username = account[0]
            let password = account[1]
            return await this.account.login(username, password)
        },
        login: async (account, pwd) => {
            let body = JSON.stringify({
                email: account,
                password: pwd
            })
            let res = await Network.post(
                `${this.loadSetting('base_url')}/auth/sign-in`,
                this.buildHeaders('POST', 'auth/sign-in'),
                body)

            if (res.status === 200) {
                let json = JSON.parse(res.body)
                if (!json.data?.token) {
                    throw 'Failed to get token\nResponse: ' + res.body
                }
                this.saveData('token', json.data.token)
                return 'ok'
            }

            throw 'Failed to login'
        },

        logout: () => {
            this.deleteData('token')
        },

        registerWebsite: "https://manhuabika.com/pregister/?"
    }

    parseComic(comic) {
        let tags = []
        tags.push(...(comic.tags ?? []))
        tags.push(...(comic.categories ?? []))
        return new Comic({
            id: comic._id,
            title: comic.title,
            subTitle: comic.author,
            cover: comic.thumb.fileServer + '/static/' + comic.thumb.path,
            tags: tags,
            description: `${comic.totalLikes ?? comic.likesCount} likes`,
            maxPage: comic.pagesCount,
        })
    }

    explore = [
        {
            title: "Picacg Random",
            type: "multiPageComicList",
            load: async (page) => {
                if (!this.isLogged) {
                    throw 'Not logged in'
                }
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/random`,
                    this.buildHeaders('GET', 'comics/random', this.loadData('token'))
                )
                if(res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/random`,
                        this.buildHeaders('GET', 'comics/random', this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics
                }
            }
        },
        {
            title: "Picacg Latest",
            type: "multiPageComicList",
            load: async (page) => {
                if (!this.isLogged) {
                    throw 'Not logged in'
                }
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics?page=${page}&s=dd`,
                    this.buildHeaders('GET', `comics?page=${page}&s=dd`, this.loadData('token'))
                )
                if(res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics?page=${page}&s=dd`,
                        this.buildHeaders('GET', `comics?page=${page}&s=dd`, this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.docs.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics
                }
            }
        },
        {
            title: "Picacg H24",
            type: "multiPageComicList",
            load: async (page) => {
                if (!this.isLogged) {
                    throw 'Not logged in'
                }
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/leaderboard?tt=H24&ct=VC`,
                    this.buildHeaders('GET', 'comics/leaderboard?tt=H24&ct=VC', this.loadData('token'))
                )
                if (res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/leaderboard?tt=H24&ct=VC`,
                        this.buildHeaders('GET', 'comics/leaderboard?tt=H24&ct=VC', this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics
                }
            }
        },
        {
            title: "Picacg D7",
            type: "multiPageComicList",
            load: async (page) => {
                if (!this.isLogged) {
                    throw 'Not logged in'
                }
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/leaderboard?tt=D7&ct=VC`,
                    this.buildHeaders('GET', 'comics/leaderboard?tt=D7&ct=VC', this.loadData('token'))
                )
                if (res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/leaderboard?tt=D7&ct=VC`,
                        this.buildHeaders('GET', 'comics/leaderboard?tt=D7&ct=VC', this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics
                }
            }
        },
        {
            title: "Picacg D30",
            type: "multiPageComicList",
            load: async (page) => {
                if (!this.isLogged) {
                    throw 'Not logged in'
                }
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/leaderboard?tt=D30&ct=VC`,
                    this.buildHeaders('GET', 'comics/leaderboard?tt=D30&ct=VC', this.loadData('token'))
                )
                if (res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/leaderboard?tt=D30&ct=VC`,
                        this.buildHeaders('GET', 'comics/leaderboard?tt=D30&ct=VC', this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics
                }
            }
        }
    ]

    /// 分类页面
    /// 一个漫画源只能有一个分类页面, 也可以没有, 设置为null禁用分类页面
    category = {
        /// 标题, 同时为标识符, 不能与其他漫画源的分类页面重复
        title: "Picacg",
        parts: [
            {
                name: "主题",
                type: "fixed",
                categories: [
                    "大家都在看",
                    "大濕推薦",
                    "那年今天",
                    "官方都在看",
                    "嗶咔漢化",
                    "全彩",
                    "長篇",
                    "同人",
                    "短篇",
                    "圓神領域",
                    "碧藍幻想",
                    "CG雜圖",
                    "英語 ENG",
                    "生肉",
                    "純愛",
                    "百合花園",
                    "耽美花園",
                    "偽娘哲學",
                    "後宮閃光",
                    "扶他樂園",
                    "單行本",
                    "姐姐系",
                    "妹妹系",
                    "SM",
                    "性轉換",
                    "足の恋",
                    "人妻",
                    "NTR",
                    "強暴",
                    "非人類",
                    "艦隊收藏",
                    "Love Live",
                    "SAO 刀劍神域",
                    "Fate",
                    "東方",
                    "WEBTOON",
                    "禁書目錄",
                    "歐美",
                    "Cosplay",
                    "重口地帶"
                ],
                itemType: "category",
            }
        ],
        enableRankingPage: true,
    }

    /// 分类漫画页面, 即点击分类标签后进入的页面
    categoryComics = {
        load: async (category, param, options, page) => {
            let type = param ?? 'c'
            let res = await Network.get(
                `${this.loadSetting('base_url')}/comics?page=${page}&${type}=${encodeURIComponent(category)}&s=${options[0]}`,
                this.buildHeaders('GET', `comics?page=${page}&${type}=${encodeURIComponent(category)}&s=${options[0]}`, this.loadData('token'))
            )
            if(res.status === 401) {
                await this.account.reLogin()
                res = await Network.get(
                    `${this.loadSetting('base_url')}/comics?page=${page}&${type}=${encodeURIComponent(category)}&s=${options[0]}`,
                    this.buildHeaders('GET', `comics?page=${page}&${type}=${encodeURIComponent(category)}&s=${options[0]}`, this.loadData('token'))
                )
            }
            if (res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            let data = JSON.parse(res.body)
            let comics = []
            data.data.comics.docs.forEach(c => {
                comics.push(this.parseComic(c))
            })
            return {
                comics: comics,
                maxPage: data.data.comics.pages
            }
        },
        // 提供选项
        optionList: [
            {
                options: [
                    "dd-New to old",
                    "da-Old to new",
                    "ld-Most likes",
                    "vd-Most nominated",
                ],
            }
        ],
        ranking: {
            options: [
                "H24-Day",
                "D7-Week",
                "D30-Month",
            ],
            load: async (option, page) => {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/leaderboard?tt=${option}&ct=VC`,
                    this.buildHeaders('GET', `comics/leaderboard?tt=${option}&ct=VC`, this.loadData('token'))
                )
                if(res.status === 401) {
                    await this.account.reLogin()
                    res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/leaderboard?tt=${option}&ct=VC`,
                        this.buildHeaders('GET', `comics/leaderboard?tt=${option}&ct=VC`, this.loadData('token'))
                    )
                }
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return {
                    comics: comics,
                    maxPage: 1
                }
            }
        }
    }

    /// 搜索
    search = {
        load: async (keyword, options, page) => {
            let res = await Network.post(
                `${this.loadSetting('base_url')}/comics/advanced-search?page=${page}`,
                this.buildHeaders('POST', `comics/advanced-search?page=${page}`, this.loadData('token')),
                JSON.stringify({
                    keyword: keyword,
                    sort: options[0],
                })
            )
            if(res.status === 401) {
                await this.account.reLogin()
                res = await Network.post(
                    `${this.loadSetting('base_url')}/comics/advanced-search?page=${page}`,
                    this.buildHeaders('POST', `comics/advanced-search?page=${page}`, this.loadData('token')),
                    JSON.stringify({
                        keyword: keyword,
                        sort: options[0],
                    })
                )
            }
            if (res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            let data = JSON.parse(res.body)
            let comics = []
            data.data.comics.docs.forEach(c => {
                comics.push(this.parseComic(c))
            })
            return {
                comics: comics,
                maxPage: data.data.comics.pages
            }
        },
        optionList: [
            {
                options: [
                    "dd-New to old",
                    "da-Old to new",
                    "ld-Most likes",
                    "vd-Most nominated",
                ],
                label: "Sort"
            }
        ]
    }

    /// 收藏
    favorites = {
        multiFolder: false,
        /// 添加或者删除收藏
        addOrDelFavorite: async (comicId, folderId, isAdding) => {
            let res = await Network.post(
                `${this.loadSetting('base_url')}/comics/${comicId}/favourite`,
                this.buildHeaders('POST', `comics/${comicId}/favourite`, this.loadData('token')),
                '{}'
            )
            if(res.status === 401) {
                throw `Login expired`
            }
            if(res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            return 'ok'
        },
        /// 加载漫画
        loadComics: async (page, folder) => {
            let sort = this.loadSetting('favoriteSort')
            let res = await Network.get(
                `${this.loadSetting('base_url')}/users/favourite?page=${page}&s=${sort}`,
                this.buildHeaders('GET', `users/favourite?page=${page}&s=${sort}`, this.loadData('token'))
            )
            if(res.status === 401) {
                throw `Login expired`
            }
            if (res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            let data = JSON.parse(res.body)
            let comics = []
            data.data.comics.docs.forEach(c => {
                comics.push(this.parseComic(c))
            })
            return {
                comics: comics,
                maxPage: data.data.comics.pages
            }
        }
    }

    /// 单个漫画相关
    comic = {
        // 加载漫画信息
        loadInfo: async (id) => {
            let infoLoader = async () => {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/${id}`,
                    this.buildHeaders('GET', `comics/${id}`, this.loadData('token'))
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                return data.data.comic
            }
            let epsLoader = async () => {
                let eps = new Map();
                let i = 1;
                let j = 1;
                let allEps = [];
                while (true) {
                    let res = await Network.get(
                        `${this.loadSetting('base_url')}/comics/${id}/eps?page=${i}`,
                        this.buildHeaders('GET', `comics/${id}/eps?page=${i}`, this.loadData('token'))
                    );
                    if (res.status !== 200) {
                        throw 'Invalid status code: ' + res.status;
                    }
                    let data = JSON.parse(res.body);
                    allEps.push(...data.data.eps.docs);
                    if (data.data.eps.pages === i) {
                        break;
                    }
                    i++;
                }
                allEps.sort((a, b) => a.order - b.order);
                allEps.forEach(e => {
                    eps.set(j.toString(), e.title);
                    j++;
                });
                return eps;
            }
            let relatedLoader = async () => {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/${id}/recommendation`,
                    this.buildHeaders('GET', `comics/${id}/recommendation`, this.loadData('token'))
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                let comics = []
                data.data.comics.forEach(c => {
                    comics.push(this.parseComic(c))
                })
                return comics
            }
            let info, eps, related
            try {
                [info, eps, related] = await Promise.all([infoLoader(), epsLoader(), relatedLoader()])
            }
            catch (e) {
                if (e === 'Invalid status code: 401') {
                    await this.account.reLogin();
                    [info, eps, related] = await Promise.all([infoLoader(), epsLoader(), relatedLoader()]);
                }
                throw e
            }
            let tags = {}
            if(info.author) {
                tags['Author'] = [info.author];
            }
            if(info.chineseTeam) {
                tags['Chinese Team'] = [info.chineseTeam];
            }
            let updateTime = new Date(info.updated_at)
            let formattedDate = updateTime.getFullYear() + '-' + (updateTime.getMonth() + 1) + '-' + updateTime.getDate()
            return new ComicDetails({
                title: info.title,
                cover: info.thumb.fileServer + '/static/' + info.thumb.path,
                description: info.description,
                tags: {
                    ...tags,
                    'Categories': info.categories,
                    'Tags': info.tags,
                },
                chapters: eps,
                isFavorite: info.isFavourite ?? false,
                isLiked: info.isLiked ?? false,
                recommend: related,
                commentCount: info.commentsCount,
                likesCount: info.likesCount,
                uploader: info._creator.name,
                updateTime: formattedDate,
                maxPage: info.pagesCount,
            })
        },
        // 获取章节图片
        loadEp: async (comicId, epId) => {
            let images = []
            let i = 1
            while(true) {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/${comicId}/order/${epId}/pages?page=${i}`,
                    this.buildHeaders('GET', `comics/${comicId}/order/${epId}/pages?page=${i}`, this.loadData('token'))
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                data.data.pages.docs.forEach(p => {
                    images.push(p.media.fileServer + '/static/' + p.media.path)
                })
                if(data.data.pages.pages === i) {
                    break
                }
                i++
            }
            return {
                images: images
            }
        },
        likeComic: async (id, isLike) =>  {
            var res = await Network.post(
                `${this.loadSetting('base_url')}/comics/${id}/like`,
                this.buildHeaders('POST', `comics/${id}/like`, this.loadData('token')),
                {}
            );
            if (res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            return 'ok'
        },
        onImageLoad: async (url, comicId, epId) => {
            return {
                url: url,
                headers: {
                    "user-agent": "okhttp/3.8.1",
                }
            }
        },
        onThumbnailLoad: (url) => {
            return {
                url: url,
                headers: {
                    "user-agent": "okhttp/3.8.1",
                }
            }
        },
        // 加载评论
        loadComments: async (comicId, subId, page, replyTo) => {
            function parseComment(c) {
                return new Comment({
                    userName: c._user.name,
                    avatar: c._user.avatar ? c._user.avatar.fileServer + '/static/' + c._user.avatar.path : undefined,
                    id: c._id,
                    content: c.content,
                    isLiked: c.isLiked,
                    score: c.likesCount ?? 0,
                    replyCount: c.commentsCount,
                    time: c.created_at,
                })
            }
            let comments = []

            let maxPage = 1

            if(replyTo) {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comments/${replyTo}/childrens?page=${page}`,
                    this.buildHeaders('GET', `comments/${replyTo}/childrens?page=${page}`, this.loadData('token'))
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                data.data.comments.docs.forEach(c => {
                    comments.push(parseComment(c))
                })
                maxPage = data.data.comments.pages
            } else {
                let res = await Network.get(
                    `${this.loadSetting('base_url')}/comics/${comicId}/comments?page=${page}`,
                    this.buildHeaders('GET', `comics/${comicId}/comments?page=${page}`, this.loadData('token'))
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
                let data = JSON.parse(res.body)
                data.data.comments.docs.forEach(c => {
                    comments.push(parseComment(c))
                })
                maxPage = data.data.comments.pages
            }
            return {
                comments: comments,
                maxPage: maxPage
            }
        },
        // 发送评论, 返回任意值表示成功
        sendComment: async (comicId, subId, content, replyTo) => {
            if(replyTo) {
                let res = await Network.post(
                    `${this.loadSetting('base_url')}/comments/${replyTo}`,
                    this.buildHeaders('POST', `/comments/${replyTo}`, this.loadData('token')),
                    JSON.stringify({
                        content: content
                    })
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
            } else {
                let res = await Network.post(
                    `${this.loadSetting('base_url')}/comics/${comicId}/comments`,
                    this.buildHeaders('POST', `/comics/${comicId}/comments`, this.loadData('token')),
                    JSON.stringify({
                        content: content
                    })
                )
                if (res.status !== 200) {
                    throw 'Invalid status code: ' + res.status
                }
            }
            return 'ok'
        },
        likeComment: async (comicId, subId, commentId, isLike) => {
            let res = await Network.post(
                `${this.loadSetting('base_url')}/comments/${commentId}/like`,
                this.buildHeaders('POST', `/comments/${commentId}/like`, this.loadData('token')),
                '{}'
            )
            if (res.status !== 200) {
                throw 'Invalid status code: ' + res.status
            }
            return 'ok'
        },
        onClickTag: (namespace, tag) => {
            if(namespace === 'Author') {
                return {
                    action: 'category',
                    keyword: tag,
                    param: 'a',
                }
            } else if (namespace === 'Categories') {
                return {
                    action: 'category',
                    keyword: tag,
                    param: 'c',
                }
            } else {
                return {
                    action: 'search',
                    keyword: tag,
                }
            }
        }
    }

    settings = {
        base_url: {
            title: "API地址(地址末尾不要添加斜杠)",
            type: "input",
            validator: null,
            default: Picacg.defaultApiUrl,
        },
        'imageQuality': {
            type: 'select',
            title: 'Image quality',
            options: [
                {
                    value: 'original',
                },
                {
                    value: 'medium'
                },
                {
                    value: 'low'
                }
            ],
            default: 'original',
        },
        'appChannel': {
            type: 'select',
            title: 'App channel',
            options: [
                {
                    value: '1',
                },
                {
                    value: '2'
                },
                {
                    value: '3'
                }
            ],
            default: '3',
        },
        'favoriteSort': {
            type: 'select',
            title: 'Favorite sort',
            options: [
                {
                    value: 'dd',
                    text: 'New to old'
                },
                {
                    value: 'da',
                    text: 'Old to new'
                },
            ],
            default: 'dd',
        }
    }

    translation = {
        'zh_CN': {
            'Picacg Random': "哔咔随机",
            'Picacg Latest': "哔咔最新",
            'Picacg H24': "哔咔日榜",
            'Picacg D7': "哔咔周榜",
            'Picacg D30': "哔咔月榜",
            'New to old': "新到旧",
            'Old to new': "旧到新",
            'Most likes': "最多喜欢",
            'Most nominated': "最多指名",
            'Day': "日",
            'Week': "周",
            'Month': "月",
            'Author': "作者",
            'Chinese Team': "汉化组",
            'Categories': "分类",
            'Tags': "标签",
            'Image quality': "图片质量",
            'App channel': "分流",
            'Favorite sort': "收藏排序",
            'Sort': "排序",
        },
        'zh_TW': {
            'Picacg Random': "哔咔隨機",
            'Picacg Latest': "哔咔最新",
            'Picacg H24': "哔咔日榜",
            'Picacg D7': "哔咔周榜",
            'Picacg D30': "哔咔月榜",
            'New to old': "新到舊",
            'Old to new': "舊到新",
            'Most likes': "最多喜歡",
            'Most nominated': "最多指名",
            'Day': "日",
            'Week': "周",
            'Month': "月",
            'Author': "作者",
            'Chinese Team': "漢化組",
            'Categories': "分類",
            'Tags': "標籤",
            'Image quality': "圖片質量",
            'App channel': "分流",
            'Favorite sort': "收藏排序",
            'Sort': "排序",
        },
    }
}


export default __idj_wrapSource(new Picacg());
