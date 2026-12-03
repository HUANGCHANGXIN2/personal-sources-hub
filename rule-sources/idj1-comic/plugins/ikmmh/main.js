
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = true;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://ikmmh.com";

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


// === Original Venera Source: ikmmh.js ===
/** @type {import('./_venera_.js')} */

function getValidatorCookie(htmlString) {
  const cookieRegex = /document\.cookie\s*=\s*(["'])([\s\S]*?)\1/;
  const match = htmlString.match(cookieRegex);

  if (!match) {
    return null;
  }

  const cookieSetting = match[2]
    .replace(/\\x([0-9a-f]{2})/gi, (_, value) =>
      String.fromCharCode(parseInt(value, 16))
    )
    .replace(/\\u([0-9a-f]{4})/gi, (_, value) =>
      String.fromCharCode(parseInt(value, 16))
    )
    .replace(/\\([\\"'])/g, "$1");
  const cookies = cookieSetting.split(';');
  if (cookies.length === 0) {
    return null
  }
  const nameValuePart = cookies[0].trim();
  const equalsIndex = nameValuePart.indexOf('=');
  if (equalsIndex <= 0) {
    return null;
  }

  const name = nameValuePart.substring(0, equalsIndex);
  const value = nameValuePart.substring(equalsIndex + 1);

  const domain = Ikm.baseUrl.replace(/^https?:\/\//i, "").split("/")[0];
  return new Cookie({ name, value, domain })
}

async function validatorGet(url, headers) {
  let res = await Network.get(url, headers);
  assertSiteAccessible(res, url);
  for (let retry = 0; retry < 2 && needPassValidator(res.body); retry++) {
    res = await Network.get(url, headers);
    assertSiteAccessible(res, url);
  }
  return res;
}

async function validatorPost(url, headers, body) {
  let res = await Network.post(url, headers, body);
  assertSiteAccessible(res, url);
  for (let retry = 0; retry < 2 && needPassValidator(res.body); retry++) {
    res = await Network.post(url, headers, body);
    assertSiteAccessible(res, url);
  }
  return res;
}

function assertSiteAccessible(res, url) {
  const body = String(res.body || "");
  if (
    Number(res.status) === 403 &&
    /the\s+region\s+has\s+been\s+denied/i.test(body)
  ) {
    throw new Error(
      `爱看漫拒绝了当前地区的访问（403）。请在漫画源设置中填写本机可直接访问的官方域名；Cookie 或 User-Agent 无法解除地区封锁。地址：${url}`
    );
  }
  if (Number(res.status) === 403) {
    throw new Error(`爱看漫反爬校验未通过（403）：${url}`);
  }
  if (res.status && (Number(res.status) < 200 || Number(res.status) >= 400)) {
    throw new Error(`爱看漫请求失败（HTTP ${res.status}）：${url}`);
  }
}

function absoluteUrl(url, baseUrl = Ikm.baseUrl) {
  if (!url) return "";
  let value = String(url)
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/&amp;/gi, "&")
    .replace(/&#x2f;|&#47;/gi, "/")
    .replace(/\\u002f|\\x2f/gi, "/")
    .replace(/\\\//g, "/");
  if (!value || value.startsWith("data:") || value.startsWith("blob:")) {
    return "";
  }
  if (value.startsWith("//")) return `https:${value}`;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return `${Ikm.baseUrl}${value}`;
  const base = String(baseUrl || Ikm.baseUrl).split("#")[0].split("?")[0];
  const originMatch = base.match(/^https?:\/\/[^/]+/i);
  const origin = originMatch ? originMatch[0] : Ikm.baseUrl;
  const basePath = base.substring(origin.length, base.lastIndexOf("/") + 1);
  const resolved = [];
  `${basePath}${value}`.split("/").forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  });
  return `${origin}/${resolved.join("/")}`;
}

function parseJsonResponse(res, label) {
  try {
    return JSON.parse(res.body);
  } catch (_) {
    const preview = String(res.body || "").trim().slice(0, 80);
    throw new Error(`${label}返回的不是 JSON：${preview || "空响应"}`);
  }
}

function decodeImageUrl(value) {
  if (!value) return "";
  let url = String(value)
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\x([0-9a-f]{2})/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\\//g, "/");
  if (/%[0-9a-f]{2}/i.test(url)) {
    try {
      url = decodeURIComponent(url);
    } catch (_) {}
  }
  return url;
}

function isBlockedImage(url) {
  if (!url) return true;
  const lower = decodeImageUrl(url).toLowerCase();
  if (!/\.(?:jpe?g|png|webp|gif)(?:[?#].*)?$/i.test(lower)) return true;
  if (/\/cover\/|\/bl\.gif(?:[?#].*)?$/.test(lower)) return true;
  return /(?:^|[._/-])(logo|loading|load|lazy|placeholder|placehold|blank|black|transparent|spacer|pixel|1x1|default|noimage|nopic|notfound|404|error|avatar|icon|banner|ad|qrcode)(?:[._/-]|$)/i.test(lower);
}

function addImageUrl(images, rawUrl, baseUrl) {
  if (String(rawUrl || "").startsWith(CANDIDATE_URL_PREFIX)) {
    if (!images.includes(rawUrl)) images.push(rawUrl);
    return;
  }
  const imageUrl = absoluteUrl(decodeImageUrl(rawUrl), baseUrl);
  if (!isBlockedImage(imageUrl) && !images.includes(imageUrl)) {
    images.push(imageUrl);
  }
}

function addImageFromSrcset(images, rawSrcset, baseUrl) {
  String(rawSrcset || "")
    .split(",")
    .map((item) => item.trim().split(/\s+/)[0])
    .forEach((url) => addImageUrl(images, url, baseUrl));
}

function collectImagesFromElements(document, baseUrl, strictOnly = true) {
  const strictSelectors = [
    ".reader-pic-slot img",
    ".reader-pic-list img",
    ".reader-pic img",
    ".reader-main img",
    ".reader-content img",
    ".chapter-content img",
    ".chapter__content img",
    ".chapter-reader img",
    ".comic-reader img",
    ".comicpage img",
    ".comic-page img",
    ".read-content img",
    ".reader img",
    ".manga-reader img",
    ".mh-content img",
    ".article-content img",
    "#chapter-content img",
    "#readerarea img",
    "#readerArea img",
    "#manga img",
    "div.chapter img",
    "article.chapter img",
    "article img",
  ];
  const fallbackSelectors = [
    "img.lazy",
    "img",
    "amp-img",
    "[data-src]",
    "[data-original]",
  ];
  const selectors = strictOnly
    ? strictSelectors
    : strictSelectors.concat(fallbackSelectors);
  const attrs = [
    "data-original",
    "data-url",
    "data-lazy-src",
    "data-echo",
    "data-cfsrc",
    "data-src",
    "src",
  ];
  const images = [];
  const seenElements = [];
  selectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((e) => {
      if (seenElements.includes(e)) return;
      seenElements.push(e);
      const nodeAttrs = e.attributes || {};
      attrs.forEach((attr) => addImageUrl(images, nodeAttrs[attr], baseUrl));
      addImageFromSrcset(images, nodeAttrs["data-srcset"], baseUrl);
      addImageFromSrcset(images, nodeAttrs["srcset"], baseUrl);
    });
  });
  return images;
}

function collectImagesFromScripts(html, baseUrl) {
  const images = [];
  const text = decodeImageUrl(html);
  const readerBlockPattern =
    /(?:chapter|reader|read|pages?|pics?|images?|imgs?|manga|comic)[\w$-]{0,40}\s*[:=]\s*(\[[\s\S]{0,20000}?\])/gi;
  let blockMatch;
  while ((blockMatch = readerBlockPattern.exec(text)) !== null) {
    const block = blockMatch[1];
    const imagePattern =
      /(?:https?:)?\/{2}[^"'\s<>,\]]+?\.(?:jpe?g|png|webp|gif)(?:\?[^"'\s<>,\]]*)?|\/[^"'\s<>,\]]+?\.(?:jpe?g|png|webp|gif)(?:\?[^"'\s<>,\]]*)?/gi;
    (block.match(imagePattern) || []).forEach((url) =>
      addImageUrl(images, url, baseUrl)
    );
  }

  const quotedPattern =
    /(?:chapter|reader|read|pages?|pics?|images?|imgs?|manga|comic)[\w$-]{0,40}\s*[:=]\s*["']((?:\\.|[^"'\\])*?\.(?:jpe?g|png|webp|gif)(?:\?[^"'\\]*)?)["']/gi;
  let match;
  while ((match = quotedPattern.exec(text)) !== null) {
    addImageUrl(images, match[1], baseUrl);
  }
  return images;
}

function collectImagesFromText(text, baseUrl) {
  const images = [];
  const decoded = decodeImageUrl(text);
  const lineImagePattern =
    /(?:https?:)?\/{2}[^\r\n"'<>,\]]+?\.(?:jpe?g|png|webp|gif)(?:\?[^"'<>,\]\s]*)?/gi;
  (decoded.match(lineImagePattern) || []).forEach((url) =>
    addImageUrl(images, url, baseUrl)
  );

  const textWithoutAbsoluteUrls = decoded.replace(lineImagePattern, " ");
  const imagePattern =
    /\/[^/"'\s<>,\]][^"'\s<>,\]]*?\.(?:jpe?g|png|webp|gif)(?:\?[^"'\s<>,\]]*)?/gi;
  (textWithoutAbsoluteUrls.match(imagePattern) || []).forEach((url) =>
    addImageUrl(images, url, baseUrl)
  );
  return images;
}

function collectImagesFromAny(value, baseUrl) {
  const images = [];
  const visit = (item) => {
    if (item == null) return;
    if (typeof item === "string") {
      collectImagesFromText(item, baseUrl).forEach((url) =>
        addImageUrl(images, url, baseUrl)
      );
      return;
    }
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (typeof item === "object") {
      Object.keys(item).forEach((key) => visit(item[key]));
    }
  };
  visit(value);
  return images;
}

function extractReadConfig(html) {
  const match = String(html || "").match(/\bread\s*=\s*\{([\s\S]*?)\}\s*;?/);
  if (!match) return null;
  const config = {};
  const body = match[1];
  const itemPattern =
    /([a-zA-Z_$][\w$]*)\s*:\s*'([^']*)'|([a-zA-Z_$][\w$]*)\s*:\s*([0-9.]+)/g;
  let item;
  while ((item = itemPattern.exec(body)) !== null) {
    const key = item[1] || item[3];
    const value = item[2] != null ? item[2] : item[4];
    config[key] = value;
  }
  return config.aid && (config.apiCid || config.cid)
    ? config
    : null;
}

function readConfigFromChapterUrl(epId) {
  const match = String(epId || "").match(/\/chapter\/(\d+)\/(\d+)(?:\.html)?/i);
  if (!match) return null;
  return {
    aid: match[1],
    cid: match[2],
    apiCid: match[2],
  };
}

function readConfigFromIds(comicId, epId) {
  const fromChapterUrl = readConfigFromChapterUrl(epId);
  if (fromChapterUrl) return fromChapterUrl;

  const comicMatch = String(comicId || "").match(/\/book\/(\d+)\/?|(?:^|[^\d])(\d+)(?:[^\d]|$)/i);
  const epMatch = String(epId || "").match(/(\d+)/);
  const aid = comicMatch ? (comicMatch[1] || comicMatch[2]) : "";
  const cid = epMatch ? epMatch[1] : "";
  return aid && cid
    ? {
        aid,
        cid,
        apiCid: cid,
      }
    : null;
}

function parseReadApiImages(res, epId) {
  const body = String(res.body || "");
  let images = [];
  try {
    const data = JSON.parse(body);
    images = collectImagesFromAny(data, epId);
  } catch (_) {
    images = collectImagesFromText(body, epId);
  }
  return images.filter((url, index, list) => url && list.indexOf(url) === index);
}

function shouldUseReadPicsApi(config) {
  if (!config || !config.cover || !(config.cid || config.apiCid) || !config.aid) {
    return false;
  }
  const cover = String(config.cover || "");
  const isDm5Cover = /\/\d+\/(\d+)\/\1_b\.(?:jpe?g|png|webp)(?:[?#].*)?$/i.test(cover);
  const isOhmanhuaCover = /\/cover\/co\d+\.[a-z0-9]+(?:[?#].*)?$/i.test(cover);
  return !isDm5Cover && !isOhmanhuaCover;
}

function parseReadPicsImages(res, epId) {
  try {
    const data = JSON.parse(String(res.body || "{}"));
    const pics = data && data.data && Array.isArray(data.data.pic)
      ? data.data.pic
      : [];
    const images = [];
    pics.forEach((item) => {
      const pic = item && (item.pic || item.url || item.src);
      if (pic) addImageUrl(images, pic, epId);
    });
    return {
      images,
      total: parseInt(data && data.data && data.data.total, 10) || 0,
      limit: parseInt(data && data.data && data.data.limit, 10) || pics.length || 0,
      ok: parseInt(data && data.code, 10) === 1,
    };
  } catch (_) {
    return { images: [], total: 0, limit: 0, ok: false };
  }
}

async function fetchReadPicsImages(config, epId) {
  if (!shouldUseReadPicsApi(config)) return [];
  const chapterId = config.apiCid || config.cid;
  const expected = parseInt(config.picCount || config.pageCount || config.count || 0, 10) || 0;
  const images = [];
  const limit = 10;
  let offset = 0;
  let total = expected;
  for (let guard = 0; guard < 80; guard++) {
    if (total > 0 && offset >= total) break;
    if (expected > 0 && offset >= expected) break;
    const res = await validatorPost(
      `${Ikm.baseUrl}/api/comic/read/pics`,
      {
        ...Ikm.jsonHead,
        "referer": epId,
      },
      `id=${encodeURIComponent(chapterId)}&aid=${encodeURIComponent(config.aid)}&offset=${offset}&limit=${limit}`
    );
    const parsed = parseReadPicsImages(res, epId);
    if (!parsed.ok || parsed.images.length === 0) break;
    parsed.images.forEach((url) => addImageUrl(images, url, epId));
    if (parsed.total > 0) total = parsed.total;
    offset += parsed.images.length;
    if (parsed.images.length < (parsed.limit || limit)) break;
  }
  return images;
}

const CANDIDATE_URL_PREFIX = "ikmmh-candidates:";

function makeCandidateImageUrl(candidates) {
  const urls = candidates.filter((url, index, list) => url && list.indexOf(url) === index);
  if (urls.length <= 1) return urls[0] || "";
  return `${CANDIDATE_URL_PREFIX}${encodeURIComponent(JSON.stringify(urls))}`;
}

function parseCandidateImageUrl(url) {
  const value = String(url || "");
  if (!value.startsWith(CANDIDATE_URL_PREFIX)) {
    return [url];
  }
  try {
    const parsed = JSON.parse(decodeURIComponent(value.slice(CANDIDATE_URL_PREFIX.length)));
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [url];
  } catch (_) {
    return [url];
  }
}

function canBuildImagesFromReadConfig(config) {
  return !!(
    config &&
    config.cover &&
    config.articlename &&
    config.chaptername &&
    config.picCount &&
    config.order
  );
}

function findChapterNameInChapterList(value, cid) {
  const target = String(cid || "");
  let found = "";
  const visit = (item) => {
    if (found || item == null) return;
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (typeof item === "object") {
      const id = String(item.id || "");
      const url = String(item.url || "");
      if (
        target &&
        (id === target || url.indexOf(`/${target}.html`) >= 0)
      ) {
        found = String(item.name || item.cname || "").trim();
        return;
      }
      Object.keys(item).forEach((key) => visit(item[key]));
    }
  };
  visit(value);
  return found;
}

async function fetchCanonicalChapterName(config, epId) {
  if (!config || !config.aid || !(config.cid || config.apiCid)) return "";
  try {
    const referer = config.url
      ? absoluteUrl(config.url, epId)
      : `${Ikm.baseUrl}/book/${config.aid}/`;
    const res = await validatorGet(
      `${Ikm.baseUrl}/api/comic/zyz/chapterlink?id=${encodeURIComponent(config.aid)}`,
      {
        ...Ikm.jsonHead,
        "referer": referer,
      }
    );
    return findChapterNameInChapterList(
      JSON.parse(String(res.body || "{}")),
      config.cid || config.apiCid
    );
  } catch (_) {
    return "";
  }
}

function buildImagesFromReadConfig(config) {
  if (!config || !config.cover) {
    return [];
  }
  const count = parseInt(config.picCount || config.pageCount || config.count || 80, 10);
  const orderNo = parseInt(config.order, 10);
  if (!Number.isFinite(count) || count <= 0) {
    return [];
  }
  const cover = absoluteUrl(config.cover);

  const dm5CoverMatch = cover.match(/^(https?:\/\/[^/]+\/\d+\/(\d+)\/)\2_b\.(?:jpe?g|png|webp)(?:[?#].*)?$/i);
  if (dm5CoverMatch && (config.cid || config.apiCid)) {
    const root = `${dm5CoverMatch[1]}${config.cid || config.apiCid}`;
    const urls = [];
    for (let i = 1; i <= count; i++) {
      urls.push(`${root}/${i}.jpg`);
    }
    return urls;
  }

  if (!config.articlename || !config.chaptername || !Number.isFinite(orderNo) || orderNo <= 0) {
    const genericCoverMatch = cover.match(/^(https?:\/\/.+\/)[^/]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i);
    if (genericCoverMatch && (config.cid || config.apiCid)) {
      const baseRoot = genericCoverMatch[1].replace(/\/+$/, "");
      const cid = config.cid || config.apiCid;
      const chapterName = String(config.chaptername || "").trim();
      const orderDir = Number.isFinite(orderNo)
        ? `${String(orderNo).padStart(4, "0")} ${chapterName}`.trim()
        : "";
      const urls = [];
      for (let i = 1; i <= count; i++) {
        const page3 = String(i).padStart(3, "0");
        urls.push(makeCandidateImageUrl([
          chapterName ? `${baseRoot}/${chapterName}/${page3}.jpg` : "",
          chapterName ? `${baseRoot}/${chapterName}/${i}.jpg` : "",
          orderDir ? `${baseRoot}/${orderDir}/${page3}.jpg` : "",
          orderDir ? `${baseRoot}/${orderDir}/${i}.jpg` : "",
          `${baseRoot}/${cid}/${page3}.jpg`,
          `${baseRoot}/${cid}/${i}.jpg`,
          `${baseRoot}/${page3}.jpg`,
          `${baseRoot}/${i}.jpg`,
        ]));
      }
      return urls;
    }
    return [];
  }
  const coverMatch = cover.match(/\/cover\/co(\d+)\.[a-z0-9]+(?:[?#].*)?$/i);
  if (!coverMatch) {
    const genericCoverMatch = cover.match(/^(https?:\/\/.+\/)[^/]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i);
    if (genericCoverMatch && (config.cid || config.apiCid)) {
      const baseRoot = genericCoverMatch[1].replace(/\/+$/, "");
      const cid = config.cid || config.apiCid;
      const chapterName = String(config.chaptername || "").trim();
      const orderDir = Number.isFinite(orderNo)
        ? `${String(orderNo).padStart(4, "0")} ${chapterName}`.trim()
        : "";
      const urls = [];
      for (let i = 1; i <= count; i++) {
        const page3 = String(i).padStart(3, "0");
        urls.push(makeCandidateImageUrl([
          chapterName ? `${baseRoot}/${chapterName}/${page3}.jpg` : "",
          chapterName ? `${baseRoot}/${chapterName}/${i}.jpg` : "",
          orderDir ? `${baseRoot}/${orderDir}/${page3}.jpg` : "",
          orderDir ? `${baseRoot}/${orderDir}/${i}.jpg` : "",
          `${baseRoot}/${cid}/${page3}.jpg`,
          `${baseRoot}/${cid}/${i}.jpg`,
          `${baseRoot}/${page3}.jpg`,
          `${baseRoot}/${i}.jpg`,
        ]));
      }
      return urls;
    }
    return [];
  }
  const comicCode = coverMatch[1];
  const root = cover.slice(0, coverMatch.index);
  const chapterDir = `${String(orderNo).padStart(4, "0")} ${config.chaptername}`;
  const bookDir = `${comicCode} ${config.articlename}`;
  const urls = [];
  for (let i = 1; i <= count; i++) {
    urls.push(
      `${root}/${bookDir}/${chapterDir}/${comicCode}-${orderNo}-${String(i).padStart(3, "0")}.jpg`
    );
  }
  return urls;
}

function alternateReaderImageUrl(url) {
  const decoded = decodeImageUrl(url);
  const paddedPageMatch = decoded.match(/^(https?:\/\/.+\/)0*(\d+)\.(jpe?g|png|webp)([?#].*)?$/i);
  if (paddedPageMatch && paddedPageMatch[2].length < decoded.split("/").pop().split(".")[0].length) {
    return `${paddedPageMatch[1]}${paddedPageMatch[2]}.${paddedPageMatch[3]}${paddedPageMatch[4] || ""}`;
  }
  const dm5Match = decoded.match(/^(https?:\/\/[^/]+\/\d+\/\d+)\/\d+\/(\d+\.(?:jpe?g|png|webp)(?:[?#].*)?)$/i);
  if (dm5Match) {
    return `${dm5Match[1]}/${dm5Match[2]}`;
  }
  const segments = decoded.split("/");
  if (segments.length < 2) return "";
  const chapterIndex = segments.length - 2;
  const chapterDir = segments[chapterIndex];
  let altChapterDir = "";
  let match = chapterDir.match(/^(\d{4}\s+第\d+话)\s+(.+)$/);
  if (match) {
    altChapterDir = `${match[1]}${match[2]}`;
  } else {
    match = chapterDir.match(/^(\d{4}\s+第\d+话)(\S.+)$/);
    if (match) {
      altChapterDir = `${match[1]} ${match[2]}`;
    }
  }
  if (!altChapterDir || altChapterDir === chapterDir) return "";
  segments[chapterIndex] = altChapterDir;
  return segments.join("/");
}

function extractScriptText(document, html) {
  const chunks = document
    .querySelectorAll("script")
    .map((e) => e.text || "")
    .filter((text) => text.trim());
  const scriptPattern = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptPattern.exec(String(html || ""))) !== null) {
    if (match[1].trim()) chunks.push(match[1]);
  }
  return chunks.join("\n");
}

function isNonReaderImage(url, html) {
  const normalizedUrl = decodeImageUrl(url);
  const haystack = decodeImageUrl(html || "");
  const variants = [
    normalizedUrl,
    normalizedUrl.replace(/^https?:/, ""),
    normalizedUrl.replace(Ikm.baseUrl, ""),
  ].filter((value, index, list) => value && list.indexOf(value) === index);

  return variants.some((variant) => {
    const index = haystack.indexOf(variant);
    if (index < 0) return false;
    const before = haystack.slice(0, index).toLowerCase();
    const inScript = before.lastIndexOf("<script") > before.lastIndexOf("</script>");
    if (inScript) {
      const prefix = haystack.slice(Math.max(0, index - 100), index).toLowerCase();
      return /(?:cover|bookhero|recommend|thumb|thumbnail|avatar|banner|qrcode)[\w-]{0,40}\s*[:=]\s*["'\[]?\s*$/.test(prefix);
    }
    const radius = inScript ? 100 : 260;
    const start = Math.max(0, index - radius);
    const end = Math.min(haystack.length, index + variant.length + radius);
    const context = haystack.slice(start, end).toLowerCase();
    return /og:image|twitter:image|cover|book-hero|module-guess|recommend|thumb|thumbnail|avatar|banner|qrcode/.test(context);
  });
}

function filterReaderImages(images, html) {
  return images.filter((url) => !isNonReaderImage(url, html));
}

function looksLikeReaderSet(images, source) {
  if (images.length >= 4) return true;
  return false;
}

function countLockedReaderPlaceholders(html) {
  const text = String(html || "");
  const matches = text.match(/(?:src|data-src)\s*=\s*["'][^"']*\/static\/msnot_vip\.png["']/gi);
  return matches ? matches.length : 0;
}

function encodeImageRequestUrl(url) {
  try {
    return encodeURI(url);
  } catch (_) {
    return url;
  }
}

function buildImageLoadConfig(candidates, index, comicId, epId) {
  const currentUrl = absoluteUrl(candidates[index] || candidates[0], epId);
  const imageUrl = encodeImageRequestUrl(currentUrl);
  const chapterReferer = epId || comicId || `${Ikm.baseUrl}/`;
  const imageHost = imageUrl.match(/^https?:\/\/([^/]+)/i)?.[1] || "";
  const siteHost = Ikm.baseUrl.match(/^https?:\/\/([^/]+)/i)?.[1] || "";
  const nextCandidate = candidates[index + 1] || alternateReaderImageUrl(currentUrl);
  const nextCandidates = candidates
    .concat(nextCandidate || "")
    .filter((url, pos, list) => url && list.indexOf(url) === pos);
  const config = {
    url: imageUrl,
    method: "GET",
    headers: {
      ...Ikm.imageHeaders,
      "Referer": index === 0 ? chapterReferer : `${Ikm.baseUrl}/`,
      "Sec-Fetch-Site": imageHost === siteHost ? "same-origin" : "cross-site",
    },
  };
  if (nextCandidates[index + 1] && nextCandidates[index + 1] !== currentUrl) {
    config.onLoadFailed = () =>
      buildImageLoadConfig(
        nextCandidates,
        index + 1,
        comicId,
        epId
      );
  } else if (index === 0) {
    config.onLoadFailed = () => ({
      url: imageUrl,
      method: "GET",
      headers: {
        ...Ikm.imageHeaders,
        "Referer": `${Ikm.baseUrl}/`,
        "Sec-Fetch-Site": imageHost === siteHost ? "same-origin" : "cross-site",
      },
    });
  }
  return config;
}

function needPassValidator(htmlString) {
  var cookie = getValidatorCookie(htmlString)
  if (cookie != null) {
    Network.setCookies(Ikm.baseUrl, [cookie])
    return true
  }
  return false
}

class Ikm extends ComicSource {
  // 基础配置
  name = "爱看漫";
  key = "ikmmh";
  version = "1.0.6";
  minAppVersion = "1.0.0";
  url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/ikmmh.js";
  // 常量定义
  static baseUrl = "https://www.ikmmh.com";
  static Mobile_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
  static webHeaders = {
    "User-Agent": Ikm.Mobile_UA,
    "Accept":
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
  };
  static imageHeaders = {
    "User-Agent": Ikm.Mobile_UA,
    "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
    "Sec-Fetch-Dest": "image",
    "Sec-Fetch-Mode": "no-cors",
  };
  static jsonHead = {
    "User-Agent": Ikm.Mobile_UA,
    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
    "Accept": "application/json, text/javascript, */*; q=0.01",
    "Accept-Encoding": "gzip",
    "X-Requested-With": "XMLHttpRequest",
  };
  settings = {
    base_url: {
      title: "站点地址（必须能在本机浏览器直接访问）",
      type: "input",
      validator: "^https?://[^/]+/?$",
      default: "https://www.ikmmh.com",
    },
  };
  init() {
    let baseUrl = this.loadSetting("base_url") || this.settings.base_url.default;
    Ikm.baseUrl = String(baseUrl).trim().replace(/\/+$/, "");
  }
  // 统一缩略图加载配置
  static thumbConfig = (url) => ({
    headers: {
      ...Ikm.webHeaders,
      "referer": Ikm.baseUrl,
    },
  });
  // 账号系统
  account = {
    login: async (account, pwd) => {
      try {
        let res = await Network.post(
          `${Ikm.baseUrl}/api/user/userarr/login`,
          Ikm.jsonHead,
          `user=${account}&pass=${pwd}`
        );
        if (res.status !== 200)
          throw new Error(`登录失败，状态码：${res.status}`);

        if (needPassValidator(res.body)) {
          res = await Network.post(
            `${Ikm.baseUrl}/api/user/userarr/login`,
            Ikm.jsonHead,
            `user=${account}&pass=${pwd}`
          );
        }

        let data = JSON.parse(res.body);
        if (data.code !== 0)
          throw new Error(data.msg || "登录异常");

        return "ok";
      } catch (err) {
        throw new Error(`登录失败：${err.message}`);
      }
    },
    logout: () => Network.deleteCookies("www.ikmmh.com"),
    registerWebsite: `${Ikm.baseUrl}/user/register/`,
  };
  // 探索页面
  explore = [
    {
      title: this.name,
      type: "singlePageWithMultiPart",
      load: async () => {
        try {
          let res = await Network.get(`${Ikm.baseUrl}/`, Ikm.webHeaders);
          if (res.status !== 200)
            throw new Error(`加载探索页面失败，状态码：${res.status}`);

          if (needPassValidator(res.body)) {
            res = await Network.get(`${Ikm.baseUrl}/`, Ikm.webHeaders);
          }

          let document = new HtmlDocument(res.body);
          let parseComic = (e) => {
            let title = e.querySelector("div.title").text.split("~")[0];
            let cover = e.querySelector("div.thumb_img").attributes["data-src"];
            let link = `${Ikm.baseUrl}${
              e.querySelector("a").attributes["href"]
            }`;
            return {
              title,
              cover,
              id: link,
            };
          };
          return {
            "本周推荐": document
              .querySelectorAll("div.module-good-fir > div.item")
              .map(parseComic),
            "今日更新": document
              .querySelectorAll("div.module-day-fir > div.item")
              .map(parseComic),
          };
        } catch (err) {
          throw new Error(`探索页面加载失败：${err.message}`);
        }
      },
      onThumbnailLoad: Ikm.thumbConfig,
    },
  ];
  // 分类页面
  category = {
    title: "爱看漫",
    parts: [
      {
        name: "更新",
        type: "fixed",
        categories: [
          "星期一",
          "星期二",
          "星期三",
          "星期四",
          "星期五",
          "星期六",
          "星期日",
        ],
        itemType: "category",
        categoryParams: ["1", "2", "3", "4", "5", "6", "7"],
      },
      {
        name: "分类",
        // fixed 或者 random
        // random用于分类数量相当多时, 随机显示其中一部分
        type: "fixed",
        // 如果类型为random, 需要提供此字段, 表示同时显示的数量
        // randomNumber: 5,
        categories: [
          "全部",
          "长条",
          "大女主",
          "百合",
          "耽美",
          "纯爱",
          "後宫",
          "韩漫",
          "奇幻",
          "轻小说",
          "生活",
          "悬疑",
          "格斗",
          "搞笑",
          "伪娘",
          "竞技",
          "职场",
          "萌系",
          "冒险",
          "治愈",
          "都市",
          "霸总",
          "神鬼",
          "侦探",
          "爱情",
          "古风",
          "欢乐向",
          "科幻",
          "穿越",
          "性转换",
          "校园",
          "美食",
          "悬疑",
          "剧情",
          "热血",
          "节操",
          "励志",
          "异世界",
          "历史",
          "战争",
          "恐怖",
          "霸总"
        ],
        // category或者search
        // 如果为category, 点击后将进入分类漫画页面, 使用下方的`categoryComics`加载漫画
        // 如果为search, 将进入搜索页面
        itemType: "category",
      }
    ],
    enableRankingPage: false,
  };
  // 分类漫画加载
  categoryComics = {
    load: async (category, param, options, page) => {
      try {
        let res;
        if (param) {
          res = await Network.get(
            `${Ikm.baseUrl}/update/${param}.html`,
            Ikm.webHeaders
          );
          if (res.status !== 200)
            throw new Error(`分类请求失败，状态码：${res.status}`);

          if (needPassValidator(res.body)) {
            res = await Network.get(
              `${Ikm.baseUrl}/update/${param}.html`,
              Ikm.webHeaders
            );
          }

          let document = new HtmlDocument(res.body);
          let comics = document.querySelectorAll("li.comic-item").map((e) => ({
            title: e.querySelector("p.title").text.split("~")[0],
            cover: e.querySelector("img").attributes["src"],
            id: `${Ikm.baseUrl}${e.querySelector("a").attributes["href"]}`,
            subTitle: e.querySelector("span.chapter").text,
          }));
          return {
            comics,
            maxPage: 1
          };
        } else {
          res = await Network.post(
            `${Ikm.baseUrl}/api/comic/index/lists`,
            Ikm.jsonHead,
            `area=${options[1]}&tags=${encodeURIComponent(category)}&full=${
              options[0]
            }&page=${page}`
          );

          if (needPassValidator(res.body)) {
            res = await Network.post(
              `${Ikm.baseUrl}/api/comic/index/lists`,
              Ikm.jsonHead,
              `area=${options[1]}&tags=${encodeURIComponent(category)}&full=${options[0]
              }&page=${page}`
            );
          }

          let resData = JSON.parse(res.body);
          return {
            comics: resData.data.map((e) => ({
              id: `${Ikm.baseUrl}${e.info_url}`,
              title: e.name.split("~")[0],
              subTitle: e.author,
              cover: e.cover,
              tags: e.tags,
              description: e.lastchapter,
            })),
            maxPage: resData.end || 1,
          };
        }
      } catch (err) {
        throw new Error(`分类加载失败：${err.message}`);
      }
    },
    onThumbnailLoad: Ikm.thumbConfig,
    optionList: [
      {
        options: ["3-全部", "4-连载中", "1-已完结"],
        notShowWhen: [
          "星期一",
          "星期二",
          "星期三",
          "星期四",
          "星期五",
          "星期六",
          "星期日",
        ],
        showWhen: null,
      },
      {
        options: [
          "9-全部",
          "1-日漫",
          "2-港台",
          "3-美漫",
          "4-国漫",
          "5-韩漫",
          "6-未分类",
        ],
        notShowWhen: [
          "星期一",
          "星期二",
          "星期三",
          "星期四",
          "星期五",
          "星期六",
          "星期日",
        ],
        showWhen: null,
      },
    ],
  };
  // 搜索功能
  search = {
    load: async (keyword, options, page) => {
      try {
        let res = await Network.get(
          `${Ikm.baseUrl}/search?searchkey=${encodeURIComponent(keyword)}`,
          Ikm.webHeaders
        );

        if (needPassValidator(res.body)) {
          res = await Network.get(
            `${Ikm.baseUrl}/search?searchkey=${encodeURIComponent(keyword)}`,
            Ikm.webHeaders
          );
        }

        let document = new HtmlDocument(res.body);
        return {
          comics: document.querySelectorAll("li.comic-item").map((e) => ({
            title: e.querySelector("p.title").text.split("~")[0],
            cover: e.querySelector("img").attributes["src"],
            id: `${Ikm.baseUrl}${e.querySelector("a").attributes["href"]}`,
            subTitle: e.querySelector("span.chapter").text,
          })),
          maxPage: 1,
        };
      } catch (err) {
        throw new Error(`搜索失败：${err.message}`);
      }
    },
    onThumbnailLoad: Ikm.thumbConfig,
    optionList: [],
  };
  // 收藏功能
  favorites = {
    multiFolder: false,
    addOrDelFavorite: async (comicId, folderId, isAdding) => {
      try {
        let id = comicId.match(/\d+/)[0];
        if (isAdding) {
          let infoRes = await Network.get(comicId, Ikm.webHeaders);

          if (needPassValidator(infoRes.body)) {
            infoRes = await Network.get(comicId, Ikm.webHeaders);
          }

          let name = new HtmlDocument(infoRes.body).querySelector(
            "meta[property='og:title']"
          ).attributes["content"];
          let res = await Network.post(
            `${Ikm.baseUrl}/api/user/bookcase/add`,
            Ikm.jsonHead,
            `articleid=${id}&articlename=${encodeURIComponent(name)}`
          );
          let data = JSON.parse(res.body);
          if (data.code !== "0") throw new Error(data.msg || "收藏失败");
          return "ok";
        } else {
          let res = await Network.post(
            `${Ikm.baseUrl}/api/user/bookcase/del`,
            Ikm.jsonHead,
            `articleid=${id}`
          );

          if (needPassValidator(res.body)) {
            res = await Network.post(
              `${Ikm.baseUrl}/api/user/bookcase/del`,
              Ikm.jsonHead,
              `articleid=${id}`
            );
          }

          let data = JSON.parse(res.body);
          if (data.code !== "0") throw new Error(data.msg || "取消收藏失败");
          return "ok";
        }
      } catch (err) {
        throw new Error(`收藏操作失败：${err.message}`);
      }
    },
    loadComics: async (page, folder) => {
      let res = await Network.get(
        `${Ikm.baseUrl}/user/bookcase`,
        Ikm.webHeaders
      );
      if (res.status !== 200) {
        throw "加载收藏失败：" + res.status;
      }

      if (needPassValidator(res.body)) {
        res = await Network.get(
          `${Ikm.baseUrl}/user/bookcase`,
          Ikm.webHeaders
        );
      }

      let document = new HtmlDocument(res.body);
      return {
        comics: document.querySelectorAll("div.bookrack-item").map((e) => ({
          title: e.querySelector("h3").text.split("~")[0],
          subTitle: e.querySelector("p.desc").text,
          cover: e.querySelector("img").attributes["src"],
          id: `${Ikm.baseUrl}/book/${e.attributes["data-id"]}/`,
        })),
        maxPage: 1,
      };
    },
    onThumbnailLoad: Ikm.thumbConfig,
  };
  // 漫画详情
  comic = {
    loadInfo: async (id) => {
      let isFavorite = false;
      try {
        let favorites = await this.favorites.loadComics(1, null);
        isFavorite = favorites.comics.some((comic) => comic.id === id);
      } catch (error) {
        console.error("加载收藏页失败:", error);
      }
      let res = await validatorGet(id, Ikm.webHeaders);

      let document = new HtmlDocument(res.body);
      let comicId = id.match(/\d+/)[0];
      let epRes = await validatorGet(
        `${Ikm.baseUrl}/api/comic/zyz/chapterlink?id=${comicId}`,
        {
          ...Ikm.jsonHead,
          "referer": id,
        }
      );
      let epData = parseJsonResponse(epRes, "章节接口");
      let eps = new Map();
      let chapterGroups = Array.isArray(epData.data)
        ? epData.data
        : epData.data
          ? [epData.data]
          : [];
      chapterGroups.forEach((group) => {
        let list = Array.isArray(group) ? group : group.list || group.chapters || [];
        list.forEach((e) => {
          let chapterUrl = absoluteUrl(e.url || e.link || e.href);
          if (chapterUrl) eps.set(chapterUrl, e.name || e.title || "未命名章节");
        });
      });
      if (eps.size === 0) {
        throw new Error(`章节数据格式异常`);
      }

      let title = document.querySelector(
        "div.book-hero__detail > div.title"
      ).text;
      let escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      let thumb =
        document
          .querySelector("div.coverimg")
          .attributes["style"].match(/\((.*?)\)/)?.[1] || "";
      let desc = document
        .querySelector("article.book-container__detail")
        .text.match(
          new RegExp(
            `漫画名：${escapedTitle}(?:(?:[^。]*?(?:简介|漫画简介)\\s*[:：]?\\s*)|(?:[^。]*?))([\\s\\S]+?)\\.\\.\\.。`
          )
        );
      let intro = desc?.[1]?.trim().replace(/\s+/g, " ") || "";

      return {
        title: title.split("~")[0],
        cover: thumb,
        description: intro,
        tags: {
          "作者": [
            document
              .querySelector("div.book-container__author")
              .text.split("作者：")[1],
          ],
          "更新": [document.querySelector("div.update > a > em").text],
          "标签": document
            .querySelectorAll("div.book-hero__detail > div.tags > a")
            .map((e) => e.text.trim())
            .filter((text) => text),
        },
        chapters: eps,
        recommend: document
          .querySelectorAll("div.module-guessu > div.item")
          .map((e) => ({
            title: e.querySelector("div.title").text.split("~")[0],
            cover: e.querySelector("div.thumb_img").attributes["data-src"],
            id: `${Ikm.baseUrl}${e.querySelector("a").attributes["href"]}`,
          })),
        isFavorite: isFavorite,
      };
    },
    onThumbnailLoad: Ikm.thumbConfig,
    loadEp: async (comicId, epId) => {
      try {
        let chapterHeaders = {
          ...Ikm.webHeaders,
          "referer": comicId || Ikm.baseUrl,
        };
        let res = await validatorGet(epId, chapterHeaders);

        let document = new HtmlDocument(res.body);
        const lockedPlaceholderCount = countLockedReaderPlaceholders(res.body);
        let strictImages = filterReaderImages(
          collectImagesFromElements(document, epId, true),
          res.body
        );
        let images = strictImages.slice();
        let scriptImages = collectImagesFromScripts(
          extractScriptText(document, res.body),
          epId
        );
        scriptImages.forEach((url) => addImageUrl(images, url, epId));
        images = filterReaderImages(images, res.body);
        let readApiDebug = "read api not tried";

        if (strictImages.length === 0 && !looksLikeReaderSet(images, "fallback")) {
          let fallbackImages = filterReaderImages(
            collectImagesFromElements(document, epId, false),
            res.body
          );
          fallbackImages.forEach((url) => addImageUrl(images, url, epId));
          images = filterReaderImages(images, res.body);
        }

        if (!looksLikeReaderSet(images, "fallback")) {
          const readConfig = extractReadConfig(res.body) || readConfigFromIds(comicId, epId);
          if (readConfig) {
            readApiDebug = `read api try id=${readConfig.apiCid || readConfig.cid}, aid=${readConfig.aid}`;
            if (shouldUseReadPicsApi(readConfig)) {
              const readPicsImages = await fetchReadPicsImages(readConfig, epId);
              readApiDebug += `; readPics=${readPicsImages.length}`;
              readPicsImages.forEach((url) =>
                addImageUrl(images, url, epId)
              );
              images = filterReaderImages(images, res.body);
            }
          }
        }

        if (!looksLikeReaderSet(images, "fallback")) {
          const readConfig = extractReadConfig(res.body) || readConfigFromIds(comicId, epId);
          if (readConfig) {
            if (readApiDebug === "read api not tried") {
              readApiDebug = `read api try id=${readConfig.apiCid || readConfig.cid}, aid=${readConfig.aid}`;
            }
            const readRes = await validatorPost(
              `${Ikm.baseUrl}/api/comic/read/index`,
              {
                ...Ikm.jsonHead,
                "referer": epId,
              },
              `id=${encodeURIComponent(readConfig.apiCid || readConfig.cid)}&aid=${encodeURIComponent(readConfig.aid)}`
            );
            const apiImages = parseReadApiImages(readRes, epId);
            readApiDebug += `; status=${readRes.status || "?"}; apiImages=${apiImages.length}; preview=${String(readRes.body || "").slice(0, 120)}`;
            apiImages.forEach((url) =>
              addImageUrl(images, url, epId)
            );
            images = filterReaderImages(images, res.body);
            if (!looksLikeReaderSet(images, "fallback")) {
              if (lockedPlaceholderCount >= 3) {
                throw new Error(
                  `该章节页面没有下发正文图片，只返回了 ${lockedPlaceholderCount} 张未解锁/VIP 占位图（/static/msnot_vip.png）。这不是图片地址规则问题，脚本不能凭空获取未下发的正文图。`
                );
              }
              const canonicalChapterName = canBuildImagesFromReadConfig(readConfig)
                ? await fetchCanonicalChapterName(readConfig, epId)
                : "";
              const generatorConfig = canonicalChapterName
                ? { ...readConfig, chaptername: canonicalChapterName }
                : readConfig;
              const generatedImages = buildImagesFromReadConfig(generatorConfig);
              readApiDebug += `; canonical=${canonicalChapterName || "-"}; generated=${generatedImages.length}`;
              generatedImages.forEach((url) =>
                addImageUrl(images, url, epId)
              );
              images = filterReaderImages(images, res.body);
            }
          } else {
            readApiDebug = `read api skipped; comicId=${String(comicId || "").slice(0, 80)}; epId=${String(epId || "").slice(0, 80)}; html=${String(res.body || "").slice(0, 120)}`;
          }
        }

        if (
          strictImages.length === 0 &&
          !looksLikeReaderSet(images, "fallback")
        ) {
          throw new Error(`没有找到可靠的正文漫画图片；候选 ${images.length} 张；${readApiDebug}`);
        }

        if (
          strictImages.length === 0 &&
          !looksLikeReaderSet(images, "fallback")
        ) {
          throw new Error(`页面中没有找到可靠的正文漫画图片；已排除封面、推荐图、占位图和少量杂图（候选 ${images.length} 张）`);
        }
        return {
          images,
        };
      } catch (err) {
        throw new Error(`加载章节失败：${err.message}`);
      }
    },
    onImageLoad: (url, comicId, epId) => {
      return buildImageLoadConfig(parseCandidateImageUrl(url), 0, comicId, epId);
    },
  };
}


export default __idj_wrapSource(new Ikm());
