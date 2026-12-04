// 七色番 (7sefun) — 映匣 JS 爬虫，由 Kazumi 规则 7sefun v1.3 转换（2026-12-02）
// 站点: https://www.7sefun.top
const HOST = 'https://www.7sefun.top';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

// 弹幕：播放结果带 danmaku 地址（通用匹配代理，按剧名+年份+集序匹配弹弹play兼容服务）
const DANMAKU_PROXY = 'https://danmu-api.hcx0629.workers.dev/danmu2026x';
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

function text(url, referer) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
  return r.content || '';
}
function abs(u, base) { try { return new URL(u, base || HOST + '/').href; } catch { return u || ''; } }
function picOf(html) {
  const p = pdfh(html, 'img&&data-src') || pdfh(html, 'img&&data-original') || pdfh(html, 'img&&src');
  return p && !p.includes('loading.gif') ? abs(p) : '';
}
function cards(html) {
  const list = [];
  for (const item of pdfa(html, '.module-search-item')) {
    const name = pdfh(item, 'h3 a&&Text');
    const link = pd(item, 'h3 a&&href', HOST + '/');
    if (!name || !link) continue;
    list.push({ vod_id: link, vod_name: name, vod_pic: picOf(item), vod_remarks: pdfh(item, '.video-serial&&Text') });
  }
  if (!list.length) {
    for (const item of pdfa(html, '.module-item')) {
      const name = pdfh(item, '.module-item-pic a&&title') || pdfh(item, 'img&&alt');
      const link = pd(item, '.module-item-pic a&&href', HOST + '/');
      if (!name || !link) continue;
      list.push({ vod_id: link, vod_name: name, vod_pic: picOf(item), vod_remarks: pdfh(item, '.module-item-caption&&Text').replace(/\s+/g, ' ').trim() });
    }
  }
  return list;
}
function decodePlayer(u, enc) {
  const tries = [u];
  try { tries.push(decodeURIComponent(u)); } catch {}
  try { tries.push(decodeURIComponent(atob(u))); } catch {}
  try { tries.push(atob(decodeURIComponent(u))); } catch {}
  for (const t of tries) if (/^https?:\/\//.test(t)) return t;
  return u;
}
function playerAaaa(html) {
  const i = html.indexOf('player_aaaa');
  if (i < 0) return null;
  const j = html.indexOf('{', i);
  let depth = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') { depth--; if (depth === 0) { try { return JSON.parse(html.slice(j, k + 1)); } catch { return null; } } }
  }
  return null;
}
function mediaOf(html) {
  const h = html.replace(/\\\//g, '/');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

const FILTERS = [
  { key: 'class', name: '类型', value: [
    { n: '全部', v: '' }, { n: '热血', v: '热血' }, { n: '战斗', v: '战斗' }, { n: '搞笑', v: '搞笑' },
    { n: '日常', v: '日常' }, { n: '奇幻', v: '奇幻' }, { n: '科幻', v: '科幻' }, { n: '异世界', v: '异世界' },
    { n: '穿越', v: '穿越' }, { n: '后宫', v: '后宫' }, { n: '百合', v: '百合' },
  ] },
  { key: 'area', name: '地区', value: [
    { n: '全部', v: '' }, { n: '日本', v: '日本' }, { n: '中国', v: '中国' }, { n: '美国', v: '美国' }, { n: '韩国', v: '韩国' },
  ] },
  { key: 'year', name: '年份', value: [
    { n: '全部', v: '' }, { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' },
    { n: '2023', v: '2023' }, { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' },
  ] },
  { key: 'by', name: '排序', value: [
    { n: '时间', v: 'time' }, { n: '人气', v: 'hits' },
  ] },
];
function showUrl(tid, page, ext) {
  const seg = [tid, '', '', '', '', '', '', '', '', '', '', ''];
  if (ext) {
    if (ext.area) seg[1] = encodeURIComponent(ext.area);
    if (ext.by) seg[2] = ext.by;
    if (ext.class) seg[3] = encodeURIComponent(ext.class);
    if (ext.year) seg[11] = ext.year;
  }
  seg[8] = page > 1 ? String(page) : '';
  return `${HOST}/vodshow/${seg.join('-')}.html`;
}
function roadIsDirect(epUrl) {
  const html = text(epUrl);
  const pa = playerAaaa(html);
  if (!pa || !pa.url) return false;
  const u = decodePlayer(pa.url, pa.encrypt);
  return /\.(m3u8|mp4)(\?|$)/i.test(u);
}

export default {
  home() {
    const cls = [
      { type_id: '1', type_name: 'TV番剧' }, { type_id: '2', type_name: '剧场电影' },
      { type_id: '5', type_name: '国漫' }, { type_id: '6', type_name: '美番' },
      { type_id: '4', type_name: '特摄剧' }, { type_id: '7', type_name: '动态漫画' },
    ];
    const filters = {};
    for (const c of cls) filters[c.type_id] = FILTERS;
    return { class: cls, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const list = cards(text(showUrl(tid, page, extend || {})));
    return { page, pagecount: page + (list.length ? 1 : 0), limit: list.length, total: list.length, list };
  },
  search(wd) {
    const html = text(`${HOST}/vodsearch/-------------.html?wd=${encodeURIComponent(wd)}`);
    return { list: cards(html) };
  },
  detail(id) {
    const url = abs(id);
    const html = text(url);
    const name = pdfh(html, 'h1&&Text');
    const tabs = pdfa(html, '.module-tab-item').map((t) => pdfh(t, '&&Text').replace(/\d+$/, '').trim());
    const roads = [];
    for (const block of pdfa(html, '.module-tab-content .module-blocklist')) {
      const eps = pdfa(block, '.sort-item a').map((a) => `${pdfh(a, 'a&&Text')}$${pd(a, 'a&&href', url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const named = roads.map((r, i) => ({ name: tabs[i] || `线路${i + 1}`, eps: r, direct: false }));
    if (named.length > 1) {
      for (const rd of named) {
        const first = rd.eps.split('#')[0].split('$')[1].split('@@dm@@')[0];
        if (first) { try { rd.direct = roadIsDirect(first); } catch { rd.direct = false; } }
      }
      named.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
    }
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    return { list: [{
      vod_id: url, vod_name: name, vod_pic: picOf(html), vod_year: ym ? ym[1] : '',
      vod_remarks: pdfh(html, '.video-serial&&Text'),
      vod_content: pdfh(html, '.video-info-content&&Text') || pdfh(html, '.video-info-item&&Text'),
      vod_play_from: named.map((r) => r.name).join('$$$'),
      vod_play_url: named.map((r) => dmRoad(r.eps, name, ym ? ym[1] : '')).join('$$$'),
    }] };
  },
  play(flag, id) {
    const dm = dmOf(id); const url = abs(dm.id);
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) return { parse: 0, url, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': HOST + '/' } };
    const html = text(url);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
      const u = decodePlayer(pa.url, pa.encrypt);
      if (/^https?:\/\//.test(u)) {
        if (/\.(m3u8|mp4)(\?|$)/i.test(u)) return { parse: 0, url: u, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': url } };
        const m2 = mediaOf(text(u, url));
        if (m2) return { parse: 0, url: m2, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': u } };
        return { parse: 1, url: u, danmaku: dm.danmaku };
      }
    }
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': url } };
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
