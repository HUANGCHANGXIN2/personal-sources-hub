// 七色番 (7sefun) — FongMi JS 爬虫，由 Kazumi 规则 7sefun v1.3 转换（2026-12-02）
// 站点: https://www.7sefun.top
import {Spider, htmlQuery, joinUrl} from 'catvod';

const HOST = 'https://www.7sefun.top';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function hq(html, plan) {
  const out = htmlQuery(html, plan);
  return typeof out === 'string' ? JSON.parse(out) : (out || {});
}
function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function abs(u, base) {
  if (!u) return '';
  try { return joinUrl(base || HOST + '/', u); } catch { return u; }
}
function picFromArrays(ds, dorig, src) {
  const p = (ds || []).find(Boolean) || (dorig || []).find(Boolean) || (src || []).find(Boolean) || '';
  return p && !p.includes('loading.gif') ? abs(p) : '';
}
function picFromRows(rows) {
  const pick = (k) => { for (const r of rows || []) if (r[k]) return r[k]; return ''; };
  const p = pick('ds') || pick('do') || pick('src');
  return p && !p.includes('loading.gif') ? abs(p) : '';
}
function cards(html) {
  const res = hq(html, { queries: {
    search: { selector: '.module-search-item', fields: {
      name: { selector: 'h3 a' },
      href: { selector: 'h3 a', attribute: 'href' },
      serial: { selector: '.video-serial' },
      ds: { selector: 'img', attribute: 'data-src', all: true },
      do: { selector: 'img', attribute: 'data-original', all: true },
      src: { selector: 'img', attribute: 'src', all: true },
    } },
    items: { selector: '.module-item', fields: {
      title: { selector: '.module-item-pic a', attribute: 'title' },
      alt: { selector: 'img', attribute: 'alt' },
      href: { selector: '.module-item-pic a', attribute: 'href' },
      caption: { selector: '.module-item-caption' },
      ds: { selector: 'img', attribute: 'data-src', all: true },
      do: { selector: 'img', attribute: 'data-original', all: true },
      src: { selector: 'img', attribute: 'src', all: true },
    } },
  } });
  const list = [];
  for (const item of res.search || []) {
    const name = clean(item.name);
    const link = abs(item.href);
    if (!name || !link) continue;
    list.push({ vod_id: link, vod_name: name, vod_pic: picFromArrays(item.ds, item.do, item.src), vod_remarks: clean(item.serial) });
  }
  if (!list.length) {
    for (const item of res.items || []) {
      const name = item.title || item.alt || '';
      const link = abs(item.href);
      if (!name || !link) continue;
      list.push({ vod_id: link, vod_name: name, vod_pic: picFromArrays(item.ds, item.do, item.src), vod_remarks: clean(item.caption) });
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

export default class extends Spider {
  async text(url, referer) {
    const r = await this.net.req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
    return (r && r.content) || '';
  }

  async roadIsDirect(epUrl) {
    const html = await this.text(epUrl);
    const pa = playerAaaa(html);
    if (!pa || !pa.url) return false;
    const u = decodePlayer(pa.url, pa.encrypt);
    return /\.(m3u8|mp4)(\?|$)/i.test(u);
  }

  async homeContent() {
    const cls = [
      { type_id: '1', type_name: 'TV番剧' }, { type_id: '2', type_name: '剧场电影' },
      { type_id: '5', type_name: '国漫' }, { type_id: '6', type_name: '美番' },
      { type_id: '4', type_name: '特摄剧' }, { type_id: '7', type_name: '动态漫画' },
    ];
    const filters = {};
    for (const c of cls) filters[c.type_id] = FILTERS;
    return { class: cls, filters };
  }

  async homeVideoContent() {
    const r = await this.categoryContent('1', '1', false, {});
    return { list: r.list };
  }

  async categoryContent(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const list = cards(await this.text(showUrl(tid, page, extend || {})));
    return { page, pagecount: page + (list.length ? 1 : 0), limit: Math.max(1, list.length), total: list.length, list };
  }

  async searchContent(key, quick, pg) {
    const html = await this.text(`${HOST}/vodsearch/-------------.html?wd=${encodeURIComponent(key)}`);
    return { list: cards(html) };
  }

  async detailContent(ids) {
    const url = abs(ids[0]);
    const html = await this.text(url);
    const res = hq(html, { queries: {
      name: { selector: 'h1', fields: { t: {} } },
      tabs: { selector: '.module-tab-item', fields: { t: {} } },
      blocks: { selector: '.module-tab-content .module-blocklist', fields: {
        names: { selector: '.sort-item a', all: true },
        urls: { selector: '.sort-item a', attribute: 'href', all: true },
      } },
      imgs: { selector: 'img', fields: {
        ds: { attribute: 'data-src' }, do: { attribute: 'data-original' }, src: { attribute: 'src' },
      } },
      serial: { selector: '.video-serial', fields: { t: {} } },
      content1: { selector: '.video-info-content', fields: { t: {} } },
      content2: { selector: '.video-info-item', fields: { t: {} } },
    } });
    const name = clean(res.name && res.name[0] && res.name[0].t);
    const tabs = (res.tabs || []).map((t) => clean(t.t).replace(/\d+$/, '').trim());
    const roads = [];
    for (const block of res.blocks || []) {
      const eps = (block.names || []).map((n, i) => `${clean(n)}$${abs(block.urls && block.urls[i], url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const named = roads.map((r, i) => ({ name: tabs[i] || `线路${i + 1}`, eps: r, direct: false }));
    if (named.length > 1) {
      await Promise.all(named.map(async (rd) => {
        const first = rd.eps.split('#')[0].split('$')[1];
        if (first) { try { rd.direct = await this.roadIsDirect(first); } catch { rd.direct = false; } }
      }));
      named.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
    }
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    return { list: [{
      vod_id: url, vod_name: name, vod_pic: picFromRows(res.imgs), vod_year: ym ? ym[1] : '',
      vod_remarks: clean(res.serial && res.serial[0] && res.serial[0].t),
      vod_content: clean(res.content1 && res.content1[0] && res.content1[0].t) || clean(res.content2 && res.content2[0] && res.content2[0].t),
      vod_play_from: named.map((r) => r.name).join('$$$'),
      vod_play_url: named.map((r) => r.eps).join('$$$'),
    }] };
  }

  async playerContent(flag, id) {
    const url = abs(id);
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) return { parse: 0, url, header: { 'User-Agent': UA, 'Referer': HOST + '/' } };
    const html = await this.text(url);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
      const u = decodePlayer(pa.url, pa.encrypt);
      if (/^https?:\/\//.test(u)) {
        if (/\.(m3u8|mp4)(\?|$)/i.test(u)) return { parse: 0, url: u, header: { 'User-Agent': UA, 'Referer': url } };
        const m2 = mediaOf(await this.text(u, url));
        if (m2) return { parse: 0, url: m2, header: { 'User-Agent': UA, 'Referer': u } };
        return { parse: 1, url: u };
      }
    }
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, header: { 'User-Agent': UA, 'Referer': url } };
    return { parse: 1, url };
  }
}
