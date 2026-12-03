
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = false;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://mhttu.cc";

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


// === Original Venera Source: manwaba.js ===
/** @type {import('./_venera_.js')} */
class ManWaBa extends ComicSource {
  // Note: The fields which are marked as [Optional] should be removed if not used

  // name of the source
  name = "漫蛙吧";

  // unique id of the source
  key = "manwaba";

  version = "1.0.3";

  minAppVersion = "1.4.0";

  // update url
  url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/manwaba.js";

  //修改域名不能用问题
  api = "https://mwuu.cc/api";

  init() {
    /**
     * Sends an HTTP request.
     * @param {string} url - The URL to send the request to.
     * @param {string} method - The HTTP method (e.g., GET, POST, PUT, PATCH, DELETE).
     * @param {Object} params - The query parameters to include in the request.
     * @param {Object} headers - The headers to include in the request.
     * @param {string} payload - The payload to include in the request.
     * @returns {Promise<Object>} The response from the request.
     */
    this.fetchJson = async (
      url,
      { method = "GET", params, headers, payload }
    ) => {
      if (params) {
        let params_str = Object.keys(params)
          .map((key) => `${key}=${params[key]}`)
          .join("&");
        url += `?${params_str}`;
      }
      let res = await Network.sendRequest(method, url, headers, payload);
      if (res.status !== 200) {
        throw `Invalid status code: ${res.status}, body: ${res.body}`;
      }
      let json = JSON.parse(res.body);
      return json;
    };
    this.logger = {
      error: (msg) => {
        log("error", this.name, msg);
      },
      info: (msg) => {
        log("info", this.name, msg);
      },
      warn: (msg) => {
        log("warning", this.name, msg);
      },
    };
  }

  // explore page list
  explore = [
    {
      // title of the page.
      // title is used to identify the page, it should be unique
      title: this.name,

      /// multiPartPage or multiPageComicList or mixed
      type: "singlePageWithMultiPart",

      /**
       * load function
       * @param page {number | null} - page number, null for `singlePageWithMultiPart` type
       * @returns {{}}
       * - for `multiPartPage` type, return [{title: string, comics: Comic[], viewMore: PageJumpTarget}]
       * - for `multiPageComicList` type, for each page(1-based), return {comics: Comic[], maxPage: number}
       * - for `mixed` type, use param `page` as index. for each index(0-based), return {data: [], maxPage: number?}, data is an array contains Comic[] or {title: string, comics: Comic[], viewMore: string?}
       */
      load: async (page) => {
        let params = {
          page: 1,
          pageSize: 6,
          type: "",
          flag: false,
        };
        const url = `${this.api}/home`;
        const data = await this.fetchJson(url, { params }).then(
          (res) => res.data
        );
        let magnaList = {
          热门: data.comicList,
          最新完整版: data.gufengList,
          最新更新: data.xuanhuanList,
          热门收藏: data.xiaoyuanList,
        };
        function parseComic(comic) {
          return new Comic({
            id: comic.id.toString(),
            title: comic.title,
            subTitle: comic.author,
            cover: comic.pic,
            tags: comic.tags.split(","),
          });
        }
        let result = {};
        for (let key in magnaList) {
          result[key] = magnaList[key].map(parseComic);
        }
        return result;
      },
    },
  ];

  // categories
  category = {
    /// title of the category page, used to identify the page, it should be unique
    title: this.name,
    parts: [
      {
        // title of the part
        name: "类型",

        // fixed or random or dynamic
        // if random, need to provide `randomNumber` field, which indicates the number of comics to display at the same time
        // if dynamic, need to provide `loader` field, which indicates the function to load comics
        type: "fixed",

        // Remove this if type is dynamic
        categories: [
          "全部",
          "热血",
          "玄幻",
          "恋爱",
          "冒险",
          "古风",
          "都市",
          "穿越",
          "奇幻",
          "其他",
          "搞笑",
          "少男",
          "战斗",
          "重生",
          "逆袭",
          "爆笑",
          "少年",
          "后宫",
          "系统",
          "BL",
          "韩漫",
          "完整版",
          "19r",
          "台版",
        ],

        itemType: "category",
        categoryParams: [
          "",
          "热血",
          "玄幻",
          "恋爱",
          "冒险",
          "古风",
          "都市",
          "穿越",
          "奇幻",
          "其他",
          "搞笑",
          "少男",
          "战斗",
          "重生",
          "逆袭",
          "爆笑",
          "少年",
          "后宫",
          "系统",
          "BL",
          "韩漫",
          "完整版",
          "19r",
          "台版",
        ],
      },
    ],
    // enable ranking page
    enableRankingPage: false,
  };

  /// category comic loading related
  categoryComics = {
    /**
     * load comics of a category
     * @param category {string} - category name
     * @param param {string?} - category param
     * @param options {string[]} - options from optionList
     * @param page {number} - page number
     * @returns {Promise<{comics: Comic[], maxPage: number}>}
     */
    load: async (category, param, options, page) => {
      let pathMap = {
        "": "/cate",
        "热血": "/cate/hotblooded",
        "玄幻": "/cate/xuanhuan",
        "恋爱": "/cate/romance",
        "冒险": "/cate/adventure",
        "古风": "/cate/historical",
        "都市": "/cate/urban",
        "穿越": "/cate/transmigration",
        "奇幻": "/cate/fantasy",
        "搞笑": "/cate/comedy",
        "少男": "/cate/shounen",
        "战斗": "/cate/action",
        "重生": "/cate/rebirth",
        "逆袭": "/cate/counterattack",
        "爆笑": "/cate/hilarious",
        "少年": "/cate/youth",
        "系统": "/cate/system",
        "BL": "/cate/bl",
        "韩漫": "/cate/manhwa",
        "完整版": "/cate/fullversion",
        "19r": "/cate/19plus",
        "台版": "/cate/taiwanver",
      };
      let url = this.api + pathMap[param] || "/cate";
      let payload = JSON.stringify({
        page: {
          page: page,
          pageSize: 10,
        },
        category: "comic",
        sort: parseInt(options[2]),
        comic: {
          status: parseInt(options[0] == "2" ? -1 : options[0]),
          day: parseInt(options[1]),
          tag: param,
        },
        video: {
          year: 0,
          typeId: 0,
          typeId1: 0,
          area: "",
          lang: "",
          status: -1,
          day: 0,
        },
        novel: {
          status: -1,
          day: 0,
          sortId: 0,
        },
      });

      let data = await this.fetchJson(url, {
        method: "POST",
        payload,
      }).then((res) => res.data.list);

      function parseComic(comic) {
        return new Comic({
          id: comic.url.split("/").pop(),
          title: comic.title,
          subTitle: comic.author,
          cover: comic.pic,
          tags: comic.tags.split(","),
          description: comic.intro,
          status: comic.status == 0 ? "连载中" : "已完结",
        });
      }
      return {
        comics: data.map(parseComic),
        maxPage: 100,
      };
    },
    // provide options for category comic loading
    optionList: [
      {
        options: ["2-全部", "0-连载中", "1-已完结"],
      },
      {
        options: [
          "0-全部",
          "1-周一",
          "2-周二",
          "3-周三",
          "4-周四",
          "5-周五",
          "6-周六",
          "7-周日",
        ],
      },
      {
        options: ["0-更新", "1-新作", "2-畅销", "3-热门", "4-收藏"],
      },
    ],
  };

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
      const pageSize = 20;
      let url = `${this.api}/search`;
      let params = {
        keyword,
        type: "mh",
        page,
        pageSize,
      };
      let data = await this.fetchJson(url, { params }).then((res) => res.data);
      let total = data.total;
      let comics = data.list.map((item) => {
        return new Comic({
          id: item.id.toString(),
          title: item.title,
          subTitle: item.author,
          cover: item.cover,
          tags: item.tags.split(","),
          description: item.description,
          status: item.status == 0 ? "连载中" : "已完结",
        });
      });
      let maxPage = Math.ceil(total / pageSize);
      return {
        comics,
        maxPage,
      };
    },
  };

  /// single comic related
  comic = {
    /**
     * load comic info
     * @param id {string}
     * @returns {Promise<ComicDetails>}s
     */
    loadInfo: async (id) => {
      let url = `${this.api}/comic/${id}`;
      let data = await this.fetchJson(url, { payload: undefined }).then(
        (res) => res.data
      );
      this.logger.warn(`loadInfo: ${data}`);
      let chapterId = data.id;
      let chapterApi = `${this.api}/comic/chapter`;
      let params = {
        comicId: chapterId,
        page: 1,
        pageSize: 1,
      };
      let pageRes = await this.fetchJson(chapterApi, { params });
      let total = pageRes.pagination.total;

      let chapterRes = await this.fetchJson(chapterApi, {
        params: {
          ...params,
          pageSize: total,
        },
      });
      let chapterList = chapterRes.data;
      let chapters = new Map();
      chapterList.forEach((item) => {
        chapters.set(item.id.toString(), item.title.toString());
      });

      return new ComicDetails({
        title: data.title.toString(),
        subTitle: data.author.toString(),
        cover: data.cover,
        tags: {
          类型: data.tags.split(","),
          状态: data.status == 0 ? "连载中" : "已完结",
        },
        chapters,
        description: data.intro,
        updateTime: new Date(data.editTime * 1000).toLocaleDateString(),
      });
    },
    /**
     * load images of a chapter
     * @param comicId {string}
     * @param epId {string?}
     * @returns {Promise<{images: string[]}>}
     */
    loadEp: async (comicId, epId) => {
      let imgApi = `${this.api}/comic/image/${epId}`;
      let params = {
        page: 1,
        pageSize: 1,
        imageSource: "https://tu.mhttu.cc",
      };
      let pageNum = await this.fetchJson(imgApi, {
        params,
      }).then((res) => res.data.pagination.total);
      let imageRes = await this.fetchJson(imgApi, {
        params: {
          ...params,
          page_size: pageNum,
        },
      }).then((res) => res.data.images);
      let images = imageRes.map((item) => item.url);
      return {
        images,
      };
    },
  };
}


export default __idj_wrapSource(new ManWaBa());
