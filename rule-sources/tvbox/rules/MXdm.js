// MX动漫 (MXdm) — FongMi JS 爬虫，由 Kazumi 规则 MXdm v2.4 转换（2026-12-02）
// 站点: https://www.880nnn.com（原 dcc3.com 已迁移至此）
import {Spider, htmlQuery, joinUrl} from 'catvod';

const HOST = 'https://www.880nnn.com';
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
function cards(html) {
  const res = hq(html, { queries: {
    s: { selector: '.search li', fields: {
      name: { selector: 'h3 a' },
      href: { selector: 'h3 a', attribute: 'href' },
      rowText: {},
      pic: { selector: 'img.lazy', attribute: 'data-original' },
    } },
    m: { selector: '.main li', fields: {
      title: { selector: 'a', attribute: 'title' },
      txtName: { selector: '.txt a' },
      href: { selector: 'a', attribute: 'href' },
      pic: { selector: 'img.lazy', attribute: 'data-original' },
      date: { selector: '.date' },
    } },
  } });
  const list = [];
  for (const item of res.s || []) {
    const name = clean(item.name);
    const link = abs(item.href);
    if (!name || !link) continue;
    const mm = String(item.rowText || '').match(/状态：\s*([^\s]+)/);
    list.push({
      vod_id: link, vod_name: name,
      vod_pic: abs(item.pic),
      vod_remarks: mm ? mm[1] : '',
    });
  }
  if (!list.length) {
    for (const item of res.m || []) {
      const name = item.title || clean(item.txtName);
      const link = abs(item.href);
      if (!name || !link || !link.includes('/detail/')) continue;
      list.push({
        vod_id: link, vod_name: name,
        vod_pic: abs(item.pic),
        vod_remarks: clean(item.date),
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

export default class extends Spider {
  async text(url, referer) {
    const r = await this.net.req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
    return (r && r.content) || '';
  }

  async homeContent() {
    const cls = [
      { type_id: 'riman', type_name: '日本动漫' }, { type_id: 'guoman', type_name: '国产动漫' },
      { type_id: 'oman', type_name: '欧美动漫' }, { type_id: 'dmfilm', type_name: '动漫电影' },
    ];
    const filters = {};
    cls.forEach((c) => { filters[c.type_id] = MX_FILTERS; });
    return { class: cls, filters };
  }

  async homeVideoContent() {
    const r = await this.categoryContent('riman', '1', false, {});
    return { list: r.list };
  }

  async categoryContent(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const filtering = extend && (extend.type || extend.area || extend.year);
    if (!filtering) {
      const url = page <= 1 ? `${HOST}/type/${tid}/` : `${HOST}/type/${tid}/${page}/`;
      const list = cards(await this.text(url));
      return { page, pagecount: page + (list.length ? 1 : 0), limit: Math.max(1, list.length), total: list.length, list };
    }
    const out = [];
    for (let p = page; p < page + 2 && out.length < 24; p++) {
      const url = p <= 1 ? `${HOST}/type/${tid}/` : `${HOST}/type/${tid}/${p}/`;
      const items = cards(await this.text(url));
      if (!items.length) break;
      const metas = await this.net.map(items, async (it) => metaOf(await this.text(abs(it.vod_id))), 4);
      items.forEach((it, i) => { if (out.length < 24 && passMX(metas[i], extend)) out.push(it); });
    }
    return { page, pagecount: page + 1, limit: 30, total: out.length, list: out };
  }

  async searchContent(key, quick, pg) {
    return { list: cards(await this.text(`${HOST}/search/?wd=${encodeURIComponent(key)}`)) };
  }

  async detailContent(ids) {
    const url = abs(ids[0]);
    const html = await this.text(url);
    const res = hq(html, { queries: {
      tabs: { selector: '.playlist .tabs a', fields: { t: {} } },
      blocks: { selector: '.playlist .row ul', fields: {
        names: { selector: 'li a', all: true },
        urls: { selector: 'li a', attribute: 'href', all: true },
      } },
      title: { selector: 'h2', fields: { t: {} } },
      doctitle: { selector: 'title', fields: { t: {} } },
      pic1: { selector: '.detail img', fields: { v: { attribute: 'data-original' } } },
      pic2: { selector: 'img.lazy', fields: { v: { attribute: 'data-original' } } },
      content: { selector: '.detail', fields: { t: {} } },
    } });
    const tabs = (res.tabs || []).map((t) => clean(t.t)).filter(Boolean);
    const roads = [];
    for (const block of res.blocks || []) {
      const eps = (block.names || []).map((n, i) => `${clean(n)}$${abs(block.urls && block.urls[i], url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const title = clean(res.title && res.title[0] && res.title[0].t) || clean(res.doctitle && res.doctitle[0] && res.doctitle[0].t).split('-')[0].trim();
    return { list: [{
      vod_id: url,
      vod_name: title,
      vod_year: metaOf(html).year,
      vod_pic: abs((res.pic1 && res.pic1[0] && res.pic1[0].v) || (res.pic2 && res.pic2[0] && res.pic2[0].v)),
      vod_remarks: '',
      vod_content: clean(res.content && res.content[0] && res.content[0].t).slice(0, 300),
      vod_play_from: roads.map((_, i) => tabs[i] || `线路${i + 1}`).join('$$$'),
      vod_play_url: roads.join('$$$'),
    }] };
  }

  async playerContent(flag, id) {
    const url = abs(id);
    const html = await this.text(url);
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, header: { 'User-Agent': UA, 'Referer': url } };
    const ifrRes = hq(html, { queries: { ifr: { selector: 'iframe', fields: { src: { attribute: 'src' } } } } });
    const ifr = ifrRes.ifr && ifrRes.ifr[0] && ifrRes.ifr[0].src;
    if (ifr) {
      const iu = abs(ifr, url);
      const m2 = mediaOf(await this.text(iu, url));
      if (m2) return { parse: 0, url: m2, header: { 'User-Agent': UA, 'Referer': iu } };
      return { parse: 1, url: iu };
    }
    return { parse: 1, url };
  }
}
