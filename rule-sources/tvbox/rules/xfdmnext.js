// 稀饭动漫Next (xfdmnext) — 映匣 JS 爬虫，由 Kazumi 规则 xfdmnext 转换（2026-12-02 实测）
// 数据走站方公开 API（api.xifanacg.com 的 Supabase RPC，publishable key 为站方公开密钥）。
const HOST = 'https://next.xifanacg.com';
const API = 'https://api.xifanacg.com/rest/v1/rpc';
const KEY = 'sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

// 弹幕：播放结果带 danmaku 地址（通用匹配代理，按剧名+年份+集序匹配弹弹play兼容服务）
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';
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
function issuePlayback(episodeId, sourceId) {
  const body = { action: 'fallback', episode_id: episodeId };
  if (sourceId) body.source_id = sourceId;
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
    const pageSize = 24;
    const ex = extend || {};
    const q = [
      'select=id,title,cover_url,release_year,remarks,current_episodes,total_episodes,is_finished,bangumi_score',
      'is_published=eq.true',
      `limit=${pageSize}`,
      `offset=${(page - 1) * pageSize}`,
    ];
    if (tid && tid !== 'all') q.push(`format=eq.${encodeURIComponent(tid)}`);
    if (ex.tag) q.push(`meta_tags=cs.${encodeURIComponent(`{"${String(ex.tag).replace(/["\\]/g, '')}"}`)}`);
    if (ex.year === 'older') q.push('release_year=lt.2007');
    else if (ex.year) q.push(`release_year=eq.${encodeURIComponent(ex.year)}`);
    if (ex.finished === '1') q.push('is_finished=eq.true');
    else if (ex.finished === '0') q.push('is_finished=eq.false');
    const sortMap = {
      bangumi_score: 'bangumi_score.desc.nullslast,id.desc',
      release_date: 'release_date.desc.nullslast,id.desc',
      view_count: 'view_count.desc.nullslast,id.desc',
      created_at: 'created_at.desc.nullslast,id.desc',
    };
    q.push(`order=${sortMap[ex.sort] || 'last_episode_available_at.desc.nullslast,updated_at.desc'}`);
    const url = `https://api.xifanacg.com/rest/v1/animes?${q.join('&')}`;
    const r = req(url, {
      headers: {
        'User-Agent': UA,
        'Referer': HOST + '/',
        'apikey': KEY,
        'Authorization': `Bearer ${KEY}`,
      },
    });
    let rows = [];
    try {
      const parsed = JSON.parse((r && r.content) || '[]');
      if (Array.isArray(parsed)) rows = parsed;
    } catch (e) {
      rows = [];
    }
    const list = rows.map((x) => {
      const epInfo = x.remarks || (x.is_finished && x.total_episodes ? `全${x.total_episodes}集` : (x.current_episodes ? `更新至${x.current_episodes}集` : ''));
      const score = x.bangumi_score ? `评分 ${x.bangumi_score}` : '';
      return {
        vod_id: String(x.id),
        vod_name: x.title || '',
        vod_pic: (x.cover_url || '').replace('/r/1200/', '/r/400/'),
        vod_year: x.release_year ? String(x.release_year) : '',
        vod_remarks: [epInfo, score].filter(Boolean).join(' · '),
      };
    });
    return {
      page,
      pagecount: page + (list.length >= pageSize ? 1 : 0),
      limit: pageSize,
      total: (page - 1) * pageSize + list.length,
      list,
    };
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
