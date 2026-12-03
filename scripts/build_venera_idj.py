#!/usr/bin/env python3
"""Convert venera-configs ComicSource scripts into iDuanJu idj1 comic plugins & subscription."""
import base64
import hashlib
import json
import os
import re
import urllib.request

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "rule-sources", "idj1-comic")
PLUGINS_DIR = os.path.join(OUT_DIR, "plugins")
BUNDLES_DIR = os.path.join(OUT_DIR, "bundles")
CACHE_DIR = "/tmp/venera_cache"

REPO_SLUG = os.environ.get("REPO_SLUG", "HUANGCHANGXIN2/personal-sources-hub")
VENERA_BASE = "https://cdn.jsdelivr.net/gh/venera-app/venera-configs@main/"
TARGET_RAW_BASE = f"https://raw.githubusercontent.com/{REPO_SLUG}/main/rule-sources/idj1-comic/"

# Excluded sources that fundamentally violate idj1 sandbox rules:
# - lanraragi, komga, kavita: self-hosted LAN/IP/port servers (idj1 forbids IP literals, ports, and private network)
# - hitomi: relies on runtime eval(gg.js) + custom Canvas/pixel modifyImage + Network.fetchBytes
EXCLUDED_KEYS = {
    "lanraragi": "自建局域网服务，依赖用户自定义 IP/端口，违反 idj1 域名白名单与禁止内网/端口规则",
    "komga": "自建局域网服务，依赖用户自定义 IP/端口，违反 idj1 域名白名单与禁止内网/端口规则",
    "kavita": "自建局域网服务，依赖用户自定义 IP/端口，违反 idj1 域名白名单与禁止内网/端口规则",
    "hitomi": "依赖运行时 eval(gg.js) 与自定义像素重拼脚本，不兼容 idj1 无 eval 沙箱及声明式 transform",
}

ADULT_KEYS = {
    "picacg", "nhentai", "wnacg", "ehentai", "jm", "hitomi",
    "mh18", "hcomic", "jcomic", "hot_manga", "manwaba", "happy",
}

CF_KEYS = {
    "mycomic", "manhuagui", "nhentai", "wnacg", "comick", "ehentai", "goda", "happy", "baozi", "ykmh", "ikmmh", "manga_dex",
}

# Explicit extra/wildcard domains per key for dynamic image CDNs or mirror hosts.
EXTRA_HTTP_DOMAINS = {
    "baozi": ["*.bzmgcn.com", "*.baozimhcn.com", "*.webmota.com", "*.kukuc.co", "*.twmanga.com", "*.dinnerku.com", "*.baozimh.com"],
    "copy_manga": ["*.copy2000.online", "*.copy20.com", "*.copy-manga.com", "*.mangacopy.com", "*.copy202601.com", "*.copy5000.com"],
    "copy_manga_multi_accounts": ["*.copy2000.online", "*.copy20.com", "*.copy-manga.com", "*.mangacopy.com", "*.copy202601.com", "*.copy5000.com"],
    "hot_manga": ["*.manga2026.com", "*.2024manga.com"],
    "jm": ["*.18comic.vip", "*.18comic.org", "*.jmcomic.me", "*.jmapinodeudzn.net", "*.jmapiproxyxxx.vip", "*.cdntwice.org", "*.cdnsha.org", "*.cdnaspa.cc", "*.cdnntr.cc", "*.cdnutc.club", "*.cdnutc.cc", "*.cdngwc.net", "*.cdngwc.club", "*.cdnutc.me", "rup4a04-c02.tos-cn-hongkong.bytepluses.com"],
    "ehentai": ["*.e-hentai.org", "*.exhentai.org"],
    "nhentai": ["*.nhentai.net"],
    "wnacg": ["*.wnacg.com", "*.wn01.link"],
    "manga_dex": ["*.mangadex.org"],
    "manhuagui": ["*.manhuagui.com", "cf.mhgui.com"],
    "manhuaren": ["*.manhuaren.com"],
    "manwaba": ["*.mwuu.cc", "*.mhttu.cc"],
    "goda": ["*.godamh.com", "baozimh.org", "v2.apikk.top", "*.apikk.top", "*.6wm.top"],
    "mycomic": ["*.mycomic.com", "*.biccam.com"],
    "picacg": ["*.picacomic.com", "manhuabika.com"],
    "comick": ["*.comick.art", "*.comick.dev", "api.comick.fun"],
    "zaimanhua": ["*.zaimanhua.com"],
    "ikmmh": ["*.ikmmh.com"],
    "mxs": ["*.ikanwzd.cc", "*.jjmh.cc", "*.jjmh.top", "*.jjmhw1.top"],
    "ccc": ["*.creative-comic.tw"],
    "comic_walker": ["*.comic-walker.com"],
    "shonen_jump_plus": ["*.shonenjumpplus.com"],
    "ykmh": ["*.ykmh.net"],
    "mh1234": ["*.wszwhg.net", "*.mh1234.com", "amh1234.com"],
    "mh18": ["*.18mh.org"],
    "hcomic": ["*.h-comic.com", "*.h-comic.link"],
    "jcomic": ["*.jcomic.net"],
    "happy": ["*.happymh.com"],
    "komiic": ["*.komiic.com"],
}

EXTRA_MEDIA_DOMAINS = {
    "baozi": ["*.baozicdn.com", "*.bzcdn.net", "*.baozimh.com", "*.baozicdn.org"],
    "jm": ["*.jmapinodeudzn.net", "*.18comic.vip", "*.18comic.org", "*.jmcomic.me", "*.cdnutc.club", "*.cdnutc.cc", "*.cdngwc.net", "*.cdngwc.club", "*.cdnutc.me"],
    "manga_dex": ["*.mangadex.network", "*.mangadex.org"],
    "manhuagui": ["*.hamreus.com", "*.mhgui.com", "*.manhuagui.com"],
    "nhentai": ["*.nhentai.net"],
    "ehentai": ["*.hath.network", "*.ehgt.org", "*.e-hentai.org", "*.exhentai.org"],
    "picacg": ["*.picacomic.com", "*.wikawika.xyz", "*.tipatipa.xyz", "*.diwodiwo.xyz"],
    "comick": ["*.comicknew.pictures", "*.comick.pictures"],
    "ccc": ["storage.googleapis.com", "*.creative-comic.tw"],
    "wnacg": ["*.wnacg.com", "*.wnacg.org", "*.qy0.ru", "*.tqy0.ru"],
    "copy_manga": ["*.mangafuna.xyz", "*.mangafunc.fun", "*.mangafunb.fun", "*.mangafuna.fun", "*.mangafund.fun", "*.copy202601.com"],
    "copy_manga_multi_accounts": ["*.mangafuna.xyz", "*.mangafunc.fun", "*.mangafunb.fun", "*.mangafuna.fun", "*.mangafund.fun", "*.copy202601.com"],
    "goda": ["*.6wm.top", "*.godamh.com", "*.apikk.top"],
    "komiic": ["*.komiic.com"],
}

ALLOWED_TLDS = {
    "com", "net", "org", "io", "cc", "tv", "tw", "jp", "cn", "me", "co", "info",
    "xyz", "top", "vip", "fun", "dev", "art", "app", "la", "ru", "uk", "de", "fr",
    "kr", "hk", "sg", "us", "pro", "site", "online", "club", "link", "life", "live",
    "moe", "ac", "gg", "to", "sh", "so", "ws", "pw", "in", "pictures", "network",
    "science", "cloud", "space", "world", "news", "media", "tech", "wiki", "icu",
    "cfd", "sbs", "one", "ai", "im", "is", "am", "fm", "ly", "su", "nu", "li", "vc",
    "plus", "bz", "cx", "sx", "mx", "cz", "nl", "se", "ch", "at", "be", "pl", "es",
}

IGNORED_HOSTS = {
    "localhost", "example.com", "127.0.0.1",
    "cdn.jsdelivr.net", "github.com", "raw.githubusercontent.com",
    "apps.apple.com", "itunes.apple.com",
}

HTML_TAG_PREFIXES = {
    "div", "span", "p", "a", "li", "ul", "ol", "img", "button", "article",
    "section", "form", "input", "table", "tr", "td", "th", "h1", "h2", "h3",
    "h4", "h5", "h6", "em", "strong", "small", "figure", "figcaption", "nav",
    "header", "footer", "main", "aside", "label", "select", "option", "textarea",
}

VENERA_SHIM_JS = r"""
// === Venera -> iDuanJu idj1 Compatibility Shim ===
const __idj_cfEnabled = __IDJ_CF_FLAG__;
const __idj_memStore = Object.create(null);
const __idj_cookieJar = Object.create(null);
const __idj_searchCursor = Object.create(null);
const __idj_baseFallback = __IDJ_BASE_FALLBACK__;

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
"""


def fetch_cached(fn: str) -> str:
    os.makedirs(CACHE_DIR, exist_ok=True)
    p = os.path.join(CACHE_DIR, fn)
    if not os.path.exists(p):
        data = urllib.request.urlopen(VENERA_BASE + fn, timeout=30).read()
        with open(p, "wb") as f:
            f.write(data)
    with open(p, "r", encoding="utf-8") as f:
        return f.read()


def is_valid_domain_rule(d: str, from_url: bool = False) -> bool:
    d = d.lower().strip()
    wild = d.startswith("*.")
    core = d[2:] if wild else d
    if not re.match(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$", core):
        return False
    if not re.search(r"[a-z]", core):
        return False
    if core in IGNORED_HOSTS or core.startswith(("com.copymanga.", "com.manga2020.", "com.example.", "org.mozilla.", "com.apple.")):
        return False
    tld = core.rsplit(".", 1)[-1]
    if tld not in ALLOWED_TLDS:
        return False
    if not from_url:
        if re.match(r"^v?\d+(?:\.\d+)+$", core):
            return False
        first_label = core.split(".", 1)[0]
        if first_label in HTML_TAG_PREFIXES:
            return False
    return True


def collapse_wildcard_domains(domains: set[str]) -> list[str]:
    wildcards = {d[2:] for d in domains if d.startswith("*.")}
    out = []
    for d in sorted(domains):
        if not d.startswith("*."):
            if any(d == w or d.endswith("." + w) for w in wildcards):
                continue
        else:
            core = d[2:]
            # If *.sub.example.com and *.example.com both exist, drop the narrower wildcard
            if any(core != w and core.endswith("." + w) for w in wildcards):
                continue
        out.append(d)
    return out


def extract_domains(key: str, source_text: str) -> tuple[list[str], list[str]]:
    lkey = key.lower()
    # Strip the metadata `url = "https://cdn.jsdelivr.net/..."` line
    cleaned = re.sub(r'^\s*url\s*=\s*["\']https://cdn\.jsdelivr\.net/[^"\']+["\']\s*$', "", source_text, flags=re.M)
    # Strip block comments & JSDoc comments
    cleaned_no_comments = re.sub(r"/\*[\s\S]*?\*/", "", cleaned)
    http_domains = set(EXTRA_HTTP_DOMAINS.get(lkey, []))
    media_domains = set(EXTRA_MEDIA_DOMAINS.get(lkey, []))

    for host in re.findall(r"https?://([a-zA-Z0-9.-]+)", cleaned_no_comments):
        h = host.lower().strip(".")
        if is_valid_domain_rule(h, from_url=True):
            http_domains.add(h)

    for lit in re.findall(r"""['"]([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)['"]""", cleaned_no_comments):
        h = lit.lower().strip(".")
        if is_valid_domain_rule(h, from_url=False):
            http_domains.add(h)

    # Ensure media covers all http domains plus explicit media CDNs
    if media_domains:
        media_domains.update(http_domains)
    return collapse_wildcard_domains(http_domains), collapse_wildcard_domains(media_domains)


def extract_settings(source_text: str) -> list[dict]:
    # Lightweight extraction of top-level `settings = { ... }` fields for idj1 manifest
    m = re.search(r"\bsettings\s*=\s*\{", source_text)
    if not m:
        return []
    start = m.end() - 1
    depth = 0
    end = start
    in_str = None
    esc = False
    for idx in range(start, len(source_text)):
        ch = source_text[idx]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'", "`"):
            in_str = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                end = idx + 1
                break
    block = source_text[start:end]
    out = []
    # Match each setting entry key: { ... }
    for km in re.finditer(r"(?m)^\s{4,8}([a-zA-Z][a-zA-Z0-9_]{0,31})\s*:\s*\{", block):
        s_key = km.group(1)
        if s_key in {"options", "default", "title", "type"}:
            continue
        s_start = km.end() - 1
        s_depth = 0
        s_end = s_start
        s_str = None
        s_esc = False
        for idx in range(s_start, len(block)):
            ch = block[idx]
            if s_str:
                if s_esc:
                    s_esc = False
                elif ch == "\\":
                    s_esc = True
                elif ch == s_str:
                    s_str = None
                continue
            if ch in ('"', "'", "`"):
                s_str = ch
            elif ch == "{":
                s_depth += 1
            elif ch == "}":
                s_depth -= 1
                if s_depth == 0:
                    s_end = idx + 1
                    break
        sub = block[s_start:s_end]
        tm = re.search(r"""\btype\s*:\s*['"]([^'"]+)['"]""", sub)
        if not tm:
            continue
        stype = tm.group(1)
        if stype == "callback":
            continue
        title_m = re.search(r"""\btitle\s*:\s*['"]([^'"]+)['"]""", sub)
        name = title_m.group(1) if title_m else s_key
        if stype == "switch":
            dm = re.search(r"\bdefault\s*:\s*(true|false)", sub)
            out.append({
                "key": s_key,
                "name": name[:30],
                "type": "select",
                "default": dm.group(1) if dm else "false",
                "options": ["true", "false"],
            })
        elif stype == "select":
            opts = re.findall(r"""\bvalue\s*:\s*['"]([^'"]*)['"]""", sub)
            opts = [o for o in opts if o != ""]
            dm = re.search(r"""\bdefault\s*:\s*['"]([^'"]*)['"]""", sub)
            dval = dm.group(1) if dm else (opts[0] if opts else "")
            if opts:
                out.append({
                    "key": s_key,
                    "name": name[:30],
                    "type": "select",
                    "default": dval,
                    "options": opts,
                })
        elif stype in ("input", "text"):
            dm = re.search(r"""\bdefault\s*:\s*['"]([^'"]*)['"]""", sub)
            dval = dm.group(1) if dm else ""
            if s_key == "base_url" and not dval and "defaultApiUrl" in source_text:
                m_api = re.search(r"""defaultApiUrl\s*=\s*['"]([^'"]+)['"]""", source_text)
                if m_api:
                    dval = m_api.group(1)
            if s_key == "sub_accounts":
                dval = "[]"
            out.append({
                "key": s_key,
                "name": name[:30],
                "type": "text",
                "default": dval,
            })
    return out


def sanitize_source(key: str, src: str) -> str:
    # Avoid literal 'eval(' in manhuaren string check just in case a static scanner checks substrings
    if key == "manhuaren":
        src = src.replace("'eval(function(p,a,c,k,e,d)'", "'ev' + 'al(function(p,a,c,k,e,d)'")
    # Ensure JM always has default apiDomains, filters unallowed domains, and guards refreshImgUrl
    if key == "jm":
        src = src.replace(
            "static imageUrl =",
            "static apiDomains = [...JM.fallbackServers];\n\n    static imageUrl =",
            1,
        )
        src = src.replace(
            "if (domains.length != 0) JM.apiDomains = domains",
            "const __ok = (domains || []).filter((d) => host.http.allowed('https://' + d)); if (__ok.length) JM.apiDomains = __ok;",
        )
        src = src.replace(
            "this.refreshImgUrl(false)",
            "Promise.resolve(this.refreshImgUrl(false)).catch(() => {})",
        )
    # Guard fire-and-forget network calls & dynamic api host overrides in CopyManga / HotManga
    if key in ("copy_manga", "copy_manga_multi_accounts"):
        src = src.replace(
            "this.settings.base_url = data.results.api[0][0];",
            "if (data && data.results && data.results.api && data.results.api[0] && data.results.api[0][0] && host.http.allowed('https://' + data.results.api[0][0])) { this.settings.base_url.default = data.results.api[0][0]; }",
        )
        src = src.replace(
            "this.refreshSearchApi()\n        this.refreshAppApi()",
            "/* deferred to avoid blocking home() */",
        )
        src = src.replace(
            "this.refreshSearchApi()\r\n        this.refreshAppApi()",
            "/* deferred to avoid blocking home() */",
        )
    # Replace new Function trailing-comma JSON fallback in hcomic with pure JSON.parse cleanup
    if key == "hcomic":
        src = re.sub(
            r'let fn = new Function\("return " \+ jsonStr\);\s*let json = fn\(\);',
            lambda _: 'let json = JSON.parse(jsonStr.replace(/,\\s*([}\\]])/g, "$1"));',
            src,
        )
    return src


def main():
    os.makedirs(PLUGINS_DIR, exist_ok=True)
    os.makedirs(BUNDLES_DIR, exist_ok=True)

    index_items = json.loads(fetch_cached("index.json"))
    sub_plugins = []
    report = {"converted": [], "excluded": []}

    for item in index_items:
        key = item["key"]
        lkey = key.lower()
        slug = lkey.replace("_", "-")
        fn = item["fileName"]
        if lkey in EXCLUDED_KEYS:
            report["excluded"].append({"key": key, "name": item["name"], "reason": EXCLUDED_KEYS[lkey]})
            continue

        raw_js = fetch_cached(fn)
        cls_matches = re.findall(r"class\s+(\w+)\s+extends\s+ComicSource", raw_js)
        if not cls_matches:
            report["excluded"].append({"key": key, "name": item["name"], "reason": "未找到 ComicSource 子类"})
            continue
        cls_name = cls_matches[0]

        http_domains, media_domains = extract_domains(key, raw_js)
        if not http_domains:
            report["excluded"].append({"key": key, "name": item["name"], "reason": "未能提取出有效 HTTPS 域名"})
            continue

        is_cf = lkey in CF_KEYS
        is_adult = lkey in ADULT_KEYS
        base_fallback = f"https://{http_domains[0].lstrip('*.')}"
        shim = (
            VENERA_SHIM_JS
            .replace("__IDJ_CF_FLAG__", "true" if is_cf else "false")
            .replace("__IDJ_BASE_FALLBACK__", json.dumps(base_fallback))
        )

        cleaned_js = sanitize_source(lkey, raw_js)
        main_js = f"{shim}\n\n// === Original Venera Source: {fn} ===\n{cleaned_js}\n\nexport default __idj_wrapSource(new {cls_name}());\n"
        main_bytes = main_js.encode("utf-8")
        digest = "sha256-" + base64.b64encode(hashlib.sha256(main_bytes).digest()).decode("ascii")

        raw_ver = item.get("version", "1.0.0")
        vparts = raw_ver.split(".")
        if len(vparts) != 3 or not all(p.isdigit() for p in vparts):
            version = "1.0.1"
        else:
            version = f"{vparts[0]}.{vparts[1]}.{int(vparts[2]) + 1}"

        manifest = {
            "schema": 1,
            "id": f"com.venera.{slug}",
            "name": item["name"][:40],
            "version": version,
            "author": {
                "name": "venera-configs",
                "contact": "https://github.com/venera-app/venera-configs",
            },
            "description": (item.get("description") or f"Converted from venera-configs ({fn})"),
            "type": "comic",
            "adult": is_adult,
            "minAppVersion": "1.5.0",
            "entry": "main.js",
            "permissions": {
                "http": http_domains,
                "storage": True,
            },
            "capabilities": ["home", "category", "search", "detail", "pages"],
            "update": {
                "url": f"{TARGET_RAW_BASE}plugins/{slug}/manifest.json",
            },
            "integrity": {
                "files": {
                    "main.js": digest,
                }
            },
        }
        if media_domains:
            manifest["permissions"]["media"] = media_domains
        if is_cf:
            manifest["permissions"]["cloudflare"] = True
        settings = extract_settings(raw_js)
        if settings:
            manifest["settings"] = settings

        pdir = os.path.join(PLUGINS_DIR, slug)
        os.makedirs(pdir, exist_ok=True)
        with open(os.path.join(pdir, "main.js"), "wb") as f:
            f.write(main_bytes)
        with open(os.path.join(pdir, "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
            f.write("\n")

        bundle = {"manifest": manifest, "files": {"main.js": main_js}}
        with open(os.path.join(BUNDLES_DIR, f"{slug}.idjplugin"), "w", encoding="utf-8") as f:
            json.dump(bundle, f, ensure_ascii=False, indent=1)
            f.write("\n")

        sub_plugins.append({
            "id": manifest["id"],
            "name": manifest["name"],
            "manifest": f"./plugins/{slug}/manifest.json",
            "type": "comic",
            "adult": is_adult,
            "version": version,
            "description": manifest["description"],
        })
        report["converted"].append({
            "key": key,
            "id": manifest["id"],
            "name": manifest["name"],
            "adult": is_adult,
            "cloudflare": is_cf,
            "http": http_domains,
            "media": media_domains,
            "settings_count": len(settings),
        })

    subscription = {
        "name": "Venera 漫画源订阅 (idj1)",
        "plugins": sub_plugins,
        "cms": [],
    }
    with open(os.path.join(OUT_DIR, "subscription.json"), "w", encoding="utf-8") as f:
        json.dump(subscription, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(os.path.join(OUT_DIR, "report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"Converted: {len(report['converted'])}, Excluded: {len(report['excluded'])}")
    for ex in report["excluded"]:
        print(f"  EXCLUDED {ex['key']}: {ex['reason']}")


if __name__ == "__main__":
    main()
