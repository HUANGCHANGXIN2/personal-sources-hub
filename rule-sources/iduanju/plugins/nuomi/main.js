// 糯米影视｜直连 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，直连 m3u8 + 弹幕）
const HOST = 'https://v.nmvod.cn';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: 'home', name: '推荐', isHome: true },
  { id: '1', name: '电影' },
  { id: '2', name: '连续剧' },
  { id: '4', name: '综艺' },
  { id: '3', name: '动漫' },
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function absUrl(u, base) {
  const raw = clean(u);
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.indexOf('//') === 0) return 'https:' + raw;
  try { return host.url.resolve(base || (HOST + '/'), raw); } catch (e) {}
  return HOST + (raw.charAt(0) === '/' ? raw : '/' + raw);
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

async function getHtml(url, referer) {
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, Referer: referer || (HOST + '/') },
  });
  if (!res || res.status < 200 || res.status >= 400) {
    throw host.error('E_HTTP', '糯米影视返回 HTTP ' + (res ? res.status : 0));
  }
  return String(res.body || '');
}

function parseCards(html) {
  const doc = host.html.parse(html, HOST + '/');
  const nodes = doc.select('ul.stui-vodlist li');
  const list = [];
  const seen = {};
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const thumb = el.selectFirst('a.stui-vodlist__thumb');
    const h4a = el.selectFirst('h4 a');
    const link = absUrl((thumb && thumb.attr('href')) || (h4a && h4a.attr('href')) || '');
    const title = clean((h4a && (h4a.attr('title') || h4a.text())) || (thumb && thumb.attr('title')) || '');
    if (!link || !title || link.indexOf('/edu-') < 0 || seen[link]) continue;
    seen[link] = true;
    const img = el.selectFirst('img');
    const cover = absUrl((thumb && thumb.attr('data-original')) || (img && (img.attr('data-original') || img.attr('src'))) || '');
    const remEl = el.selectFirst('.pic-text');
    const remarks = clean(remEl ? remEl.text() : '');
    const item = { id: link, title };
    if (cover) item.cover = cover;
    if (remarks) item.remarks = remarks;
    list.push(item);
  }
  return list;
}

function parseSearchCards(html) {
  const doc = host.html.parse(html, HOST + '/');
  const nodes = doc.select('ul.stui-vodlist__media li');
  const list = [];
  const seen = {};
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const h3a = el.selectFirst('h3.title a');
    const thumb = el.selectFirst('a.stui-vodlist__thumb');
    const link = absUrl((h3a && h3a.attr('href')) || (thumb && thumb.attr('href')) || '');
    const title = clean((h3a && (h3a.text() || h3a.attr('title'))) || '');
    if (!link || !title || link.indexOf('/edu-') < 0 || seen[link]) continue;
    seen[link] = true;
    const img = el.selectFirst('img');
    const cover = absUrl((thumb && thumb.attr('data-original')) || (img && (img.attr('data-original') || img.attr('src'))) || '');
    const remEl = el.selectFirst('.pic-text');
    const remarks = clean(remEl ? remEl.text() : '');
    const item = { id: link, title };
    if (cover) item.cover = cover;
    if (remarks) item.remarks = remarks;
    list.push(item);
  }
  return list.length ? list : parseCards(html);
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0].replace(/[^\x21-\x7e]/g, (ch) => encodeURIComponent(ch)) : '';
}

export default {
  async init() {},

  async home() {
    const items = parseCards(await getHtml(HOST + '/')).slice(0, 36);
    return { categories: CLASSES, items };
  },

  async category(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const id = String(a.id || '1');
    if (id === 'home') {
      const items = pg === 1 ? parseCards(await getHtml(HOST + '/')).slice(0, 36) : [];
      return { items, page: pg, hasMore: false };
    }
    const url = pg <= 1 ? (HOST + '/list/' + id + '.html') : (HOST + '/list/' + id + '_' + pg + '.html');
    const items = parseCards(await getHtml(url));
    return { items, page: pg, hasMore: items.length >= 12 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const kw = clean(a.keyword || '');
    if (!kw || pg > 1) return { items: [], page: pg, hasMore: false };
    const res = await host.http.post(HOST + '/search.php', 'searchword=' + encodeURIComponent(kw), {
      responseType: 'text',
      timeout: 18000,
      headers: {
        'User-Agent': UA,
        Referer: HOST + '/',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    const items = parseSearchCards(String((res && res.body) || ''));
    return { items, page: pg, hasMore: false };
  },

  async detail(arg) {
    const url = absUrl((arg && arg.id) || '');
    const html = await getHtml(url);
    const doc = host.html.parse(html, url);
    const h1 = doc.selectFirst('h1');
    const titleEl = doc.selectFirst('title');
    const title = clean((h1 && h1.text()) || String((titleEl && titleEl.text()) || '').split('-')[0]);
    const thumb = doc.selectFirst('.stui-content__thumb img') || doc.selectFirst('img.lazyload');
    const cover = absUrl((thumb && (thumb.attr('data-original') || thumb.attr('src'))) || '');
    const descEl = doc.selectFirst('.detail-content') || doc.selectFirst('.stui-content__desc');
    const desc = clean(descEl ? descEl.text() : '').slice(0, 500);
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/);
    const year = ym ? ym[1] : '';

    const uls = doc.select('ul.stui-content__playlist');
    const lines = [];
    for (let i = 0; i < uls.length; i++) {
      const links = uls[i].select('li a');
      const episodes = [];
      for (let j = 0; j < links.length; j++) {
        const epName = clean(links[j].text());
        const epUrl = absUrl(links[j].attr('href'), url);
        if (epName && epUrl && epUrl.indexOf('/gov-') >= 0) {
          episodes.push({ id: encodeEp(epUrl, title, year, epNum(epName, j)), name: epName });
        }
      }
      if (episodes.length) lines.push({ name: '线路' + (lines.length + 1), episodes });
    }
    if (!lines.length) throw host.error('E_PARSE', '糯米影视未解析到播放列表');
    const out = { title, desc, lines };
    if (cover) out.cover = cover;
    if (year) out.year = year;
    return out;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = absUrl(info.target);
    const html = await getHtml(url);
    const direct = mediaOf(html);
    if (direct) {
      return {
        streams: [{
          name: '直连',
          url: direct,
          format: /\.mp4(\?|$)/i.test(direct) ? 'mp4' : 'hls',
          headers: { 'User-Agent': UA, Referer: url },
        }],
      };
    }
    const doc = host.html.parse(html, url);
    const ifr = doc.selectFirst('iframe');
    if (ifr && ifr.attr('src')) {
      const ifrUrl = absUrl(ifr.attr('src'), url);
      if (host.http.allowed(ifrUrl)) {
        const ifrHtml = await getHtml(ifrUrl, url);
        const m2 = mediaOf(ifrHtml);
        if (m2) {
          return {
            streams: [{
              name: '直连',
              url: m2,
              format: /\.mp4(\?|$)/i.test(m2) ? 'mp4' : 'hls',
              headers: { 'User-Agent': UA, Referer: ifrUrl },
            }],
          };
        }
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
