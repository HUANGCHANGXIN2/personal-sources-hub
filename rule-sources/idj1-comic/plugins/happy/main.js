
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = true;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://happymh.com";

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


// === Original Venera Source: happy.js ===
class Happy extends ComicSource {
    // 漫画源基本信息
    name = "嗨皮漫画"
    key = "happy"
    version = "1.0.0"
    minAppVersion = "1.6.0"
    url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/happy.js"

    // 基础URL
    baseUrl = "https://m.happymh.com"

    // 分类参数映射
    categoryParamMap = {
        "全部": "",
        "热血": "rexue",
        "格斗": "gedou",
        "武侠": "wuxia",
        "魔幻": "mohuan",
        "魔法": "mofa",
        "冒险": "maoxian",
        "爱情": "aiqing",
        "搞笑": "gaoxiao",
        "校园": "xiaoyuan",
        "科幻": "kehuan",
        "后宫": "hougong",
        "励志": "lizhi",
        "职场": "zhichang",
        "美食": "meishi",
        "社会": "shehui",
        "黑道": "heidao",
        "战争": "zhanzheng",
        "历史": "lishi",
        "悬疑": "xuanyi",
        "竞技": "jingji",
        "体育": "tiyu",
        "恐怖": "kongbu",
        "推理": "tuili",
        "生活": "shenghuo",
        "伪娘": "weiniang",
        "治愈": "zhiyu",
        "神鬼": "shengui",
        "四格": "sige",
        "百合": "baihe",
        "耽美": "danmei",
        "舞蹈": "wudao",
        "侦探": "zhentan",
        "宅男": "zhainan",
        "音乐": "yinyue",
        "萌系": "mengxi",
        "古风": "gufeng",
        "恋爱": "lianai",
        "都市": "dushi",
        "性转": "xingzhuan",
        "穿越": "chuanyue",
        "游戏": "youxi",
        "其他": "qita",
        "爱妻": "aiqi",
        "日常": "richang",
        "腹黑": "fuhei",
        "古装": "guzhuang",
        "仙侠": "xianxia",
        "生化": "shenghua",
        "修仙": "xiuxian",
        "情感": "qinggan",
        "改编": "gaibian",
        "纯爱": "chunai",
        "唯美": "weimei",
        "蔷薇": "qiangwei",
        "明星": "mingxing",
        "猎奇": "lieqi",
        "青春": "qingchun",
        "幻想": "huanxiang",
        "惊奇": "jingqi",
        "彩虹": "caihong",
        "奇闻": "qiwen",
        "权谋": "quanmou",
        "宅斗": "zhaidou",
        "限制级": "xianzhiji",
        "装逼": "zhuangbi",
        "浪漫": "langman",
        "偶像": "ouxiang",
        "大女主": "danvzhu",
        "复仇": "fuchou",
        "虐心": "nuexin",
        "恶搞": "egao",
        "灵异": "lingyi",
        "惊险": "jingxian",
        "宠爱": "chongai",
        "逆袭": "nixi",
        "妖怪": "yaoguai",
        "暧昧": "aimei",
        "同人": "tongren",
        "架空": "jiakong",
        "真人": "zhenren",
        "动作": "dongzuo",
        "橘味": "juwei",
        "宫斗": "gongdou",
        "脑洞": "naodong",
        "漫改": "mangai",
        "战斗": "zhandou",
        "丧尸": "sangshi",
        "美少女": "meishaonv",
        "怪物": "guaiwu",
        "系统": "xitong",
        "智斗": "zhidou",
        "机甲": "jijia",
        "高甜": "gaotian",
        "僵尸": "jiangshi",
        "致郁": "zhiyu",
        "电竞": "dianjing",
        "神魔": "shenmo",
        "异能": "yineng",
        "末日": "mori",
        "乙女": "yinv",
        "豪快": "haokuai",
        "奇幻": "qihuan",
        "绅士": "shenshi",
        "正能量": "zhengnengliang",
        "宫廷": "gongting",
        "亲情": "qinqing",
        "养成": "yangcheng",
        "剧情": "juqing",
        "轻小说": "qingxiaoshuo",
        "暗黑": "anhei",
        "长条": "changtiao",
        "玄幻": "xuanhuan",
        "霸总": "bazong",
        "欧皇": "ouhuang",
        "生存": "shengcun",
        "异世界": "yishijie",
        "其它": "qita",
        "C99": "C99",
        "节操": "jiecao",
        "AA": "AA",
        "影视化": "yingshihua",
        "欧风": "oufeng",
        "女神": "nvshen",
        "爽感": "shuanggan",
        "转生": "zhuansheng",
        "异形": "yixing",
        "反套路": "fantaolu",
        "双男主": "shuangnanzhu",
        "无敌流": "wudiliu",
        "重生": "zhongsheng",
        "血腥": "xuexing",
        "奇遇": "qiyu",
        "泛爱": "fanai",
        "软萌": "ruanmeng",
        "邪恶": "xiee",
        "资讯": "zixun",
        "女频": "nvpin",
        "现言": "xianyan",
        "诡异": "guiyi"
    }

    // 头像ID映射
    avatarMap = {
        "0": `${this.baseUrl}/next/bookcase/dist/28c0c017f0c3c6d665ee6b9a71ebc461.png`,
        "1": `${this.baseUrl}/next/bookcase/dist/ebd700fe1b9ee6ac7793786b7e6b2910.png`,
        "2": `${this.baseUrl}/next/bookcase/dist/0a2843f0aa4e0c3e62594670d3c48548.png`,
        "3": `${this.baseUrl}/next/bookcase/dist/bec3031d5dad900b868993510ea623c2.png`,
        "4": `${this.baseUrl}/next/bookcase/dist/c6799b805ca268e73f73eb1e6642905b.png`,
        "5": `${this.baseUrl}/next/bookcase/dist/64dbbd1a81e716b6cd0d227a3cf96ce8.png`,
        "6": `${this.baseUrl}/next/bookcase/dist/9ea59ec786a70bb3f13549ab721e7604.png`,
        "7": `${this.baseUrl}/next/bookcase/dist/0c40a05f21b93364457d221f8f09b975.png`,
        "8": `${this.baseUrl}/next/bookcase/dist/28c0c017f0c3c6d665ee6b9a71ebc461.png`,
        "9": `${this.baseUrl}/next/bookcase/dist/fa323f06704f537c396c7fc2269fe31c.png`,
        "10": `${this.baseUrl}/next/bookcase/dist/9a80d1d72cb1e1e6e7e8178524cc29bd.png`,
        "11": `${this.baseUrl}/next/bookcase/dist/845be1af432b6df590aef786ba692739.png`,
        "12": `${this.baseUrl}/next/bookcase/dist/57336e9f3b941f7f501b353e128cd764.png`,
        "13": `${this.baseUrl}/next/bookcase/dist/02d9fe624cbee696e77b5e8a16bb8980.png`,
        "14": `${this.baseUrl}/next/bookcase/dist/e10824d3bf7a1ef4e1996c053420eeea.png`,
        "15": `${this.baseUrl}/next/bookcase/dist/b3ffe4351a7e6f1e5a5e48932eadf17f.png`,
        "16": `${this.baseUrl}/next/bookcase/dist/cea88102f3bc609f9910851ff15a5105.png`
    }

    // 格式化作者信息
    formatAuthor = (authorRaw) => {
        const authorStr = authorRaw?.replace(/[+/?·]/g, ",").replace(/,（/g, "(").replace(/：|:,/g, ":").replace(/（/g, "(").replace(/）/g, ")")
        const authors = authorStr?.split(",").map(a => a.trim()).filter(a => a)
        return authors
    }

    // 格式化更新时间
    formatUpdateTime = (timeRaw) => {
        // 如果是 MM-DD 格式，添加当前年份
        if (/^\d{2}-\d{2}$/.test(timeRaw)) {
            return `${new Date().getFullYear()}-${timeRaw}`
        }

        return timeRaw
    }

    // 从HTML元素解析漫画信息
    parseHtmlComic = (item) => {
        const id = item.querySelector("a").attributes.href.split("/").pop()
        const title = item.querySelector(".manga-title")?.text.trim()
        const cover = item.querySelector("mip-img").attributes.src
        const lastChapter = item.querySelector(".manga-chapter")?.text.replace("更新至：", "").trim()
        const rank = item.querySelector(".rank-number-small")?.text.trim()
        const categoryElems = item.querySelectorAll(".manga-category")
        const tags = categoryElems[0]?.text.split(/[|、]/).map(a => a.trim()).filter(a => a)
        const authorElem = categoryElems[1]?.text.trim()
        const author = this.formatAuthor(authorElem)?.join(" | ")
        const score = categoryElems.slice(2).map(a => a.text.trim()).filter(a => a).join(" | ")

        return {
            id: id,
            title: rank ? `${rank}. ${title}` : title,
            subTitle: author,
            cover: cover,
            tags: tags,
            description: lastChapter || score || author
        }
    }

    // 从JSON数据解析漫画信息
    parseJsonComic = (item) => {
        const author = this.formatAuthor(item.author)?.join(" | ")

        return {
            id: item.manga_code,
            title: item.name,
            subTitle: author,
            cover: item.cover,
            tags: item.genre_ids?.split("、").map(a => a.trim()).filter(a => a),
            description: item.last_chapter || author
        }
    }

    // 解析评论数据
    parseComment = (item) => {
        let content = item.content

        // 如果是回复评论，添加@用户标记
        if (item.reply_to_comment && item.reply_to_comment.user) {
            content = `回复 <b><a>@${item.reply_to_comment.user.username}</a></b>：${content}`
        }

        return {
            userName: item.user.username,
            avatar: this.avatarMap[item.user.cover],
            content: content,
            time: item.reply_to_comment ? item.create_time : `章节：${item.ch_name}\n${item.create_time}`,
            replyCount: item.reply_to_comment ? null : item.sub_comments_count,
            id: item.id
        }
    }

    // 通用评论加载功能
    loadCommentsCommon = async (comicId, epId, page, replyTo, from) => {
        if (replyTo) {
            // 加载楼中楼评论列表
            const api = `${this.baseUrl}/v2.0/apis/comment/subComments?root_id=${replyTo}&pn=${page}&ps=10`
            const res = await Network.get(api)

            if (res.status !== 200) {
                throw `评论接口请求失败: ${res.status}`
            }

            const data = JSON.parse(res.body)
            return {
                comments: data.data.items.map(this.parseComment),
                maxPage: data.data.is_end ? page : null
            }
        } else {
            // 加载主楼评论列表
            const order = this.loadSetting("commentOrder")
            const ch_id = epId ? `&ch_id=${epId}` : ""
            const api = `${this.baseUrl}/v2.0/apis/comment?code=${comicId}${ch_id}&pn=${page}&order=${order}&from=${from}`
            const res = await Network.get(api)

            if (res.status !== 200) {
                throw `评论接口请求失败: ${res.status}`
            }

            const data = JSON.parse(res.body)
            return {
                comments: data.data.items.map(this.parseComment),
                maxPage: data.data.isEnd ? page : null
            }
        }
    }

    // 带缓存的章节列表加载功能
    loadChaptersWithCache = async (comicId) => {
        // 获取单页章节数据
        const fetchData = async (page) => {
            const api = `${this.baseUrl}/v2.0/apis/manga/chapterByPage?code=${comicId}&page=${page}&lang=cn&order=asc`
            const res = await Network.get(api)

            if (res.status !== 200) {
                throw `第${page}页章节接口请求失败: ${res.status}`
            }

            return JSON.parse(res.body).data
        }

        // 获取第一页数据，读取总章节数
        const firstData = await fetchData(1)
        const total = firstData.total

        // 尝试读取缓存
        const cacheKey = `chapters_${comicId}`
        const cacheData = this.loadData(cacheKey)

        // 缓存有效，直接使用缓存
        if (cacheData && cacheData.total === total) {
            return cacheData.chapters
        }

        // 计算总页数
        const firstItems = firstData.items
        const pageSize = firstItems.length
        const totalPage = Math.ceil(total / pageSize)

        let cachePage = 1
        let chapters = {}

        // 判断是否使用缓存进行增量更新
        if (cacheData && cacheData.total > pageSize && cacheData.total < total) {
            cachePage = Math.floor(cacheData.total / pageSize)
            chapters = { ...cacheData.chapters }
        } else {
            for (const item of firstItems) {
                chapters[item.id] = item.chapterName
            }
        }

        const addPage = totalPage - cachePage
        if (addPage > 0) {
            // 并行拉取所有新增数据
            const pages = Array.from({ length: addPage }, (_, i) => cachePage + i + 1)
            const addData = await Promise.all(
                pages.map(page => fetchData(page))
            )

            // 合并新增章节数据
            for (const data of addData) {
                for (const item of data.items) {
                    chapters[item.id] = item.chapterName
                }
            }
        }

        // 更新缓存
        this.saveCache(cacheKey, {
            time: Date.now(),
            total: Object.keys(chapters).length,
            chapters: chapters
        })

        return chapters
    }

    // 保存缓存数据，同时管理缓存键列表
    saveCache = (key, data) => {
        this.saveData(key, data)
        const keys = this.loadData("cache_keys") || []

        if (!keys.includes(key)) {
            keys.push(key)
            this.saveData("cache_keys", keys)
        }
    }

    // 清理过期缓存
    cleanCache = (cacheTTL) => {
        const allKeys = this.loadData("cache_keys") || []
        const validKeys = []

        for (const key of allKeys) {
            if (Date.now() - this.loadData(key).time < cacheTTL) {
                validKeys.push(key)
            } else {
                this.deleteData(key)
            }
        }

        this.saveData("cache_keys", validKeys)
    }

    // 初始化函数：启动时清理过期缓存
    init() {
        this.cleanCache(this.loadSetting("cacheTTL"))
    }

    // 发现页配置
    explore = [{
        title: "嗨皮漫画",
        type: "singlePageWithMultiPart",
        load: async () => {
            const res = await Network.get(this.baseUrl)

            if (res.status !== 200) {
                throw `主页请求失败: ${res.status}`
            }

            const doc = new HtmlDocument(res.body)
            const parts = doc.querySelectorAll(".manga-area")
            const result = {}

            for (const part of parts) {
                const title = part.querySelector("h3").text.trim()
                const comics = part.querySelectorAll(".manga-cover").map(this.parseHtmlComic)

                if (comics.length > 0) {
                    result[title] = comics
                }
            }

            doc.dispose()
            return result
        }
    }]

    // 分类页配置
    category = {
        title: "嗨皮漫画",
        parts: [{
            name: "最近更新",
            type: "fixed",
            categories: Object.keys(this.categoryParamMap),
            categoryParams: Object.values(this.categoryParamMap),
            itemType: "category"
        }],

        // 启用排行榜
        enableRankingPage: true
    }

    // 分类漫画加载功能配置
    categoryComics = {
        // 加载分类漫画
        load: async (category, param, options, page) => {
            const api = `${this.baseUrl}/apis/c/index?genre=${param}&area=${options[0]}&audience=${options[1]}&series_status=${options[2]}&pn=${page}`
            const res = await Network.get(api, {
                "Referer": `${this.baseUrl}/latest`
            })

            if (res.status !== 200) {
                throw `分类接口请求失败: ${res.status}`
            }

            const data = JSON.parse(res.body)
            return {
                comics: data.data.items.map(this.parseJsonComic),
                maxPage: data.data.isEnd ? page : null
            }
        },

        // 分类筛选选项
        optionList: [{
            label: "地区",
            options: [
                "-全部",
                "china-内地",
                "japan-日本",
                "hongkong-港台",
                "europe-欧美",
                "korea-韩国",
                "other-其他"
            ]
        }, {
            label: "受众",
            options: [
                "-全部",
                "shaonian-少年",
                "shaonv-少女",
                "qingnian-青年",
                "BL-BL",
                "GL-GL"
            ]
        }, {
            label: "状态",
            options: [
                "-全部",
                "0-连载中",
                "1-完结"
            ]
        }],

        // 排行榜页面配置
        ranking: {
            // 排行榜选项
            options: [
                "day-日阅读",
                "dayBookcasesOne-日收藏",
                "week-周阅读",
                "weekBookcase-周收藏",
                "month-月阅读",
                "monthBookcases-月收藏",
                "voteRank-总评分",
                "voteNumMonthRank-月投票"
            ],

            // 加载排行榜漫画
            load: async (option, page) => {
                const url = `${this.baseUrl}/rank/${option}`
                const res = await Network.get(url)

                if (res.status !== 200) {
                    throw `排行榜页面请求失败: ${res.status}`
                }

                const doc = new HtmlDocument(res.body)
                const comics = doc.querySelectorAll(".manga-rank").map(this.parseHtmlComic)
                doc.dispose()

                return {
                    comics: comics,
                    maxPage: 1
                }
            }
        }
    }

    // 搜索功能配置
    search = {
        // 加载搜索漫画
        load: async (keyword, options, page) => {
            const api = `${this.baseUrl}/v2.0/apis/manga/ssearch`
            const res = await Network.post(api, {
                "Referer": `${this.baseUrl}/sssearch`,
                "Content-Type": "application/x-www-form-urlencoded"
            }, `searchkey=${encodeURIComponent(keyword)}&v=v2.13`)

            if (res.status !== 200) {
                throw `搜索接口请求失败: ${res.status}`
            }

            const data = JSON.parse(res.body)
            return {
                comics: data.data.items.map(this.parseJsonComic),
                maxPage: 1
            }
        }
    }

    // 漫画详情页配置
    comic = {
        // 加载漫画详细信息
        loadInfo: async (id) => {
            const url = `${this.baseUrl}/manga/${id}`
            const res = await Network.get(url)

            if (res.status !== 200) {
                throw `漫画详情页请求失败: ${res.status}`
            }

            const doc = new HtmlDocument(res.body)

            // 从HTML提取JSON数据
            const jsonInHtml = res.body.match(/<mip-data>\s*<script type="application\/json">\s*([\s\S]*?)<\/script>\s*<\/mip-data>/i)?.[1]
            const comicData = JSON.parse(jsonInHtml)

            // 从HTML解析信息
            const title = doc.querySelector(".mg-title")?.text.trim()
            const subTitle = doc.querySelector(".mg-sub-title")?.text.replace(/,/g, "／").trim()
            const cover = doc.querySelector("mip-img").attributes.src
            const authorRaw = doc.querySelectorAll(".mg-sub-title a").map(a => a.text.trim()).join(",")
            const authors = this.formatAuthor(authorRaw)
            const author = authors.join(" | ")
            const genres = doc.querySelectorAll(".mg-cate a").map(a => a.text.trim()).filter(a => a)
            const descRaw = doc.querySelector("mip-showmore")?.text.trim()
            const description = subTitle ? [descRaw, `别名：${subTitle}`].filter(a => a).join("\n\n") : descRaw
            const updateTimeRaw = doc.querySelector(".update-time .time")?.text.trim()
            const updateTime = this.formatUpdateTime(updateTimeRaw)
            const recommend = doc.querySelectorAll(".manga-cover").map(this.parseHtmlComic)

            // 从内嵌JSON解析信息
            const stars = parseFloat(comicData.score) || null
            const status = comicData.serie_status ? "完结" : "连载中"

            // 获取章节数据
            const chapters = await this.loadChaptersWithCache(id)

            doc.dispose()

            return new ComicDetails({
                title: title,
                subTitle: author,
                cover: cover,
                description: description,
                tags: {
                    "作者": authors,
                    "题材": genres,
                    "状态": [status]
                },
                chapters: chapters,
                recommend: recommend,
                updateTime: updateTime,
                url: url,
                stars: stars
            })
        },

        // 加载章节图片
        loadEp: async (comicId, epId) => {
            const api = `${this.baseUrl}/v2.0/apis/manga/reading?code=${comicId}&cid=${epId}&v=v3.1919111`
            const res = await Network.get(api, {
                "Referer": this.baseUrl,
                "X-Requested-With": "XMLHttpRequest"
            })

            if (res.status !== 200) {
                throw `章节图片接口请求失败: ${res.status}`
            }

            const data = JSON.parse(res.body)

            // 去除末尾来自下一章的图片，并根据设置决定是否加载原图
            const original = this.loadSetting("originalImage")
            const images = data.data.scans.filter(item => item.n === 0).map(item => original ? item.url.replace(/\?.*$/, "") : item.url)

            if (images.length === 0) {
                throw "本章未找到任何图片，请确认网页来源是否正常"
            }

            return {
                images: images
            }
        },

        // 加载漫画评论
        loadComments: async (comicId, subId, page, replyTo) => {
            return await this.loadCommentsCommon(comicId, null, page, replyTo, "detail")
        },

        // 加载章节评论
        loadChapterComments: async (comicId, epId, page, replyTo) => {
            return await this.loadCommentsCommon(comicId, epId, page, replyTo, "read")
        },

        // 标签点击事件：作者跳转搜索，题材跳转分类
        onClickTag: (namespace, tag) => {
            if (namespace === "作者") {
                return {
                    page: "search",
                    attributes: {
                        keyword: tag
                    }
                }
            } else if (namespace === "题材") {
                return {
                    page: "category",
                    attributes: {
                        category: tag,
                        param: this.categoryParamMap[tag]
                    }
                }
            }
        },

        // 禁用标签翻译
        enableTagsTranslate: false
    }

    // 设置功能配置
    settings = {
        // 显示原图开关
        originalImage: {
            title: "阅读显示原图",
            type: "switch",
            default: false
        },

        // 评论排序选项
        commentOrder: {
            title: "评论排序方式",
            type: "select",
            options: [
                { value: "hot", text: "最热" },
                { value: "time", text: "最新" }
            ],
            default: "hot"
        },

        // 缓存有效时长选项
        cacheTTL: {
            title: "缓存有效时长",
            type: "select",
            options: [
                { value: 0, text: "当次" },
                { value: 604800000, text: "一周" },
                { value: 2592000000, text: "一月" },
                { value: 7776000000, text: "三月" },
                { value: 15552000000, text: "半年" },
                { value: 31104000000, text: "一年" }
            ],
            default: 2592000000
        },

        // 清除缓存按钮
        wipeCache: {
            title: "清除全部缓存",
            type: "callback",
            buttonText: "清除",
            callback: () => {
                this.cleanCache(0)
                this.deleteData("cache_keys")
                UI.showMessage("已清除全部缓存")
            }
        }
    }
}

export default __idj_wrapSource(new Happy());
