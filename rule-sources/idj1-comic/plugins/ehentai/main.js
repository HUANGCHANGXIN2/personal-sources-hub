
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = true;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = "https://e-hentai.org";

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


// === Original Venera Source: ehentai.js ===
class Ehentai extends ComicSource {
    // Note: The fields which are marked as [Optional] should be removed if not used

    // name of the source
    name = "ehentai"

    // unique id of the source
    key = "ehentai"

    version = "1.2.0"

    minAppVersion = "1.5.3"

    // update url
    url = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/ehentai.js"

    /**
     * cached api key
     * @type {string | null}
     */
    apiKey = null

    /**
     * cached uid key
     * @type {string | null}
     */
    uid = null

    /**
     * @param url
     * @returns {{id: string, token: string}}
     */
    parseUrl(url) {
        let segments = url.split("/")
        let id = segments[4]
        let token = segments[5]
        return {
            id: id,
            token: token
        }
    }

    async checkEHEvent() {
        if (!this.isLogged) {
            return;
        }
        if (!this.loadSetting("ehevent")) {
            return;
        }
        const lastEvent = this.loadData("lastEventTime");
        const newTime = new Date().toISOString().split("T")[0];
        if (lastEvent == newTime) {
            return;
        }
        const res = await Network.get("https://e-hentai.org/news.php", {});
        if (res.status !== 200) {
            return;
        }
        this.saveData("lastEventTime", newTime);
        const document = new HtmlDocument(res.body);
        const eventPane = document.getElementById("eventpane");
        if (eventPane == null) {
            return;
        }
        const dawnInfo = eventPane.querySelector("div > p:nth-child(2)");
        if (dawnInfo == null) {
            return;
        }
        UI.showMessage(dawnInfo.text);
    }

    // [Optional] account related
    account = {

        /**
         * [Optional] login with webview
         */
        loginWithWebview: {
            url: "https://forums.e-hentai.org/index.php?act=Login&CODE=00",
            /**
             * check login status
             * @param url {string} - current url
             * @param title {string} - current title
             * @returns {boolean} - return true if login success
             */
            checkStatus: (url, title) => {
                return title === "E-Hentai Forums";
            },
            onLoginSuccess: async () => {
                let cookies = await Network.getCookies("https://forums.e-hentai.org")
                cookies.forEach((cookie) => {
                    cookie.domain = ".exhentai.org"
                })
                Network.setCookies("https://exhentai.org", cookies)
            },
        },

        loginWithCookies: {
            fields: [
                "ipb_member_id",
                "ipb_pass_hash",
                "igneous",
                "star",
            ],
            /**
             * Validate cookies, return false if cookies are invalid.
             *
             * Use `Network.setCookies` to set cookies before validate.
             * @param values {string[]} - same order as `fields`
             * @returns {Promise<boolean>}
             */
            validate: async (values) => {
                if (values.length !== 4) {
                    return false
                }
                if (values[0].length === 0 || values[1].length === 0) {
                    return false
                }
                let cookies = []
                for (let i = 0; i < values.length; i++) {
                    cookies.push(new Cookie({
                        name: this.account.loginWithCookies.fields[i],
                        value: values[i],
                        domain: ".e-hentai.org"
                    }))
                    cookies.push(new Cookie({
                        name: this.account.loginWithCookies.fields[i],
                        value: values[i],
                        domain: ".exhentai.org"
                    }))
                }
                Network.deleteCookies('https://e-hentai.org')
                Network.setCookies('https://e-hentai.org', cookies)
                let res = await Network.get(
                    "https://forums.e-hentai.org/",
                    {
                        "referer": "https://forums.e-hentai.org/index.php?",
                        "accept":
                            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
                        "accept-encoding": "gzip, deflate, br",
                        "accept-language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7"
                    });
                if (res.status !== 200) {
                    return false
                }
                let document = new HtmlDocument(res.body)
                let name = document.querySelector("div#userlinks > p.home > b > a");
                document.dispose()
                return name != null
            }
        },

        /**
         * logout function, clear account related data
         */
        logout: () => {
            Network.deleteCookies("https://e-hentai.org");
            Network.deleteCookies("https://forums.e-hentai.org");
            Network.deleteCookies("https://exhentai.org");
        },

        // {string?} - register url
        registerWebsite: null
    }

    get baseUrl() {
        return 'https://' + this.loadSetting("domain");
    }

    get apiUrl() {
        return this.baseUrl.includes("exhentai") ? "https://exhentai.org/api.php" : "https://api.e-hentai.org/api.php"
    }

    getStarsFromPosition(position) {
        let i = 0;
        while (position[i] !== ";") {
            i++;
            if (i === position.length) {
                break;
            }
        }
        switch (position.substring(0, i)) {
            case "background-position:0px -1px":
                return 5;
            case "background-position:0px -21px":
                return 4.5;
            case "background-position:-16px -1px":
                return 4;
            case "background-position:-16px -21px":
                return 3.5;
            case "background-position:-32px -1px":
                return 3;
            case "background-position:-32px -21px":
                return 2.5;
            case "background-position:-48px -1px":
                return 2;
            case "background-position:-48px -21px":
                return 1.5;
            case "background-position:-64px -1px":
                return 1;
            case "background-position:-64px -21px":
                return 0.5;
        }
        return 0.5;
    }

    async onLoadFailed() {
        let cookies = await Network.getCookies('https://e-hentai.org')
        cookies.forEach((c) => {
            c.domain = '.exhentai.org'
        })
        cookies.filter((item) => item.name !== 'igneous')
        Network.deleteCookies('https://exhentai.org')
        Network.setCookies('https://exhentai.org', cookies)
        throw `You may not have permission to access this page. Please check your network or try to login again.`
    }

    /**
     *
     * @param url {string}
     * @param isLeaderBoard {boolean}
     * @returns {Promise<{comics: Comic[], next: string?}>}
     */
    async getGalleries(url, isLeaderBoard) {
        try {
            this.checkEHEvent();
        } catch (_) {}
        let t = isLeaderBoard ? 1 : 0;
        let res
        try {
            res = await Network.get(url, {});
        }
        catch (e) {
            if(e.toString().toLowerCase().includes("redirect")) {
                await this.onLoadFailed()
            }
            throw e
        }
        if (res.status !== 200) {
            throw `Invalid status code: ${res.status}`
        }
        if(res.body.trim().length === 0) {
            await this.onLoadFailed()
        }
        if(res.body[0] !== '<') {
            if(res.body.includes("IP")) {
                throw "Your IP address has been banned"
            }
            throw "Failed to load page"
        }
        let document = new HtmlDocument(res.body);
        let galleries = [];

        // compact mode
        for (let item of document.querySelectorAll("table.itg.gltc > tbody > tr")) {
            try {
                let type = item.children[0 + t].children[0].text;
                let time = item.children[1 + t].children[2].children[0].text;
                let stars = this.getStarsFromPosition(item.children[1 + t].children[2].children[1].attributes["style"])
                let cover = item.children[1 + t].children[1].children[0].children[0].attributes["src"];
                if (cover[0] === 'd') {
                    cover = item.children[1 + t].children[1].children[0].children[0].attributes["data-src"];
                }
                let title = item.children[2 + t].children[0].children[0].text;
                let link = item.children[2 + t].children[0].attributes["href"];
                let uploader = "";
                let pages = 0;
                try {
                    if (url.includes("/favorites.php")) {
                        pages = Number(item.children[1 + t].children[1].children[1].children[1].children[1].text.match(/\d+/)[0]);
                    } else {
                        pages = Number(item.children[3 + t].children[1].text.match(/\d+/)[0]);
                        uploader = item.children[3 + t].children[0].children[0].text;
                    }
                } catch(e) {}
                let tags = [];
                let language = null
                for (let node of item.children[2 + t].children[0].children[1].children) {
                    let tag = node.attributes["title"]
                    if (tag.startsWith("language:")) {
                        let l = tag.split(":")[1].trim()
                        language = l === 'translated' ? language : l
                        continue
                    }
                    tags.push(tag)
                }
                galleries.push(new Comic({
                    id: link,
                    title: title,
                    subTitle: uploader,
                    cover: cover,
                    tags: tags,
                    description: time,
                    stars: stars,
                    maxPage: pages,
                    language: language
                }));
            } catch(e) {
            }
        }

        // Thumbnail mode
        for (let item of document.querySelectorAll("div.gl1t")) {
            try {
                let title = item.querySelector("a")?.text ?? "Unknown";
                let type =
                    item.querySelector("div.gl5t > div > div.cs")?.text ?? "Unknown";
                let time = item.querySelectorAll("div.gl5t > div > div").find((element) => !isNaN(Date.parse(element.text)))?.text;
                let coverPath = item.querySelector("img")?.attributes["src"] ?? "";
                let stars = this.getStarsFromPosition(item.querySelector("div.gl5t > div > div.ir")?.attributes["style"] ?? "");
                let link = item.querySelector("a")?.attributes["href"] ?? "";
                let pages = Number(item.querySelectorAll("div.gl5t > div > div").find((element) => element.text.includes("page"))?.text.match(/\d+/)[0] ?? "0");
                galleries.push(new Comic({
                    id: link,
                    title: title,
                    cover: coverPath,
                    description: time,
                    stars: stars,
                    maxPage: pages,
                }));
            } catch (e) {
                //忽视
            }
        }

        // Extended mode
        for (let item of document.querySelectorAll("table.itg.glte > tbody > tr")) {
            try {
                let title = item.querySelector("td.gl2e > div > a > div > div.glink")?.text ?? "Unknown";
                let type = item.querySelector("td.gl2e > div > div.gl3e > div.cn")?.text ?? "Unknown";
                let time = item.querySelectorAll("td.gl2e > div > div.gl3e > div").find((element) => !isNaN(Date.parse(element.text)))?.text ?? "Unknown";
                let uploader = item.querySelector("td.gl2e > div > div.gl3e > div > a")?.text ?? "Unknown";
                let coverPath = item.querySelector("td.gl1e > div > a > img")?.attributes["src"] ?? "";
                let stars = this.getStarsFromPosition(item.querySelector("td.gl2e > div > div.gl3e > div.ir")?.attributes["style"] ?? "");
                let link = item.querySelector("td.gl1e > div > a")?.attributes["href"] ?? "";
                let tags = item.querySelectorAll('div.gt, div.gtl').map((e) => e.attributes["title"] ?? "");
                let pages = Number(item.querySelectorAll("td.gl2e > div > div.gl3e > div").find((element) => element.text.includes("page"))?.text.match(/\d+/)[0] ?? "");
                let language = tags.find((e) => e.startsWith("language:") && !e.includes('translated'))?.split(":")[1].trim() ?? null;
                galleries.push(new Comic({
                    id: link,
                    title: title,
                    subTitle: uploader,
                    cover: coverPath,
                    tags: tags,
                    description: time,
                    stars: stars,
                    maxPage: pages,
                    language: language
                }))
            } catch (e) {
                //忽视
            }
        }

        // minimal mode
        for (let item of document.querySelectorAll("table.itg.gltm > tbody > tr")) {
            try {
                let title = item.querySelector("td.gl3m > a > div.glink")?.text ?? "Unknown";
                let type = item.querySelector("td.gl1m > div.cs")?.text ?? "Unknown";
                let time = item.querySelectorAll("td.gl2m > div").find((element) => !isNaN(Date.parse(element.text)))?.text ?? "Unknown";
                let uploader = item.querySelector("td.gl5m > div > a")?.text ?? "Unknown";
                let coverPath = item.querySelector("td.gl2m > div > div > img")?.attributes["src"];
                if (coverPath[0] === 'd') {
                    coverPath = item.querySelector("td.gl2m > div > div > img")?.attributes["data-src"];
                }
                let stars = this.getStarsFromPosition(item.querySelector("td.gl4m > div.ir")?.attributes["style"] ?? "");
                let link = item.querySelector("td.gl3m > a")?.attributes["href"] ?? "";
                galleries.push(new Comic({
                    id: link,
                    title: title,
                    subTitle: uploader,
                    cover: coverPath,
                    description: time,
                    stars: stars,
                }))
            } catch (e) {
                //忽视
            }
        }

        let nextButton = document.querySelector("a#dnext");
        let next = nextButton?.attributes["href"]

        return {
            comics: galleries,
            next: next
        }
    }

    // explore page list
    explore = [
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh latest",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: (next) => {
                return this.getGalleries(next ?? this.baseUrl, false);
            }
        },
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh popular",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: (next) => {
                return this.getGalleries(next ?? `${this.baseUrl}/popular`, false);
            }
        },
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh watched",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: async (next) => {
                if (!this.isLogged) {
                    UI.showMessage("Need login first");
                    return {
                        comics: [],
                        next: null
                    };
                }
                return this.getGalleries(next ?? `${this.baseUrl}/watched`, false);
            }
        },
    ]

    // categories
    category = {
        /// title of the category page, used to identify the page, it should be unique
        title: "ehentai",
        parts: [],
        // enable ranking page
        enableRankingPage: true,
    }

    /// category comic loading related
    categoryComics = {
        ranking: {
            // For a single option, use `-` to separate the value and text, left for value, right for text
            options: [
                "15-yesterday",
                "13-month",
                "12-year",
                "11-all"
            ],
            /**
             * load ranking comics
             * @param option {string} - option from optionList
             * @param page {number} - page number
             * @returns {Promise<{comics: Comic[], maxPage: number}>}
             */
            load: async (option, page) => {
                let res = await this.getGalleries(`https://e-hentai.org/toplist.php?tl=${option}&p=${page-1}`, true);
                let comics = res.comics
                if(this.loadSetting('domain') === 'exhentai.org') {
                    comics.forEach((e) => {
                        e.id = e.id.replace('e-hentai', 'exhentai')
                    })
                }
                return {
                    comics: comics,
                    maxPage: 200,
                }
            }
        }
    }

    /// search related
    search = {
        /**
         * load search result with next page token
         * @param keyword {string}
         * @param options {(string)[]} - options from optionList
         * @param next {string | null}
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        loadNext: async (keyword, options, next) => {
            let category = JSON.parse(options[0]);
            let stars = options[1];
            let language = options[2];
            let fcats = 1023
            if (!Array.isArray(category)) {
                category = [category];
            }
            for(let c of category) {
                fcats -= 1 << Number(c)
            }
            if(language && !keyword.includes("language:")) {
                keyword += ` language:${language}`
            }
            let url = `${this.baseUrl}/?f_search=${encodeURIComponent(keyword)}`
            if(fcats) {
                url += `&f_cats=${fcats}`
            }
            if(stars) {
                url += `&f_srdd=${stars}`
            }
            return this.getGalleries(next ?? url, false);
        },

        // provide options for search
        optionList: [
            {
                // type: select, multi-select, dropdown
                type: "multi-select",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "0-Misc",
                    "1-Doujinshi",
                    "2-Manga",
                    "3-Artist CG",
                    "4-Game CG",
                    "5-Image Set",
                    "6-Cosplay",
                    "7-Asian Porn",
                    "8-Non-H",
                    "9-Western",
                ],
                // option label
                label: "Category",
                // default selected options
                default: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
            },
            {
                // type: select, multi-select, dropdown
                // For select, there is only one selected value
                // For multi-select, there are multiple selected values or none. The `load` function will receive a json string which is an array of selected values
                // For dropdown, there is one selected value at most. If no selected value, the `load` function will receive a null
                type: "dropdown",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "-<none>",
                    "0-0",
                    "1-1",
                    "2-2",
                    "3-3",
                    "4-4",
                    "5-5",
                ],
                // option label
                label: "Min Stars",
            },
            {
                // type: select, multi-select, dropdown
                type: "dropdown",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "-<none>",
                    "chinese-Chinese",
                    "english-English",
                    "japanese-Japanese",
                ],
                // option label
                label: "Language",
            },
        ],

        // enable tags suggestions
        enableTagsSuggestions: true,
    }

    // favorite related
    favorites = {
        // whether support multi folders
        multiFolder: true,
        singleFolderForSingleComic: true,
        /**
         * add or delete favorite.
         * throw `Login expired` to indicate login expired, App will automatically re-login and re-add/delete favorite
         * @param comicId {string}
         * @param folderId {string}
         * @param isAdding {boolean} - true for add, false for delete
         * @param favoriteId {string?} - [Comic.favoriteId]
         * @returns {Promise<any>} - return any value to indicate success
         */
        addOrDelFavorite: async (comicId, folderId, isAdding, favoriteId) => {
            let parsed = this.parseUrl(comicId)
            let id = parsed.id
            let token = parsed.token
            if(isAdding) {
                let res = await Network.post(
                    `${this.baseUrl}/gallerypopups.php?gid=${id}&t=${token}&act=addfav`,
                    {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    `favcat=${folderId}&favnote=&apply=Add+to+Favorites&update=1`
                );
                if (res.status !== 200 || res.body.length === 0 || res.body[0] !== "<") {
                    throw "Failed to add favorite"
                }
                return "ok"
            } else {
                let res = await Network.post(
                    `${this.baseUrl}/gallerypopups.php?gid=${id}&t=${token}&act=addfav`,
                    {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    `favcat=favdel&favnote=&apply=Apply+Changes&update=1`
                );
                if (res.status !== 200 || res.body.length === 0 || res.body[0] !== "<") {
                    throw "Failed to delete favorite"
                }
                return "ok"
            }
        },
        /**
         * load favorite folders.
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * if comicId is not null, return favorite folders which contains the comic.
         * @param comicId {string?}
         * @returns {Promise<{folders: {[p: string]: string}, favorited: string[]}>} - `folders` is a map of folder id to folder name, `favorited` is a list of folder id which contains the comic
         */
        loadFolders: async (comicId) => {
            try {
                this.checkEHEvent();
            } catch (_) {}
            let res = await Network.get(`${this.baseUrl}/favorites.php`, {});
            if (res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body);
            let folders = new Map();
            folders.set("-1", "All")
            let sum = 0;
            for (let item of document.querySelectorAll("div.fp")) {
                if (item.text === "Show All Favorites") continue;
                let name = item.children[2]?.text ?? `Favorite ${folders.size}`
                let length = item.children[0]?.text;
                if(length) {
                    name += ` (${length})`
                    sum += +length
                }
                folders.set((folders.size-1).toString(), name)
            }
            folders.set("-1", `All (${sum})`)
            document.dispose()
            let favorited = []
            if(comicId) {
                let comic = await this.comic.loadInfo(comicId)
                if(comic.isFavorite) {
                    favorited.push(comic.folder)
                }
            }
            return {
                folders: folders,
                favorited: favorited
            }
        },
        loadNext: async (next, folder) => {
            let url = `${this.baseUrl}/favorites.php`;
            if(folder !== '-1') {
                url += `?favcat=${folder}`
            }
            return this.getGalleries(next ?? url, false);
        }
    }

    /// single comic related
    comic = {
        /**
         * load comic info
         * @param id {string}
         * @returns {Promise<ComicDetails>}
         */
        loadInfo: async (id) => {
            try {
                this.checkEHEvent();
            } catch (_) {}
            let res = await Network.get(id, {
                'cookie': 'nw=1'
            });
            if (res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            if(res.body.trim().length === 0) {
                throw `Exception: empty data\nYou may not have permission to access this page.`
            }
            let document = new HtmlDocument(res.body);

            if (this.isLogged && this.loadSetting("hvevent")) {
                const eventPane = document.getElementById("eventpane");
                if (eventPane != null) {
                    const hvUrl = eventPane.querySelector('div > a')?.attributes['href'];
                    if (hvUrl != null) {
                        UI.showDialog(
                            "HentaiVerse",
                            this.translate("hentaiverse"),
                            [
                                {
                                    text: this.translate("cancel"),
                                    callback: () => {}
                                },
                                {
                                    text: this.translate("fight"),
                                    callback: () => {
                                        UI.launchUrl(hvUrl);
                                    }
                                }
                            ]
                        );
                    }
                }
            }

            let tags = new Map();
            for(let tr of document.querySelectorAll("div#taglist > table > tbody > tr")) {
                tags.set(
                    tr.children[0].text.substring(0, tr.children[0].text.length - 1),
                    tr.children[1].children.map((e) =>
                        e.children[0]
                        .attributes["onclick"]
                        .split(":")[1]
                        .split("'")[0]
                    )
                )
            }

            let maxPage = "1"
            for(let element of document.querySelectorAll("td.gdt2")) {
                if (element.text.includes("page")) {
                    maxPage = element.text.match(/\d+/)[0];
                }
            }

            let isFavorited = true;
            if(document.querySelector("a#favoritelink")?.text === " Add to Favorites") {
                isFavorited = false;
            }
            let folder = null
            if(isFavorited) {
                let position = document
                    .querySelector("div#fav")
                    .children[0]
                    .attributes["style"]
                    .split("background-position:0px -")[1]
                    .split("px;")[0];
                folder = (Number(position-2) / 19).toString()
            }

            let coverPath = document.querySelector("div#gleft > div#gd1 > div").attributes["style"];
            coverPath = RegExp("https?://([-a-zA-Z0-9.]+(/\\S*)?\\.(?:jpg|jpeg|gif|png|webp))").exec(coverPath)[0];

            let uploader = document.getElementById("gdn")?.children[0]?.text

            let stars = Number(document.getElementById("rating_label")?.text?.split(':')?.at(1)?.trim());

            let category = document.querySelector("div.cs").text;
            tags.set("Category", [category])

            if (uploader) {
                tags.set("uploader", [uploader]);
            }
            
            let time = document.querySelector("div#gdd > table > tbody > tr > td.gdt2").text

            let script = document.querySelectorAll("script").find((e) => e.text.includes("var token"));
            let reg = RegExp("var\\s+(\\w+)\\s*=\\s*(.*?);", "g");
            let variables = new Map();
            for(let match of script.text.matchAll(reg)) {
                variables.set(match[1], match[2]);
            }

            let title = document.querySelector("h1#gn").text;
            let subtitle = document.querySelector("h1#gj")?.text;
            if(subtitle != null && subtitle.trim() === "") {
                subtitle = null;
            }
            let comments = this.comic.parseComments(document)

            let comic = new ComicDetails({
                id: id,
                title: title,
                subTitle: subtitle,
                cover: coverPath,
                tags: tags,
                stars: stars,
                maxPage: Number(maxPage),
                isFavorite: isFavorited,
               // uploader: uploader,
                uploadTime: time,
                url: id,
                comments: comments.comments,
            })

            comic.folder = folder
            comic.token = variables.get("token")
            this.apikey = variables.get("apikey")
            if(this.apikey[0] === '"') {
                this.apikey = this.apikey.substring(1, this.apikey.length - 1)
            }
            this.uid = variables.get("apiuid")

            document.dispose()

            return comic;
        },
        /**
         * [Optional] load thumbnails of a comic
         * @param id {string}
         * @param next {string?} - next page token, null for first page
         * @returns {Promise<{thumbnails: string[], next: string?, urls: string[]}>} - `next` is next page token, null for no more
         */
        loadThumbnails: async (id, next) => {
            let url = id
            if(next != null) {
                url += `?p=${next}`
            }
            let res = await Network.get(url, {
                'cache-time': 'long',
                'prevent-parallel': 'true',
                'cookie': 'nw=1'
            });
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body);
            /**
             * @param e {HtmlElement}
             */
            let parseImageUrl = (e) => {
                let style = e.attributes['style'];
                let width = Number(style.split('width:')[1].split('px')[0])
                let height = Number(style.split('height:')[1].split('px')[0])
                let r = style.split("background:transparent url(")[1]
                let url = r.split(")")[0]
                let range = '';
                if(r.includes('px')) {
                    let position = Number(r.split(') -')[1].split('px')[0])
                    range += `x=${position}-${position + width}`
                }
                if (height)  range += `${range ? "&" : ""}y=0-${height}`;
                if (range)  url += `@${range}`;
                return url;
            };
            let images = document.querySelectorAll("div.gdtm > div").map((e) => {
                return parseImageUrl(e)
            });
            images.push(...document.querySelectorAll("div.gdtl > a > img").map((e) => e.attributes["src"]))
            if(images.length === 0) {
                for(let e of document.querySelectorAll("div.gt100 > a > div")
                    .map(e => e.children.length === 0 ? e : e.children[0])) {
                    images.push(parseImageUrl(e))
                }
                for(let e of document.querySelectorAll("div.gt200 > a > div")
                    .map(e => e.children.length === 0 ? e : e.children[0])) {
                    images.push(parseImageUrl(e))
                }
            }
            let urls = document.querySelectorAll("table.ptb > tbody > tr > td > a").map((e) => e.attributes["href"])
            let pageNumbers = urls.map((e) => {
                let n = Number(e.split("=")[1])
                if(isNaN(n)) {
                    return 0
                }
                return n
            })
            let maxPage = Math.max(...pageNumbers)
            let current = 0
            if(next) {
                current = Number(next)
            }
            current += 1
            if(current > maxPage) {
                current = null
            } else {
                current = current.toString()
            }
            let _urls = document.querySelectorAll("div#gdt a").map((e) => e.attributes["href"])
            document.dispose()
            return {
                thumbnails: images,
                urls: _urls,
                next: current
            }
        },

        /**
         * rate a comic
         * @param id
         * @param rating {number} - [0-10] app use 5 stars, 1 rating = 0.5 stars,
         * @returns {Promise<any>}
         */
        starRating: async (id, rating) => {
            let res = await Network.post(this.apiUrl, {
                'Content-Type': 'application/json'
            }, {
                'gid': this.parseUrl(id).id,
                'token': this.parseUrl(id).token,
                'method': 'rategallery',
                'rating': rating,
                'apikey': this.apikey,
                'apiuid': this.uid,
            })
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            return 'ok'
        },

        getKey: async (url) => {
            let res = await Network.get(url, {
                'cache-time': 'long',
                'prevent-parallel': 'true',
            })
            let document = new HtmlDocument(res.body)
            let script = document.querySelectorAll("script").find((e) => e.text.includes("showkey"));
            if(script) {
                let reg = RegExp("showkey=\"(.*?)\"", "g");
                let match = reg.exec(script.text)
                return {
                    'showkey': match[1]
                }
            }
            script = document.querySelectorAll("script").find((e) => e.text.includes("mpvkey"))?.text;
            document.dispose()
            if(script) {
                let mpvkey = script.split(';').find((e) => e.includes("mpvkey")).replaceAll(' ', '').split('=')[1].replaceAll('"', '');
                let imageList = script.split(';').find((e) => e.includes("imagelist")).replaceAll(' ', '').split('=')[1];
                return {
                    'mpvkey': mpvkey,
                    'imageKeys': JSON.parse(imageList).map((e) => e["k"])
                }
            }
            throw "Failed to get key"
        },
        /**
         * load images of a chapter
         * @param comicId {string}
         * @param epId {string?}
         * @returns {Promise<{images: string[]}>}
         */
        loadEp: async (comicId, epId) => {
            let comic = await this.comic.loadInfo(comicId)
            return {
                images: Array.from({length: comic.maxPage}, (_, i) => i.toString())
            }
        },
        /**
         * [Optional] provide configs for an image loading
         * @param image
         * @param comicId
         * @param epId
         * @param nl
         * @returns {{}}
         */
        onImageLoad: async (image, comicId, epId, nl) => {
            let first = await this.comic.loadThumbnails(comicId)
            let key = await this.comic.getKey(first.urls[0])
            let page = Number(image)

            let getImageFromApi = async (nl) => {
                if(key.mpvkey) {
                    let res = await Network.post(this.apiUrl, {
                        'Content-Type': 'application/json',
                    }, {
                        'gid': this.parseUrl(comicId).id,
                        "imgkey": key.imageKeys[page],
                        "method": "imagedispatch",
                        "page": Number(image) + 1,
                        "mpvkey": key.mpvkey,
                        "nl": nl,
                    })
                    let json = JSON.parse(res.body)
                    return {
                        url: json.i.toString(),
                        nl: json.s.toString()
                    }
                } else {
                    let parseImageKeyFromUrl = (url) => {
                        return url.split("/")[4]
                    }

                    let url = ''
                    if(page < first.thumbnails.length) {
                        url = first.urls[page]
                    } else {
                        let onePageLength = first.thumbnails.length
                        let shouldLoadPage = Math.floor(page / onePageLength)
                        let index = page % onePageLength
                        let thumbnails =
                            await this.comic.loadThumbnails(comicId, shouldLoadPage.toString())
                        url = thumbnails.urls[index]
                    }

                    let res = await Network.post(this.apiUrl, {
                        'Content-Type': 'application/json',
                    }, {
                        'gid': this.parseUrl(comicId).id,
                        "imgkey": parseImageKeyFromUrl(url),
                        "method": "showpage",
                        "page": page + 1,
                        "showkey": key.showkey,
                        "nl": nl,
                    })
                    let json = JSON.parse(res.body)
                    let i6 = json.i6
                    let reg = RegExp("nl\\('(.+?)'\\)").exec(i6)
                    nl = reg[1]
                    let image = json.i3
                    image = image.substring(image.indexOf("src=\"") + 5, image.indexOf("\" style"))
                    return {
                        url: image,
                        nl: nl
                    }
                }
            }

            let res = await getImageFromApi(nl)

            let onLoadFailed = null

            if(res.nl) {
                onLoadFailed = async () => {
                    return this.comic.onImageLoad(image, comicId, epId, res.nl)
                }
            }

            return {
                url: res.url,
                headers: {
                    'referer': this.baseUrl,
                },
                onLoadFailed: onLoadFailed,
            }
        },
        /**
         * [Optional] provide configs for a thumbnail loading
         * @param url {string}
         * @returns {{}}
         */
        onThumbnailLoad: (url) => {
            if(url.includes('s.exhentai.org')) {
                url = url.replace("s.exhentai.org", "ehgt.org")
            }
            return {
                url: url,
                headers: {
                    'referer': this.baseUrl,
                }
            }
        },
        parseComments: (document) => {
            let comments = []
            for(let c of document.querySelectorAll('div.c1')) {
                let name = c.querySelector('div.c3 > a')?.text ?? ""
                let time = c.querySelector('div.c3')?.text?.split("Posted on")?.at(1)?.split('by')?.at(0)?.trim() ?? 'unknown'
                let content = ''
                if(typeof appVersion) {
                    // since 1.0.6, [appVersion] field is available and rich comment is supported
                    content = c.querySelector('div.c6').innerHTML
                } else {
                    content = c.querySelector('div.c6').text
                }
                let score = Number(c.querySelector('div.c5 > span')?.text)
                if(isNaN(score)) {
                    score = null
                }
                let id = c.previousElementSibling?.attributes['name']?.match(/\d+/)[0] ?? '0'
                let isUp = c.querySelector(`a#comment_vote_up_${id}`)?.attributes['style']?.length > 0
                let isDown = c.querySelector(`a#comment_vote_down_${id}`)?.attributes['style']?.length > 0

                comments.push(new Comment({
                    id: id,
                    content: content,
                    time: time,
                    userName: name,
                    score: score,
                    voteStatus: isUp ? 1 : isDown ? -1 : 0,
                }))
            }

            return {
                comments: comments,
                maxPage: 1
            }
        },
        /**
         * [Optional] load comments
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param page {number}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<{comments: Comment[], maxPage: number?}>}
         */
        loadComments: async (comicId, subId, page, replyTo) => {
            let res = await Network.get(`${comicId}?hc=1`, {
                'cookie': 'nw=1'
            });
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body)
            let result = this.comic.parseComments(document)
            document.dispose()
            return result
        },
        /**
         * [Optional] send a comment, return any value to indicate success
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param content {string}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<any>}
         */
        sendComment: async (comicId, subId, content, replyTo) => {
            let res = await Network.post(comicId, {
                'Content-Type': 'application/x-www-form-urlencoded',
                'referer': comicId,
            }, `commenttext_new=${encodeURIComponent(content)}`)
            if(res.status >= 400) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body)
            if(document.querySelector('p.br')) {
                throw document.querySelector('p.br').text
            }
            return 'ok'
        },
        /**
         * [Optional] vote a comment
         * @param id {string} - comicId
         * @param subId {string?} - ComicDetails.subId
         * @param commentId {string} - commentId
         * @param isUp {boolean} - true for up, false for down
         * @param isCancel {boolean} - true for cancel, false for vote
         * @returns {Promise<number>} - new score
         */
        voteComment: async (id, subId, commentId, isUp, isCancel) => {
            if(this.apikey == null || this.uid == null) {
                throw "Login required"
            }

            let res = await Network.post(this.apiUrl, {
                'Content-Type': 'application/json'
            }, {
                'gid': this.parseUrl(id).id,
                'token': this.parseUrl(id).token,
                'method': 'votecomment',
                'comment_id': commentId,
                'comment_vote': isUp ? 1 : -1,
                'apikey': this.apikey,
                'apiuid': this.uid,
            })

            let json = JSON.parse(res.body)

            if(json.error) {
                throw json.error
            }

            return json.comment_score
        },
        archive: {
            getArchives: async (cid) => {
                let comicInfo = await this.comic.loadInfo(cid)
                let urlParseResult = this.parseUrl(cid)
                let gid = urlParseResult.id
                let token = urlParseResult.token
                let res = await Network.get(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {})
                if(res.status !== 200) {
                    throw `Invalid status code: ${res.status}`
                }
                let document = new HtmlDocument(res.body)
                let body = document.querySelector("div#db")
                let index = this.baseUrl.includes("exhentai") ? 1 : 3
                
                let archives = []
                
                // Parse H@H Download options from the table
                let hathTable = document.querySelector("table");
                if (hathTable) {
                    let hathCells = hathTable.querySelectorAll("td");
                    for (let cell of hathCells) {
                        let link = cell.querySelector("a");
                        if (link) {
                            // Extract resolution from onclick attribute
                            let onclick = link.attributes["onclick"];
                            let resolutionMatch = onclick.match(/do_hathdl\('([^']+)'\)/);
                            if (resolutionMatch) {
                                let resolution = resolutionMatch[1];
                                let linkText = link.text;
                                let paragraphs = cell.querySelectorAll("p");
                                let size = paragraphs.length > 1 ? paragraphs[1].text : "Unknown";
                                let cost = paragraphs.length > 2 ? paragraphs[2].text : "Unknown";
                                
                                archives.push({
                                    id: `h@h_${resolution}`,
                                    title: `H@H ${linkText}`,
                                    description: `Size: ${size}, Cost: ${cost}`,
                                });
                            }
                        } else {
                            // Skip disabled options (N/A) - don't add them to the list
                            // This prevents users from accidentally selecting unavailable options
                            let paragraphs = cell.querySelectorAll("p");
                            if (paragraphs.length > 0) {
                                let size = paragraphs.length > 1 ? paragraphs[1].text : "N/A";
                                let cost = paragraphs.length > 2 ? paragraphs[2].text : "N/A";
                                
                                // Only add if both size and cost are available (not "N/A")
                                if (size !== "N/A" && cost !== "N/A") {
                                    let resolutionText = paragraphs[0].text;
                                    archives.push({
                                        id: `h@h_${resolutionText.toLowerCase().replace('x', '')}`,
                                        title: `H@H ${resolutionText}`,
                                        description: `Cost: ${cost}, Size: ${size}`,
                                    });
                                }
                                // If size or cost is "N/A", we simply skip this option
                            }
                        }
                    }
                }
                
                // Original Download
                let origin = body.children[index]?.children[0];
                if (origin) {
                    let originCost = origin.querySelector("div > strong")?.text || "Unknown";
                    let originSize = origin.querySelector("p > strong")?.text || "Unknown";
                    archives.push({
                        id: '0',
                        title: 'Original',
                        description: `Cost: ${originCost}, Size: ${originSize}`,
                    });
                }
                
                // Resample Download
                let resample = body.children[index]?.children[1];
                if (resample) {
                    let resampleCost = resample.querySelector("div > strong")?.text || "Unknown";
                    let resampleSize = resample.querySelector("p > strong")?.text || "Unknown";
                    archives.push({
                        id: '1',
                        title: 'Resample',
                        description: `Cost: ${resampleCost}, Size: ${resampleSize}`,
                    });
                }
                
                document.dispose()
                return archives
            },
            getDownloadUrl: async (cid, aid) => {
                let urlParseResult = this.parseUrl(cid)
                let gid = urlParseResult.id
                let token = urlParseResult.token
                
                // Handle H@H Download options
                if (aid.startsWith('h@h_')) {
                    let resolution = aid.substring(4); // Remove 'h@h_' prefix
                    
                    // For H@H downloads, send the command directly to archiver.php
                    let hathRes = await Network.post(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {
                        "Content-Type": "application/x-www-form-urlencoded",
                    }, `hathdl_xres=${resolution}`)
                    
                    if (hathRes.status !== 200) {
                        throw `Failed to send H@H download command: ${hathRes.status}`
                    }
                    
                    // Parse response for any error messages
                    let hathDocument = new HtmlDocument(hathRes.body)
                    let errorElement = hathDocument.querySelector("p.br")
                    
                    if (errorElement) {
                        let errorMessage = errorElement.text
                        hathDocument.dispose()
                        
                        if (errorMessage.includes("H@H client")) {
                            throw "You need an H@H client associated with your account to use this feature"
                        } else if (errorMessage.includes("offline")) {
                            throw "Your H@H client appears to be offline. Please start it and try again"
                        } else if (errorMessage.includes("resolution")) {
                            throw "This gallery cannot be downloaded at the selected resolution"
                        } else {
                            throw errorMessage
                        }
                    }
                    
                    // Check for success message or assume success if no error
                    let successMessage = hathDocument.querySelector("p")?.text
                    hathDocument.dispose()
                    
                    let resolutionText = resolution === 'org' ? 'Original' : 
                                       resolution === '800' ? '800x' :
                                       resolution === '1280' ? '1280x' :
                                       resolution === '1920' ? '1920x' :
                                       resolution === '2560' ? '2560x' : resolution;
                    
                    // For H@H downloads, return a special value to indicate remote download
                    // This should close the window without creating a local download task
                    // let message = successMessage && successMessage.includes("successfully") 
                    //     ? `H@H download command sent successfully (${resolutionText}). Check your H@H client.`
                    //     : `H@H download command sent (${resolutionText}). Check your H@H client.`;
                    
                    // // Show success message to user
                    // UI.showMessage(message);
                    
                    // Return empty string to avoid type error and prevent download task creation
                    return "";
                }
                
                // Handle regular downloads (Original and Resample)
                let data;
                switch(aid) {
                    case '0':
                        data = "dltype=org&dlcheck=Download+Original+Archive";
                        break;
                    case '1':
                        data = "dltype=res&dlcheck=Download+Resample+Archive";
                        break;
                    default:
                        throw "Invalid archive type";
                }
                
                let res = await Network.post(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {
                    "Content-Type": "application/x-www-form-urlencoded",
                }, data)
                if (res.status !== 200) {
                    throw `Invalid status code: ${res.status}`
                }
                let document = new HtmlDocument(res.body)
                let link = document.querySelector("a")?.attributes["href"]
                if(!link) {
                    throw "Failed to get download link"
                }
                let res2 = await Network.get(link, {
                    'http_client': 'dart:io' // The server is uncomfortable with the default client
                })
                document.dispose()
                document = new HtmlDocument(res2.body)
                let link2 = document.querySelector("a")?.attributes["href"]
                document.dispose()
                function getHost(url) {
                    const regex = /^(?:https?:\/\/)?(?:www\.)?([^\/]+)/i;
                    const match = url.match(regex);
                    return match ? match[1] : null;
                }
                let host = getHost(link)
                let resultLink = "https://" + host + link2
                let test = await Network.sendRequest('HEAD', resultLink, {
                    'http_client': 'dart:io',
                }, null)
                if(test.status === 410) {
                    throw "IP quota exhausted."
                }
                return resultLink
            },
        },
        /**
         * [Optional] Handle tag click event
         * @param namespace {string}
         * @param tag {string}
         * @returns {{action: string, keyword: string, param: string?}}
         */
        onClickTag: (namespace, tag) => {
            if (namespace == "Category") {
                const categories = ["misc", "doujinshi", "manga", "artist cg", "game cg", "image set", "cosplay", "asian porn", "non-h", "western"];
                return {
                    page: "search",
                    attributes: {
                        'keyword': "",
                        'options': [categories.indexOf(tag.toLowerCase()).toString(), "", ""]
                    }
                };
            }
            if(tag.includes(' ')) {
                tag = `"${tag}"`
            }
            return {
                // 'search' or 'category'
                action: 'search',
                keyword: `${namespace}:${tag}`,
                // {string?} only for category action
                param: null,
            }
        },
        /**
         * [Optional] Handle links
         */
        link: {
            /**
             * set accepted domains
             */
            domains: [
                'e-hentai.org',
                'exhentai.org'
            ],
            /**
             * parse url to comic id
             * @param url {string}
             * @returns {string | null}
             */
            linkToId: (url) => {
                if(url.includes('?')) {
                    url = url.split('?')[0]
                }
                let reg = RegExp("https?://(e-|ex)hentai.org/g/(\\d+)/(\\w+)/?$")
                let match = reg.exec(url)
                if(match) {
                    return `${this.baseUrl}/g/${match[2]}/${match[3]}/`
                }
                return null
            }
        },
        enableTagsTranslate: true,
    }


    /*
    [Optional] settings related
    Use this.loadSetting to load setting
    ```
    let setting1Value = this.loadSetting('setting1')
    console.log(setting1Value)
    ```
     */
    settings = {
        domain: {
            // title
            title: "domain",
            // type: input, select, switch
            type: "select",
            // options
            options: [
                {
                    value: 'e-hentai.org',
                },
                {
                    value: 'exhentai.org',
                },
            ],
            default: 'e-hentai.org',
        },
        ehevent: {
            title: "ehevent",
            type: "switch",
            default: false
        },
        hvevent: {
            title: "hvevent",
            type: "switch",
            default: false
        },
    }

    // [Optional] translations for the strings in this config
    translation = {
        'zh_CN': {
            "domain": "域名",
            "ehevent": "触发黎明事件",
            "hvevent": "提示HV遭遇战",
            "hentaiverse": "你遇到了怪物！",
            "fight":"战斗",
            "cancel":"取消",
            "language": "语言",
            "artist": "画师",
            "male": "男性",
            "female": "女性",
            "mixed": "混合",
            "other": "其它",
            "parody": "原作",
            "character": "角色",
            "group": "团队",
            "cosplayer": "Coser",
            "reclass": "重新分类",
            "uploader": "上传者",
            "Languages": "语言",
            "Artists": "画师",
            "Characters": "角色",
            "Groups": "团队",
            "Tags": "标签",
            "Parodies": "原作",
            "Categories": "分类",
            "Category": "分类",
            "Min Stars": "最少星星",
            "Language": "语言",
            "H@H Original": "H@H 原版",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x", 
            "H@H 1920x": "H@H 1920x",
            "H@H 2560x": "H@H 2560x",
            "Original": "原版",
            "Resample": "重采样",
        },
        'zh_TW': {
            'domain': '域名',
            "ehevent": "觸發黎明事件",
            "hvevent": "提示HV遭遇戰",
            "hentaiverse": "你遇到了怪物！",
            "fight":"戰鬥",
            "cancel":"取消",
            "language": "語言",
            "artist": "畫師",
            "male": "男性",
            "female": "女性",
            "mixed": "混合",
            "other": "其他",
            "parody": "原作",
            "character": "角色",
            "group": "團隊",
            "cosplayer": "Coser",
            "reclass": "重新分類",
            "uploader": "上傳者",
            "Languages": "語言",
            "Artists": "畫師",
            "Characters": "角色",
            "Groups": "團隊",
            "Tags": "標籤",
            "Parodies": "原作",
            "Categories": "分類",
            "Category": "分類",
            "Min Stars": "最少星星",
            "Language": "語言",
            "H@H Original": "H@H 原版",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x",
            "H@H 1920x": "H@H 1920x", 
            "H@H 2560x": "H@H 2560x",
            "Original": "原版",
            "Resample": "重採樣",
        },
        'en_US': {
            "domain": "Domain",
            "ehevent": "Trigger Dawn Event",
            "hvevent": "HV Encounter Alert",
            "hentaiverse": "You have encountered a monster!",
            "fight": "Fight",
            "cancel": "Cancel",
            "language": "Language",
            "artist": "Artist",
            "male": "Male",
            "female": "Female",
            "mixed": "Mixed",
            "other": "Other",
            "parody": "Parody",
            "character": "Character",
            "group": "Group",
            "cosplayer": "Cosplayer",
            "reclass": "Reclass",
            "uploader": "Uploader",
            "Languages": "Languages",
            "Artists": "Artists",
            "Characters": "Characters",
            "Groups": "Groups",
            "Tags": "Tags",
            "Parodies": "Parodies",
            "Categories": "Categories",
            "Category": "Category",
            "Min Stars": "Min Stars",
            "Language": "Language",
            "H@H Original": "H@H Original",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x",
            "H@H 1920x": "H@H 1920x",
            "H@H 2560x": "H@H 2560x",
            "Original": "Original",
            "Resample": "Resample"
        },
    }
}


export default __idj_wrapSource(new Ehentai());
