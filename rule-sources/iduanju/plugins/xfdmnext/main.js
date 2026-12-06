// 稀饭动漫Next｜动漫 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，1080P MP4 直连 + 筛选 + 弹幕）
const HOST = 'https://next.xifanacg.com';
const REST = 'https://api.xifanacg.com/rest/v1';
const RPC = 'https://api.xifanacg.com/rest/v1/rpc';
const PLAYBACK_API = 'https://api.xifanacg.com/functions/v1/issue-web-playback';
const API_KEY = 'sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: 'all', name: '全部', isHome: true },
  { id: 'tv', name: 'TV番剧' },
  { id: 'movie', name: '剧场版' },
  { id: 'ova', name: 'OVA' },
  { id: 'oad', name: 'OAD' },
  { id: 'web', name: 'WEB' },
  { id: 'other', name: '其他' },
];

const YEAR_ITEMS = [{ id: '', name: '全部' }];
for (let y = 2026; y >= 2012; y--) YEAR_ITEMS.push({ id: String(y), name: String(y) });
YEAR_ITEMS.push({ id: 'older', name: '更早' });

const FILTER_ROWS = [
  {
    type: 'region',
    name: '地区',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '日本', name: '日本' },
      { id: '中国', name: '中国' },
      { id: '欧美', name: '欧美' },
    ],
  },
  {
    type: 'tag',
    name: '类型',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '奇幻', name: '奇幻' }, { id: '战斗', name: '战斗' }, { id: '冒险', name: '冒险' }, { id: '恋爱', name: '恋爱' },
      { id: '搞笑', name: '搞笑' }, { id: '校园', name: '校园' }, { id: '日常', name: '日常' }, { id: '科幻', name: '科幻' },
      { id: '悬疑', name: '悬疑' }, { id: '异世界', name: '异世界' }, { id: '热血', name: '热血' }, { id: '治愈', name: '治愈' },
    ],
  },
  {
    type: 'finished',
    name: '状态',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '0', name: '连载中' },
      { id: '1', name: '已完结' },
    ],
  },
  { type: 'year', name: '年份', selectType: 'single', items: YEAR_ITEMS },
  {
    type: 'sort',
    name: '排序',
    selectType: 'single',
    items: [
      { id: '', name: '最近更新' },
      { id: 'bangumi_score', name: '评分最高' },
      { id: 'release_date', name: '最新上映' },
      { id: 'view_count', name: '最多观看' },
    ],
  },
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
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

function dmColor(v) {
  if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())) return v.trim().toUpperCase();
  const n = parseInt(v, 10);
  if (!isFinite(n) || n < 0) return '#FFFFFF';
  return '#' + ('000000' + (n & 0xFFFFFF).toString(16).toUpperCase()).slice(-6);
}

function parseDandanComments(comments) {
  const out = [];
  for (let i = 0; i < comments.length && out.length < 12000; i++) {
    const c = comments[i];
    if (!c || !c.p || !c.m) continue;
    const f = String(c.p).split(',');
    const time = parseFloat(f[0]);
    const modeCode = parseInt(f[1], 10) || 1;
    const text = String(c.m).replace(/[\x00-\x1F\x7F\u2028\u2029]+/g, ' ').trim().slice(0, 200);
    if (!isFinite(time) || time < 0 || !text) continue;
    const item = {
      time,
      text,
      color: dmColor(f[2]),
      mode: modeCode === 5 ? 'top' : modeCode === 4 ? 'bottom' : 'scroll',
    };
    const likes = parseInt(c.like != null ? c.like : c.likes, 10);
    if (isFinite(likes) && likes > 0) item.likes = likes;
    out.push(item);
  }
  out.sort((a, b) => a.time - b.time);
  return out;
}

function danmakuCandidates(title, year) {
  const rawTitle = clean(title);
  const rawYear = /^\d{4}$/.test(String(year || '').trim()) ? String(year).trim() : '';
  const list = [];
  const seen = {};
  const add = (t, y) => {
    const tt = clean(t);
    const yy = String(y || '').trim();
    if (!tt) return;
    const key = tt + '|' + yy;
    if (seen[key]) return;
    seen[key] = true;
    list.push({ title: tt, year: yy });
  };
  add(rawTitle, rawYear);
  const stripped = clean(
    rawTitle
      .replace(/[\[【（(][^\]】）)]*(?:国语|粤语|日语|中字|双语|HD|BD|4K|1080P|720P|TS|TC|抢先|修复|未删减|无删减|全\d+集|更新至|完结)[^\]】）)]*[\]】）)]/gi, ' ')
      .replace(/^(?:新|新版|电影版|剧场版|动画版)\s+/i, '')
      .replace(/\s+(?:HD|BD|4K|1080P|720P|国语版?|粤语版?|中字|未删减版?|无删减版?|修复版?)$/gi, '')
  );
  if (stripped && stripped !== rawTitle) add(stripped, '');
  else if (rawYear) add(rawTitle, '');
  const base = clean(
    (stripped || rawTitle)
      .replace(/\s*(?:第\s*[0-9一二三四五六七八九十百]+\s*[季部期]|Season\s*\d+|S\d{1,2})\s*$/i, '')
      .replace(/[：:]\s*[^：:]+$/, '')
  );
  if (base && base.length >= 2 && base !== rawTitle && base !== stripped) add(base, '');
  return list.slice(0, 3);
}

async function fetchDanmaku(title, year, ep) {
  const cands = danmakuCandidates(title, year);
  if (!cands.length) return { items: [], truncated: false };
  const epStr = String(ep || 1);
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    const url = DANMAKU_PROXY + '/dm?title=' + encodeURIComponent(c.title) + '&year=' + encodeURIComponent(c.year) + '&ep=' + encodeURIComponent(epStr);
    try {
      const res = await host.http.get(url, { responseType: 'text', timeout: 25000, headers: { 'User-Agent': UA } });
      if (!res || res.status < 200 || res.status >= 300) {
        host.log('[danmaku] HTTP ' + (res ? res.status : 0) + '：' + c.title + ' ep=' + epStr);
        return { items: [], truncated: false };
      }
      const body = String(res.body || '').trim();
      if (!body) continue;
      if (body.charAt(0) === '<') {
        if (body.indexOf('<d ') >= 0) {
          host.log('[danmaku] 命中 XML 弹幕：' + c.title + ' ep=' + epStr);
          return { xml: body };
        }
        continue;
      }
      const j = JSON.parse(body);
      if (j && Array.isArray(j.comments) && j.comments.length) {
        const items = parseDandanComments(j.comments);
        if (items.length) {
          host.log('[danmaku] 命中 ' + items.length + ' 条：' + c.title + ' ep=' + epStr);
          return { items, truncated: j.comments.length > 12000 };
        }
      }
      if (j && Array.isArray(j.items) && j.items.length) {
        host.log('[danmaku] 命中 ' + j.items.length + ' 条：' + c.title + ' ep=' + epStr);
        return { items: j.items, truncated: Boolean(j.truncated) };
      }
    } catch (e) {
      host.log('[danmaku] 请求异常：' + (e && e.message ? e.message : e) + '（' + c.title + ' ep=' + epStr + '）');
      return { items: [], truncated: false };
    }
  }
  host.log('[danmaku] 未匹配到弹幕：' + clean(title) + ' ep=' + epStr);
  return { items: [], truncated: false };
}

function apiHeaders(extra) {
  return Object.assign({
    'User-Agent': UA,
    Referer: HOST + '/',
    Origin: HOST,
    apikey: API_KEY,
    Authorization: 'Bearer ' + API_KEY,
  }, extra || {});
}

function safeMediaUrl(raw) {
  const u = String(raw || '').trim();
  if (!/^https?:\/\//i.test(u)) return '';
  return u.replace(/[^\x21-\x7e]/g, (ch) => encodeURIComponent(ch));
}

function playHeaders(streamUrl) {
  if (/playxf\.top/i.test(streamUrl)) return { 'User-Agent': UA, Referer: HOST + '/' };
  return { 'User-Agent': UA };
}

async function rpc(name, payload) {
  const res = await host.http.post(RPC + '/' + name, JSON.stringify(payload), {
    responseType: 'text',
    timeout: 18000,
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', '稀饭动漫接口返回 HTTP ' + (res ? res.status : 0));
  }
  try { return JSON.parse(res.body || 'null'); } catch (e) { return null; }
}

function toItem(x) {
  const epInfo = x.remarks || (x.is_finished && x.total_episodes ? ('全' + x.total_episodes + '集') : (x.current_episodes ? ('更新至' + x.current_episodes + '集') : ''));
  const score = x.bangumi_score ? ('评分 ' + x.bangumi_score) : '';
  const item = { id: String(x.id), title: clean(x.title || '') };
  const cover = clean((x.cover_url || '').replace('/r/1200/', '/r/400/'));
  const remarks = [clean(epInfo), score].filter(Boolean).join(' · ');
  if (cover) item.cover = cover;
  if (remarks) item.remarks = remarks;
  if (x.release_year) item.year = String(x.release_year);
  return item;
}

async function fetchCategory(catId, page, filters) {
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = 24;
  const ex = filters || {};
  const q = [
    'select=id,title,cover_url,release_year,remarks,current_episodes,total_episodes,is_finished,bangumi_score',
    'is_published=eq.true',
    'limit=' + pageSize,
    'offset=' + ((pg - 1) * pageSize),
  ];
  if (catId && catId !== 'all' && catId !== '__filter') q.push('format=eq.' + encodeURIComponent(catId));
  if (ex.region) q.push('region=eq.' + encodeURIComponent(String(ex.region)));
  if (ex.tag) q.push('meta_tags=cs.' + encodeURIComponent('{"' + String(ex.tag).replace(/["\\]/g, '') + '"}'));
  if (ex.year === 'older') q.push('release_year=lt.2012');
  else if (ex.year) q.push('release_year=eq.' + encodeURIComponent(String(ex.year)));
  if (ex.finished === '1') q.push('is_finished=eq.true');
  else if (ex.finished === '0') q.push('is_finished=eq.false');

  const sortMap = {
    bangumi_score: 'bangumi_score.desc.nullslast,id.desc',
    release_date: 'release_date.desc.nullslast,id.desc',
    view_count: 'view_count.desc.nullslast,id.desc',
  };
  q.push('order=' + (sortMap[ex.sort] || 'last_episode_available_at.desc.nullslast,updated_at.desc'));

  const res = await host.http.get(REST + '/animes?' + q.join('&'), {
    responseType: 'text',
    timeout: 18000,
    headers: apiHeaders({ Prefer: 'count=exact' }),
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', '稀饭动漫列表返回 HTTP ' + (res ? res.status : 0));
  }
  let rows = [];
  try {
    const parsed = JSON.parse(res.body || '[]');
    if (Array.isArray(parsed)) rows = parsed;
  } catch (e) {}
  const items = rows.map(toItem).filter((x) => x.id && x.title);
  return { items, page: pg, hasMore: items.length >= pageSize };
}

async function tryIssuePlayback(episodeId, sourceId) {
  const payload = { action: 'fallback', episode_id: episodeId };
  if (sourceId) payload.source_id = sourceId;
  const res = await host.http.post(PLAYBACK_API, JSON.stringify(payload), {
    responseType: 'text',
    timeout: 18000,
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
  });
  const code = res ? res.status : 0;
  let data = null;
  try { data = JSON.parse((res && res.body) || 'null'); } catch (e) {}
  if (data && data.ok) {
    const cands = Array.isArray(data.candidates) ? data.candidates : [];
    let chosen = null;
    for (let i = 0; i < cands.length; i++) {
      if (Number(cands[i].source_id) === Number(sourceId)) { chosen = cands[i]; break; }
    }
    if (!chosen && cands.length) chosen = cands[0];
    const url = safeMediaUrl((chosen && chosen.url) || data.master_playlist || data.url || '');
    if (url) return { url, code };
  }
  return { url: '', code };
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
    const rows = await rpc('search_animes', { search_term: kw, page_number: pg, items_per_page: 24 });
    const items = Array.isArray(rows) ? rows.map(toItem).filter((x) => x.id && x.title) : [];
    return { items, page: pg, hasMore: items.length >= 24 };
  },

  async detail(arg) {
    const id = parseInt((arg && arg.id) || 0, 10);
    if (!id) throw host.error('E_NOT_FOUND', '无效的番剧 ID');
    const data = (await rpc('get_anime_detail', { p_id: id })) || {};
    const a = data.anime || {};
    const title = clean(a.title || '');
    const year = a.release_year ? String(a.release_year) : '';
    const sources = Array.isArray(data.sources) ? data.sources : [];
    const lines = [];
    for (let si = 0; si < sources.length; si++) {
      const s = sources[si];
      const rawEps = Array.isArray(s.episodes) ? s.episodes : [];
      const episodes = [];
      for (let ei = 0; ei < rawEps.length; ei++) {
        const ep = rawEps[ei];
        const epNo = ep.episode_number != null ? ep.episode_number : (ei + 1);
        const label = ep.episode_number != null ? ('第' + ep.episode_number + '集') : clean(ep.title || '正片');
        episodes.push({
          id: encodeEp(String(a.id || id) + ':' + String(ep.id) + ':' + String(s.id), title, year, epNo),
          name: label,
        });
      }
      if (episodes.length) lines.push({ name: clean(s.name || ('线路' + (lines.length + 1))), episodes });
    }
    if (!lines.length) throw host.error('E_PARSE', '稀饭动漫未返回播放线路');
    const out = { title, desc: clean(a.description || ''), lines };
    if (clean(a.cover_url || '')) out.cover = clean(a.cover_url || '');
    if (year) out.year = year;
    if (clean(a.remarks || '')) out.remarks = clean(a.remarks || '');
    return out;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const parts = info.target.split(':');
    if (parts.length !== 3) throw host.error('E_PARSE', '无效的稀饭动漫剧集参数');
    const episodeId = parseInt(parts[1], 10);
    const sourceId = parseInt(parts[2], 10);

    const first = await tryIssuePlayback(episodeId, sourceId);
    let url = first.url;
    if (!url && sourceId && first.code !== 429 && first.code !== 0) {
      const retry = await tryIssuePlayback(episodeId, 0);
      url = retry.url;
    }
    if (!url) throw host.error('E_PARSE', '稀饭动漫暂未签发直链，请切换线路或稍后重试');
    return {
      streams: [{
        name: '1080P',
        url,
        format: /\.m3u8(\?|$)/i.test(url) ? 'hls' : 'mp4',
        headers: playHeaders(url),
      }],
    };
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
