'use strict';

const http = require('http');
const https = require('https');
const zlib = require('zlib');

// Sensitive account/cloud-drive hosts keep strict TLS verification.
const STRICT_TLS_SUFFIXES = [
  'quark.cn',
  'uc.cn',
  'aliyundrive.com',
  'alipan.com',
  '115.com',
  'baidu.com',
  '123pan.com',
  '123pan.cn',
  '189.cn',
  'bilibili.com',
  'douban.com',
  'github.com',
  'githubusercontent.com',
];

function isStrictTlsHost(rawHost) {
  if (typeof rawHost !== 'string') return false;
  const host = rawHost.trim().toLowerCase().replace(/\.+$/, '');
  if (!host) return false;
  return STRICT_TLS_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith('.' + suffix)
  );
}

function normalizeHeaders(headers) {
  const out = {};
  if (!headers || typeof headers !== 'object') return out;
  for (const [k, v] of Object.entries(headers)) {
    if (v === undefined || v === null) continue;
    out[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v);
  }
  return out;
}

function decompressBuffer(buf, encoding) {
  if (!buf || !buf.length) return buf || Buffer.alloc(0);
  const enc = String(encoding || '').trim().toLowerCase();
  try {
    if (enc === 'gzip' || enc === 'x-gzip') return zlib.gunzipSync(buf);
    if (enc === 'deflate') {
      try {
        return zlib.inflateSync(buf);
      } catch (_) {
        return zlib.inflateRawSync(buf);
      }
    }
    if (enc === 'br' && typeof zlib.brotliDecompressSync === 'function') {
      return zlib.brotliDecompressSync(buf);
    }
  } catch (_) {
    // Fall back to raw buffer if server mislabels Content-Encoding
  }
  return buf;
}

function buildRequestHeaders(inputHeaders, bodyBuf) {
  const headers = {};
  if (inputHeaders && typeof inputHeaders === 'object') {
    for (const [k, v] of Object.entries(inputHeaders)) {
      if (v === undefined || v === null) continue;
      headers[k] = String(v);
    }
  }
  const hasKey = (target) =>
    Object.keys(headers).some((k) => k.toLowerCase() === target);
  if (!hasKey('accept-encoding')) {
    headers['Accept-Encoding'] = 'gzip, deflate, br';
  }
  if (!hasKey('accept')) {
    headers['Accept'] = '*/*';
  }
  if (bodyBuf && bodyBuf.length > 0 && !hasKey('content-length')) {
    headers['Content-Length'] = String(bodyBuf.length);
  }
  return headers;
}

function toBodyBuffer(rawBody) {
  if (rawBody === undefined || rawBody === null) return null;
  if (Buffer.isBuffer(rawBody)) return rawBody;
  if (ArrayBuffer.isView(rawBody)) {
    return Buffer.from(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength);
  }
  if (rawBody instanceof ArrayBuffer) {
    return Buffer.from(rawBody);
  }
  if (typeof URLSearchParams === 'function' && rawBody instanceof URLSearchParams) {
    return Buffer.from(rawBody.toString(), 'utf8');
  }
  if (typeof rawBody === 'string') {
    return Buffer.from(rawBody, 'utf8');
  }
  return Buffer.from(JSON.stringify(rawBody), 'utf8');
}

function makeAbortError() {
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function singleRequest(targetUrl, options) {
  return new Promise((resolve, reject) => {
    const signal = options.signal;
    if (signal && signal.aborted) {
      reject(makeAbortError());
      return;
    }

    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (err) {
      reject(err);
      return;
    }

    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const method = String(options.method || 'GET').toUpperCase();
    const timeout = Math.max(1000, Number(options.timeout) || 15000);

    let bodyBuf = null;
    const rawBody = options.body !== undefined ? options.body : options.data;
    if (rawBody !== undefined && rawBody !== null && method !== 'GET' && method !== 'HEAD') {
      bodyBuf = toBodyBuffer(rawBody);
    }

    const headers = buildRequestHeaders(options.headers, bodyBuf);
    const reqOpts = {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: `${parsed.pathname}${parsed.search}`,
      method,
      headers,
      timeout,
    };

    if (isHttps) {
      reqOpts.rejectUnauthorized =
        options.rejectUnauthorized !== undefined
          ? Boolean(options.rejectUnauthorized)
          : isStrictTlsHost(parsed.hostname);
    }

    let settled = false;
    let onAbort = null;
    const cleanup = () => {
      clearTimeout(hardTimer);
      if (signal && onAbort && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
    };
    const done = (fn, val) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn(val);
    };

    const request = transport.request(reqOpts, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const rawBuf = Buffer.concat(chunks);
        const decoded = decompressBuffer(rawBuf, res.headers['content-encoding']);
        const content = options.buffer ? decoded : decoded.toString('utf8');
        done(resolve, {
          code: res.statusCode || 0,
          headers: normalizeHeaders(res.headers),
          rawHeaders: res.headers,
          content,
          body: content,
          url: targetUrl,
        });
      });
      res.on('error', (err) => done(reject, err));
    });

    if (signal && typeof signal.addEventListener === 'function') {
      onAbort = () => {
        const abortErr = makeAbortError();
        try {
          request.destroy(abortErr);
        } catch (_) {}
        done(reject, abortErr);
      };
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const hardTimer = setTimeout(() => {
      try {
        request.destroy(new Error(`Request timeout after ${timeout}ms`));
      } catch (_) {}
      done(reject, new Error(`Request timeout after ${timeout}ms`));
    }, timeout + 500);

    request.on('timeout', () => {
      try {
        request.destroy(new Error(`Socket timeout after ${timeout}ms`));
      } catch (_) {}
    });
    request.on('error', (err) => done(reject, err));

    if (bodyBuf && bodyBuf.length > 0) {
      request.write(bodyBuf);
    }
    request.end();
  });
}

async function req(url, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const maxRedirects = opts.redirect === false || opts.redirect === 0 ? 0 : 8;
  const methodUpper = String(opts.method || 'GET').toUpperCase();
  const maxAttempts = methodUpper === 'GET' && opts.retry !== false ? 2 : 1;
  const initialUrl = String(url || '').trim();

  if (!/^https?:\/\//i.test(initialUrl)) {
    return { code: 0, headers: {}, content: '', body: '', error: 'Invalid URL' };
  }

  let lastError = 'Network error';
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (opts.signal && opts.signal.aborted) {
      return { code: 0, headers: {}, content: '', body: '', error: 'The operation was aborted.' };
    }
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 250));
    }

    let currentUrl = initialUrl;
    let currentOpts = { ...opts };
    let networkFailed = false;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      try {
        const res = await singleRequest(currentUrl, currentOpts);
        const isRedirect =
          res.code === 301 ||
          res.code === 302 ||
          res.code === 303 ||
          res.code === 307 ||
          res.code === 308;

        if (isRedirect && hop < maxRedirects && res.headers.location) {
          const nextUrl = new URL(res.headers.location, currentUrl).href;
          const method = String(currentOpts.method || 'GET').toUpperCase();
          const nextOpts = { ...currentOpts };
          if (
            res.code === 303 ||
            ((res.code === 301 || res.code === 302) && method === 'POST')
          ) {
            nextOpts.method = 'GET';
            delete nextOpts.body;
            delete nextOpts.data;
            if (nextOpts.headers) {
              const cleaned = {};
              for (const [k, v] of Object.entries(nextOpts.headers)) {
                const lk = k.toLowerCase();
                if (lk !== 'content-length' && lk !== 'content-type') {
                  cleaned[k] = v;
                }
              }
              nextOpts.headers = cleaned;
            }
          }
          currentUrl = nextUrl;
          currentOpts = nextOpts;
          continue;
        }

        return res;
      } catch (err) {
        lastError = String((err && err.message) || err || 'Network error');
        networkFailed = true;
        break;
      }
    }

    if (!networkFailed) {
      return {
        code: 0,
        headers: {},
        content: '',
        body: '',
        error: 'Too many redirects',
      };
    }
  }

  return {
    code: 0,
    headers: {},
    content: '',
    body: '',
    error: lastError,
  };
}

function installJitlessFetchFallback() {
  const fnSrc = typeof globalThis.fetch === 'function' ? String(globalThis.fetch) : '';
  const isBuiltinUndiciFetch = fnSrc.includes('undici') || fnSrc.includes('getGlobalDispatcher');
  const wasmKey = 'Web' + 'Assembly';
  const isJitless =
    typeof globalThis[wasmKey] === 'undefined' ||
    (Array.isArray(process.execArgv) && process.execArgv.includes('--jitless'));
  const needsFallback = typeof globalThis.fetch !== 'function' || (isJitless && isBuiltinUndiciFetch);

  if (!needsFallback || globalThis.__catpawFetchFallback) return false;

  const fallbackFetch = async function catpawFetch(input, init = {}) {
    const url = typeof input === 'string'
      ? input
      : (input && typeof input.url === 'string' ? input.url : String(input || ''));
    const opts = init && typeof init === 'object' ? init : {};
    const headers = {};
    if (opts.headers) {
      if (typeof opts.headers.forEach === 'function') {
        opts.headers.forEach((v, k) => { headers[k] = v; });
      } else if (Array.isArray(opts.headers)) {
        for (const [k, v] of opts.headers) headers[k] = v;
      } else if (typeof opts.headers === 'object') {
        Object.assign(headers, opts.headers);
      }
    }

    if (
      typeof URLSearchParams === 'function' &&
      opts.body instanceof URLSearchParams &&
      !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')
    ) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
    }

    if (opts.signal && opts.signal.aborted) {
      throw makeAbortError();
    }

    const res = await req(url, {
      method: opts.method || 'GET',
      headers,
      body: opts.body,
      redirect: opts.redirect === 'manual' ? false : true,
      timeout: Number(opts.timeout) || 30000,
      signal: opts.signal,
      buffer: true,
    });

    if (res.code === 0 && res.error) {
      if (opts.signal && opts.signal.aborted) {
        throw makeAbortError();
      }
      throw new Error(res.error);
    }

    const rawHeaders = res.rawHeaders || {};
    const lowerMap = res.headers || {};
    const headerShim = {
      get(name) {
        const k = String(name || '').toLowerCase();
        return Object.prototype.hasOwnProperty.call(lowerMap, k) ? lowerMap[k] : null;
      },
      has(name) {
        const k = String(name || '').toLowerCase();
        return Object.prototype.hasOwnProperty.call(lowerMap, k);
      },
      raw() {
        return rawHeaders;
      },
      getSetCookie() {
        const sc = rawHeaders['set-cookie'];
        if (Array.isArray(sc)) return sc.slice();
        return sc ? [String(sc)] : [];
      },
      forEach(cb) {
        for (const [k, v] of Object.entries(lowerMap)) cb(v, k, headerShim);
      },
      entries() {
        return Object.entries(lowerMap)[Symbol.iterator]();
      },
      [Symbol.iterator]() {
        return Object.entries(lowerMap)[Symbol.iterator]();
      },
    };

    const buf = Buffer.isBuffer(res.content) ? res.content : Buffer.from(String(res.content || ''), 'utf8');
    return {
      ok: res.code >= 200 && res.code < 300,
      status: res.code,
      statusText: '',
      url: res.url || url,
      headers: headerShim,
      async text() {
        return buf.toString('utf8');
      },
      async json() {
        return JSON.parse(buf.toString('utf8'));
      },
      async arrayBuffer() {
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      },
    };
  };

  fallbackFetch.__catpawFetchFallback = true;
  globalThis.fetch = fallbackFetch;
  globalThis.__catpawFetchFallback = true;
  return true;
}

module.exports = { req, isStrictTlsHost, installJitlessFetchFallback };
