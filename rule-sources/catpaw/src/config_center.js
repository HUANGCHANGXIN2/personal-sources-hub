'use strict';

// [INPUT]: 依赖 Node 18 内置 fs、path、crypto 与 URL
// [OUTPUT]: 导出 siteMeta、loadProfile、saveProfile、getCredential、setCredential、handleHttp 与 spider（⚙配置·中枢 + ReelFlow2 兼容配置中心）
// [POS]: rule-sources/catpaw/src 的运行时凭据存储与 HTTP 配置中枢，持久化至 process.cwd()/catvod.json，零硬编码凭据
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROFILE_FILENAME = 'catvod.json';
const LEGACY_CONFIG_FILENAME = 'wexfnwconfig.json';
const MAX_BODY_BYTES = 256 * 1024;

const siteMeta = {
  key: 'baseset',
  name: '⚙配置·中枢',
  type: 3,
  api: '/spider/baseset/3',
  searchable: 0,
  quickSearch: 0,
  filterable: 0,
};

function createEmptyProfile() {
  return {
    quark: { cookie: '' },
    uc: { cookie: '', token: '' },
    wogg: { url: '' },
    quark_cookie: '',
    uc_cookie: '',
    uc_token: '',
  };
}

let activeCwd = '';
let memoryProfile = createEmptyProfile();

function resolveWorkingDir(cwd) {
  if (typeof cwd === 'string' && cwd.trim()) {
    return path.resolve(cwd.trim());
  }
  if (activeCwd) {
    return activeCwd;
  }
  return process.cwd();
}

function normalizeString(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function extractProfileFields(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};

  const quarkCookie =
    raw.quark?.cookie ??
    raw.quark_cookie ??
    raw.quarkCookie ??
    raw.cookie_quark;
  if (quarkCookie !== undefined) {
    out.quarkCookie = normalizeString(quarkCookie);
  }

  const ucCookie =
    raw.uc?.cookie ??
    raw.uc_cookie ??
    raw.ucCookie ??
    raw.cookie_uc;
  if (ucCookie !== undefined) {
    out.ucCookie = normalizeString(ucCookie);
  }

  const ucToken =
    raw.uc?.token ??
    raw.uc_token ??
    raw.ucToken ??
    raw.token_uc;
  if (ucToken !== undefined) {
    out.ucToken = normalizeString(ucToken);
  }

  const woggUrl =
    raw.wogg?.url ??
    raw.wogg_url ??
    raw.woggUrl;
  if (woggUrl !== undefined) {
    out.woggUrl = normalizeString(woggUrl);
  }

  return out;
}

function readJsonFileSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const payload = JSON.stringify(data, null, 2) + '\n';
  const suffix = `${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const tmpPath = `${filePath}.${suffix}.tmp`;
  fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (_) {
    try {
      fs.writeFileSync(filePath, payload, { encoding: 'utf8', mode: 0o600 });
    } finally {
      try {
        fs.unlinkSync(tmpPath);
      } catch (_) {}
    }
  }
}

function mergeIntoProfile(base, fields) {
  const next = {
    ...base,
    quark: { ...(base.quark || { cookie: '' }) },
    uc: { ...(base.uc || { cookie: '', token: '' }) },
    wogg: { ...(base.wogg || { url: '' }) },
  };

  if (fields.quarkCookie !== undefined) {
    next.quark.cookie = fields.quarkCookie;
    next.quark_cookie = fields.quarkCookie;
  }
  if (fields.ucCookie !== undefined) {
    next.uc.cookie = fields.ucCookie;
    next.uc_cookie = fields.ucCookie;
  }
  if (fields.ucToken !== undefined) {
    next.uc.token = fields.ucToken;
    next.uc_token = fields.ucToken;
  }
  if (fields.woggUrl !== undefined) {
    next.wogg.url = fields.woggUrl;
  }

  return next;
}

function loadProfile(cwd, baseConfig = null) {
  const targetDir = path.resolve(cwd || process.cwd());
  activeCwd = targetDir;

  let next = createEmptyProfile();

  // 1. Apply defaults from index.config.js (if any non-empty values supplied at runtime)
  if (baseConfig && typeof baseConfig === 'object') {
    next = mergeIntoProfile(next, extractProfileFields(baseConfig));
  }

  // 2. Read legacy wexfnwconfig.json as fallback if present
  const legacyRaw = readJsonFileSafe(path.join(targetDir, LEGACY_CONFIG_FILENAME));
  if (legacyRaw) {
    next = mergeIntoProfile(next, extractProfileFields(legacyRaw));
  }

  // 3. Read catvod.json (authoritative persisted store)
  const catvodRaw = readJsonFileSafe(path.join(targetDir, PROFILE_FILENAME));
  if (catvodRaw) {
    next = mergeIntoProfile(next, {
      ...extractProfileFields(catvodRaw),
    });
    // Preserve any unknown custom top-level fields stored by ReelFlow2 or other plugins
    next = { ...catvodRaw, ...next };
  }

  memoryProfile = next;
  return { ...memoryProfile };
}

function saveProfile(cwd, patch = {}) {
  const targetDir = resolveWorkingDir(cwd);
  activeCwd = targetDir;
  const filePath = path.join(targetDir, PROFILE_FILENAME);

  const existing = readJsonFileSafe(filePath) || {};
  const base = mergeIntoProfile(
    { ...createEmptyProfile(), ...existing, ...memoryProfile },
    extractProfileFields(existing)
  );
  const updated = mergeIntoProfile(base, extractProfileFields(patch));
  updated.updatedAt = new Date().toISOString();

  atomicWriteJson(filePath, updated);
  memoryProfile = updated;
  return { ...memoryProfile };
}

function normalizeProvider(provider) {
  const key = String(provider || '').trim().toLowerCase();
  if (key === 'quark' || key === 'quark_cookie' || key === 'quarkcookie') return 'quark';
  if (key === 'uc' || key === 'uc_cookie' || key === 'uccookie') return 'uc';
  if (key === 'uc_token' || key === 'uctoken') return 'uc_token';
  if (key === 'wogg' || key === 'wogg_url' || key === 'woggurl') return 'wogg_url';
  return key;
}

function getCredential(provider) {
  const norm = normalizeProvider(provider);
  if (norm === 'quark') return normalizeString(memoryProfile.quark?.cookie || memoryProfile.quark_cookie);
  if (norm === 'uc') return normalizeString(memoryProfile.uc?.cookie || memoryProfile.uc_cookie);
  if (norm === 'uc_token') return normalizeString(memoryProfile.uc?.token || memoryProfile.uc_token);
  if (norm === 'wogg_url') return normalizeString(memoryProfile.wogg?.url);
  return '';
}

function setCredential(provider, value, cwd) {
  const norm = normalizeProvider(provider);
  const val = normalizeString(value);
  const patch = {};

  if (norm === 'quark') {
    patch.quark = { cookie: val };
    patch.quark_cookie = val;
  } else if (norm === 'uc') {
    patch.uc = { cookie: val, token: getCredential('uc_token') };
    patch.uc_cookie = val;
  } else if (norm === 'uc_token') {
    patch.uc = { cookie: getCredential('uc'), token: val };
    patch.uc_token = val;
  } else if (norm === 'wogg_url') {
    patch.wogg = { url: val };
  } else {
    return '';
  }

  saveProfile(cwd, patch);
  return val;
}

function maskSecret(val) {
  const s = normalizeString(val);
  if (!s) return '未配置';
  if (s.length <= 12) return `已配置 (${s.length} 字符)`;
  return `${s.slice(0, 6)}…${s.slice(-4)} (${s.length} 字符)`;
}

function sendJson(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  const body = JSON.stringify(data === undefined ? {} : data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(body);
}

function sendHtml(res, status, html) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(html);
}

async function readBody(req) {
  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { parsed: {}, raw: '' };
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
  if (!raw) return { parsed: {}, raw: '' };
  try {
    const parsed = JSON.parse(raw);
    return { parsed: parsed && typeof parsed === 'object' ? parsed : { value: parsed }, raw };
  } catch (_) {
    if (raw.includes('=')) {
      const params = new URLSearchParams(raw);
      const parsed = {};
      for (const [k, v] of params.entries()) parsed[k] = v;
      return { parsed, raw };
    }
    return { parsed: { value: raw }, raw };
  }
}

function pickCredentialValue(body, fieldCandidates) {
  const parsed = body.parsed || {};
  for (const key of fieldCandidates) {
    if (parsed[key] !== undefined && parsed[key] !== null) {
      return normalizeString(parsed[key]);
    }
  }
  if (typeof body.raw === 'string' && !body.raw.startsWith('{') && !body.raw.startsWith('[')) {
    return normalizeString(body.raw);
  }
  return '';
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderConfigPage() {
  const quarkStatus = maskSecret(getCredential('quark'));
  const ucStatus = maskSecret(getCredential('uc'));
  const ucTokenStatus = maskSecret(getCredential('uc_token'));
  const woggUrl = getCredential('wogg_url');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
  <title>⚙ 配置·中枢 · CatPawOpen</title>
  <style>
    :root {
      --bg: #0f172a;
      --card: #1e293b;
      --border: #334155;
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --ok: #22c55e;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px 14px 40px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    .wrap { max-width: 680px; margin: 0 auto; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    .sub { color: var(--muted); font-size: 13px; margin: 0 0 20px; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .label { font-weight: 600; font-size: 15px; }
    .badge {
      font-size: 12px;
      padding: 2px 8px;
      border-radius: 999px;
      background: #0f172a;
      color: var(--accent);
      border: 1px solid var(--border);
    }
    textarea, input[type="text"] {
      width: 100%;
      background: #0f172a;
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px;
      font-size: 13px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      resize: vertical;
    }
    textarea { min-height: 76px; }
    .actions { display: flex; gap: 8px; margin-top: 10px; }
    button {
      border: 0;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary { background: var(--accent); color: #082f49; }
    .btn-ghost { background: transparent; color: var(--muted); border: 1px solid var(--border); }
    .toast {
      position: fixed;
      left: 50%;
      bottom: 20px;
      transform: translateX(-50%);
      background: #020617;
      color: var(--text);
      border: 1px solid var(--border);
      padding: 10px 16px;
      border-radius: 999px;
      font-size: 13px;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s;
    }
    .toast.show { opacity: 1; }
    .hint { color: var(--muted); font-size: 12px; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>⚙ 配置·中枢</h1>
    <p class="sub">所有凭据仅保存在本机运行目录的 <code>catvod.json</code> 中，绝不上传至远程仓库。</p>

    <div class="card">
      <div class="row">
        <span class="label">夸克网盘 Cookie</span>
        <span class="badge" id="status-quark">${escapeHtml(quarkStatus)}</span>
      </div>
      <textarea id="input-quark" placeholder="粘贴 pan.quark.cn 请求头中的完整 Cookie"></textarea>
      <div class="actions">
        <button class="btn-primary" onclick="saveField('quark','/website/api/credential/quark/cookie','cookie')">保存夸克 Cookie</button>
        <button class="btn-ghost" onclick="clearField('quark','/website/api/credential/quark/cookie','cookie')">清除</button>
      </div>
    </div>

    <div class="card">
      <div class="row">
        <span class="label">UC 网盘 Cookie</span>
        <span class="badge" id="status-uc">${escapeHtml(ucStatus)}</span>
      </div>
      <textarea id="input-uc" placeholder="粘贴 drive.uc.cn 请求头中的完整 Cookie"></textarea>
      <div class="actions">
        <button class="btn-primary" onclick="saveField('uc','/website/api/credential/uc/cookie','cookie')">保存 UC Cookie</button>
        <button class="btn-ghost" onclick="clearField('uc','/website/api/credential/uc/cookie','cookie')">清除</button>
      </div>
    </div>

    <div class="card">
      <div class="row">
        <span class="label">UC 网盘 Token（可选）</span>
        <span class="badge" id="status-uc-token">${escapeHtml(ucTokenStatus)}</span>
      </div>
      <input type="text" id="input-uc-token" placeholder="可选：UC 客户端 ut / token" />
      <div class="actions">
        <button class="btn-primary" onclick="saveField('uc-token','/website/api/credential/uc/token','token')">保存 UC Token</button>
        <button class="btn-ghost" onclick="clearField('uc-token','/website/api/credential/uc/token','token')">清除</button>
      </div>
    </div>

    <div class="card">
      <div class="row">
        <span class="label">玩偶哥哥自定义镜像域名（可选）</span>
        <span class="badge" id="status-wogg">${escapeHtml(woggUrl || '自动探测')}</span>
      </div>
      <input type="text" id="input-wogg" value="${escapeHtml(woggUrl)}" placeholder="留空自动探测可用镜像，例如 https://tv.yydsys.top" />
      <div class="actions">
        <button class="btn-primary" onclick="saveField('wogg','/website/api/wogg/url','url')">保存镜像地址</button>
        <button class="btn-ghost" onclick="clearField('wogg','/website/api/wogg/url','url')">恢复自动</button>
      </div>
      <div class="hint">修改后立即生效，无需重启服务。</div>
    </div>
  </div>
  <div class="toast" id="toast"></div>
  <script>
    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }
    async function refreshStatus() {
      try {
        const res = await fetch('/website/api/profile');
        const data = await res.json();
        if (data && data.status) {
          document.getElementById('status-quark').textContent = data.status.quark;
          document.getElementById('status-uc').textContent = data.status.uc;
          document.getElementById('status-uc-token').textContent = data.status.uc_token;
          document.getElementById('status-wogg').textContent = data.status.wogg_url || '自动探测';
        }
      } catch (_) {}
    }
    async function saveField(id, endpoint, key) {
      const input = document.getElementById('input-' + id);
      const val = (input.value || '').trim();
      const body = {};
      body[key] = val;
      body.value = val;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const j = await res.json();
        if (res.ok && j.code === 0) {
          if (id !== 'wogg') input.value = '';
          await refreshStatus();
          showToast('已保存至 catvod.json');
        } else {
          showToast('保存失败：' + (j.message || j.msg || res.status));
        }
      } catch (e) {
        showToast('请求失败：' + e.message);
      }
    }
    async function clearField(id, endpoint, key) {
      const input = document.getElementById('input-' + id);
      input.value = '';
      await saveField(id, endpoint, key);
    }
  </script>
</body>
</html>`;
}

const ROUTE_MAP = {
  '/website/api/credential/quark/cookie': { provider: 'quark', fields: ['cookie', 'value', 'data', 'quark_cookie', 'quarkCookie'] },
  '/website/api/quark/cookie': { provider: 'quark', fields: ['cookie', 'value', 'data', 'quark_cookie', 'quarkCookie'] },
  '/website/quark/cookie': { provider: 'quark', fields: ['cookie', 'value', 'data', 'quark_cookie', 'quarkCookie'] },

  '/website/api/credential/uc/cookie': { provider: 'uc', fields: ['cookie', 'value', 'data', 'uc_cookie', 'ucCookie'] },
  '/website/api/uc/cookie': { provider: 'uc', fields: ['cookie', 'value', 'data', 'uc_cookie', 'ucCookie'] },
  '/website/uc/cookie': { provider: 'uc', fields: ['cookie', 'value', 'data', 'uc_cookie', 'ucCookie'] },

  '/website/api/credential/uc/token': { provider: 'uc_token', fields: ['token', 'value', 'data', 'uc_token', 'ucToken', 'cookie'] },
  '/website/api/uc/token': { provider: 'uc_token', fields: ['token', 'value', 'data', 'uc_token', 'ucToken', 'cookie'] },
  '/website/uc/token': { provider: 'uc_token', fields: ['token', 'value', 'data', 'uc_token', 'ucToken', 'cookie'] },

  '/website/api/wogg/url': { provider: 'wogg_url', fields: ['url', 'value', 'data', 'wogg_url', 'woggUrl'] },
};

async function handleHttp(req, res, pathname, _ctx) {
  const method = String(req.method || 'GET').toUpperCase();
  const cleanPath = String(pathname || '/website').replace(/\/+$/, '') || '/';

  // HTML config center page
  if (
    method === 'GET' &&
    (cleanPath === '/website' ||
      cleanPath === '/website/index.html' ||
      cleanPath === '/config-center' ||
      cleanPath === '/config-center/index.html')
  ) {
    sendHtml(res, 200, renderConfigPage());
    return true;
  }

  // Profile summary & batch update
  if (cleanPath === '/website/api/profile' || cleanPath === '/config-center/api/profile') {
    if (method === 'GET') {
      sendJson(res, 200, {
        code: 0,
        msg: 'ok',
        status: {
          quark: maskSecret(getCredential('quark')),
          uc: maskSecret(getCredential('uc')),
          uc_token: maskSecret(getCredential('uc_token')),
          wogg_url: getCredential('wogg_url'),
        },
        configured: {
          quark: Boolean(getCredential('quark')),
          uc: Boolean(getCredential('uc')),
          uc_token: Boolean(getCredential('uc_token')),
        },
      });
      return true;
    }
    if (method === 'POST' || method === 'PUT') {
      const body = await readBody(req);
      saveProfile(undefined, body.parsed || {});
      sendJson(res, 200, {
        code: 0,
        msg: 'ok',
        ok: true,
        configured: {
          quark: Boolean(getCredential('quark')),
          uc: Boolean(getCredential('uc')),
          uc_token: Boolean(getCredential('uc_token')),
        },
      });
      return true;
    }
  }

  // Credential routes compatible with ReelFlow2 SharedCookieStore
  const route = ROUTE_MAP[cleanPath];
  if (route) {
    if (method === 'GET') {
      const current = getCredential(route.provider);
      sendJson(res, 200, {
        code: 0,
        msg: 'ok',
        ok: true,
        data: current,
        value: current,
        cookie: route.provider === 'quark' || route.provider === 'uc' ? current : undefined,
        token: route.provider === 'uc_token' ? current : undefined,
        url: route.provider === 'wogg_url' ? current : undefined,
      });
      return true;
    }
    if (method === 'POST' || method === 'PUT') {
      const body = await readBody(req);
      const nextVal = pickCredentialValue(body, route.fields);
      setCredential(route.provider, nextVal);
      sendJson(res, 200, {
        code: 0,
        msg: 'ok',
        ok: true,
        data: nextVal,
        value: nextVal,
        cookie: route.provider === 'quark' || route.provider === 'uc' ? nextVal : undefined,
        token: route.provider === 'uc_token' ? nextVal : undefined,
        url: route.provider === 'wogg_url' ? nextVal : undefined,
      });
      return true;
    }
    if (method === 'DELETE') {
      setCredential(route.provider, '');
      sendJson(res, 200, { code: 0, msg: 'ok', ok: true, data: '', value: '' });
      return true;
    }
  }

  sendJson(res, 404, { code: 404, message: `Config center route not found: ${pathname}` });
  return false;
}

function buildStatusCards(ctx) {
  const baseUrl = (ctx && ctx.baseUrl) || 'http://127.0.0.1';
  const webUrl = `${baseUrl.replace(/\/+$/, '')}/website`;
  return [
    {
      vod_id: 'cfg:web',
      vod_name: '网页配置中心',
      vod_pic: '',
      vod_remarks: webUrl,
    },
    {
      vod_id: 'cfg:quark',
      vod_name: '夸克网盘 Cookie',
      vod_pic: '',
      vod_remarks: maskSecret(getCredential('quark')),
    },
    {
      vod_id: 'cfg:uc',
      vod_name: 'UC网盘 Cookie',
      vod_pic: '',
      vod_remarks: maskSecret(getCredential('uc')),
    },
    {
      vod_id: 'cfg:wogg',
      vod_name: '玩偶哥哥镜像',
      vod_pic: '',
      vod_remarks: getCredential('wogg_url') || '自动探测',
    },
  ];
}

const spider = {
  async init(_cfg, ctx) {
    loadProfile(process.cwd(), ctx && ctx.config);
    return {};
  },

  async home(_params, ctx) {
    return {
      class: [{ type_id: 'status', type_name: '凭据与配置状态' }],
      filters: {},
      list: buildStatusCards(ctx),
    };
  },

  async category(_params, ctx) {
    const list = buildStatusCards(ctx);
    return {
      page: 1,
      pagecount: 1,
      limit: list.length,
      total: list.length,
      list,
    };
  },

  async detail({ id }, ctx) {
    const baseUrl = (ctx && ctx.baseUrl) || 'http://127.0.0.1';
    const webUrl = `${baseUrl.replace(/\/+$/, '')}/website`;
    const key = String(id || 'cfg:web');
    const summary = [
      `配置中心网页：${webUrl}`,
      `夸克 Cookie：${maskSecret(getCredential('quark'))}`,
      `UC Cookie：${maskSecret(getCredential('uc'))}`,
      `UC Token：${maskSecret(getCredential('uc_token'))}`,
      `玩偶镜像：${getCredential('wogg_url') || '自动探测'}`,
    ].join('\n');

    return {
      list: [
        {
          vod_id: key,
          vod_name: '⚙配置·中枢',
          vod_pic: '',
          vod_remarks: '本地配置中心',
          vod_content: summary,
          vod_play_from: '配置说明',
          vod_play_url: `打开浏览器访问 ${webUrl}$${webUrl}`,
        },
      ],
    };
  },

  async search() {
    return { page: 1, pagecount: 1, limit: 0, total: 0, list: [] };
  },

  async play({ id }, ctx) {
    const baseUrl = (ctx && ctx.baseUrl) || 'http://127.0.0.1';
    const webUrl = `${baseUrl.replace(/\/+$/, '')}/website`;
    return {
      parse: 0,
      url: '',
      message: `请在浏览器或客户端设置中打开 ${webUrl} 配置夸克/UC Cookie。`,
      configUrl: webUrl,
      id: String(id || ''),
    };
  },
};

module.exports = {
  siteMeta,
  loadProfile,
  saveProfile,
  getCredential,
  setCredential,
  handleHttp,
  spider,
};
