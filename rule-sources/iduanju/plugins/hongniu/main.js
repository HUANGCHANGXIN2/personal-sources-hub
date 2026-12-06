// 红牛影视｜直连 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，12万高码无广告直连 + 过滤伦理分类 + 弹幕）
const API = 'https://www.hongniuzy2.com/api.php/provide/vod';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

// 剔除伦理(21)/擦边短剧(50)
const GROUPS = [
  { id: 'movie', name: '电影', subs: [[5, '动作片'], [6, '喜剧片'], [7, '爱情片'], [8, '科幻片'], [9, '恐怖片'], [10, '剧情片'], [11, '战争片'], [19, '纪录片'], [20, '动漫电影']] },
  { id: 'tv', name: '连续剧', subs: [[12, '国产剧'], [13, '港澳剧'], [15, '欧美剧'], [18, '韩剧'], [14, '日剧'], [16, '台湾剧'], [17, '泰剧']] },
  { id: 'variety', name: '综艺', subs: [[39, '大陆综艺'], [40, '日韩综艺'], [41, '港台综艺'], [42, '欧美综艺']] },
  { id: 'anime', name: '动漫', subs: [[36, '中国动漫'], [37, '日本动漫'], [38, '欧美动漫']] },
  { id: 'short', name: '短剧', subs: [[43, '古装仙侠'], [44, '现代都市'], [45, '穿越年代'], [46, '言情总裁'], [47, '重生民国'], [48, '反转爽剧'], [49, '脑洞悬疑'], [51, 'AI漫剧']] },
];

const CLASSES = [{ id: 'home', name: '推荐', isHome: true }].concat(GROUPS.map((g) => ({ id: g.id, name: g.name })));

const FILTER_ROWS = [
  {
    type: 'sub',
    name: '分类',
    selectType: 'single',
    items: [
      { id: '5', name: '动作片' }, { id: '6', name: '喜剧片' }, { id: '7', name: '爱情片' }, { id: '8', name: '科幻片' },
      { id: '10', name: '剧情片' }, { id: '12', name: '国产剧' }, { id: '13', name: '港澳剧' }, { id: '15', name: '欧美剧' },
      { id: '18', name: '韩剧' }, { id: '14', name: '日剧' }, { id: '39', name: '大陆综艺' }, { id: '36', name: '中国动漫' },
      { id: '37', name: '日本动漫' }, { id: '43', name: '古装短剧' }, { id: '44', name: '都市短剧' },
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

async function apiGet(params) {
  const qs = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .map((k) => k + '=' + encodeURIComponent(params[k]))
    .join('&');
  const res = await host.http.get(API + '?' + qs, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', '红牛影视接口返回 HTTP ' + (res ? res.status : 0));
  }
  try { return JSON.parse(res.body || 'null'); } catch (e) { return null; }
}

function toItem(x) {
  const item = { id: String(x.vod_id), title: clean(x.vod_name || '') };
  const cover = clean(x.vod_pic || '');
  const remarks = clean(x.vod_remarks || '');
  const year = x.vod_year ? String(x.vod_year) : '';
  if (cover) item.cover = cover;
  if (remarks) item.remarks = remarks;
  if (year) item.year = year;
  return item;
}

function groupOf(tid) {
  for (let i = 0; i < GROUPS.length; i++) {
    if (GROUPS[i].id === tid) return GROUPS[i];
  }
  return GROUPS[0];
}

async function fetchLeaf(t, pg) {
  const d = (await apiGet({ ac: 'detail', t, pg })) || {};
  return {
    list: Array.isArray(d.list) ? d.list : [],
    pagecount: Math.max(1, parseInt(d.pagecount, 10) || 1),
  };
}

export default {
  async init() {},

  async filterPanel() {
    return { rows: FILTER_ROWS };
  },

  async home() {
    const a = await fetchLeaf(5, 1);
    const b = await fetchLeaf(12, 1);
    const c = await fetchLeaf(15, 1);
    const items = a.list.slice(0, 12).concat(b.list.slice(0, 12)).concat(c.list.slice(0, 12)).map(toItem).filter((x) => x.id && x.title);
    return { categories: CLASSES, items };
  },

  async category(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const id = String(a.id || 'movie');
    const ex = a.filters || {};
    const year = ex.year ? String(ex.year) : '';

    if (id === 'home' && !ex.sub && !year) {
      if (pg > 1) return { items: [], page: pg, hasMore: false };
      const h = await this.home();
      return { items: h.items, page: 1, hasMore: false };
    }

    if (ex.sub) {
      const r = await fetchLeaf(String(ex.sub), pg);
      const rows = year ? r.list.filter((x) => String(x.vod_year || '').indexOf(year) >= 0) : r.list;
      return { items: rows.map(toItem).filter((x) => x.id && x.title), page: pg, hasMore: pg < r.pagecount };
    }

    const g = groupOf(id === '__filter' ? 'movie' : id);
    const reps = g.subs.slice(0, 3).map((s) => s[0]);
    const merged = [];
    const seen = {};
    let maxPc = 1;
    for (let i = 0; i < reps.length; i++) {
      const r = await fetchLeaf(reps[i], pg);
      if (r.pagecount > maxPc) maxPc = r.pagecount;
      for (let j = 0; j < r.list.length; j++) {
        const it = r.list[j];
        if (!it || seen[it.vod_id]) continue;
        if (year && String(it.vod_year || '').indexOf(year) < 0) continue;
        seen[it.vod_id] = true;
        merged.push(it);
      }
    }
    merged.sort((x, y) => String(y.vod_time || '').localeCompare(String(x.vod_time || '')));
    return { items: merged.map(toItem).filter((x) => x.id && x.title), page: pg, hasMore: pg < maxPc };
  },

  async search(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const kw = clean(a.keyword || '');
    if (!kw) return { items: [], page: pg, hasMore: false };
    const d = (await apiGet({ ac: 'detail', wd: kw, pg })) || {};
    const rows = (Array.isArray(d.list) ? d.list : []).filter((x) => x.type_id !== 21 && x.type_id !== 50);
    const pc = Math.max(1, parseInt(d.pagecount, 10) || 1);
    return { items: rows.map(toItem).filter((x) => x.id && x.title), page: pg, hasMore: pg < pc };
  },

  async detail(arg) {
    const id = clean((arg && arg.id) || '');
    const d = (await apiGet({ ac: 'detail', ids: id })) || {};
    const x = Array.isArray(d.list) ? d.list[0] : null;
    if (!x) throw host.error('E_NOT_FOUND', '未找到该影片详情');

    const title = clean(x.vod_name || '');
    const year = x.vod_year ? String(x.vod_year) : '';
    const froms = String(x.vod_play_from || '').split('$$$');
    const urls = String(x.vod_play_url || '').split('$$$');
    const lines = [];
    for (let i = 0; i < froms.length; i++) {
      const f = clean(froms[i]);
      const u = clean(urls[i] || '');
      if (!f || !u) continue;
      const segs = u.split('#').filter(Boolean);
      const episodes = [];
      for (let ei = 0; ei < segs.length; ei++) {
        const idx = segs[ei].indexOf('$');
        const epName = idx >= 0 ? clean(segs[ei].slice(0, idx)) : ('第' + (ei + 1) + '集');
        const epUrl = idx >= 0 ? segs[ei].slice(idx + 1).trim() : segs[ei].trim();
        if (!/^https?:\/\//i.test(epUrl)) continue;
        episodes.push({ id: encodeEp(epUrl, title, year, epNum(epName, ei)), name: epName || ('第' + (ei + 1) + '集') });
      }
      if (!episodes.length) continue;
      const isDirect = /m3u8/i.test(f) || /\.m3u8(\?|$)/i.test(u);
      lines.push({
        name: /hnm3u8/i.test(f) ? '红牛高码直连' : f,
        episodes,
        priority: isDirect ? 2 : 1,
      });
    }
    lines.sort((a, b) => b.priority - a.priority);
    const out = {
      title,
      desc: clean(String(x.vod_content || x.vod_blurb || '').replace(/<[^>]+>/g, '')).slice(0, 500),
      lines: lines.map((l) => ({ name: l.name, episodes: l.episodes })),
    };
    if (clean(x.vod_pic || '')) out.cover = clean(x.vod_pic || '');
    if (year) out.year = year;
    if (clean(x.vod_remarks || '')) out.remarks = clean(x.vod_remarks || '');
    return out;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = clean(info.target);
    if (!/^https?:\/\//i.test(url)) throw host.error('E_PARSE', '红牛播放地址无效');
    return {
      streams: [{
        name: '高码直连',
        url,
        format: /\.mp4(\?|$)/i.test(url) ? 'mp4' : 'hls',
        headers: { 'User-Agent': UA },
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
