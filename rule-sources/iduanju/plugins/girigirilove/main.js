// GiriGiriLove｜动漫 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，自建无广告 HLS 直连 + 筛选 + 弹幕）
const API = 'https://m3u8.girigirilove.com/api.php/Vod';
const REFERER = 'https://ani.girigirilove.com/';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';
const PAGE_SIZE = 24;

const CLASSES = [
  { id: 'all', name: '全部', isHome: true },
  { id: '2', name: '日漫' },
  { id: '21', name: '剧场版' },
  { id: '3', name: '美漫' },
  { id: '20', name: '真人' },
  { id: '24', name: '副音轨' },
  { id: '26', name: '舞台LIVE' },
];

const FILTER_ROWS = [
  {
    type: 'genre',
    name: '类型',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '奇幻', name: '奇幻' }, { id: '剧情', name: '剧情' }, { id: '校园', name: '校园' }, { id: '冒险', name: '冒险' },
      { id: '日常', name: '日常' }, { id: '热血', name: '热血' }, { id: '科幻', name: '科幻' }, { id: '异世界', name: '异世界' },
      { id: '悬疑', name: '悬疑' }, { id: '恋爱', name: '恋爱' }, { id: '搞笑', name: '搞笑' }, { id: '战斗', name: '战斗' },
      { id: '治愈', name: '治愈' }, { id: '百合', name: '百合' },
    ],
  },
  {
    type: 'season',
    name: '季度',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '一月', name: '一月' }, { id: '四月', name: '四月' }, { id: '七月', name: '七月' }, { id: '十月', name: '十月' },
    ],
  },
  {
    type: 'year',
    name: '年份',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '2026', name: '2026' }, { id: '2025', name: '2025' }, { id: '2024', name: '2024' }, { id: '2023', name: '2023' },
      { id: '2022', name: '2022' }, { id: '2021', name: '2021' }, { id: '2020', name: '2020' }, { id: '2019', name: '2019' },
    ],
  },
  {
    type: 'order',
    name: '排序',
    selectType: 'single',
    items: [
      { id: '', name: '最新更新' },
      { id: 'vod_hits', name: '人气最高' },
      { id: 'vod_score', name: '评分最高' },
    ],
  },
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function epNum(label, idx) {
  const s = String(label || '');
  const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/)
    || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i)
    || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
  return m ? parseInt(m[1], 10) : idx + 1;
}

function encodeEp(target, title, year, ep) {
  return 'ep|' + encodeURIComponent(String(target || '')) + '|' + encodeURIComponent(String(title || '')) + '|' + encodeURIComponent(String(year || '')) + '|' + String(ep || 1);
}

function decodeEp(epId) {
  const s = String(epId || '');
  if (s.indexOf('ep|') !== 0) return { target: s, title: '', year: '', ep: 1 };
  const p = s.split('|');
  const dec = (v) => { try { return decodeURIComponent(v || ''); } catch (e) { return v || ''; } };
  return { target: dec(p[1]), title: dec(p[2]), year: dec(p[3]), ep: parseInt(p[4], 10) || 1 };
}

function parseDandanComments(comments) {
  const out = [];
  for (let i = 0; i < comments.length && out.length < 12000; i++) {
    const c = comments[i];
    if (!c || !c.p || !c.m) continue;
    const f = String(c.p).split(',');
    const time = parseFloat(f[0]);
    const modeCode = parseInt(f[1], 10) || 1;
    const color = parseInt(f[2], 10) || 16777215;
    if (!isFinite(time) || time < 0) continue;
    out.push({ time, text: String(c.m).slice(0, 200), color, mode: modeCode === 5 ? 'top' : modeCode === 4 ? 'bottom' : 'scroll' });
  }
  return out;
}

async function fetchDanmaku(title, year, ep) {
  if (!title) return { items: [] };
  const url = DANMAKU_PROXY + '/dm?title=' + encodeURIComponent(title) + '&year=' + encodeURIComponent(year || '') + '&ep=' + encodeURIComponent(String(ep || 1));
  try {
    const res = await host.http.get(url, { responseType: 'text', timeout: 12000, headers: { 'User-Agent': UA } });
    const body = String((res && res.body) || '').trim();
    if (!body) return { items: [] };
    if (body.charAt(0) === '<') return { xml: body };
    const j = JSON.parse(body);
    if (j && Array.isArray(j.comments)) return { items: parseDandanComments(j.comments) };
    if (j && Array.isArray(j.items)) return { items: j.items };
  } catch (e) {}
  return { items: [] };
}

async function getJson(url) {
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, Referer: REFERER },
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', 'GiriGiriLove 接口返回 HTTP ' + (res ? res.status : 0));
  }
  try { return JSON.parse(res.body || 'null'); } catch (e) { return null; }
}

function listUrl(params) {
  const q = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .map((k) => k + '=' + encodeURIComponent(params[k]))
    .join('&');
  return API + '/get_list?' + q;
}

function toItem(row) {
  const item = { id: String(row.vod_id), title: clean(row.vod_name || '') };
  const cover = clean(row.vod_pic || '');
  const remarks = clean(row.vod_remarks || '');
  if (cover) item.cover = cover;
  if (remarks) item.remarks = remarks;
  if (row.vod_year) item.year = String(row.vod_year);
  return item;
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

async function fetchCategory(tid, page, filters) {
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const ex = filters || {};
  const params = { vod_name: '', offset: (pg - 1) * PAGE_SIZE, limit: PAGE_SIZE };
  if (tid && tid !== 'all' && tid !== '__filter') params.type_id = String(tid);
  if (ex.genre) params.vod_class = String(ex.genre);
  if (ex.season) params.vod_area = String(ex.season);
  if (ex.year) params.vod_year = String(ex.year);
  if (ex.order) params.order = String(ex.order);
  const d = await getJson(listUrl(params));
  const info = (d && d.info) || {};
  const rows = Array.isArray(info.rows) ? info.rows : [];
  const total = parseInt(info.total, 10) || rows.length;
  return { items: rows.map(toItem).filter((x) => x.id && x.title), page: pg, hasMore: pg * PAGE_SIZE < total };
}

export default {
  async init() {},

  async filterPanel() {
    return { rows: FILTER_ROWS };
  },

  async home() {
    const r = await fetchCategory('all', 1, {});
    return { categories: CLASSES, items: r.items };
  },

  async category(arg) {
    const a = arg || {};
    return fetchCategory(a.id || 'all', a.page || 1, a.filters || {});
  },

  async search(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const kw = clean(a.keyword || '');
    if (!kw) return { items: [], page: pg, hasMore: false };
    const d = await getJson(listUrl({ vod_name: kw, offset: (pg - 1) * PAGE_SIZE, limit: PAGE_SIZE }));
    const info = (d && d.info) || {};
    const rows = Array.isArray(info.rows) ? info.rows : [];
    const total = parseInt(info.total, 10) || rows.length;
    return { items: rows.map(toItem).filter((x) => x.id && x.title), page: pg, hasMore: pg * PAGE_SIZE < total };
  },

  async detail(arg) {
    const id = clean((arg && arg.id) || '');
    const d = await getJson(API + '/get_detail?vod_id=' + encodeURIComponent(id));
    const info = (d && d.info) || {};
    const title = clean(info.vod_name || '');
    const year = info.vod_year ? String(info.vod_year) : '';
    const froms = String(info.vod_play_from || '').split('$$$');
    const roads = String(info.vod_play_url || '').split('$$$');
    const lines = [];
    for (let i = 0; i < roads.length; i++) {
      const segs = roads[i].split('#').filter(Boolean);
      const episodes = [];
      for (let ei = 0; ei < segs.length; ei++) {
        const idx = segs[ei].indexOf('$');
        const epName = idx >= 0 ? clean(segs[ei].slice(0, idx)) : ('第' + (ei + 1) + '集');
        const epUrl = idx >= 0 ? segs[ei].slice(idx + 1).trim() : segs[ei].trim();
        if (!epUrl) continue;
        episodes.push({ id: encodeEp(epUrl, title, year, epNum(epName, ei)), name: epName || ('第' + (ei + 1) + '集') });
      }
      if (episodes.length) lines.push({ name: clean(froms[i] || ('线路' + (lines.length + 1))), episodes });
    }
    if (!lines.length) throw host.error('E_PARSE', 'GiriGiriLove 未返回播放线路');
    const out = {
      title,
      desc: clean(String(info.vod_blurb || info.vod_content || '').replace(/<[^>]+>/g, '')).slice(0, 500),
      lines,
    };
    if (clean(info.vod_pic || '')) out.cover = clean(info.vod_pic || '');
    if (year) out.year = year;
    if (clean(info.vod_remarks || '')) out.remarks = clean(info.vod_remarks || '');
    return out;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = clean(info.target);
    const makeStream = (u, ref) => ({
      streams: [{
        name: '直连',
        url: u,
        format: /\.m3u8(\?|$)/i.test(u) ? 'hls' : 'mp4',
        headers: { 'User-Agent': UA, Referer: ref || REFERER },
      }],
    });
    if (/\.(mp4|m3u8)(\?|$)/i.test(url)) return makeStream(url, REFERER);
    const parsePage = 'https://pl.girigirilove.com/addons/aplyer/atom.php?key=0&url=' + encodeURIComponent(url);
    if (host.http.allowed(parsePage)) {
      const res = await host.http.get(parsePage, { responseType: 'text', timeout: 15000, headers: { 'User-Agent': UA, Referer: REFERER } });
      const m = mediaOf(res && res.body);
      if (m) return makeStream(m, parsePage);
    }
    throw host.error('E_PARSE', 'GiriGiriLove 当前线路未解析到直链，请切换线路');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
