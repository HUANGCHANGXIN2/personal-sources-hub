// 稀饭动漫Next (xfdmnext) — 映匣 JS 爬虫，由 Kazumi 规则 xfdmnext 转换（2026-12-02 实测）
// 数据走站方公开 API（api.xifanacg.com 的 Supabase RPC，publishable key 为站方公开密钥）。
const HOST = 'https://next.xifanacg.com';
const API = 'https://api.xifanacg.com/rest/v1/rpc';
const KEY = 'sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

// 弹幕：播放结果带 danmaku 地址（通用匹配代理，按剧名+年份+集序匹配弹弹play兼容服务）
const DANMAKU_PROXY = 'https://danmu-api.hcx0629.workers.dev/danmu2026x';
function dmSuffix(title, year, ep) { return '@@dm@@' + encodeURIComponent(title || '') + '|' + (year || '') + '|' + (ep || 1); }
function dmOf(id) {
  const s = String(id); const i = s.indexOf('@@dm@@');
  if (i < 0) return { id: s, danmaku: '' };
  const p = s.slice(i + 6).split('|');
  return { id: s.slice(0, i), danmaku: DANMAKU_PROXY + '/dm?title=' + (p[0] || '') + '&year=' + (p[1] || '') + '&ep=' + (p[2] || '1') };
}
function epNum(label, idx) {
  const s = String(label || '');
  const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/) || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i) || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
  return m ? parseInt(m[1], 10) : idx + 1;
}
function dmRoad(road, title, year) {
  return road.split('#').filter(Boolean).map((e, i) => e + dmSuffix(title, year, epNum(e.split('$')[0], i))).join('#');
}

function rpc(name, body) {
  const r = req(`${API}/${name}`, {
    method: 'POST',
    headers: {
      'User-Agent': UA, 'Referer': HOST + '/',
      'apikey': KEY, 'Authorization': `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  try { return JSON.parse(r && r.content ? r.content : 'null'); } catch (e) { return null; }
}
// 播放地址中转：站方播放接口按 IP 限频，直连易 429；先经 CF 中转换出口取地址，最后才直连
const XF_RELAYS = [
  DANMAKU_PROXY + '/relay/xifan-playback',
];
function issuePlayback(episodeId, sourceId) {
  const body = { action: 'fallback', episode_id: episodeId };
  if (sourceId) body.source_id = sourceId;
  for (const relay of XF_RELAYS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = req(relay, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          timeout: 12000,
        });
        const d = JSON.parse(r && r.content ? r.content : 'null');
        if (d && d.ok) return d;
      } catch (e) {}
    }
  }
  const r = req('https://api.xifanacg.com/functions/v1/issue-web-playback', {
    method: 'POST',
    headers: {
      'User-Agent': UA, 'Referer': HOST + '/', 'Origin': HOST,
      'apikey': KEY, 'Authorization': `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  try { return JSON.parse(r && r.content ? r.content : 'null'); } catch (e) { return null; }
}
function toVod(x) {
  return {
    vod_id: String(x.id),
    vod_name: x.title || '',
    vod_pic: x.cover_url || '',
    vod_year: x.release_year ? String(x.release_year) : '',
    vod_remarks: x.remarks || (x.current_episodes ? `更新至${x.current_episodes}集` : ''),
  };
}

const TAGS = ['冒险', '原创', '后宫', '喜剧', '奇幻', '小说改', '少女向', '少年向', '恋爱', '悬疑', '战斗', '推理', '日常', '机战', '校园', '游戏改', '漫画改', '百合', '科幻', '穿越', '美食', '职场', '运动', '青年向', '音乐'];
const YEARS = [];
for (let y = 2026; y >= 2007; y--) YEARS.push(String(y));
function browseFilters() {
  return [
    { key: 'tag', name: '题材', value: [{ n: '全部', v: '' }].concat(TAGS.map((t) => ({ n: t, v: t }))) },
    { key: 'year', name: '年份', value: [{ n: '全部', v: '' }].concat(YEARS.map((y) => ({ n: y, v: y }))).concat([{ n: '更早', v: 'older' }]) },
    { key: 'finished', name: '状态', value: [{ n: '全部', v: '' }, { n: '连载', v: '0' }, { n: '完结', v: '1' }] },
    { key: 'sort', name: '排序', value: [{ n: '默认', v: '' }, { n: '评分最高', v: 'bangumi_score' }, { n: '发行日期', v: 'release_date' }, { n: '最热', v: 'view_count' }, { n: '最新入库', v: 'created_at' }] },
  ];
}
function parseCards(html) {
  const seen = {};
  const list = [];
  for (const card of pdfa(html, 'a[aria-label][href^="/anime/"]')) {
    const href = pdfh(card, 'a&&href');
    const m = /\/anime\/(\d+)/.exec(href || '');
    if (!m || seen[m[1]]) continue;
    seen[m[1]] = 1;
    const pic = (pdfh(card, 'img&&src') || '').replace('/r/1200/', '/r/400/');
    const sub = pdfh(card, 'p.text-xs&&Text');
    const rating = pdfh(card, 'div[aria-label^="评分"]&&aria-label');
    list.push({
      vod_id: m[1],
      vod_name: pdfh(card, 'a&&aria-label') || pdfh(card, 'img&&alt'),
      vod_pic: pic,
      vod_remarks: [sub, rating].filter(Boolean).join(' · '),
    });
  }
  return list;
}

export default {
  home() {
    const classes = [
      { type_id: 'all', type_name: '全部' },
      { type_id: 'tv', type_name: 'TV番剧' },
      { type_id: 'movie', type_name: '剧场版' },
      { type_id: 'ova', type_name: 'OVA' },
      { type_id: 'oad', type_name: 'OAD' },
      { type_id: 'web', type_name: 'WEB' },
      { type_id: 'other', type_name: '其他' },
    ];
    const filters = {};
    for (const c of classes) filters[c.type_id] = browseFilters();
    return { class: classes, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const ex = extend || {};
    const q = [];
    if (tid && tid !== 'all') q.push(`format=${encodeURIComponent(tid)}`);
    if (ex.tag) q.push(`tag=${encodeURIComponent(ex.tag)}`);
    if (ex.year === 'older') q.push('older=1');
    else if (ex.year) q.push(`year=${encodeURIComponent(ex.year)}`);
    if (ex.finished) q.push(`finished=${encodeURIComponent(ex.finished)}`);
    if (ex.sort) q.push(`sort=${encodeURIComponent(ex.sort)}`);
    if (page > 1) q.push(`page=${page}`);
    const url = `${HOST}/browse${q.length ? '?' + q.join('&') : ''}`;
    const r = req(url, { headers: { 'User-Agent': UA, 'Referer': HOST + '/' } });
    const html = (r && r.content) || '';
    const list = parseCards(html);
    let total = list.length;
    const tm = /共[^0-9]{0,10}(\d+)[^0-9]{0,10}部/.exec(html);
    if (tm) total = parseInt(tm[1], 10);
    let pagecount = Math.max(page, Math.ceil(total / 24));
    if (!tm) {
      const pages = (html.match(/page=(\d+)/g) || []).map((s) => parseInt(s.slice(5), 10));
      pagecount = pages.length ? Math.max(page, Math.max.apply(null, pages)) : page + (list.length >= 24 ? 1 : 0);
    }
    return { page, pagecount, limit: 24, total, list };
  },
  search(wd) {
    const d = rpc('search_animes', { search_term: wd, page_number: 1, items_per_page: 24 });
    return { list: Array.isArray(d) ? d.map(toVod) : [] };
  },
  detail(id) {
    const d = rpc('get_anime_detail', { p_id: parseInt(id, 10) }) || {};
    const a = d.anime || {};
    const roads = [];
    const names = [];
    for (const s of (d.sources || [])) {
      const eps = [];
      for (const ep of (s.episodes || [])) {
        const label = ep.episode_number != null ? `第${ep.episode_number}集` : (ep.title || '正片');
        eps.push(`${label}$${a.id}:${ep.id}:${s.id}${dmSuffix(a.title, a.release_year, ep.episode_number || eps.length + 1)}`);
      }
      // 预热第一集播放地址：详情阶段先经中转签发一次并缓存，点播放时直接命中
      if (!roads.length && eps.length) {
        try { issuePlayback((s.episodes || [])[0].id, s.id); } catch (e) {}
      }
      if (!eps.length) continue;
      names.push(s.name || `线路${names.length + 1}`);
      roads.push(eps.join('#'));
    }
    return { list: [{
      vod_id: String(a.id || id),
      vod_name: a.title || '',
      vod_pic: a.cover_url || '',
      vod_year: a.release_year ? String(a.release_year) : '',
      vod_remarks: a.remarks || '',
      vod_content: a.description || '',
      vod_play_from: names.join('$$$'),
      vod_play_url: roads.join('$$$'),
    }] };
  },
  play(flag, id) {
    const dm = dmOf(id); const parts = dm.id.split(':');
    if (parts.length === 3) {
      const [animeId, episodeId, sourceId] = parts.map((x) => parseInt(x, 10));
      const d = issuePlayback(episodeId, sourceId);
      if (d && d.ok) {
        const cand = (d.candidates || []).find((c) => c.source_id === sourceId) || (d.candidates || [])[0];
        const url = (cand && cand.url) || d.master_playlist || d.url || '';
        if (/^https?:\/\//.test(url)) return { parse: 0, url, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': HOST + '/' } };
      }
      return { parse: 1, url: `${HOST}/anime/${animeId}/play/${episodeId}`, danmaku: dm.danmaku };
    }
    return { parse: 1, url: id };
  },
};
