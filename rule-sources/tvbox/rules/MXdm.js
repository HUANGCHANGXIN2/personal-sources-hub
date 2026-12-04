// MX动漫 (MXdm) — 映匣 JS 爬虫，由 Kazumi 规则 MXdm v2.4 转换（2026-12-02）
// 站点: https://www.880nnn.com（原 dcc3.com 已迁移至此）
const HOST = 'https://www.880nnn.com';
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
function cards(html) {
  const list = [];
  for (const item of pdfa(html, '.search li')) {
    const name = pdfh(item, 'h3 a&&Text');
    const link = pd(item, 'h3 a&&href', HOST + '/');
    if (!name || !link) continue;
    const m = pdfh(item, '&&Text').match(/状态：\s*([^\s]+)/);
    list.push({
      vod_id: link, vod_name: name,
      vod_pic: abs(pdfh(item, 'img.lazy&&data-original')),
      vod_remarks: m ? m[1] : '',
    });
  }
  if (!list.length) {
    for (const item of pdfa(html, '.main li')) {
      const name = pdfh(item, 'a&&title') || pdfh(item, '.txt a&&Text');
      const link = pd(item, 'a&&href', HOST + '/');
      if (!name || !link || !link.includes('/detail/')) continue;
      list.push({
        vod_id: link, vod_name: name,
        vod_pic: abs(pdfh(item, 'img.lazy&&data-original')),
        vod_remarks: pdfh(item, '.date&&Text'),
      });
    }
  }
  return list;
}
function mediaOf(html) {
  const h = html.replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

function metaOf(html) {
  const pick = (kw) => {
    const m = html.match(new RegExp(kw + '：</span>([^<]+)'));
    return m ? m[1].trim() : '';
  };
  return { year: pick('年份'), area: pick('地区'), type: pick('类型') };
}
function passMX(meta, extend) {
  if (!extend) return true;
  if (extend.type && !meta.type.includes(extend.type)) return false;
  if (extend.area) {
    const a = extend.area;
    const ok = a === '中国大陆' ? /中国|大陆|国产/.test(meta.area) : meta.area.includes(a);
    if (!ok) return false;
  }
  if (extend.year) {
    const y = parseInt(meta.year, 10);
    if (extend.year === 'earlier' ? !(y < 2015) : String(y) !== extend.year) return false;
  }
  return true;
}
const MX_FILTERS = [
  { key: 'type', name: '类型', value: [{ n: '全部', v: '' }, { n: '国产动漫', v: '国产' }, { n: '日韩动漫', v: '日韩' }, { n: '欧美动漫', v: '欧美' }, { n: '动漫电影', v: '电影' }, { n: '剧场版', v: '剧场' }, { n: 'OVA', v: 'OVA' }] },
  { key: 'area', name: '地区', value: [{ n: '全部', v: '' }, { n: '日本', v: '日本' }, { n: '中国大陆', v: '中国大陆' }, { n: '美国', v: '美国' }, { n: '韩国', v: '韩国' }, { n: '英国', v: '英国' }, { n: '法国', v: '法国' }] },
  { key: 'year', name: '时间', value: [{ n: '全部', v: '' }].concat(['2026','2025','2024','2023','2022','2021','2020','2019','2018','2017','2016','2015'].map((y) => ({ n: y, v: y }))).concat([{ n: '更早', v: 'earlier' }]) },
];

export default {
  home() {
    const cls = [
      { type_id: 'riman', type_name: '日本动漫' }, { type_id: 'guoman', type_name: '国产动漫' },
      { type_id: 'oman', type_name: '欧美动漫' }, { type_id: 'dmfilm', type_name: '动漫电影' },
    ];
    const filters = {};
    cls.forEach((c) => { filters[c.type_id] = MX_FILTERS; });
    return { class: cls, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const filtering = extend && (extend.type || extend.area || extend.year);
    if (!filtering) {
      const url = page <= 1 ? `${HOST}/type/${tid}/` : `${HOST}/type/${tid}/${page}/`;
      const list = cards(text(url));
      return { page, pagecount: page + (list.length ? 1 : 0), limit: list.length, total: list.length, list };
    }
    const out = [];
    for (let p = page; p < page + 2 && out.length < 24; p++) {
      const url = p <= 1 ? `${HOST}/type/${tid}/` : `${HOST}/type/${tid}/${p}/`;
      const items = cards(text(url));
      if (!items.length) break;
      for (const it of items) {
        if (out.length >= 24) break;
        const meta = metaOf(text(abs(it.vod_id)));
        if (passMX(meta, extend)) out.push(it);
      }
    }
    return { page, pagecount: page + 1, limit: 30, total: out.length, list: out };
  },
  search(wd) {
    return { list: cards(text(`${HOST}/search/?wd=${encodeURIComponent(wd)}`)) };
  },
  detail(id) {
    const url = abs(id);
    const html = text(url);
    const tabs = pdfa(html, '.playlist .tabs a').map((t) => pdfh(t, '&&Text').trim()).filter(Boolean);
    const roads = [];
    for (const ul of pdfa(html, '.playlist .row ul')) {
      const eps = pdfa(ul, 'li a').map((a) => `${pdfh(a, 'a&&Text')}$${pd(a, 'a&&href', url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const title = pdfh(html, 'h2&&Text') || pdfh(html, 'title&&Text').split('-')[0].trim();
    return { list: [{
      vod_id: url,
      vod_name: title,
      vod_year: metaOf(html).year,
      vod_pic: abs(pdfh(html, '.detail img&&data-original') || pdfh(html, 'img.lazy&&data-original')),
      vod_remarks: '',
      vod_content: pdfh(html, '.detail&&Text').slice(0, 300),
      vod_play_from: roads.map((_, i) => tabs[i] || `线路${i + 1}`).join('$$$'),
      vod_play_url: roads.map((r) => dmRoad(r, title, metaOf(html).year)).join('$$$'),
    }] };
  },
  play(flag, id) {
    const dm = dmOf(id); const url = abs(dm.id);
    const html = text(url);
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': url } };
    const ifr = pdfh(html, 'iframe&&src');
    if (ifr) {
      const iu = abs(ifr, url);
      const m2 = mediaOf(text(iu, url));
      if (m2) return { parse: 0, url: m2, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': iu } };
      return { parse: 1, url: iu, danmaku: dm.danmaku };
    }
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
