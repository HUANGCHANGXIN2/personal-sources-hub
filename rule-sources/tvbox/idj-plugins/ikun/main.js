// iKun资源 (ikunzyapi.com) — i短剧 idj1 视频插件（兼容桌面端与移动端，内置弹幕）
const API = 'https://ikunzyapi.com/api.php/provide/vod';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const GROUPS = [
  { id: 'latest', name: '最新', isHome: true, subs: [] },
  { id: 'movie', name: '电影', subs: [6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 18, 20, 22] },
  { id: 'tv', name: '连续剧', subs: [23, 24, 25, 26, 27, 28, 29, 30] },
  { id: 'variety', name: '综艺', subs: [31, 32, 33, 34] },
  { id: 'anime', name: '动漫', subs: [35, 37, 36] },
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function epNum(label, idx) {
  const s = String(label || '');
  const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/) || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i) || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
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
  } catch (e) {}
  return { items: [] };
}

async function api(params) {
  const qs = Object.keys(params).map((k) => k + '=' + encodeURIComponent(params[k])).join('&');
  const res = await host.http.get(API + '?' + qs, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA },
  });
  if (!res || res.status < 200 || res.status >= 300) {
    throw host.error('E_HTTP', 'iKun资源接口返回 HTTP ' + (res ? res.status : 0));
  }
  try { return JSON.parse(res.body || 'null'); } catch (e) { return null; }
}

function toItem(x) {
  const pic = String(x.vod_pic || '');
  return {
    id: String(x.vod_id),
    title: clean(x.vod_name || ''),
    cover: pic.indexOf('//') === 0 ? ('https:' + pic) : pic,
    year: x.vod_year ? String(x.vod_year) : '',
    remarks: clean(x.vod_remarks || ''),
  };
}

function isDirect(u) {
  return /\.(m3u8|mp4)(\?|$)/i.test(String(u || ''));
}

export default {
  async init() {},

  async home() {
    let items = [];
    try {
      const d = (await api({ ac: 'detail', pg: 1 })) || {};
      items = (d.list || []).map(toItem).filter((x) => x.id && x.title);
    } catch (e) {
      items = [];
    }
    return {
      categories: GROUPS.map((g) => ({ id: g.id, name: g.name, isHome: !!g.isHome })),
      items: items,
    };
  },

  async category(arg) {
    const a = arg || {};
    const tid = a.id || 'latest';
    const pg = parseInt(a.page, 10) || 1;
    const g = GROUPS.find((x) => x.id === tid) || GROUPS[0];
    if (!g.subs.length) {
      const d = (await api({ ac: 'detail', pg: pg })) || {};
      const items = (d.list || []).map(toItem).filter((x) => x.id && x.title);
      const pc = Math.max(1, parseInt(d.pagecount, 10) || 1);
      return { items: items, page: pg, hasMore: pg < pc };
    }
    let merged = [];
    let maxPc = 1;
    for (let i = 0; i < g.subs.length; i++) {
      const d = (await api({ ac: 'detail', t: g.subs[i], pg: pg })) || {};
      maxPc = Math.max(maxPc, parseInt(d.pagecount, 10) || 1);
      if (Array.isArray(d.list)) merged = merged.concat(d.list);
      if (merged.length >= 120) break;
    }
    const seen = {};
    merged = merged.filter((x) => {
      const k = String(x.vod_id);
      if (!k || seen[k]) return false;
      seen[k] = 1;
      return true;
    });
    merged.sort((x, y) => String(y.vod_time || '').localeCompare(String(x.vod_time || '')));
    return {
      items: merged.slice(0, 60).map(toItem).filter((x) => x.id && x.title),
      page: pg,
      hasMore: pg < maxPc,
    };
  },

  async search(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const kw = clean(a.keyword || '');
    if (!kw) return { items: [], page: pg, hasMore: false };
    const d = (await api({ ac: 'detail', wd: kw, pg: pg })) || {};
    const items = (d.list || []).map(toItem).filter((x) => x.id && x.title);
    const pc = Math.max(1, parseInt(d.pagecount, 10) || 1);
    return { items: items, page: pg, hasMore: pg < pc };
  },

  async detail(arg) {
    const id = String((arg && arg.id) || '');
    const d = (await api({ ac: 'detail', ids: id })) || {};
    const x = (d.list || [])[0] || {};
    const title = clean(x.vod_name || '');
    const year = x.vod_year ? String(x.vod_year) : '';
    const froms = String(x.vod_play_from || '').split('$$$');
    const roads = String(x.vod_play_url || '').split('$$$');
    const lines = [];
    for (let i = 0; i < roads.length; i++) {
      const segs = roads[i].split('#').filter(Boolean);
      const eps = [];
      let directCount = 0;
      for (let ei = 0; ei < segs.length; ei++) {
        const idx = segs[ei].indexOf('$');
        const epName = idx >= 0 ? clean(segs[ei].slice(0, idx)) : ('第' + (ei + 1) + '集');
        const epUrl = idx >= 0 ? segs[ei].slice(idx + 1).trim() : segs[ei].trim();
        if (!/^https?:\/\//i.test(epUrl)) continue;
        if (isDirect(epUrl)) directCount++;
        eps.push({
          id: encodeEp(epUrl, title, year, epNum(epName, ei)),
          name: epName || ('第' + (ei + 1) + '集'),
        });
      }
      if (eps.length) {
        lines.push({
          name: clean(froms[i] || ('线路' + (lines.length + 1))),
          episodes: eps,
          _direct: directCount > 0 ? 1 : 0,
        });
      }
    }
    lines.sort((a, b) => b._direct - a._direct);
    const pic = String(x.vod_pic || '');
    return {
      title: title,
      cover: pic.indexOf('//') === 0 ? ('https:' + pic) : pic,
      year: year,
      remarks: clean(x.vod_remarks || ''),
      desc: clean(String(x.vod_content || '').replace(/<[^>]+>/g, '')),
      lines: lines.map((l) => ({ name: l.name, episodes: l.episodes })),
    };
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = info.target;
    if (isDirect(url)) {
      return {
        streams: [{
          name: '默认',
          url: url,
          format: /\.m3u8(\?|$)/i.test(url) ? 'hls' : 'mp4',
          headers: { 'User-Agent': UA },
        }],
      };
    }
    throw host.error('E_PARSE', 'iKun当前线路为非直链（请切换到 m3u8 线路播放）');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
