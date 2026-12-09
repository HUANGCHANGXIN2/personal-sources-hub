'use strict';

/**
 * 热播APP｜直连 (rebo) — CatPawOpen Pure Node.js 18 CommonJS Spider
 *
 * Upstream: ReboAPP v3 JSON API (http://v.rbotv.cn)
 * Features:
 * - Dynamic top categories + multi-dimensional filters (类型/地区/年份/语言)
 * - Home recommendations (猜你喜欢 + 轮播 + 分类精选)
 * - Category pagination & full-text search
 * - Detail episodes prioritizing direct non-ad HLS lines (lz/ff/bf) with nby parse fallback
 * - Danmaku integration via ctx.danmakuProxy
 * - Strict adult: false filtering, zero external dependencies, zero hardcoded secrets
 */

const crypto = require('crypto');

const BASE_URL = 'http://v.rbotv.cn';
const SIGN_SALT = '7gp0bnd2sr85ydii2j32pcypscoc4w6c7g5spl';
const API_UA = 'okhttp/3.12.11';
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DEFAULT_DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const ADULT_RE = /伦理|情色|色情|成人|福利|三级|写真|里番|无码|有码|av女优|午夜剧场/i;

const TOP_TYPE_CACHE_TTL_MS = 10 * 60 * 1000;
let topTypeCache = { at: 0, list: null };

const DEFAULT_TYPES = [
  { type_id: 10, type_name: '内地' },
  { type_id: 1, type_name: '电影' },
  { type_id: 11, type_name: '动漫' },
  { type_id: 13, type_name: '综艺' },
  { type_id: 2, type_name: '韩剧' },
  { type_id: 7, type_name: '泰剧' },
  { type_id: 8, type_name: '港剧' },
  { type_id: 4, type_name: '日剧' },
  { type_id: 5, type_name: '美剧' },
  { type_id: 9, type_name: '台剧' },
];

const LINE_CONFIG = {
  lz: { label: '量子直连', priority: 100 },
  ff: { label: '非凡直连', priority: 95 },
  bf: { label: '暴风直连', priority: 90 },
  nby: { label: '热播专线', priority: 60 },
};

const meta = {
  key: 'rebo',
  name: '热播APP｜直连',
  type: 3,
  api: '/spider/rebo/3',
  searchable: 1,
  quickSearch: 1,
  filterable: 1,
  changeable: 1,
};

function clean(text) {
  return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
}

function isCleanContent(name, typeName) {
  return !ADULT_RE.test(clean(name)) && !ADULT_RE.test(clean(typeName));
}

function normalizePic(raw) {
  const s = clean(raw);
  if (!s) return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (/^http:\/\/(puui\.qpic\.cn|img\d*\.doubanio\.com|m\.ykimg\.com|pic\d*\.iqiyipic\.com)/i.test(s)) {
    return s.replace(/^http:\/\//i, 'https://');
  }
  return s;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function apiPost(path, params = {}, timeoutMs = 15000) {
  const ts = Math.floor(Date.now() / 1000).toString();
  const sign = crypto.createHash('md5').update(`${SIGN_SALT}${ts}`).digest('hex');
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      form.append(k, String(v));
    }
  }
  form.append('timestamp', ts);
  form.append('sign', sign);

  const res = await fetchWithTimeout(
    `${BASE_URL}${path}`,
    {
      method: 'POST',
      headers: {
        'User-Agent': API_UA,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
      body: form.toString(),
    },
    timeoutMs
  );
  if (!res.ok) {
    throw new Error(`Rebo API ${path} HTTP ${res.status}`);
  }
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (_) {
    throw new Error(`Rebo API ${path} invalid JSON`);
  }
  if (!json || Number(json.code) !== 1) {
    throw new Error(`Rebo API ${path} error: ${(json && json.msg) || 'unknown'}`);
  }
  return json.data || {};
}

function toVod(item) {
  if (!item) return null;
  const id = clean(item.vod_id);
  const name = clean(item.vod_name);
  if (!id || !name) return null;
  if (!isCleanContent(name, item.type_name)) return null;
  const remarks = clean(item.vod_remarks || item.tag || '');
  return {
    vod_id: id,
    vod_name: name,
    vod_pic: normalizePic(item.vod_pic || item.vod_pic_thumb || ''),
    vod_remarks: remarks,
    vod_year: clean(item.vod_year || ''),
  };
}

function buildFilterValues(rawList, extraHead = []) {
  const seen = new Set();
  const values = [{ n: '全部', v: '' }];
  const merged = extraHead.concat(Array.isArray(rawList) ? rawList : []);
  for (const entry of merged) {
    const val = clean(entry);
    if (!val || val === '全部' || seen.has(val) || ADULT_RE.test(val)) continue;
    seen.add(val);
    values.push({ n: val, v: val });
  }
  return values;
}

async function loadTopTypes() {
  if (topTypeCache.list && Date.now() - topTypeCache.at < TOP_TYPE_CACHE_TTL_MS) {
    return topTypeCache.list;
  }
  try {
    const data = await apiPost('/v3/type/top_type', {}, 12000);
    const list = Array.isArray(data.list)
      ? data.list.filter((t) => t && t.type_id && isCleanContent(t.type_name, ''))
      : [];
    if (list.length > 0) {
      topTypeCache = { at: Date.now(), list };
      return list;
    }
  } catch (_) {}
  return topTypeCache.list || DEFAULT_TYPES;
}

function epNum(label, idx) {
  const s = clean(label);
  const m =
    s.match(/第\s*(\d{1,4})\s*[集话話期回]/) ||
    s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i) ||
    s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
  return m ? parseInt(m[1], 10) : idx + 1;
}

function encodeDmSuffix(title, year, ep) {
  return `@@dm@@${encodeURIComponent(title || '')}|${encodeURIComponent(year || '')}|${ep || 1}`;
}

function decodeDmSuffix(rawId, danmakuProxy) {
  const s = String(rawId || '');
  const idx = s.indexOf('@@dm@@');
  if (idx < 0) {
    return { id: s, danmaku: '' };
  }
  const parts = s.slice(idx + 6).split('|');
  const proxy = String(danmakuProxy || DEFAULT_DANMAKU_PROXY).replace(/\/+$/, '');
  const title = parts[0] || '';
  const year = parts[1] || '';
  const ep = parts[2] || '1';
  return {
    id: s.slice(0, idx),
    danmaku: title ? `${proxy}/dm?title=${title}&year=${year}&ep=${ep}` : '',
  };
}

function normalizeEpisodeLabel(rawName, idx) {
  const s = clean(rawName);
  if (!s) return `第${idx + 1}集`;
  if (/^\d{1,4}$/.test(s)) return `第${parseInt(s, 10)}集`;
  return s;
}

function buildLine(pl, title, year) {
  if (!pl || !Array.isArray(pl.urls) || pl.urls.length === 0) return null;
  const flag = clean(pl.flag).toLowerCase();
  const parseBase = Array.isArray(pl.parse_urls) && pl.parse_urls[0] ? clean(pl.parse_urls[0]) : '';
  const ua = clean(pl.ua) || MOBILE_UA;
  const referer = clean(pl.referer);

  let directCount = 0;
  const eps = [];
  for (let i = 0; i < pl.urls.length; i++) {
    const item = pl.urls[i];
    if (!item || !item.url) continue;
    const rawUrl = clean(item.url);
    const label = normalizeEpisodeLabel(item.name, i);
    const ep = epNum(label, i);
    const dm = encodeDmSuffix(title, year, ep);

    if (/^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(rawUrl)) {
      directCount++;
      eps.push(`${label}$${rawUrl}${dm}`);
    } else if (/^https?:\/\//i.test(rawUrl) && !parseBase) {
      directCount++;
      eps.push(`${label}$${rawUrl}${dm}`);
    } else if (parseBase) {
      const token = Buffer.from(
        JSON.stringify({ p: parseBase, u: rawUrl.split('|')[0], ua, rf: referer }),
        'utf8'
      ).toString('base64url');
      eps.push(`${label}$rebo_parse:${token}${dm}`);
    }
  }

  if (eps.length === 0) return null;

  const isDirectLine = directCount > 0 && directCount >= Math.ceil(eps.length * 0.5);
  const cfg = LINE_CONFIG[flag];
  const lineName = cfg
    ? cfg.label
    : clean(String(pl.title || pl.name || flag || '默认线路').replace(/[（(][^）)]*(?:点击|广告|换线)[^）)]*[）)]/g, '')) ||
      (flag ? `线路-${flag}` : '默认线路');

  let priority = cfg ? cfg.priority : isDirectLine ? 80 : 40;
  if (!isDirectLine && priority > 65) priority = 55;

  return {
    flag: flag || lineName,
    name: lineName,
    priority,
    playUrl: eps.join('#'),
  };
}

async function init() {
  return {};
}

async function home({ filter = true } = {}) {
  const [types, tj] = await Promise.all([
    loadTopTypes(),
    apiPost('/v3/type/tj_vod', { page: 1 }, 12000).catch(() => ({})),
  ]);

  const classes = types.map((t) => ({
    type_id: String(t.type_id),
    type_name: clean(t.type_name),
  }));

  const filters = {};
  if (filter) {
    const recentYears = ['2026', '2025', '2024'];
    for (const t of types) {
      const tid = String(t.type_id);
      const groups = [];
      const extendVals = buildFilterValues(t.extend);
      if (extendVals.length > 1) {
        groups.push({ key: 'extend', name: '类型', value: extendVals });
      }
      const areaVals = buildFilterValues(t.area);
      if (areaVals.length > 1) {
        groups.push({ key: 'area', name: '地区', value: areaVals });
      }
      const yearVals = buildFilterValues(t.year, recentYears);
      if (yearVals.length > 1) {
        groups.push({ key: 'year', name: '年份', value: yearVals });
      }
      const langVals = buildFilterValues(t.lang);
      if (langVals.length > 1) {
        groups.push({ key: 'lang', name: '语言', value: langVals });
      }
      if (groups.length > 0) {
        filters[tid] = groups;
      }
    }
  }

  const list = [];
  const seen = new Set();
  const pushMany = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      const v = toVod(raw);
      if (!v || seen.has(v.vod_id)) continue;
      seen.add(v.vod_id);
      list.push(v);
    }
  };

  pushMany(tj.cai);
  pushMany(tj.loop);
  if (Array.isArray(tj.type_vod)) {
    for (const group of tj.type_vod) {
      pushMany(group && (group.vod || group.vod_list));
    }
  }

  if (list.length === 0) {
    try {
      const fallback = await apiPost('/v3/home/type_search', { type_id: 10, page: 1, limit: 20 }, 12000);
      pushMany(fallback.list);
    } catch (_) {}
  }

  return {
    class: classes,
    filters,
    list: list.slice(0, 40),
  };
}

async function homeVod() {
  const res = await home({ filter: false });
  return { list: res.list || [] };
}

async function category({ id, page = 1, filters = {} } = {}) {
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const limit = 20;
  const ex = filters && typeof filters === 'object' ? filters : {};
  const params = {
    type_id: clean(id) || '10',
    page: pg,
    limit,
  };
  const extendVal = clean(ex.extend || ex.class || '');
  const areaVal = clean(ex.area || '');
  const yearVal = clean(ex.year || '');
  const langVal = clean(ex.lang || '');
  if (extendVal && extendVal !== '全部') params.extend = extendVal;
  if (areaVal && areaVal !== '全部') params.area = areaVal;
  if (yearVal && yearVal !== '全部') params.year = yearVal;
  if (langVal && langVal !== '全部') params.lang = langVal;

  const data = await apiPost('/v3/home/type_search', params, 15000);
  const rawList = Array.isArray(data.list) ? data.list : [];
  const list = rawList.map(toVod).filter(Boolean);
  const hasMore = rawList.length >= limit;

  return {
    page: pg,
    pagecount: hasMore ? pg + 1 : pg,
    limit,
    total: hasMore ? (pg + 1) * limit : (pg - 1) * limit + list.length,
    list,
  };
}

async function search({ wd = '', page = 1 } = {}) {
  const keyword = clean(wd);
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const limit = 20;
  if (!keyword) {
    return { page: pg, pagecount: 1, limit, total: 0, list: [] };
  }
  const data = await apiPost('/v3/home/search', { keyword, page: pg, limit }, 15000);
  const rawList = Array.isArray(data.list) ? data.list : [];
  const list = rawList.map(toVod).filter(Boolean);
  const hasMore = rawList.length >= limit;

  return {
    page: pg,
    pagecount: hasMore ? pg + 1 : pg,
    limit,
    total: hasMore ? (pg + 1) * limit : (pg - 1) * limit + list.length,
    list,
  };
}

async function detail({ id } = {}) {
  const vodId = Array.isArray(id) ? clean(id[0]) : clean(id);
  if (!vodId) return { list: [] };

  const x = await apiPost('/v3/home/vod_details', { vod_id: vodId }, 15000);
  const title = clean(x.vod_name);
  if (!title || !isCleanContent(title, x.type_name)) {
    return { list: [] };
  }
  const year = clean(x.vod_year);

  const rawLines = Array.isArray(x.vod_play_list) ? x.vod_play_list : [];
  const lines = [];
  const usedNames = new Set();

  for (const pl of rawLines) {
    const built = buildLine(pl, title, year);
    if (!built) continue;
    let uniqueName = built.name;
    let suffix = 2;
    while (usedNames.has(uniqueName)) {
      uniqueName = `${built.name}${suffix++}`;
    }
    usedNames.add(uniqueName);
    built.name = uniqueName;
    lines.push(built);
  }

  lines.sort((a, b) => b.priority - a.priority);

  const content = clean(String(x.vod_content || x.vod_blurb || x.update_info || '').replace(/<[^>]+>/g, '')).slice(0, 600);

  return {
    list: [
      {
        vod_id: clean(x.vod_id) || vodId,
        vod_name: title,
        vod_pic: normalizePic(x.vod_pic || x.vod_pic_thumb || ''),
        vod_year: year,
        vod_area: clean(x.vod_area),
        type_name: clean(x.type_name || x.vod_class),
        vod_actor: clean(x.vod_actor),
        vod_director: clean(x.vod_director),
        vod_remarks: clean(x.vod_remarks || x.update_info),
        vod_content: content,
        vod_play_from: lines.map((l) => l.name).join('$$$'),
        vod_play_url: lines.map((l) => l.playUrl).join('$$$'),
      },
    ],
  };
}

async function resolveParsedStream(token) {
  let payload;
  try {
    payload = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  } catch (_) {
    return null;
  }
  if (!payload || !payload.p || !payload.u) return null;
  const target = `${payload.p}${encodeURIComponent(payload.u)}`;
  const headers = {
    'User-Agent': payload.ua || MOBILE_UA,
    'Accept': 'application/json',
  };
  if (payload.rf) headers.Referer = payload.rf;

  const res = await fetchWithTimeout(target, { method: 'GET', headers }, 12000);
  if (!res.ok) return null;
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (_) {
    return null;
  }
  const resolved = clean(json && (json.url || (json.data && json.data.url)));
  if (!/^https?:\/\//i.test(resolved)) return null;
  return {
    url: resolved,
    header: {
      'User-Agent': payload.ua || MOBILE_UA,
      ...(payload.rf ? { Referer: payload.rf } : {}),
    },
  };
}

async function play({ id } = {}, ctx = {}) {
  const danmakuProxy = (ctx && ctx.danmakuProxy) || DEFAULT_DANMAKU_PROXY;
  const { id: rawId, danmaku } = decodeDmSuffix(id, danmakuProxy);
  const cleanId = clean(rawId);

  if (cleanId.startsWith('rebo_parse:')) {
    const token = cleanId.slice('rebo_parse:'.length);
    const resolved = await resolveParsedStream(token);
    if (resolved && resolved.url) {
      return {
        parse: 0,
        url: resolved.url,
        header: resolved.header,
        danmaku,
      };
    }
    return {
      parse: 0,
      url: '',
      danmaku,
      header: { 'User-Agent': MOBILE_UA },
    };
  }

  return {
    parse: 0,
    url: cleanId,
    header: { 'User-Agent': MOBILE_UA },
    danmaku,
  };
}

module.exports = {
  meta,
  init,
  home,
  homeVod,
  category,
  detail,
  search,
  play,
};
