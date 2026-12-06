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
