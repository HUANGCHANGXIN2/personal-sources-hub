// 稀饭动漫Next (xfdmnext) — i短剧 idj1 视频插件（兼容桌面端与移动端，内置弹幕）
const HOST = 'https://next.xifanacg.com';
const API = 'https://api.xifanacg.com/rest/v1/rpc';
const KEY = 'sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA';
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

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function absUrl(u, base) {
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (u.indexOf('//') === 0) return 'https:' + u;
  try {
    return host.url.resolve(base || HOST + '/', u);
  } catch (e) {
    return HOST + (u.charAt(0) === '/' ? u : '/' + u);
  }
}

function encodeEp(target, title, year, ep) {
  return 'ep|' + encodeURIComponent(String(target || '')) + '|' + encodeURIComponent(String(title || '')) + '|' + encodeURIComponent(String(year || '')) + '|' + String(ep || 1);
}

function decodeEp(epId) {
  const s = String(epId || '');
  if (s.indexOf('ep|') !== 0) return { target: s, title: '', year: '', ep: 1 };
  const p = s.split('|');
  const dec = (v) => { try { return decodeURIComponent(v || ''); } catch (e) { return v || ''; } };
  return {
    target: dec(p[1]),
    title: dec(p[2]),
    year: dec(p[3]),
    ep: parseInt(p[4], 10) || 1,
  };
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
    if (j && Array.isArray(j.items)) return { items: j.items };
    if (Array.isArray(j)) return { items: j };
  } catch (e) {
    // 弹幕拉取失败不影响播放
  }
  return { items: [] };
}

async function rpc(name, payload) {
  const res = await host.http.post(API + '/' + name, JSON.stringify(payload), {
    responseType: 'text',
    timeout: 18000,
    headers: {
      'User-Agent': UA,
      'Referer': HOST + '/',
      'apikey': KEY,
      'Authorization': 'Bearer ' + KEY,
      'Content-Type': 'application/json',
    },
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', '稀饭动漫接口返回 HTTP ' + (res ? res.status : 0));
  }
  try { return JSON.parse(res.body || 'null'); } catch (e) { return null; }
}

async function issuePlayback(episodeId, sourceId) {
  const payload = { action: 'fallback', episode_id: episodeId };
  if (sourceId) payload.source_id = sourceId;
  const res = await host.http.post('https://api.xifanacg.com/functions/v1/issue-web-playback', JSON.stringify(payload), {
    responseType: 'text',
    timeout: 18000,
    headers: {
      'User-Agent': UA,
      'Referer': HOST + '/',
      'Origin': HOST,
      'apikey': KEY,
      'Authorization': 'Bearer ' + KEY,
      'Content-Type': 'application/json',
    },
  });
  try { return JSON.parse((res && res.body) || 'null'); } catch (e) { return null; }
}

function toItem(x) {
  return {
    id: String(x.id),
    title: clean(x.title || ''),
    cover: x.cover_url || '',
    year: x.release_year ? String(x.release_year) : '',
    remarks: clean(x.remarks || (x.current_episodes ? ('更新至' + x.current_episodes + '集') : '')),
  };
}

function parseCards(html) {
  const doc = host.html.parse(html || '', HOST + '/');
  const seen = {};
  const list = [];
  for (const card of doc.select('a[aria-label][href^="/anime/"]')) {
    const href = card.attr('href') || '';
    const m = /\/anime\/(\d+)/.exec(href);
    if (!m || seen[m[1]]) continue;
    seen[m[1]] = 1;
    const img = card.selectFirst('img');
    const pic = absUrl((img && img.attr('src')) || '').replace('/r/1200/', '/r/400/');
    const subEl = card.selectFirst('p.text-xs');
    const ratingEl = card.selectFirst('div[aria-label^="评分"]');
    const title = clean(card.attr('aria-label') || (img && img.attr('alt')) || '');
    if (!title) continue;
    const remarks = [clean(subEl ? subEl.text() : ''), clean(ratingEl ? ratingEl.attr('aria-label') : '')].filter(Boolean).join(' · ');
    list.push({
      id: m[1],
      title: title,
      cover: pic,
      remarks: remarks,
    });
  }
  return list;
}

async function fetchCategory(catId, page, filters) {
  const pg = parseInt(page, 10) || 1;
  const ex = filters || {};
  const q = [];
  if (catId && catId !== 'all') q.push('format=' + encodeURIComponent(catId));
  if (ex.tag) q.push('tag=' + encodeURIComponent(ex.tag));
  if (ex.year === 'older') q.push('older=1');
  else if (ex.year) q.push('year=' + encodeURIComponent(ex.year));
  if (ex.finished) q.push('finished=' + encodeURIComponent(ex.finished));
  if (ex.sort) q.push('sort=' + encodeURIComponent(ex.sort));
  if (pg > 1) q.push('page=' + pg);
  const url = HOST + '/browse' + (q.length ? ('?' + q.join('&')) : '');
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, 'Referer': HOST + '/' },
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', '稀饭动漫浏览页返回 HTTP ' + (res ? res.status : 0));
  }
  const html = res.body || '';
  const items = parseCards(html);
  let total = items.length;
  const tm = /共[^0-9]{0,10}(\d+)[^0-9]{0,10}部/.exec(html);
  if (tm) total = parseInt(tm[1], 10);
  let pagecount = Math.max(pg, Math.ceil(total / 24));
  if (!tm) {
    const pages = (html.match(/page=(\d+)/g) || []).map((s) => parseInt(s.slice(5), 10));
    pagecount = pages.length ? Math.max(pg, Math.max.apply(null, pages)) : pg + (items.length >= 24 ? 1 : 0);
  }
  return { items: items, page: pg, hasMore: pg < pagecount };
}

export default {
  async init() {},

  async home() {
    let items = [];
    try {
      const r = await fetchCategory('all', 1, {});
      items = r.items;
    } catch (e) {
      items = [];
    }
    return { categories: CLASSES, items: items };
  },

  async category(arg) {
    const a = arg || {};
    return fetchCategory(a.id || 'all', a.page || 1, a.filters || {});
  },

  async search(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const kw = clean(a.keyword || '');
    if (!kw) return { items: [], page: pg, hasMore: false };
    const d = await rpc('search_animes', { search_term: kw, page_number: pg, items_per_page: 24 });
    const items = Array.isArray(d) ? d.map(toItem).filter((x) => x.id && x.title) : [];
    return { items: items, page: pg, hasMore: items.length >= 24 };
  },

  async detail(arg) {
    const id = String((arg && arg.id) || '');
    const d = (await rpc('get_anime_detail', { p_id: parseInt(id, 10) })) || {};
    const a = d.anime || {};
    const title = clean(a.title || '');
    const year = a.release_year ? String(a.release_year) : '';
    const lines = [];
    const sources = Array.isArray(d.sources) ? d.sources : [];
    for (let si = 0; si < sources.length; si++) {
      const s = sources[si];
      const eps = [];
      const rawEps = Array.isArray(s.episodes) ? s.episodes : [];
      for (let ei = 0; ei < rawEps.length; ei++) {
        const ep = rawEps[ei];
        const epNo = ep.episode_number != null ? ep.episode_number : (ei + 1);
        const label = ep.episode_number != null ? ('第' + ep.episode_number + '集') : clean(ep.title || '正片');
        eps.push({
          id: encodeEp(String(a.id || id) + ':' + String(ep.id) + ':' + String(s.id), title, year, epNo),
          name: label,
        });
      }
      if (eps.length) {
        lines.push({ name: clean(s.name || ('线路' + (lines.length + 1))), episodes: eps });
      }
    }
    return {
      title: title,
      cover: a.cover_url || '',
      desc: clean(a.description || ''),
      year: year,
      remarks: clean(a.remarks || ''),
      lines: lines,
    };
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const parts = info.target.split(':');
    if (parts.length !== 3) {
      throw host.error('E_PARSE', '无效的稀饭动漫剧集参数');
    }
    const episodeId = parseInt(parts[1], 10);
    const sourceId = parseInt(parts[2], 10);
    const d = await issuePlayback(episodeId, sourceId);
    if (d && d.ok) {
      const cands = Array.isArray(d.candidates) ? d.candidates : [];
      let cand = null;
      for (let i = 0; i < cands.length; i++) {
        if (cands[i].source_id === sourceId) { cand = cands[i]; break; }
      }
      if (!cand && cands.length) cand = cands[0];
      const streamUrl = (cand && cand.url) || d.master_playlist || d.url || '';
      if (/^https?:\/\//i.test(streamUrl)) {
        const isHls = /\.m3u8(\?|$)/i.test(streamUrl) || streamUrl.indexOf('m3u8') >= 0;
        return {
          streams: [{
            name: '默认',
            url: streamUrl,
            format: isHls ? 'hls' : 'mp4',
            headers: { 'User-Agent': UA, 'Referer': HOST + '/' },
          }],
        };
      }
    }
    throw host.error('E_PARSE', '稀饭动漫未返回可直连播放地址，请切换其他线路');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
