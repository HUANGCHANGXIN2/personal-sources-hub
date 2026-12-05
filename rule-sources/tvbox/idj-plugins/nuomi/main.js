// 糯米影视 (v.nmvod.cn) — i短剧 idj1 视频插件（兼容桌面端与移动端，内置弹幕）
const HOST = 'https://v.nmvod.cn';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: '1', name: '电影', isHome: true },
  { id: '2', name: '连续剧' },
  { id: '4', name: '综艺' },
  { id: '3', name: '动漫' },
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

async function getHtml(url, referer) {
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' },
  });
  return (res && res.body) || '';
}

async function postHtml(url, body) {
  const res = await host.http.post(url, body, {
    responseType: 'text',
    bodyType: 'form',
    timeout: 18000,
    headers: {
      'User-Agent': UA,
      'Referer': HOST + '/',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
  return (res && res.body) || '';
}

function parseCards(html) {
  const doc = host.html.parse(html || '', HOST + '/');
  const list = [];
  const seen = {};
  for (const item of doc.select('ul.stui-vodlist li')) {
    const thumb = item.selectFirst('a.stui-vodlist__thumb');
    const h4a = item.selectFirst('h4 a');
    const link = absUrl((thumb && thumb.attr('href')) || (h4a && h4a.attr('href')) || '');
    const name = clean((h4a && (h4a.attr('title') || h4a.text())) || (thumb && thumb.attr('title')) || '');
    if (!link || !name || link.indexOf('/edu-') < 0 || seen[link]) continue;
    seen[link] = 1;
    const img = item.selectFirst('img');
    const pic = absUrl((thumb && thumb.attr('data-original')) || (img && (img.attr('data-original') || img.attr('src'))) || '');
    const remEl = item.selectFirst('.pic-text');
    list.push({ id: link, title: name, cover: pic, remarks: clean(remEl ? remEl.text() : '') });
  }
  return list;
}

function parseSearchCards(html) {
  const doc = host.html.parse(html || '', HOST + '/');
  const list = [];
  const seen = {};
  for (const item of doc.select('ul.stui-vodlist__media li')) {
    const h3a = item.selectFirst('h3.title a');
    const thumb = item.selectFirst('a.stui-vodlist__thumb');
    const link = absUrl((h3a && h3a.attr('href')) || (thumb && thumb.attr('href')) || '');
    const name = clean((h3a && (h3a.text() || h3a.attr('title'))) || '');
    if (!link || !name || link.indexOf('/edu-') < 0 || seen[link]) continue;
    seen[link] = 1;
    const img = item.selectFirst('img');
    const pic = absUrl((thumb && thumb.attr('data-original')) || (img && (img.attr('data-original') || img.attr('src'))) || '');
    const remEl = item.selectFirst('.pic-text');
    list.push({ id: link, title: name, cover: pic, remarks: clean(remEl ? remEl.text() : '') });
  }
  return list;
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

export default {
  async init() {},

  async home() {
    let items = [];
    try {
      items = parseCards(await getHtml(HOST + '/list/1.html'));
    } catch (e) {
      items = [];
    }
    return { categories: CLASSES, items: items };
  },

  async category(arg) {
    const a = arg || {};
    const tid = a.id || '1';
    const pg = parseInt(a.page, 10) || 1;
    const url = pg <= 1 ? (HOST + '/list/' + tid + '.html') : (HOST + '/list/' + tid + '_' + pg + '.html');
    const items = parseCards(await getHtml(url));
    return { items: items, page: pg, hasMore: items.length > 0 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const kw = clean(a.keyword || '');
    if (!kw || pg > 1) return { items: [], page: pg, hasMore: false };
    const html = await postHtml(HOST + '/search.php', 'searchword=' + encodeURIComponent(kw));
    const list = parseSearchCards(html);
    return { items: list.length ? list : parseCards(html), page: pg, hasMore: false };
  },

  async detail(arg) {
    const url = absUrl((arg && arg.id) || '');
    const html = await getHtml(url);
    const doc = host.html.parse(html, url);
    const h1 = doc.selectFirst('h1');
    const titleEl = doc.selectFirst('title');
    const title = clean((h1 ? h1.text() : '') || (titleEl ? titleEl.text().split('-')[0] : ''));
    const img = doc.selectFirst('.stui-content__thumb img') || doc.selectFirst('img.lazyload');
    const descEl = doc.selectFirst('.detail-content') || doc.selectFirst('.stui-content__desc');
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/);
    const year = ym ? ym[1] : '';

    const lines = [];
    const uls = doc.select('ul.stui-content__playlist');
    for (let idx = 0; idx < uls.length; idx++) {
      const eps = [];
      const links = uls[idx].select('li a');
      for (let ei = 0; ei < links.length; ei++) {
        const a = links[ei];
        const epName = clean(a.text());
        const epUrl = absUrl(a.attr('href'), url);
        if (epName && epUrl && epUrl.indexOf('/gov-') >= 0) {
          eps.push({
            id: encodeEp(epUrl, title, year, epNum(epName, ei)),
            name: epName,
          });
        }
      }
      if (eps.length) {
        lines.push({ name: '线路' + (lines.length + 1), episodes: eps });
      }
    }

    return {
      title: title,
      cover: absUrl(img ? (img.attr('data-original') || img.attr('src')) : ''),
      year: year,
      remarks: '',
      desc: clean(descEl ? descEl.text() : '').slice(0, 300),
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
        headers: { 'User-Agent': UA, 'Referer': ref || url },
      }],
    });
    const html = await getHtml(url);
    const direct = mediaOf(html);
    if (direct) return makeStream(direct, url);
    const doc = host.html.parse(html, url);
    const ifr = doc.selectFirst('iframe');
    const ifrSrc = ifr ? ifr.attr('src') : '';
    if (ifrSrc) {
      const ifrUrl = absUrl(ifrSrc, url);
      if (host.http.allowed(ifrUrl)) {
        const m2 = mediaOf(await getHtml(ifrUrl, url));
        if (m2) return makeStream(m2, ifrUrl);
      }
    }
    throw host.error('E_PARSE', '糯米影视当前线路未解析到直链，请切换其他线路');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
