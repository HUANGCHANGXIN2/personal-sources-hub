'use strict';

const http = require('http');

const DEFAULT_DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function sendJson(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  const payload = typeof data === 'string' ? data : JSON.stringify(data === undefined ? {} : data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(payload, 'utf8')),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(payload);
}

async function readJsonBody(req, parsedUrl) {
  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    const out = {};
    if (parsedUrl && parsedUrl.searchParams) {
      for (const [k, v] of parsedUrl.searchParams.entries()) out[k] = v;
    }
    return out;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Request body too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    const out = {};
    if (parsedUrl && parsedUrl.searchParams) {
      for (const [k, v] of parsedUrl.searchParams.entries()) out[k] = v;
    }
    return out;
  }
  try {
    return JSON.parse(raw);
  } catch (_) {
    // Support application/x-www-form-urlencoded fallback
    if (raw.includes('=')) {
      const params = new URLSearchParams(raw);
      const out = {};
      for (const [k, v] of params.entries()) out[k] = v;
      return out;
    }
    return { raw };
  }
}

function normalizeResult(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    try {
      return JSON.parse(trimmed);
    } catch (_) {
      return fallback;
    }
  }
  return value;
}

function parseFilterObject(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

function createServerApp({ sites = [], configCenter = null } = {}) {
  const siteList = [];
  const siteMap = Object.create(null);

  for (const s of sites) {
    if (!s || !s.meta || !s.meta.key) continue;
    if (siteMap[s.meta.key]) continue;
    siteList.push(s);
    siteMap[s.meta.key] = s;
  }

  // Register configCenter spider (⚙配置·中枢 / baseset) if provided
  if (configCenter && configCenter.siteMeta && configCenter.siteMeta.key && !siteMap[configCenter.siteMeta.key]) {
    const ccSpider = configCenter.spider || {};
    const ccSite = {
      meta: { ...configCenter.siteMeta },
      init: ccSpider.init,
      home: ccSpider.home,
      homeVod: ccSpider.homeVod,
      category: ccSpider.category,
      detail: ccSpider.detail,
      search: ccSpider.search,
      play: ccSpider.play,
      proxy: ccSpider.proxy,
    };
    siteList.push(ccSite);
    siteMap[ccSite.meta.key] = ccSite;
  }

  // Fallback in-memory credential store when configCenter is unavailable
  const fallbackCreds = new Map();

  let activeServer = null;
  let activeConfig = {};
  let serverBaseUrl = 'http://127.0.0.1:0';

  function getDanmakuProxy() {
    const cfg = activeConfig || {};
    if (cfg.danmaku && typeof cfg.danmaku.proxy === 'string' && cfg.danmaku.proxy.trim()) {
      return cfg.danmaku.proxy.trim().replace(/\/+$/, '');
    }
    if (typeof cfg.danmakuProxy === 'string' && cfg.danmakuProxy.trim()) {
      return cfg.danmakuProxy.trim().replace(/\/+$/, '');
    }
    return DEFAULT_DANMAKU_PROXY;
  }

  function getCredential(provider) {
    if (configCenter && typeof configCenter.getCredential === 'function') {
      const val = configCenter.getCredential(provider);
      if (val) return val;
    }
    const key = String(provider || '').trim().toLowerCase();
    const cfg = activeConfig || {};
    if (key === 'quark' || key === 'quark_cookie') {
      const v = (cfg.quark && cfg.quark.cookie) || cfg.quarkCookie || '';
      if (v) return String(v);
    }
    if (key === 'uc' || key === 'uc_cookie') {
      const v = (cfg.uc && cfg.uc.cookie) || cfg.ucCookie || '';
      if (v) return String(v);
    }
    if (key === 'uc_token' || key === 'uctoken') {
      const v = (cfg.uc && cfg.uc.token) || cfg.ucToken || '';
      if (v) return String(v);
    }
    return fallbackCreds.get(key) || '';
  }

  function setCredential(provider, value) {
    const key = String(provider || '').trim().toLowerCase();
    const val = value === undefined || value === null ? '' : String(value);
    if (configCenter && typeof configCenter.setCredential === 'function') {
      return configCenter.setCredential(provider, val);
    }
    fallbackCreds.set(key, val);
    return val;
  }

  function buildContext() {
    return {
      config: activeConfig,
      baseUrl: serverBaseUrl,
      danmakuProxy: getDanmakuProxy(),
      getCredential,
      setCredential,
    };
  }

  function buildConfigPayload() {
    const videoSites = siteList.map((s) => ({
      key: s.meta.key,
      name: s.meta.name,
      type: s.meta.type !== undefined ? s.meta.type : 3,
      api: s.meta.api || `/spider/${s.meta.key}/3`,
      searchable: s.meta.searchable !== undefined ? s.meta.searchable : 1,
      quickSearch: s.meta.quickSearch !== undefined ? s.meta.quickSearch : 1,
      filterable: s.meta.filterable !== undefined ? s.meta.filterable : 0,
      changeable: s.meta.changeable !== undefined ? s.meta.changeable : 1,
      ext: s.meta.ext !== undefined ? s.meta.ext : '',
    }));

    return {
      video: {
        sites: videoSites,
      },
      read: { sites: [] },
      comic: { sites: [] },
      music: { sites: [] },
      pan: { sites: [] },
      color: [],
    };
  }

  async function handleSpiderAction(site, action, req, res, parsedUrl) {
    const body = await readJsonBody(req, parsedUrl);
    const ctx = buildContext();
    const act = String(action || '').trim();
    const actLower = act.toLowerCase();

    if (actLower === 'init') {
      if (typeof site.init === 'function') {
        const result = await site.init(body, ctx);
        sendJson(res, 200, normalizeResult(result, {}));
        return;
      }
      sendJson(res, 200, {});
      return;
    }

    if (actLower === 'home') {
      if (typeof site.home !== 'function') {
        sendJson(res, 200, { class: [], filters: {}, list: [] });
        return;
      }
      const filter = body.filter !== undefined ? Boolean(body.filter) : true;
      const result = normalizeResult(await site.home({ filter }, ctx), {
        class: [],
        filters: {},
        list: [],
      });
      if ((!Array.isArray(result.list) || result.list.length === 0) && typeof site.homeVod === 'function') {
        try {
          const hv = normalizeResult(await site.homeVod(ctx), { list: [] });
          if (Array.isArray(hv.list) && hv.list.length > 0) {
            result.list = hv.list;
          }
        } catch (_) {}
      }
      sendJson(res, 200, result);
      return;
    }

    if (actLower === 'homevod') {
      if (typeof site.homeVod === 'function') {
        const result = normalizeResult(await site.homeVod(ctx), { list: [] });
        sendJson(res, 200, result);
        return;
      }
      if (typeof site.home === 'function') {
        const result = normalizeResult(await site.home({ filter: false }, ctx), { list: [] });
        sendJson(res, 200, { list: Array.isArray(result.list) ? result.list : [] });
        return;
      }
      sendJson(res, 200, { list: [] });
      return;
    }

    if (actLower === 'category') {
      if (typeof site.category !== 'function') {
        sendJson(res, 200, { page: 1, pagecount: 1, limit: 0, total: 0, list: [] });
        return;
      }
      const id = body.id !== undefined ? body.id : (body.tid !== undefined ? body.tid : '');
      const page = body.page !== undefined ? body.page : (body.pg !== undefined ? body.pg : 1);
      const filter = body.filter !== undefined ? Boolean(body.filter) : true;
      const rawFilters = body.filters !== undefined
        ? body.filters
        : (body.extend !== undefined ? body.extend : body.ext);
      const filters = parseFilterObject(rawFilters);
      const result = normalizeResult(
        await site.category({ id, page, filter, filters }, ctx),
        { page: Number(page) || 1, pagecount: 1, limit: 0, total: 0, list: [] }
      );
      sendJson(res, 200, result);
      return;
    }

    if (actLower === 'detail') {
      if (typeof site.detail !== 'function') {
        sendJson(res, 200, { list: [] });
        return;
      }
      const id = body.id !== undefined ? body.id : (body.ids !== undefined ? body.ids : '');
      const result = normalizeResult(await site.detail({ id }, ctx), { list: [] });
      sendJson(res, 200, result);
      return;
    }

    if (actLower === 'search') {
      if (typeof site.search !== 'function') {
        sendJson(res, 200, { page: 1, pagecount: 1, limit: 0, total: 0, list: [] });
        return;
      }
      const wd = body.wd !== undefined ? body.wd : (body.keyword !== undefined ? body.keyword : (body.key || ''));
      const quick = Boolean(body.quick);
      const page = body.page !== undefined ? body.page : (body.pg !== undefined ? body.pg : 1);
      const result = normalizeResult(
        await site.search({ wd, quick, page }, ctx),
        { page: Number(page) || 1, pagecount: 1, limit: 0, total: 0, list: [] }
      );
      sendJson(res, 200, result);
      return;
    }

    if (actLower === 'play') {
      if (typeof site.play !== 'function') {
        sendJson(res, 200, { parse: 0, url: '' });
        return;
      }
      const flag = body.flag !== undefined ? String(body.flag) : '';
      const id = body.id !== undefined ? String(body.id) : (body.url !== undefined ? String(body.url) : '');
      const flags = Array.isArray(body.flags) ? body.flags : [];
      const result = normalizeResult(await site.play({ flag, id, flags }, ctx), {
        parse: 0,
        url: '',
      });
      if (result && typeof result === 'object') {
        if (typeof result.header === 'string') {
          try {
            result.header = JSON.parse(result.header);
          } catch (_) {}
        }
        if (!result.header && result.headers && typeof result.headers === 'object') {
          result.header = result.headers;
        }
        result.parse = Number(result.parse) ? 1 : 0;
        if (
          result.parse === 1 &&
          typeof result.url === 'string' &&
          /\.(?:m3u8|mp4|m4a|flv)(?:\?|$)/i.test(result.url)
        ) {
          result.parse = 0;
        }
      }
      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, { code: 404, message: `Unknown spider action: ${act}` });
  }

  async function requestHandler(req, res) {
    try {
      const method = String(req.method || 'GET').toUpperCase();
      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        });
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url || '/', serverBaseUrl || 'http://127.0.0.1');
      const pathname = parsedUrl.pathname;

      if (method === 'GET' && (pathname === '/config' || pathname === '/full-config')) {
        sendJson(res, 200, buildConfigPayload());
        return;
      }

      if (method === 'GET' && (pathname === '/' || pathname === '/health')) {
        sendJson(res, 200, {
          ok: true,
          name: 'Personal Sources Hub · CatPawOpen',
          sites: siteList.length,
        });
        return;
      }

      // Delegate /website/* and /config-center/* to config_center.js
      if (
        pathname === '/website' ||
        pathname.startsWith('/website/') ||
        pathname === '/config-center' ||
        pathname.startsWith('/config-center/')
      ) {
        if (configCenter && typeof configCenter.handleHttp === 'function') {
          await configCenter.handleHttp(req, res, pathname, buildContext());
          return;
        }
        sendJson(res, 404, { code: 404, message: 'Config center not available' });
        return;
      }

      // Spider proxy route: /spider/<key>/<type>/proxy/*
      const proxyMatch = pathname.match(/^\/spider\/([^/]+)\/(\d+)\/proxy(?:\/(.*))?$/);
      if (proxyMatch) {
        const key = decodeURIComponent(proxyMatch[1]);
        const subpath = proxyMatch[3] || '';
        const site = siteMap[key];
        if (!site) {
          sendJson(res, 404, { code: 404, message: `Site not found: ${key}` });
          return;
        }
        if (typeof site.proxy !== 'function') {
          sendJson(res, 404, { code: 404, message: `Site ${key} does not expose proxy` });
          return;
        }
        await site.proxy(req, res, subpath, buildContext());
        return;
      }

      // Spider action route: POST /spider/<key>/<type>/<action>
      const actionMatch = pathname.match(/^\/spider\/([^/]+)\/(\d+)\/([^/]+)\/?$/);
      if (actionMatch) {
        const key = decodeURIComponent(actionMatch[1]);
        const action = decodeURIComponent(actionMatch[3]);
        const site = siteMap[key];
        if (!site) {
          sendJson(res, 404, { code: 404, message: `Site not found: ${key}` });
          return;
        }
        await handleSpiderAction(site, action, req, res, parsedUrl);
        return;
      }

      sendJson(res, 404, { code: 404, message: `Route not found: ${pathname}` });
    } catch (err) {
      sendJson(res, 500, {
        code: -1,
        message: String((err && err.message) || err || 'Internal Server Error'),
      });
    }
  }

  async function stop() {
    const srv = activeServer;
    activeServer = null;
    if (!srv) return;
    await new Promise((resolve) => {
      try {
        if (typeof srv.closeAllConnections === 'function') {
          srv.closeAllConnections();
        }
        srv.close(() => resolve());
      } catch (_) {
        resolve();
      }
    });
  }

  async function start(config = {}) {
    await stop();
    activeConfig = config && typeof config === 'object' ? config : {};

    // Load persisted profile/credentials from cwd (catvod.json) if configCenter is mounted
    if (configCenter && typeof configCenter.loadProfile === 'function') {
      try {
        await configCenter.loadProfile(process.cwd(), activeConfig);
      } catch (_) {}
    }

    const factory = typeof globalThis.catServerFactory === 'function'
      ? globalThis.catServerFactory
      : (handler) => http.createServer(handler);

    const server = factory(requestHandler);
    activeServer = server;

    const desiredHost = String(activeConfig.host || process.env.HOST || '127.0.0.1');
    const desiredPort = activeConfig.port !== undefined
      ? Number(activeConfig.port)
      : (process.env.PORT !== undefined ? Number(process.env.PORT) : 0);

    await new Promise((resolve, reject) => {
      const onError = (err) => {
        server.off('error', onError);
        reject(err);
      };
      server.once('error', onError);
      const onListen = () => {
        server.off('error', onError);
        const addr = server.address();
        const port = addr && typeof addr === 'object' ? addr.port : desiredPort;
        const host = addr && typeof addr === 'object' && addr.address && addr.address !== '::'
          ? addr.address
          : '127.0.0.1';
        serverBaseUrl = `http://${host}:${port}`;
        resolve();
      };

      if (typeof globalThis.catServerFactory === 'function') {
        server.listen(onListen);
      } else {
        server.listen(desiredPort, desiredHost, onListen);
      }
    });

    const addr = server.address();
    return {
      server,
      port: addr && typeof addr === 'object' ? addr.port : 0,
      host: '127.0.0.1',
      url: serverBaseUrl,
    };
  }

  return {
    start,
    stop,
    requestHandler,
    getConfig: buildConfigPayload,
    siteList,
    siteMap,
  };
}

module.exports = {
  createServerApp,
  DEFAULT_DANMAKU_PROXY,
};
