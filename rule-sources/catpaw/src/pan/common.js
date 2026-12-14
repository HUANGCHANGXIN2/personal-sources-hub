'use strict';

// [INPUT]: 依赖 Node 18 内置 global fetch 与 URL
// [OUTPUT]: 导出网盘共享工具：视频/字幕后缀识别、分享链接解析、自然排序、脱敏错误构造、带超时 JSON 请求与播放链接 TTL 缓存
// [POS]: rule-sources/catpaw/src/pan 的公共基础设施模块，供 quark.js、uc.js 与 index.js 复用
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm', 'm4v', 'ts', 'm2ts',
  'mts', 'mpg', 'mpeg', 'rmvb', 'rm', '3gp', 'vob', 'ogv', 'm3u8', 'iso',
]);

const SUBTITLE_EXTENSIONS = new Set([
  'srt', 'ass', 'ssa', 'vtt', 'sub', 'idx', 'sup',
]);

const NOISE_DIR_PATTERN = /(?:^|[\s_\-[【(])(?:广告|宣传|推广|关注|公众号|群|福利|免责|说明|教程|防失联)(?:$|[\s_\-\]】)])/i;

function getExtension(fileName) {
  const name = String(fileName || '').trim();
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

const NON_VIDEO_EXTENSIONS = new Set([
  'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz',
  'srt', 'ass', 'ssa', 'vtt', 'sub', 'idx', 'sup',
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg',
  'nfo', 'txt', 'md', 'pdf', 'doc', 'docx', 'apk', 'exe', 'dmg', 'torrent',
]);

const DISGUISED_VIDEO_MIN_BYTES = 50 * 1024 * 1024;

function isVideoFile(item) {
  if (!item || item.dir) return false;
  const ext = getExtension(item.file_name || item.name);
  if (ext && VIDEO_EXTENSIONS.has(ext)) return true;
  if (Number(item.category) === 1 && !SUBTITLE_EXTENSIONS.has(ext)) return true;
  // Support anti-censorship disguised large video files (e.g. 12GB .mp3)
  if (Number(item.size) >= DISGUISED_VIDEO_MIN_BYTES && (!ext || !NON_VIDEO_EXTENSIONS.has(ext))) return true;
  return false;
}

function isSubtitleFile(item) {
  if (!item || item.dir) return false;
  const ext = getExtension(item.file_name || item.name);
  return Boolean(ext && SUBTITLE_EXTENSIONS.has(ext));
}

function isNoiseDir(dirName) {
  return NOISE_DIR_PATTERN.test(String(dirName || '').trim());
}

function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return idx === 0 ? `${val}${units[idx]}` : `${val.toFixed(val >= 100 ? 0 : 1)}${units[idx]}`;
}

function extractEpisodeNumber(label, fallbackIndex) {
  const text = String(label || '');
  const match =
    text.match(/第\s*(\d{1,4})\s*[集话話期回]/) ||
    text.match(/(?:^|[^a-z0-9])s\d{1,2}e(\d{1,4})(?:[^0-9]|$)/i) ||
    text.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})(?:[^0-9]|$)/i) ||
    text.match(/(?:^|[\s._\-[【(])(\d{1,4})(?=\s*(?:\.|纯享|4k|2160|1080|720|hevc|x265|hdr|web|hd|mp4|mkv|\[|$))/i);
  if (match) return parseInt(match[1], 10);
  return typeof fallbackIndex === 'number' ? fallbackIndex + 1 : 1;
}

function naturalCompare(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  const re = /(\d+|\D+)/g;
  const ta = sa.match(re) || [];
  const tb = sb.match(re) || [];
  const len = Math.min(ta.length, tb.length);
  for (let i = 0; i < len; i += 1) {
    const pa = ta[i];
    const pb = tb[i];
    if (pa === pb) continue;
    const na = /^\d+$/.test(pa) ? Number(pa) : NaN;
    const nb = /^\d+$/.test(pb) ? Number(pb) : NaN;
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      if (na !== nb) return na - nb;
    } else {
      const cmp = pa.localeCompare(pb, 'zh-CN');
      if (cmp !== 0) return cmp;
    }
  }
  return ta.length - tb.length;
}

function sanitizeErrorMessage(raw, fallback = '网盘接口请求失败，请检查分享状态与登录凭据') {
  const text = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback;
  return text
    .replace(/https?:\/\/\S+/gi, '[链接]')
    .replace(/(cookie|token|stoken|authorization|password|pwd|ut)\s*[:=]\s*[^\s,;"'}]+/gi, '$1=***')
    .slice(0, 180);
}

function createProviderError(prefix, response, fallbackMessage) {
  const raw =
    (typeof response?.message === 'string' && response.message) ||
    (typeof response?.msg === 'string' && response.msg) ||
    fallbackMessage;
  const message = sanitizeErrorMessage(raw, fallbackMessage);
  const code = Number(response?.code);
  const codeSuffix = Number.isFinite(code) && code !== 0 ? `（${code}）` : '';
  const err = new Error(`${prefix}${codeSuffix}：${message}`);
  if (Number.isFinite(code)) err.providerCode = code;
  return err;
}

function parseShareUrl(rawUrl) {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  let provider = '';
  if (/pan\.quark\.cn\/s\//i.test(input)) {
    provider = 'quark';
  } else if (/drive\.uc\.cn\/s\//i.test(input)) {
    provider = 'uc';
  } else {
    return null;
  }

  const pwdIdMatch = input.match(/\/s\/([a-zA-Z0-9]+)/);
  if (!pwdIdMatch) return null;
  const pwdId = pwdIdMatch[1];

  let passcode = '';
  try {
    const u = new URL(input);
    passcode =
      u.searchParams.get('pwd') ||
      u.searchParams.get('passcode') ||
      u.searchParams.get('code') ||
      '';
  } catch (_) {
    const pm = input.match(/[?&](?:pwd|passcode|code)=([a-zA-Z0-9]+)/i);
    if (pm) passcode = pm[1];
  }

  return {
    provider,
    pwdId,
    passcode: passcode.trim(),
    url: input,
  };
}

async function fetchJson(url, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 15000,
    retries = 1,
  } = options;

  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const init = {
        method,
        headers,
        signal: controller.signal,
      };
      if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
        init.body = typeof body === 'string' ? body : JSON.stringify(body);
      }
      const response = await fetch(url, init);
      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : {};
      } catch (_) {
        data = { status: response.status, message: text.slice(0, 200) };
      }
      if (response.status >= 500 && attempt < retries) {
        await sleep(350 * (attempt + 1));
        continue;
      }
      return {
        ok: response.ok,
        status: response.status,
        headers: response.headers,
        data,
      };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await sleep(350 * (attempt + 1));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(sanitizeErrorMessage(lastError && lastError.message, '网络请求超时或失败'));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cookieFingerprint(cookie) {
  const s = String(cookie || '').trim();
  if (!s) return 'anon';
  let hash = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

class PlayCache {
  constructor(ttlMs = 5 * 60 * 1000, maxSize = 200) {
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
    this.store = new Map();
  }

  _key(cacheKey, quality) {
    return `${String(cacheKey || '')}::${String(quality || 'default')}`;
  }

  get(cacheKey, quality = 'default') {
    const k = this._key(cacheKey, quality);
    const entry = this.store.get(k);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(k);
      return null;
    }
    return entry.value;
  }

  put(cacheKey, quality, value) {
    const k = this._key(cacheKey, quality);
    if (this.store.size >= this.maxSize && !this.store.has(k)) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(k, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  clear() {
    this.store.clear();
  }
}

function encodeBase64Url(value) {
  return Buffer.from(String(value), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function decodeBase64Url(value) {
  if (!value) return '';
  const padded = String(value).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
}

module.exports = {
  VIDEO_EXTENSIONS,
  SUBTITLE_EXTENSIONS,
  getExtension,
  isVideoFile,
  isSubtitleFile,
  isNoiseDir,
  formatSize,
  extractEpisodeNumber,
  naturalCompare,
  sanitizeErrorMessage,
  createProviderError,
  parseShareUrl,
  fetchJson,
  sleep,
  cookieFingerprint,
  PlayCache,
  encodeBase64Url,
  decodeBase64Url,
};
