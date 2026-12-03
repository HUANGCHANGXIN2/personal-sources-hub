
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = false;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://manhuaren.com";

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


// === Original Venera Source: manhuaren.js ===
/** @type {import('../_venera_.js')} */
class ManHuaRen extends ComicSource {
    name = "漫画人"

    key = "manhuaren"

    version = "1.0.0"

    minAppVersion = "1.6.0"

    url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/manhuaren.js"


    init() {

    }

    get baseUrl() {
        return "https://www.manhuaren.com";
    }

    // helper to build common request headers
    _buildHeaders() {
        return {
            'user-agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
            'accept': '*/*',
            'accept-encoding': 'gzip, deflate, br, zstd',
            'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
            'cache-control': 'no-cache',
            'pragma': 'no-cache',
            'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
            'sec-ch-ua-mobile': '?1',
            'sec-ch-ua-platform': '"Android"',
            'host': 'www.manhuaren.com'
        }
    }


    _buildImageHeaders(imageUrl, referer) {
        let host = '';
        try {
            let u = new URL(imageUrl);
            host = u.host;
        } catch (e) {
            // fallback: try to extract host from string
            let m = imageUrl.match(/^https?:\/\/([^\/]+)/i);
            host = m ? m[1] : '';
        }

        return {
            'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br, zstd',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            //'Host': host || '',
            'Pragma': 'no-cache',
            'Referer': referer || (this.baseUrl + '/'),
            'Sec-Fetch-Dest': 'image',
            'Sec-Fetch-Mode': 'no-cors',
            'Sec-Fetch-Site': 'cross-site',
            'Sec-Fetch-Storage-Access': 'active',
            'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
            'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
            'sec-ch-ua-mobile': '?1',
            'sec-ch-ua-platform': '"Android"'
        }
    }

    // explore page list
    explore = [
        {
            title: "漫画人",
            type: "multiPartPage",
            load: async (page) => {
                let url = this.baseUrl + '/';
                let res = await Network.get(
                    url,
                    this._buildHeaders()
                );

                if (res.status !== 200) {
                    throw `Invalid status code: ${res.status}`
                }

                let html = res.body || '';
                let doc = new HtmlDocument(html);
                let parts = [];

                // Banner
                let banner = doc.querySelector('.index-banner');
                if (banner) {
                    let comics = [];
                    let items = banner.querySelectorAll('li');
                    for (let i = 0; i < items.length; i++) {
                        let item = items[i];
                        let a = item.querySelector('a');
                        if (!a) continue;
                        let img = item.querySelector('img');
                        
                        let href = a.attributes['href'];
                        let title = a.attributes['title'];
                        let cover = img ? (img.attributes['src'] || img.attributes['data-src']) : '';
                        
                        if (href) {
                            if (!href.startsWith('http')) href = this.baseUrl + href;
                            if (cover && !cover.startsWith('http')) {
                                if (cover.startsWith('//')) cover = 'https:' + cover;
                                else cover = this.baseUrl + cover;
                            }
                            comics.push(new Comic({
                                id: href,
                                title: title || '',
                                cover: cover || '',
                                description: ''
                            }));
                        }
                    }
                    if (comics.length > 0) {
                        parts.push({ title: '热门推荐', comics: comics });
                    }
                }

                // Lists
                let lists = doc.querySelectorAll('.manga-list');
                for (let i = 0; i < lists.length; i++) {
                    let list = lists[i];
                    let titleNode = list.querySelector('.manga-list-title');
                    let title = titleNode ? titleNode.text.trim() : '';
                    
                    let viewMore = null;
                    if (titleNode) {
                        let moreNode = titleNode.querySelector('a');
                        if (moreNode) {
                            let href = moreNode.attributes['href'];
                            if (href) {
                                if (!href.startsWith('http')) href = this.baseUrl + href;
                                viewMore = href;
                            }
                        }
                    }

                    let comics = [];
                    let items = list.querySelectorAll('li');
                    for (let j = 0; j < items.length; j++) {
                        let item = items[j];
                        let a = item.querySelector('a');
                        if (!a) continue;
                        
                        let href = a.attributes['href'];
                        let comicTitle = a.attributes['title'];
                        
                        if (!comicTitle) {
                            let t = item.querySelector('.manga-list-2-title');
                            if (t) comicTitle = t.text.trim();
                        }
                        
                        let img = item.querySelector('img');
                        let cover = img ? (img.attributes['data-src'] || img.attributes['src']) : '';
                        
                        let tip = item.querySelector('.manga-list-1-tip') || item.querySelector('.manga-list-2-tip');
                        let desc = tip ? tip.text.trim() : '';
                        
                        let badgeNode = item.querySelector('.manga-list-1-cover-logo-font');
                        let badge = badgeNode ? badgeNode.text.trim() : '';

                        if (href) {
                            if (!href.startsWith('http')) href = this.baseUrl + href;
                            if (cover && !cover.startsWith('http')) {
                                if (cover.startsWith('//')) cover = 'https:' + cover;
                                else cover = this.baseUrl + cover;
                            }
                            
                            comics.push(new Comic({
                                id: href,
                                title: comicTitle || '',
                                cover: cover || '',
                                description: desc,
                                tags: badge ? [badge] : []
                            }));
                        }
                    }

                    if (comics.length > 0) {
                        if (!title) {
                            if (comics[0].tags && comics[0].tags.length > 0) {
                                title = comics[0].tags[0];
                            } else {
                                title = '漫画列表';
                            }
                        }
                        let part = { title: title, comics: comics };
                        if (viewMore) part.viewMore = viewMore;
                        parts.push(part);
                    }
                }

                return parts;
            },
            loadNext(next) { }
        }
    ]

    // categories
    category = {
        /// title of the category page, used to identify the page, it should be unique
        title: "漫画人",
        parts: [
            {
                // title of the part
                name: "类型",

                // fixed list of categories
                type: "fixed",
                itemType: "category",

                // human readable categories and params mapped in categoryParams
                categories: [
                    "全部",
                    "热血",
                    "恋爱",
                    "校园",
                    "伪娘",
                    "冒险",
                    "职场",
                    "后宫",
                    "治愈",
                    "科幻",
                    "轻小说",
                    "励志",
                    "生活",
                    "战争",
                    "悬疑",
                    "推理",
                    "搞笑",
                    "奇幻",
                    "魔法",
                    "神鬼",
                    "萌系",
                    "历史",
                    "美食",
                    "同人",
                    "运动",
                    "绅士",
                    "机甲",
                    "百合",
                ],
                // corresponding params (tag ids). Keep order aligned with `categories` above.
                categoryParams: [
                    "",     // 全部
                    "31",   // 热血
                    "26",   // 恋爱
                    "1",    // 校园
                    "5",    // 伪娘
                    "2",    // 冒险
                    "6",    // 职场
                    "8",    // 后宫
                    "9",    // 治愈
                    "25",   // 科幻
                    "156",  // 轻小说
                    "10",   // 励志
                    "11",   // 生活
                    "12",   // 战争
                    "17",   // 悬疑
                    "33",   // 推理
                    "37",   // 搞笑
                    "14",   // 奇幻
                    "15",   // 魔法
                    "20",   // 神鬼
                    "21",   // 萌系
                    "4",    // 历史
                    "7",    // 美食
                    "30",   // 同人
                    "34",   // 运动
                    "36",   // 绅士
                    "40",   // 机甲
                    "3",    // 百合
                ],
            }
        ],
        // enable ranking page
        enableRankingPage: false,
    }

    categoryComics = {
        load: async (category, param, options, page) => {
            // param is expected to be the tag id (e.g. "31").
            let tag = param || '';

            // options: [statusOption, sortOption]
            // option values use left side before '-' (e.g. 'st1-连载' -> 'st1')
            let statusOpt = (options && options[0]) ? options[0].split('-')[0] : '';
            let sortOpt = (options && options[1]) ? options[1].split('-')[0] : '';

            // Build path like: manhua-list(-tag{tag})?(-{status})?(-{sort})?/dm5.ashx
            let path = 'manhua-list';
            if (tag) path += `-tag${tag}`;
            if (statusOpt) path += `-${statusOpt}`;
            if (sortOpt) path += `-${sortOpt}`;

            let url = `${this.baseUrl}/${path}/dm5.ashx`;
                // POST body: use site form-data fields
                // action=getclasscomics&pageindex=3&pagesize=21&categoryid=0&tagid=0&status=1&usergroup=0&pay=-1&areaid=0&sort=2&iscopyright=0
                let pageIndex = Math.max(0, (parseInt(page) || 1));
                let pageSize = 21;
                // map status option like 'st1' -> 1, 'st2' -> 2
                let statusNum = 0;
                if (statusOpt && statusOpt.startsWith('st')) {
                    let m = statusOpt.match(/st(\d+)/);
                    if (m) statusNum = parseInt(m[1]);
                }
                // map sort option like 's2' -> 2, 's18' -> 18
                let sortNum = 0;
                if (sortOpt && sortOpt.startsWith('s')) {
                    let m = sortOpt.match(/s(\d+)/);
                    if (m) sortNum = parseInt(m[1]);
                }
                // tag id (tag param) - if empty use 0
                let tagId = tag && tag.length > 0 ? tag : '0';

                let body = `action=getclasscomics&pageindex=${pageIndex}&pagesize=${pageSize}&categoryid=0&tagid=${encodeURIComponent(tagId)}&status=${statusNum}&usergroup=0&pay=-1&areaid=0&sort=${sortNum}&iscopyright=0`;

            // 使用站点期望的 AJAX 请求头（不包含 cookie）
            let categoryHeaders = {
                'accept': 'application/json, text/javascript, */*; q=0.01',
                'accept-encoding': 'gzip, deflate, br, zstd',
                'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'cache-control': 'no-cache',
                'connection': 'keep-alive',
                'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'host': 'www.manhuaren.com',
                'origin': this.baseUrl,
                'pragma': 'no-cache',
                'referer': `${this.baseUrl}/${path}/`,
                'sec-fetch-dest': 'empty',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
                'x-requested-with': 'XMLHttpRequest'
            };

            let res = await Network.post(url, categoryHeaders, body);
            if (res.status !== 200) {
                throw `加载分类漫画失败: ${res.status}`;
            }

            let data = {};
            try {
                data = JSON.parse(res.body || '{}');
            } catch (e) {
                throw '解析分类返回数据失败';
            }

            let items = data.UpdateComicItems || [];
            let comics = items.map(it => {
                // UrlKey already contains path like "manhua-xxxx"
                let id = it.UrlKey ? `/${it.UrlKey}/` : (it.ID ? `/m${it.ID}/` : '');
                let cover = it.ShowPicUrlB || it.ShowConver || '';
                if (cover && cover.startsWith('//')) cover = 'https:' + cover;
                if (cover && !cover.startsWith('http')) cover = this.baseUrl + cover;

                let tags = [];
                if (it.Author && Array.isArray(it.Author)) tags = it.Author.slice(0,3);

                return new Comic({
                    id: id,
                    title: it.Title,
                    cover: cover,
                    description: it.Content || '',
                    tags: tags
                });
            });

            let perPage = items.length || 20;
            let total = data.Count || 0;
            let maxPage = perPage > 0 ? Math.max(1, Math.ceil(total / perPage)) : (comics.length > 0 ? page + 1 : page);

            return {
                comics: comics,
                maxPage: maxPage+1
            };
        },

        // provide options for category comic loading: status and sort
        optionList: [
            {
                type: 'select',
                label: '状态',
                options: [
                    'st0-全部',
                    'st1-连载',
                    'st2-已完结'
                ],
                default: 'st0'
            },
            {
                type: 'select',
                label: '排序',
                options: [
                    's2-最近更新',
                    's10-人气最旺',
                    's18-最近上架'
                ],
                default: 's2'
            }
        ],
    }

    /// search related
    search = {
        /**
         * load search result
         * @param keyword {string}
         * @param options {string[]} - options from optionList
         * @param page {number}
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        load: async (keyword, options, page) => {
            let url = `${this.baseUrl}/search?title=${encodeURIComponent(keyword)}&language=1&page=${page}`;
            
            let res = await Network.get(url, this._buildHeaders());
            if (res.status !== 200) {
                throw `Search failed: ${res.status}`;
            }

            let doc = new HtmlDocument(res.body);
            let comics = [];
            let list = doc.querySelectorAll('.book-list > li');

            for (let item of list) {
                let link = item.querySelector('.book-list-info > a');
                let href = link?.attributes['href'];
                if (!href) continue;

                if (!href.startsWith('http')) {
                    href = this.baseUrl + href;
                }

                let title = item.querySelector('.book-list-info-title')?.text?.trim();
                let coverEl = item.querySelector('.book-list-cover-img');
                let cover = coverEl?.attributes['src'];
                if (cover) {
                    if (cover.startsWith('//')) cover = 'https:' + cover;
                    else if (!cover.startsWith('http')) cover = this.baseUrl + cover;
                }

                let desc = item.querySelector('.book-list-info-desc')?.text?.trim();
                
                let tags = [];
                let tagEls = item.querySelectorAll('.book-list-info-bottom-item');
                for (let t of tagEls) {
                    tags.push(t.text.trim());
                }
                
                let status = item.querySelector('.book-list-info-bottom-right-font')?.text?.trim();
                if (status) tags.push(status);

                comics.push(new Comic({
                    id: href,
                    title: title,
                    cover: cover,
                    description: desc,
                    tags: tags
                }));
            }

            let maxPage = comics.length > 0 ? page + 1 : page;

            return {
                comics: comics,
                maxPage: maxPage
            };
        },

        optionList: [],

        enableTagsSuggestions: false,
    }

    /// single comic related
    comic = {
        /**
         * load comic info
         * @param id {string}
         * @returns {Promise<ComicDetails>}
         */
        loadInfo: async (id) => {
            if (!id || typeof id !== 'string') {
                throw "ID不能为空";
            }

            let targetUrl = id;
            if (!targetUrl.startsWith('http')) {
                if (targetUrl.startsWith('/')) targetUrl = this.baseUrl + targetUrl;
                else targetUrl = this.baseUrl + '/' + targetUrl;
            }

            let res = await Network.get(
                targetUrl,
                this._buildHeaders()
            );
            if (res.status !== 200) {
                throw `请求失败，状态码: ${res.status}，URL: ${targetUrl}`;
            }

            let html = res.body || '';
            this.comic.id = id;

            let toAbsUrl = (value) => {
                if (!value) return '';
                let trimmed = value.trim();
                if (trimmed.startsWith('http')) return trimmed;
                if (trimmed.startsWith('//')) return 'https:' + trimmed;
                if (trimmed.startsWith('/')) return this.baseUrl + trimmed;
                return this.baseUrl + '/' + trimmed;
            };

            let doc = new HtmlDocument(html);

            let title = doc.querySelector('p.detail-main-info-title')?.text?.trim()
                || doc.querySelector('span.normal-top-title')?.text?.trim()
                || doc.querySelector('title')?.text?.trim()?.replace(/漫画.*$/i, '')
                || '未知标题';

            let coverEl = doc.querySelector('.detail-main-cover img')
                || doc.querySelector('.detail-main-cover .cover-img img');
            let cover = toAbsUrl(coverEl?.attributes?.src || coverEl?.attributes?.['data-src'] || '');

            let authorContainer = doc.querySelector('.detail-main-info-author');
            let author = '未知作者';
            if (authorContainer) {
                let authors = [];
                let links = authorContainer.querySelectorAll('a') || [];
                for (let i = 0; i < links.length; i++) {
                    let text = links[i].text?.trim();
                    if (text) authors.push(text);
                }
                if (authors.length > 0) {
                    author = authors.join('，');
                } else {
                    let raw = authorContainer.text?.replace(/作者[:：]/, '').trim();
                    if (raw) author = raw;
                }
            } else {
                let metaAuthor = doc.querySelector('meta[name="Author"]')?.attributes?.content;
                if (metaAuthor) {
                    author = metaAuthor.includes(':') ? metaAuthor.split(':').pop().trim() : metaAuthor.trim();
                }
            }

            let status = doc.querySelector('.detail-list-title-1')?.text?.trim() || '未知状态';

            let descriptionEl = doc.querySelector('.detail-desc');
            let description = descriptionEl?.text?.trim() || '';
            if (!description) {
                description = doc.querySelector('meta[name="Description"]')?.attributes?.content || '';
            }

            let tags = [];
            let tagElements = doc.querySelectorAll('.detail-main-info-class a') || [];
            for (let i = 0; i < tagElements.length; i++) {
                let tagText = tagElements[i].text?.trim();
                if (tagText) tags.push(tagText);
            }

            let updateTime = doc.querySelector('.detail-list-title-3')?.text?.trim() || '';

            let starValue = null;
            let starElement = doc.querySelector('.detail-main-info-star');
            if (starElement && starElement.attributes && starElement.attributes['class']) {
                let starClass = starElement.attributes['class'];
                let match = starClass.match(/star-(\d+)/i);
                if (match && match[1]) {
                    let num = parseInt(match[1], 10);
                    if (!isNaN(num)) {
                        starValue = num;
                    }
                }
            }

            let chapters = new Map();
            let selectorItems = doc.querySelectorAll('.detail-selector .detail-selector-item');
            
            if (selectorItems.length > 0) {
                for (let item of selectorItems) {
                    let groupName = item.text?.trim();
                    if (!groupName || groupName.includes('评论')) continue;

                    let onclick = item.attributes['onclick'];
                    let listId = null;
                    if (onclick) {
                        let match = onclick.match(/titleSelect\(.*?,.*?, *['"](.*?)['"]\)/);
                        if (match) {
                            listId = match[1];
                        }
                    }

                    if (listId) {
                        let listEl = doc.getElementById(listId);
                        if (listEl) {
                            let groupChapters = new Map();
                            let links = listEl.querySelectorAll('a.chapteritem');
                            for (let link of links) {
                                let href = link.attributes['href'];
                                let title = link.text?.trim() || link.attributes['title']?.trim();
                                if (href && title) {
                                    if (!href.startsWith('http')) href = toAbsUrl(href);
                                    groupChapters.set(href, title);
                                }
                            }
                            if (groupChapters.size > 0) {
                                chapters.set(groupName, groupChapters);
                            }
                        }
                    }
                }
            }

            if (chapters.size === 0) {
                let groupChapters = new Map();
                let links = doc.querySelectorAll('a.chapteritem');
                for (let link of links) {
                    let href = link.attributes['href'];
                    let title = link.text?.trim() || link.attributes['title']?.trim();
                    if (href && title) {
                        if (!href.startsWith('http')) href = toAbsUrl(href);
                        groupChapters.set(href, title);
                    }
                }
                if (groupChapters.size > 0) {
                    chapters.set('连载', groupChapters);
                }
            }

            let parseRecommends = (htmlContent) => {
                let recs = [];
                let recPattern = /<li[^>]*class=["'][^"']*(?:list-comic|rec|recommend)[^"']*["'][^>]*>[\s\S]*?<a[^>]*href=["']([^"']+)["'][^>]*>[\s\S]*?<img[^>]*src=["']([^"']+)["'][^>]*>[^<]*<\/a>[\s\S]*?<a[^>]*>\s*([^<]+)\s*<\/a>/gi;
                let m;
                let count = 0;
                while ((m = recPattern.exec(htmlContent)) !== null && count < 12) {
                    let url = m[1];
                    let cover = m[2];
                    let titleText = (m[3] || '').trim();
                    if (!url || !titleText) continue;
                    if (!url.startsWith('http')) url = toAbsUrl(url);
                    if (cover && !cover.startsWith('http')) cover = toAbsUrl(cover);
                    recs.push(new Comic({ id: url, title: titleText, cover: cover }));
                    count++;
                }
                return recs;
            };

            let recommends = parseRecommends(html);

            // 提取 mid
            let midMatch = html.match(/mid["\s:]*(\d+)/i) || html.match(/var mid = (\d+)/i) || html.match(/mid=(\d+)/i) || html.match(/var DM5_MID = (\d+)/i) || html.match(/var COMIC_MID=(\d+)/i);
            if (midMatch) {
                this.comic.mid = parseInt(midMatch[1]);
            }

            return new ComicDetails({
                title,
                cover,
                description: description || '暂无描述',
                tags: {
                    '作者': [author || '未知作者'],
                    '状态': [status || '未知状态'],
                    '标签': tags
                },
                chapters: chapters,
                recommend: recommends,
                updateTime: updateTime,
                stars: starValue,
                subId: this.comic.mid ? this.comic.mid.toString() : '73225'
            });
        },

        /**
         * load images of a chapter
         * @param comicId {string}
         * @param epId {string?}
         * @returns {Promise<{images: string[]}>}
         */
        loadEp: async (comicId, epId) => {
            let url = `${epId}/`;
            let res = await Network.get(url, this._buildHeaders());
            if (res.status !== 200) throw new Error('获取章节内容失败: ' + res.status);
            let html = res.body;
            let document = new HtmlDocument(html);
            let scripts = document.querySelectorAll("script");
            let script = null;
            for (let s of scripts) {
                if (s.innerHTML.includes('ev' + 'al(function(p,a,c,k,e,d)')) {
                    script = s.innerHTML;
                    break;
                }
            }
            if (!script) throw ('无法显示付费内容/章节不存在');

            let pStart = script.indexOf("}('") + 3;
            let boundaryMatch = script.substring(pStart).match(/',(\d+),(\d+),'/);
            if (!boundaryMatch) throw new Error('无法解析脚本参数边界');
            
            let boundaryIndex = boundaryMatch.index + pStart;
            let rawP = script.substring(pStart, boundaryIndex);
            let a = parseInt(boundaryMatch[1]);
            let c = parseInt(boundaryMatch[2]);
            
            let kContentStart = boundaryIndex + boundaryMatch[0].length;
            let kEnd = script.indexOf("'.split", kContentStart);
            let rawK = script.substring(kContentStart, kEnd);
            let dict = rawK.split('|');

            let decrypt = (p, a, c, k) => {
                let e = (c) => (c < a ? '' : e(parseInt(c / a))) + ((c = c % a) > 35 ? String.fromCharCode(c + 29) : c.toString(36));
                let d = {};
                while (c--) d[e(c)] = k[c] || e(c);
                return p.replace(/\b\w+\b/g, w => d[w] || w);
            };

            let decrypted = decrypt(rawP, a, c, dict);

            let arrayMatch = decrypted.match(/\[(.*?)\]/);
            if (!arrayMatch) throw new Error('无法从解密后的脚本中提取图片数组');
            
            let arrayContent = arrayMatch[1];
            let images = arrayContent.split(',').map(item => {
                // 去除引号和反斜杠
                return item.trim().replace(/^\\?['"]|\\?['"]$/g, '');
            }).filter(url => url && url.startsWith('http'));
            
            return { images };
        },
        /**
         * [Optional] provide configs for an image loading
         * @param url
         * @param comicId
         * @param epId
         * @returns {ImageLoadingConfig | Promise<ImageLoadingConfig>}
         */
        onImageLoad: (url, comicId, epId) => {
            let referer = '';
            if (epId && typeof epId === 'string') {
                if (!epId.startsWith('http')) {
                    referer = this.baseUrl + epId;
                } else {
                    referer = epId;
                }
            } else {
                referer = this.baseUrl + '/';
            }
            
            return {
                headers: this._buildImageHeaders(url, referer)
            };
        },
        /**
         * [Optional] provide configs for a thumbnail loading
         * @param url {string}
         * @returns {ImageLoadingConfig | Promise<ImageLoadingConfig>}
         *
         * `ImageLoadingConfig.modifyImage` and `ImageLoadingConfig.onLoadFailed` will be ignored.
         * They are not supported for thumbnails.
         */
        onThumbnailLoad: (url) => {
            return {
                headers: this._buildImageHeaders(url, this.baseUrl + '/')
            }
        },
        /**
         * [Optional] like or unlike a comic
         * @param id {string}
         * @param isLike {boolean} - true for like, false for unlike
         * @returns {Promise<void>}
         */
        likeComic: async (id, isLike) =>  {

        },
        /**
         * [Optional] load comments
         *
         * Since app version 1.0.6, rich text is supported in comments.
         * Following html tags are supported: ['a', 'b', 'i', 'u', 's', 'br', 'span', 'img'].
         * span tag supports style attribute, but only support font-weight, font-style, text-decoration.
         * All images will be placed at the end of the comment.
         * Auto link detection is enabled, but only http/https links are supported.
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param page {number}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<{comments: Comment[], maxPage: number?}>}
         */
        loadComments: async (comicId, subId, page, replyTo) => {
            if (!subId) {
                throw new Error('漫画ID未找到，无法加载评论');
            }

            let requestPage = page;
            let targetCommentId = null;
            if (replyTo) {
                let parts = replyTo.split('//');
                targetCommentId = parts[0];
                requestPage = parseInt(parts[1]);
            }

            let url = `${this.baseUrl}/manhua-${comicId}/pagerdata.ashx`;
            let params = {
                d: Date.now(),
                pageindex: (requestPage - 1),
                pagesize: 767,
                mid: subId,
                t: 4
            };
            let query = Object.keys(params).map(k => `${k}=${encodeURIComponent(params[k])}`).join('&');
            url += '?' + query;

            let headers = {
                'accept': '*/*',
                'accept-encoding': 'gzip, deflate, br, zstd',
                'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'cache-control': 'no-cache',
                'connection': 'keep-alive',
                'host': 'www.manhuaren.com',
                'pragma': 'no-cache',
                'referer': `${this.baseUrl}/manhua-${comicId}/`,
                'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                'sec-ch-ua-mobile': '?1',
                'sec-ch-ua-platform': '"Android"',
                'sec-fetch-dest': 'empty',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                'user-agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
                'x-requested-with': 'XMLHttpRequest'
            };

            let res = await Network.get(url, headers);
            if (res.status !== 200) {
                throw new Error(`加载评论失败，状态码: ${res.status}`);
            }

            let data = JSON.parse(res.body);
            let comments = [];

            let maxPage = 0
            if (replyTo) {
                let target = data.find(item => item.Id.toString() === targetCommentId);
                if (target && target.ToPostShowDataItems) {
                    comments = target.ToPostShowDataItems.map(item => new Comment({
                        id: item.Id.toString(),
                        userName: item.Poster,
                        content: item.PostContent,
                        time: item.PostTime,
                        avatar: item.HeadUrl,
                        likeCount: item.PraiseCount,
                        isLiked: item.IsPraise,
                        replyCount: 0
                    }));
                }
            } else {
                comments = data.map(item => new Comment({
                    id: `${item.Id}//${page}`,
                    userName: item.Poster,
                    content: item.PostContent,
                    time: item.PostTime,
                    avatar: item.HeadUrl, 
                    likeCount: item.PraiseCount,
                    isLiked: item.IsPraise,
                    replyCount: item.ToPostShowDataItems ? item.ToPostShowDataItems.length : 0
                }));
                if (comments == []){
                    maxPage = page;
                }else{
                    maxPage = null;
                }
            }

            return {
                comments: comments,
                maxPage: replyTo? 1 : maxPage
            };
        },

        /**
         * load chapter comments
         * @param comicId {string}
         * @param epId {string}
         * @param page {number}
         * @param replyTo {string?}
         * @returns {Promise<{comments: Comment[], maxPage: number}>}
         */
        loadChapterComments: async (comicId, epId, page, replyTo) => {
            let cidMatch = epId.match(/m(\d+)/);
            let cid = cidMatch ? cidMatch[1] : null;
            if (!cid) {
                let match = epId.match(/(\d+)\/?$/);
                if (match) cid = match[1];
            }
            
            if (!cid) return { comments: [], maxPage: page };

            let requestPage = page;
            let targetCommentId = null;
            if (replyTo) {
                let parts = replyTo.split('//');
                targetCommentId = parts[0];
                requestPage = parseInt(parts[1]);
            }

            let pageSize = 20;
            let url = `https://www.manhuaren.com/showcomment/pagerdata.ashx?d=${Date.now()}&pageindex=${requestPage}&pagesize=${pageSize}&cid=${cid}&t=9`;
            
            let headers = {
                'accept': '*/*',
                'accept-encoding': 'gzip, deflate, br, zstd',
                'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'cache-control': 'no-cache',
                'connection': 'keep-alive',
                'host': 'www.manhuaren.com',
                'pragma': 'no-cache',
                'referer': `https://www.manhuaren.com/showcomment/?cid=${cid}`,
                'sec-fetch-dest': 'empty',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
                'x-requested-with': 'XMLHttpRequest'
            };

            let res = await Network.get(url, headers);
            if (res.status !== 200) return { comments: [], maxPage: page };

            let data = [];
            try {
                data = JSON.parse(res.body);
            } catch (e) {}

            if (!Array.isArray(data)) return { comments: [], maxPage: page };
            
            let comments = [];
            let maxPage = 0
            if (replyTo) {
                let target = data.find(item => item.Id.toString() === targetCommentId);
                if (target && target.ToPostShowDataItems) {
                    comments = target.ToPostShowDataItems.map(item => new Comment({
                        id: item.Id.toString(),
                        userName: item.Poster,
                        content: item.PostContent,
                        time: item.PostTime,
                        avatar: item.HeadUrl,
                        likeCount: item.PraiseCount,
                        isLiked: item.IsPraise,
                        replyCount: 0
                    }));
                }
            } else {
                comments = data.map(item => new Comment({
                    id: `${item.Id}//${page}`,
                    userName: item.Poster,
                    content: item.PostContent,
                    time: item.PostTime,
                    avatar: item.HeadUrl,
                    likeCount: item.PraiseCount,
                    isLiked: item.IsPraise,
                    replyCount: item.ToPostShowDataItems ? item.ToPostShowDataItems.length : 0
                }));
                if (comments == []){
                    maxPage = page;
                }else{
                    maxPage = null;
                }
            }

            return {
                comments: comments,
                maxPage: replyTo? 1 : maxPage
            };
        },
    }

}

export default __idj_wrapSource(new ManHuaRen());
