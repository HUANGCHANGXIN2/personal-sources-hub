// MX动漫 (MXdm) — i短剧 idj1 视频插件（兼容桌面端与移动端，内置弹幕）
const HOST = 'https://www.880nnn.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: 'riman', name: '日本动漫', isHome: true },
  { id: 'guoman', name: '国产动漫' },
  { id: 'oman', name: '欧美动漫' },
  { id: 'dmfilm', name: '动漫电影' },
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

function parseCards(html) {
  const doc = host.html.parse(html || '', HOST + '/');
  const list = [];
  for (const item of doc.select('.search li')) {
    const a = item.selectFirst('h3 a');
    const name = clean(a ? a.text() : '');
    const link = absUrl(a ? a.attr('href') : '');
    if (!name || !link) continue;
    const img = item.selectFirst('img.lazy') || item.selectFirst('img');
    const m = clean(item.text()).match(/状态：\s*([^\s]+)/);
    list.push({
      id: link,
      title: name,
      cover: absUrl(img ? (img.attr('data-original') || img.attr('src')) : ''),
      remarks: m ? m[1] : '',
    });
  }
  if (!list.length) {
    for (const item of doc.select('.main li')) {
      const a = item.selectFirst('a');
      const txtA = item.selectFirst('.txt a');
      const name = clean((a && a.attr('title')) || (txtA && txtA.text()) || '');
      const link = absUrl(a ? a.attr('href') : '');
      if (!name || !link || link.indexOf('/detail/') < 0) continue;
      const img = item.selectFirst('img.lazy') || item.selectFirst('img');
      const dateEl = item.selectFirst('.date');
      list.push({
        id: link,
        title: name,
        cover: absUrl(img ? (img.attr('data-original') || img.attr('src')) : ''),
        remarks: clean(dateEl ? dateEl.text() : ''),
      });
    }
  }
  return list;
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

function metaOf(html) {
  const pick = (kw) => {
    const m = String(html || '').match(new RegExp(kw + '：</span>([^<]+)'));
    return m ? m[1].trim() : '';
  };
  return { year: pick('年份'), area: pick('地区'), type: pick('类型') };
}

export default {
  async init() {},

  async home() {
    let items = [];
    try {
      items = parseCards(await fetchText(HOST + '/type/riman/'));
    } catch (e) {
      items = [];
    }
    return { categories: CLASSES, items: items };
  },

  async category(arg) {
    const a = arg || {};
    const tid = a.id || 'riman';
    const pg = parseInt(a.page, 10) || 1;
    const url = pg <= 1 ? (HOST + '/type/' + tid + '/') : (HOST + '/type/' + tid + '/' + pg + '/');
    const items = parseCards(await fetchText(url));
    return { items: items, page: pg, hasMore: items.length > 0 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = parseInt(a.page, 10) || 1;
    const kw = clean(a.keyword || '');
    if (!kw || pg > 1) return { items: [], page: pg, hasMore: false };
    const html = await fetchText(HOST + '/search/?wd=' + encodeURIComponent(kw));
    return { items: parseCards(html), page: pg, hasMore: false };
  },

  async detail(arg) {
    const url = absUrl((arg && arg.id) || '');
    const html = await fetchText(url);
    const doc = host.html.parse(html, url);
    const h2 = doc.selectFirst('h2');
    const titleEl = doc.selectFirst('title');
    const title = clean((h2 ? h2.text() : '') || (titleEl ? titleEl.text().split('-')[0] : ''));
    const year = metaOf(html).year;
    const tabs = doc.select('.playlist .tabs a').map((t) => clean(t.text())).filter(Boolean);
    const lines = [];
    const uls = doc.select('.playlist .row ul');
    for (let ui = 0; ui < uls.length; ui++) {
      const eps = [];
      const links = uls[ui].select('li a');
      for (let ei = 0; ei < links.length; ei++) {
        const a = links[ei];
        const epName = clean(a.text());
        const epUrl = absUrl(a.attr('href'), url);
        if (!epName || !/^https?:\/\//i.test(epUrl)) continue;
        eps.push({
          id: encodeEp(epUrl, title, year, epNum(epName, ei)),
          name: epName,
        });
      }
      if (eps.length) {
        lines.push({ name: tabs[ui] || ('线路' + (lines.length + 1)), episodes: eps });
      }
    }
    const img = doc.selectFirst('.detail img') || doc.selectFirst('img.lazy');
    const detailEl = doc.selectFirst('.detail');
    return {
      title: title,
      cover: absUrl(img ? (img.attr('data-original') || img.attr('src')) : ''),
      year: year,
      remarks: '',
      desc: clean(detailEl ? detailEl.text() : '').slice(0, 300),
      lines: lines,
    };
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = absUrl(info.target);
    const html = await fetchText(url);
    const makeStream = (u, ref) => ({
      streams: [{
        name: '默认',
        url: u,
        format: /\.m3u8(\?|$)/i.test(u) ? 'hls' : 'mp4',
        headers: { 'User-Agent': UA, 'Referer': ref || url },
      }],
    });
    const m = mediaOf(html);
    if (m) return makeStream(m, url);
    const doc = host.html.parse(html, url);
    const ifr = doc.selectFirst('iframe');
    const ifrSrc = ifr ? ifr.attr('src') : '';
    if (ifrSrc) {
      const iu = absUrl(ifrSrc, url);
      if (host.http.allowed(iu)) {
        const m2 = mediaOf(await fetchText(iu, url));
        if (m2) return makeStream(m2, iu);
      }
    }
    throw host.error('E_PARSE', 'MX动漫当前线路未解析到直链，请切换其他线路');
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
