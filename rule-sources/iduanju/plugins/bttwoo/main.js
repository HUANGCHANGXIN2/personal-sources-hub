// 两个BT｜影视 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，1080P 无广告直连 + 五维筛选 + 弹幕）
const HOST = 'https://www.bttwo.life';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';
const PLAY_SECRET = 'nbmovie2024secretkey';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: 'home', name: '推荐', isHome: true },
  { id: '1', name: '电影' },
  { id: '2', name: '电视剧' },
  { id: '3', name: '动漫' },
];

const FILTER_ROWS = [
  {
    type: 'classify',
    name: '频道',
    selectType: 'single',
    items: [
      { id: '1', name: '电影' },
      { id: '2', name: '电视剧' },
      { id: '3', name: '动漫' },
    ],
  },
  {
    type: 'types',
    name: '类型',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '1', name: '剧情' }, { id: '5', name: '喜剧' }, { id: '10', name: '动作' }, { id: '6', name: '爱情' },
      { id: '14', name: '科幻' }, { id: '2', name: '悬疑' }, { id: '4', name: '惊悚' }, { id: '3', name: '恐怖' },
      { id: '9', name: '犯罪' }, { id: '12', name: '奇幻' }, { id: '18', name: '冒险' }, { id: '11', name: '动画' },
      { id: '15', name: '历史' }, { id: '16', name: '战争' }, { id: '27', name: '古装' }, { id: '31', name: '武侠' },
    ],
  },
  {
    type: 'areas',
    name: '地区',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '52', name: '中国大陆' }, { id: '7', name: '中国' }, { id: '14', name: '中国香港' }, { id: '21', name: '中国台湾' },
      { id: '5', name: '美国' }, { id: '11', name: '日本' }, { id: '12', name: '韩国' }, { id: '30', name: '英国' },
      { id: '6', name: '法国' }, { id: '18', name: '德国' }, { id: '33', name: '泰国' }, { id: '34', name: '印度' },
    ],
  },
  {
    type: 'years',
    name: '年份',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '1', name: '2026' }, { id: '3', name: '2025' }, { id: '4', name: '2024' }, { id: '56', name: '2023' },
      { id: '13', name: '2022' }, { id: '2', name: '2021' }, { id: '6', name: '2020' }, { id: '8', name: '2019' },
      { id: '9', name: '2018' }, { id: '12', name: '2017' }, { id: '11', name: '2016' }, { id: '14', name: '2015' },
    ],
  },
  {
    type: 'tags',
    name: '画质',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '1', name: '4K' },
      { id: '36', name: '院线' },
      { id: '37', name: 'HD' },
    ],
  },
  {
    type: 'sort_by',
    name: '排序',
    selectType: 'single',
    items: [
      { id: 'update_time', name: '最新上映' },
      { id: 'hits', name: '最受欢迎' },
      { id: 'score', name: '评分最高' },
    ],
  },
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function absUrl(u) {
  const raw = clean(u);
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.indexOf('//') === 0) return 'https:' + raw;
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

function utf8Bytes(str) {
  const out = [];
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      const low = s.charCodeAt(++i);
      code = 0x10000 + (((code & 0x3ff) << 10) | (low & 0x3ff));
      out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return out;
}

const B64_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function playKey(userlink) {
  if (!userlink || userlink === '0') return '0';
  const key = utf8Bytes(PLAY_SECRET);
  const data = utf8Bytes(userlink);
  const out = new Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = key[i % key.length] ^ data[i];
  let b64 = '';
  for (let i = 0; i < out.length; i += 3) {
    const b0 = out[i];
    const has1 = i + 1 < out.length;
    const has2 = i + 2 < out.length;
    const b1 = has1 ? out[i + 1] : 0;
    const b2 = has2 ? out[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    b64 += B64_URL[(n >> 18) & 63] + B64_URL[(n >> 12) & 63] + (has1 ? B64_URL[(n >> 6) & 63] : '=') + (has2 ? B64_URL[n & 63] : '=');
  }
  return b64;
}

async function fetchHtml(pathOrUrl, referer) {
  const url = /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : (HOST + '/' + String(pathOrUrl || '').replace(/^\/+/, ''));
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, Referer: referer || (HOST + '/') },
  });
  if (!res || res.status < 200 || res.status >= 400) {
    throw host.error('E_HTTP', '两个BT返回 HTTP ' + (res ? res.status : 0));
  }
  return String(res.body || '');
}

function parseCards(html, selector, kind) {
  const doc = host.html.parse(html, HOST + '/');
  const nodes = doc.select(selector);
  const list = [];
  const seen = {};
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    if (/>VIP</i.test(el.html() || '')) continue;
    const a = el.selectFirst('a[href*=play]');
    const img = el.selectFirst('img.object-cover') || el.selectFirst('img');
    const href = clean(a ? a.attr('href') : '').replace(/^\/+/, '');
    const title = clean(img ? img.attr('alt') : '');
    if (!href || !title || seen[href]) continue;
    seen[href] = true;
    const cover = absUrl(img ? (img.attr('data-src') || img.attr('src')) : '');
    let remarks = '';
    if (kind === 'home') {
      const sp = el.selectFirst('span.text-right');
      remarks = clean(sp ? sp.text() : '');
    } else if (kind === 'cate') {
      const sp = el.selectFirst('span.text-text-muted');
      remarks = clean(sp ? sp.text() : '');
    }
    const item = { id: href, title };
    if (cover) item.cover = cover;
    if (remarks) item.remarks = remarks;
    list.push(item);
  }
  return list;
}

export default {
  async init() {},

  async filterPanel() {
    return { rows: FILTER_ROWS };
  },

  async home() {
    const html = await fetchHtml('/');
    const items = parseCards(html, 'div[class*="4xl:grid-cols-8"] div[data-vod-id]', 'home');
    return { categories: CLASSES, items };
  },

  async category(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const id = String(a.id || '1');
    const ex = a.filters || {};
    if (id === 'home' && !ex.classify && !ex.types && !ex.areas && !ex.years && !ex.tags && !ex.sort_by) {
      const items = pg === 1 ? parseCards(await fetchHtml('/'), 'div[class*="4xl:grid-cols-8"] div[data-vod-id]', 'home') : [];
      return { items, page: pg, hasMore: false };
    }
    const classify = ex.classify ? String(ex.classify) : (id === '__filter' || id === 'home' ? '1' : id);
    const params = ['classify=' + encodeURIComponent(classify)];
    if (ex.types) params.push('types=' + encodeURIComponent(String(ex.types)));
    if (ex.areas) params.push('areas=' + encodeURIComponent(String(ex.areas)));
    if (ex.years) params.push('years=' + encodeURIComponent(String(ex.years)));
    if (ex.tags) params.push('tags=' + encodeURIComponent(String(ex.tags)));
    if (ex.sort_by) {
      params.push('sort_by=' + encodeURIComponent(String(ex.sort_by)));
      params.push('order=desc');
    }
    params.push('page=' + pg);
    const html = await fetchHtml('filter?' + params.join('&'));
    const items = parseCards(html, 'div[data-vod-id]', 'cate');
    return { items, page: pg, hasMore: items.length >= 20 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const kw = clean(a.keyword || '');
    if (!kw || pg > 1) return { items: [], page: pg, hasMore: false };
    const html = await fetchHtml('search?q=' + encodeURIComponent(kw));
    const items = parseCards(html, 'div.group.relative', 'search');
    return { items, page: pg, hasMore: false };
  },

  async detail(arg) {
    const id = clean((arg && arg.id) || '').replace(/^\/+/, '');
    const pageUrl = HOST + '/' + id;
    const html = await fetchHtml(pageUrl, pageUrl);
    const doc = host.html.parse(html, pageUrl);

    const h1 = doc.selectFirst('h1');
    const title = clean(h1 ? h1.text() : '');
    const og = doc.selectFirst('meta[property="og:image"]');
    const img = doc.selectFirst('img.object-cover');
    const cover = absUrl((og && og.attr('content')) || (img && (img.attr('data-src') || img.attr('src'))) || '');
    const descEl = doc.selectFirst('p.text-xs.text-text-secondary.leading-relaxed');
    const desc = clean(descEl ? descEl.text() : '').slice(0, 500);
    const ym = html.match(/(?:上映|年份|年代)[^\d]{0,16}(\d{4})/);
    const year = ym ? ym[1] : '';
    const ulMatch = html.match(/userlink:'([^']*)'/);
    const userlink = ulMatch ? ulMatch[1] : '';

    const epLinks = doc.select('a[dataid]');
    const lineMap = {};
    const lineOrder = [];
    const seenEp = {};
    for (let i = 0; i < epLinks.length; i++) {
      const a = epLinks[i];
      const epHref = clean(a.attr('href')).replace(/^\/+/, '');
      const playId = clean(a.attr('dataid'));
      if (!playId || !epHref) continue;
      const lineNo = clean(a.attr('data-line')) || '1';
      const dedupKey = lineNo + ':' + playId + ':' + epHref;
      if (seenEp[dedupKey]) continue;
      seenEp[dedupKey] = true;
      const sp = a.selectFirst('span[x-show]');
      const epNoAttr = clean(a.attr('data-episode'));
      let epName = clean((sp ? sp.text() : '') || a.text());
      if (!epName) epName = epNoAttr ? ('第' + epNoAttr + '集') : ('第' + (i + 1) + '集');
      if (!lineMap[lineNo]) {
        lineMap[lineNo] = [];
        lineOrder.push(lineNo);
      }
      lineMap[lineNo].push({
        id: encodeEp(playId + '|' + userlink + '|' + epHref, title, year, epNoAttr ? (parseInt(epNoAttr, 10) || (i + 1)) : epNum(epName, i)),
        name: epName,
      });
    }

    // 兜底：若 DOM 解析未命中，直接从原始 HTML 正则提取带 dataid 的剧集链接
    if (!lineOrder.length) {
      const re = /<a\b([^>]*\bdataid=["'](\d+)["'][^>]*)>([\s\S]*?)<\/a>/gi;
      let m;
      let idx = 0;
      while ((m = re.exec(html)) !== null) {
        const attrs = m[1] || '';
        const playId = m[2];
        const hrefM = attrs.match(/\bhref=["']([^"']+)["']/i);
        const epHref = hrefM ? clean(hrefM[1]).replace(/^\/+/, '') : '';
        if (!playId || !epHref) continue;
        const lineM = attrs.match(/\bdata-line=["']([^"']+)["']/i);
        const epM = attrs.match(/\bdata-episode=["']([^"']+)["']/i);
        const lineNo = lineM ? clean(lineM[1]) : '1';
        const dedupKey = lineNo + ':' + playId + ':' + epHref;
        if (seenEp[dedupKey]) continue;
        seenEp[dedupKey] = true;
        const epName = clean(String(m[3] || '').replace(/<[^>]+>/g, '')) || (epM ? ('第' + epM[1] + '集') : ('第' + (++idx) + '集'));
        if (!lineMap[lineNo]) {
          lineMap[lineNo] = [];
          lineOrder.push(lineNo);
        }
        lineMap[lineNo].push({
          id: encodeEp(playId + '|' + userlink + '|' + epHref, title, year, epM ? (parseInt(epM[1], 10) || idx) : epNum(epName, idx)),
          name: epName,
        });
      }
    }

    const lines = lineOrder.map((ln, idx) => ({
      name: lineOrder.length === 1 ? '两个BT高码直连' : ('线路' + (idx + 1)),
      episodes: lineMap[ln],
    }));
    if (!lines.length) throw host.error('E_PARSE', '两个BT未解析到剧集列表');

    const res = { title, desc, lines };
    if (cover) res.cover = cover;
    if (year) res.year = year;
    return res;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const parts = info.target.split('|');
    if (parts.length < 3) throw host.error('E_PARSE', '无效的两个BT剧集参数');
    const playId = parts[0];
    const userlink = parts[1];
    const playUrl = parts.slice(2).join('|');
    const video = playUrl.replace(/^play\//, '');
    const time = String(Date.now());
    const sign = String(host.crypto.hmac('sha256', video, playId + ':' + time + ':' + video) || '').slice(0, 32);
    const apiUrl = HOST + '/video/play?p=' + encodeURIComponent(playId) + '&v=' + encodeURIComponent(video) + '&q=1080&s=' + sign + '&t=' + time + '&k=' + encodeURIComponent(playKey(userlink));

    const res = await host.http.get(apiUrl, {
      responseType: 'text',
      timeout: 15000,
      headers: { 'User-Agent': UA, Referer: HOST + '/' + playUrl },
    });
    let urls = [];
    try {
      const data = JSON.parse((res && res.body) || '{}');
      urls = (data && data.data && data.data.quality_urls) || [];
    } catch (e) {}
    if (!urls.length) throw host.error('E_PARSE', '两个BT未返回有效播放地址');

    const streams = [];
    for (let i = urls.length - 1; i >= 0; i--) {
      const u = clean(urls[i] && urls[i].url);
      if (!/^https?:\/\//i.test(u)) continue;
      streams.push({
        name: clean((urls[i] && (urls[i].quality || urls[i].name)) || (i === urls.length - 1 ? '1080P' : '标清')),
        url: u,
        format: /\.mp4(\?|$)/i.test(u) ? 'mp4' : 'hls',
        headers: { 'User-Agent': UA },
      });
    }
    if (!streams.length) throw host.error('E_PARSE', '两个BT播放地址为空');
    return { streams };
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
