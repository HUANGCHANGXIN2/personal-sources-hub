// 七色番 (7sefun) — i短剧 idj1 视频插件（兼容桌面端与移动端，内置弹幕）
const HOST = 'https://www.7sefun.top';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: '1', name: 'TV番剧', isHome: true },
  { id: '2', name: '剧场电影' },
  { id: '5', name: '国漫' },
  { id: '6', name: '美番' },
  { id: '4', name: '特摄剧' },
  { id: '7', name: '动态漫画' },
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

async function fetchText(url, referer) {
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' },
  });
  return (res && res.body) || '';
}

function picOf(node) {
  const img = node.selectFirst('img');
  if (!img) return '';
  const p = img.attr('data-src') || img.attr('data-original') || img.attr('src') || '';
  return p && p.indexOf('loading.gif') < 0 ? absUrl(p) : '';
}

function parseCards(html) {
  const doc = host.html.parse(html || '', HOST + '/');
  const list = [];
  for (const item of doc.select('.module-search-item')) {
    const a = item.selectFirst('h3 a');
    const name = clean(a ? a.text() : '');
    const link = absUrl(a ? a.attr('href') : '');
    if (!name || !link) continue;
    const remEl = item.selectFirst('.video-serial');
    list.push({ id: link, title: name, cover: picOf(item), remarks: clean(remEl ? remEl.text() : '') });
  }
  if (!list.length) {
    for (const item of doc.select('.module-item')) {
      const a = item.selectFirst('.module-item-pic a');
      const img = item.selectFirst('img');
      const name = clean((a && a.attr('title')) || (img && img.attr('alt')) || '');
      const link = absUrl(a ? a.attr('href') : '');
      if (!name || !link) continue;
      const cap = item.selectFirst('.module-item-caption');
      list.push({ id: link, title: name, cover: picOf(item), remarks: clean(cap ? cap.text() : '') });
    }
  }
  return list;
}

function decodePlayer(u) {
  const tries = [u];
  try { tries.push(decodeURIComponent(u)); } catch (e) {}
  try { tries.push(decodeURIComponent(host.codec.base64Decode(u))); } catch (e) {}
  try { tries.push(host.codec.base64Decode(decodeURIComponent(u))); } catch (e) {}
  for (let i = 0; i < tries.length; i++) {
    if (/^https?:\/\//i.test(tries[i])) return tries[i];
  }
  return u;
}

function playerAaaa(html) {
  const i = html.indexOf('player_aaaa');
  if (i < 0) return null;
  const j = html.indexOf('{', i);
  if (j < 0) return null;
  let depth = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(html.slice(j, k + 1)); } catch (e) { return null; }
      }
    }
  }
  return null;
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

function showUrl(tid, page, ext) {
  const seg = [tid, '', '', '', '', '', '', '', '', '', '', ''];
  if (ext) {
    if (ext.area) seg[1] = encodeURIComponent(ext.area);
    if (ext.by) seg[2] = ext.by;
    if (ext.class) seg[3] = encodeURIComponent(ext.class);
    if (ext.year) seg[11] = ext.year;
  }
  seg[8] = page > 1 ? String(page) : '';
  return HOST + '/vodshow/' + seg.join('-') + '.html';
}

async function roadIsDirect(epUrl) {
  const html = await fetchText(epUrl);
  const pa = playerAaaa(html);
  if (!pa || !pa.url) return false;
  const u = decodePlayer(pa.url);
  return /\.(m3u8|mp4)(\?|$)/i.test(u);
}

export default {
  async init() {},

  async home() {
    let items = [];
    try {
      items = parseCards(await fetchText(showUrl('1', 1, {})));
    } catch (e) {
      items = [];
    }
    return { categories: CLASSES, items: items };
  },

  async category(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const html = await fetchText(showUrl(a.id || '1', pg, a.filters || {}));
    const items = parseCards(html);
    return { items: items, page: pg, hasMore: items.length > 0 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const kw = clean(a.keyword || '');
    if (!kw || pg > 1) return { items: [], page: pg, hasMore: false };
    const html = await fetchText(HOST + '/vodsearch/-------------.html?wd=' + encodeURIComponent(kw));
    return { items: parseCards(html), page: pg, hasMore: false };
  },

  async detail(arg) {
    const url = absUrl((arg && arg.id) || '');
    const html = await fetchText(url);
    const doc = host.html.parse(html, url);
    const h1 = doc.selectFirst('h1');
    const title = clean(h1 ? h1.text() : '');
    const tabs = doc.select('.module-tab-item').map((t) => clean(t.text()).replace(/\d+$/, '').trim());
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    const year = ym ? ym[1] : '';

    const named = [];
    const blocks = doc.select('.module-tab-content .module-blocklist');
    for (let bi = 0; bi < blocks.length; bi++) {
      const eps = [];
      const links = blocks[bi].select('.sort-item a');
      for (let ei = 0; ei < links.length; ei++) {
        const a = links[ei];
        const epName = clean(a.text());
        const epUrl = absUrl(a.attr('href'), url);
        if (!epName || !/^https?:\/\//i.test(epUrl)) continue;
        eps.push({
          rawUrl: epUrl,
          id: encodeEp(epUrl, title, year, epNum(epName, ei)),
          name: epName,
        });
      }
      if (eps.length) {
        named.push({ name: tabs[bi] || ('线路' + (named.length + 1)), episodes: eps, direct: false });
      }
    }

    if (named.length > 1) {
      for (let i = 0; i < named.length; i++) {
        try { named[i].direct = await roadIsDirect(named[i].episodes[0].rawUrl); } catch (e) { named[i].direct = false; }
      }
      named.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
    }

    const lines = named.map((rd) => ({
      name: rd.name,
      episodes: rd.episodes.map((e) => ({ id: e.id, name: e.name })),
    }));
    const remEl = doc.selectFirst('.video-serial');
    const descEl = doc.selectFirst('.video-info-content') || doc.selectFirst('.video-info-item');
    return {
      title: title,
      cover: picOf(doc),
      year: year,
      remarks: clean(remEl ? remEl.text() : ''),
      desc: clean(descEl ? descEl.text() : ''),
      lines: lines,
    };
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = absUrl(info.target);
    const makeStream = (u, ref) => ({
      streams: [{
        name: '默认',
        url: u,
        format: /\.m3u8(\?|$)/i.test(u) ? 'hls' : 'mp4',
        headers: { 'User-Agent': UA, 'Referer': ref || HOST + '/' },
      }],
    });
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) return makeStream(url, HOST + '/');
    const html = await fetchText(url);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
      const u = decodePlayer(pa.url);
      if (/^https?:\/\//i.test(u)) {
        if (/\.(m3u8|mp4)(\?|$)/i.test(u)) return makeStream(u, url);
        if (host.http.allowed(u)) {
          const m2 = mediaOf(await fetchText(u, url));
          if (m2) return makeStream(m2, u);
        }
      }
    }
    const m = mediaOf(html);
    if (m) return makeStream(m, url);
    throw host.error('E_PARSE', '七色番当前线路未解析到直链，请切换其他线路');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
