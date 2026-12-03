// AkiAnime (akianime) — 映匣 JS 爬虫，由 Kazumi 规则 akianime v1.4 转换（2026-12-02）
// 站点: https://www.akianime.cc
const HOST = 'https://www.akianime.cc';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function text(url, referer) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
  return r.content || '';
}
function abs(u, base) { try { return new URL(u, base || HOST + '/').href; } catch { return u || ''; } }
function detailUrlOf(link) {
  const m = String(link).match(/\/bgm(?:play|detail)\/([A-Za-z0-9]+)/);
  return m ? `${HOST}/bgmdetail/${m[1]}.html` : abs(link);
}
function cards(html) {
  const list = [];
  for (const item of pdfa(html, '.vod-detail.search-list')) {
    const name = pdfh(item, 'h3&&Text');
    const link = pd(item, 'a.button&&href', HOST + '/');
    if (!name || !link) continue;
    const m = pdfh(item, '&&Html').match(/已完结|更新至[^\s<]{1,12}|全\d+集/);
    list.push({
      vod_id: detailUrlOf(link), vod_name: name,
      vod_pic: abs(pdfh(item, 'img.gen-movie-img&&data-src')),
      vod_remarks: m ? m[0] : '',
    });
  }
  if (!list.length) {
    for (const item of pdfa(html, '.vod-detail')) {
      const name = pdfh(item, 'h3&&Text') || pdfh(item, 'img&&alt');
      const link = pd(item, 'a&&href', HOST + '/');
      if (!name || !link || !/bgm/.test(link)) continue;
      list.push({ vod_id: detailUrlOf(link), vod_name: name, vod_pic: abs(pdfh(item, 'img&&data-src')), vod_remarks: '' });
    }
  }
  return list;
}
function decodePlayer(u) {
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
  const h = html.replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}
function cleanTab(t) {
  return t.replace(/[-]/g, '').replace(/\d+$/, '').trim();
}

const FILTERS = [
  { key: 'class', name: '类型', value: [
    { n: '全部', v: '' }, { n: '热血', v: '热血' }, { n: '战斗', v: '战斗' }, { n: '搞笑', v: '搞笑' },
    { n: '日常', v: '日常' }, { n: '恋爱', v: '恋爱' }, { n: '冒险', v: '冒险' }, { n: '校园', v: '校园' },
    { n: '异世界', v: '异世界' },
  ] },
  { key: 'year', name: '年份', value: [
    { n: '全部', v: '' }, { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' },
    { n: '2023', v: '2023' }, { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' },
  ] },
  { key: 'lang', name: '语言', value: [
    { n: '全部', v: '' }, { n: '日语', v: '日语' }, { n: '国语', v: '国语' },
  ] },
  { key: 'by', name: '排序', value: [
    { n: '时间', v: 'time' }, { n: '人气', v: 'hits' },
  ] },
];
function roadIsDirect(epUrl) {
  const pa = playerAaaa(text(epUrl));
  if (!pa || !pa.url) return false;
  return /\.(m3u8|mp4)(\?|$)/i.test(decodePlayer(pa.url));
}

export default {
  home() {
    const cls = [
      { type_id: '20', type_name: '新旧番剧' }, { type_id: '21', type_name: '动漫剧场' },
    ];
    const filters = {};
    for (const c of cls) filters[c.type_id] = FILTERS;
    return { class: cls, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const ext = extend || {};
    const data = `type=${tid}&class=${encodeURIComponent(ext.class || '')}&area=&year=${encodeURIComponent(ext.year || '')}&lang=${encodeURIComponent(ext.lang || '')}&version=&state=&letter=&time=&level=0&weekday=&by=${ext.by || 'time'}&page=${page}`;
    const r = req(`${HOST}/index.php/ds_api/vod`, {
      method: 'POST', body: data,
      headers: { 'User-Agent': UA, 'Referer': `${HOST}/bgmshow/${tid}-----------.html`, 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
    });
    let j = {};
    try { j = JSON.parse(r.content || '{}'); } catch {}
    const list = (j.list || []).map((x) => ({
      vod_id: abs(x.url), vod_name: x.vod_name || '',
      vod_pic: abs(x.vod_pic), vod_remarks: x.vod_remarks || '',
    }));
    return { page, pagecount: j.pagecount || page, limit: list.length, total: j.total || list.length, list };
  },
  search(wd) {
    return { list: cards(text(`${HOST}/bgmsearch/-------------.html?wd=${encodeURIComponent(wd)}`)) };
  },
  detail(id) {
    const url = detailUrlOf(id);
    const html = text(url);
    const tabs = pdfa(html, '.anthology-tab a').map((t) => cleanTab(pdfh(t, '&&Text'))).filter(Boolean);
    const roads = [];
    for (const ul of pdfa(html, 'ul.anthology-list-play')) {
      const eps = pdfa(ul, 'li a').map((a) => `${pdfh(a, 'a&&Text')}$${pd(a, 'a&&href', url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const named = roads.map((r, i) => ({ name: tabs[i] || `线路${i + 1}`, eps: r, direct: false }));
    if (named.length > 1) {
      for (const rd of named) {
        const first = rd.eps.split('#')[0].split('$')[1];
        if (first) { try { rd.direct = roadIsDirect(first); } catch { rd.direct = false; } }
      }
      named.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
    }
    return { list: [{
      vod_id: url,
      vod_name: pdfh(html, 'h3&&Text'),
      vod_pic: abs(pdfh(html, 'img.gen-movie-img&&data-src')),
      vod_remarks: '',
      vod_content: pdfh(html, '.detail-info&&Text').slice(0, 400),
      vod_play_from: named.map((r) => r.name).join('$$$'),
      vod_play_url: named.map((r) => r.eps).join('$$$'),
    }] };
  },
  play(flag, id) {
    const url = abs(id);
    const html = text(url);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
      const u = decodePlayer(pa.url);
      if (/^https?:\/\//.test(u) && /\.(m3u8|mp4)(\?|$)/i.test(u)) {
        return { parse: 0, url: u, header: { 'User-Agent': UA, 'Referer': url } };
      }
      if (/^https?:\/\//.test(u)) return { parse: 1, url: u };
    }
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, header: { 'User-Agent': UA, 'Referer': url } };
    return { parse: 1, url };
  },
};
