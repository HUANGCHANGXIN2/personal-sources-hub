// 七色番｜动漫 — i短剧 idj1 视频插件（全平台兼容：iOS / Android / PC，优先 B 线 1080P MP4 直出 + 筛选 + 弹幕）
const HOST = 'https://www.7sefun.top';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
  { id: 'home', name: '推荐', isHome: true },
  { id: '1', name: 'TV番剧' },
  { id: '2', name: '剧场电影' },
  { id: '5', name: '国漫' },
  { id: '6', name: '美番' },
  { id: '4', name: '特摄剧' },
  { id: '7', name: '动态漫画' },
];

const FILTER_ROWS = [
  {
    type: 'class',
    name: '类型',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '热血', name: '热血' }, { id: '战斗', name: '战斗' }, { id: '搞笑', name: '搞笑' }, { id: '日常', name: '日常' },
      { id: '奇幻', name: '奇幻' }, { id: '科幻', name: '科幻' }, { id: '异世界', name: '异世界' }, { id: '穿越', name: '穿越' },
      { id: '恋爱', name: '恋爱' }, { id: '校园', name: '校园' }, { id: '冒险', name: '冒险' }, { id: '悬疑', name: '悬疑' },
      { id: '治愈', name: '治愈' },
    ],
  },
  {
    type: 'area',
    name: '地区',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '日本', name: '日本' }, { id: '中国', name: '中国' }, { id: '美国', name: '美国' }, { id: '韩国', name: '韩国' },
    ],
  },
  {
    type: 'year',
    name: '年份',
    selectType: 'single',
    items: [
      { id: '', name: '全部' },
      { id: '2026', name: '2026' }, { id: '2025', name: '2025' }, { id: '2024', name: '2024' }, { id: '2023', name: '2023' },
      { id: '2022', name: '2022' }, { id: '2021', name: '2021' }, { id: '2020', name: '2020' }, { id: '2019', name: '2019' },
    ],
  },
  {
    type: 'by',
    name: '排序',
    selectType: 'single',
    items: [
      { id: 'time', name: '时间' },
      { id: 'hits', name: '人气' },
      { id: 'score', name: '评分' },
    ],
  },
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

async function fetchText(url, referer) {
  const res = await host.http.get(url, {
    responseType: 'text',
    timeout: 18000,
    headers: { 'User-Agent': UA, Referer: referer || (HOST + '/') },
  });
  return String((res && res.body) || '');
}

function picOf(node) {
  const sels = ['.module-item-pic img', '.video-cover img', 'img.lazyload', 'img'];
  for (let i = 0; i < sels.length; i++) {
    const img = node.selectFirst(sels[i]);
    if (!img) continue;
    const p = clean(img.attr('data-src') || img.attr('data-original') || img.attr('src'));
    if (p && p.indexOf('loading.gif') < 0 && p.indexOf('logo.png') < 0) return absUrl(p);
  }
  return '';
}

function parseCards(html) {
  const doc = host.html.parse(html, HOST + '/');
  const list = [];
  const seen = {};
  const sItems = doc.select('.module-search-item');
  for (let i = 0; i < sItems.length; i++) {
    const it = sItems[i];
    const a = it.selectFirst('h3 a');
    const title = clean(a ? a.text() : '');
    const link = absUrl(a ? a.attr('href') : '');
    if (!title || !link || seen[link]) continue;
    seen[link] = true;
    const cover = picOf(it);
    const remEl = it.selectFirst('.video-serial');
    const remarks = clean(remEl ? remEl.text() : '');
    const row = { id: link, title };
    if (cover) row.cover = cover;
    if (remarks) row.remarks = remarks;
    list.push(row);
  }
  if (!list.length) {
    const mItems = doc.select('.module-item');
    for (let i = 0; i < mItems.length; i++) {
      const it = mItems[i];
      const a = it.selectFirst('.module-item-pic a');
      const img = it.selectFirst('img');
      const title = clean((a && a.attr('title')) || (img && img.attr('alt')) || '');
      const link = absUrl(a ? a.attr('href') : '');
      if (!title || !link || seen[link]) continue;
      seen[link] = true;
      const cover = picOf(it);
      const remEl = it.selectFirst('.module-item-text') || it.selectFirst('.module-item-caption');
      const remarks = clean(remEl ? remEl.text() : '');
      const row = { id: link, title };
      if (cover) row.cover = cover;
      if (remarks) row.remarks = remarks;
      list.push(row);
    }
  }
  return list;
}

function extractPlayerAaaa(html) {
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

function decodePlayer(u) {
  const raw = clean(u);
  const tries = [];
  try { tries.push(decodeURIComponent(host.codec.base64Decode(raw))); } catch (e) {}
  try { tries.push(host.codec.base64Decode(decodeURIComponent(raw))); } catch (e) {}
  try { tries.push(decodeURIComponent(raw)); } catch (e) {}
  tries.push(raw);
  for (let i = 0; i < tries.length; i++) {
    const t = clean(tries[i]);
    if (/^https?:\/\//i.test(t) || /^[a-z0-9]+_[A-Za-z0-9_-]+$/.test(t)) return t;
  }
  return raw;
}

function mediaOf(html) {
  const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const matches = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/gi) || [];
  for (let i = 0; i < matches.length; i++) {
    if (/storage\.googleapis\.com\/img\.cjgxs10|huawei\.com\/.*tvc-video/i.test(matches[i])) continue;
    return matches[i];
  }
  return '';
}

async function resolveArtPlayer(from, vodId, rawUrl) {
  const artUrl = HOST + '/addons/dp/player/art.php?key=0&from=' + encodeURIComponent(from || 'ndx') + '&id=' + encodeURIComponent(vodId || '') + '&uid=0&url=' + encodeURIComponent(rawUrl) + '&jump=';
  const html = await fetchText(artUrl, HOST + '/addons/dp/player/index.php');
  if (!html) return '';
  const cfgIdx = html.indexOf('var config');
  if (cfgIdx >= 0) {
    const slice = html.slice(cfgIdx, cfgIdx + 1600).replace(/\\\//g, '/');
    const m = slice.match(/"url"\s*:\s*"(https?:\/\/[^"]+)"/i);
    if (m && m[1] && !/storage\.googleapis\.com\/img\.cjgxs10/i.test(m[1])) return m[1];
  }
  return mediaOf(html);
}

async function resolvePlayPage(playPageUrl) {
  const html = await fetchText(playPageUrl, HOST + '/');
  const pa = extractPlayerAaaa(html);
  if (pa && pa.url) {
    const u = decodePlayer(pa.url);
    const from = String(pa.from || '');
    const vid = String(pa.id || '');
    if (/^https?:\/\//i.test(u) && /\.(m3u8|mp4)(\?|$)/i.test(u)) return u;
    if (from === 'ndx' || !/^https?:\/\//i.test(u)) {
      const direct = await resolveArtPlayer(from || 'ndx', vid, u);
      if (direct) return direct;
    }
    const artDirect = await resolveArtPlayer(from || 'ndx', vid, u);
    if (artDirect) return artDirect;
  }
  return mediaOf(html);
}

function showUrl(tid, page, ext) {
  const seg = [tid, '', '', '', '', '', '', '', '', '', '', ''];
  if (ext) {
    if (ext.area && tid !== '5' && tid !== '6') seg[1] = encodeURIComponent(String(ext.area));
    if (ext.by) seg[2] = String(ext.by);
    if (ext.class) seg[3] = encodeURIComponent(String(ext.class));
    if (ext.year) seg[11] = String(ext.year);
  }
  seg[8] = page > 1 ? String(page) : '';
  return HOST + '/vodshow/' + seg.join('-') + '.html';
}

export default {
  async init() {},

  async filterPanel() {
    return { rows: FILTER_ROWS };
  },

  async home() {
    const items = parseCards(await fetchText(HOST + '/')).slice(0, 36);
    return { categories: CLASSES, items };
  },

  async category(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const id = String(a.id || '1');
    const ex = a.filters || {};
    if (id === 'home' && !ex.class && !ex.area && !ex.year && !ex.by) {
      const items = pg === 1 ? parseCards(await fetchText(HOST + '/')).slice(0, 36) : [];
      return { items, page: pg, hasMore: false };
    }
    const tid = id === 'home' || id === '__filter' ? '1' : id;
    const items = parseCards(await fetchText(showUrl(tid, pg, ex)));
    return { items, page: pg, hasMore: items.length >= 12 };
  },

  async search(arg) {
    const a = arg || {};
    const pg = Math.max(1, parseInt(a.page, 10) || 1);
    const kw = clean(a.keyword || '');
    if (!kw) return { items: [], page: pg, hasMore: false };
    const html = await fetchText(HOST + '/vodsearch/-------------.html?wd=' + encodeURIComponent(kw) + '&page=' + pg);
    const items = parseCards(html);
    return { items, page: pg, hasMore: items.length >= 10 };
  },

  async detail(arg) {
    const url = absUrl((arg && arg.id) || '');
    const html = await fetchText(url);
    const doc = host.html.parse(html, url);
    const h1 = doc.selectFirst('h1');
    const title = clean(h1 ? h1.text() : '');
    const cover = picOf(doc);
    const remEl = doc.selectFirst('.video-serial');
    const descEl = doc.selectFirst('.video-info-content') || doc.selectFirst('.video-info-item');
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    const year = ym ? ym[1] : '';

    const tabs = doc.select('.module-tab-item').map((t) => clean(t.text()).replace(/\d+$/, '').trim());
    const blocks = doc.select('.module-tab-content .module-blocklist');
    const named = [];
    for (let i = 0; i < blocks.length; i++) {
      const links = blocks[i].select('.sort-item a');
      const episodes = [];
      for (let j = 0; j < links.length; j++) {
        const epName = clean(links[j].text());
        const epUrl = absUrl(links[j].attr('href'), url);
        if (epName && epUrl) {
          episodes.push({ id: encodeEp(epUrl, title, year, epNum(epName, j)), name: epName });
        }
      }
      if (episodes.length) {
        const tName = tabs[i] || ('线路' + (i + 1));
        const priority = /B线|ndx/i.test(tName) ? 2 : /A线|lmm/i.test(tName) ? 0 : 1;
        named.push({ name: tName, episodes, priority });
      }
    }
    named.sort((a, b) => b.priority - a.priority);
    if (!named.length) throw host.error('E_PARSE', '七色番未解析到剧集列表');

    const out = {
      title,
      desc: clean(descEl ? descEl.text() : '').slice(0, 500),
      lines: named.map((r) => ({ name: r.name, episodes: r.episodes })),
    };
    if (cover) out.cover = cover;
    if (year) out.year = year;
    if (clean(remEl ? remEl.text() : '')) out.remarks = clean(remEl.text());
    return out;
  },

  async play(arg) {
    const info = decodeEp(arg && arg.episodeId);
    const url = absUrl(info.target);
    let streamUrl = /\.(m3u8|mp4)(\?|$)/i.test(url) ? url : await resolvePlayPage(url);
    if (!streamUrl) {
      const lineM = url.match(/^(.*\/vodplay\/\d+-)(\d+)(-\d+\.html.*)$/i);
      if (lineM) {
        const altLine = lineM[2] === '1' ? '2' : '1';
        streamUrl = await resolvePlayPage(lineM[1] + altLine + lineM[3]);
      }
    }
    if (!streamUrl) throw host.error('E_PARSE', '七色番当前线路未解析到直链，请切换 B 线');
    return {
      streams: [{
        name: '1080P',
        url: streamUrl,
        format: /\.m3u8(\?|$)/i.test(streamUrl) ? 'hls' : 'mp4',
        headers: { 'User-Agent': UA },
      }],
    };
  },

  async danmaku(arg) {
    const info = decodeEp(arg && (arg.episodeId || arg.episodeKey));
    const title = info.title || clean((arg && arg.title) || '');
    const ep = info.ep || parseInt((arg && arg.ep) || 1, 10) || 1;
    return fetchDanmaku(title, info.year, ep);
  },
};
