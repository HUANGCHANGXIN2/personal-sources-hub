// 糯米影视 (v.nmvod.cn) — FongMi JS 爬虫（直链 m3u8，免 JAR 桥接）
import {Spider, htmlQuery, joinUrl} from 'catvod';

const HOST = 'https://v.nmvod.cn';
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
function parseCards(html) {
  const res = hq(html, { queries: {
    cards: { selector: 'ul.stui-vodlist li', fields: {
      href1: { selector: 'a.stui-vodlist__thumb', attribute: 'href' },
      href2: { selector: 'h4 a', attribute: 'href' },
      title: { selector: 'h4 a', attribute: 'title' },
      nameText: { selector: 'h4 a' },
      thumbTitle: { selector: 'a.stui-vodlist__thumb', attribute: 'title' },
      pic1: { selector: 'a.stui-vodlist__thumb', attribute: 'data-original' },
      pic2: { selector: 'img', attribute: 'data-original' },
      pic3: { selector: 'img', attribute: 'src' },
      remarks: { selector: '.pic-text' },
    } },
    media: { selector: 'ul.stui-vodlist__media li', fields: {
      href: { selector: 'a.stui-vodlist__thumb', attribute: 'href' },
      name: { selector: 'h3.title a' },
      pic: { selector: 'a.stui-vodlist__thumb', attribute: 'data-original' },
      remarks: { selector: '.pic-text' },
    } },
  } });
  const list = [];
  const seen = new Set();
  for (const item of res.cards || []) {
    const link = abs(item.href1) || abs(item.href2);
    const name = (item.title || clean(item.nameText) || item.thumbTitle || '').trim();
    if (!link || !name || !link.includes('/edu-') || seen.has(link)) continue;
    seen.add(link);
    const pic = abs(item.pic1 || item.pic2 || item.pic3);
    list.push({ vod_id: link, vod_name: name, vod_pic: pic, vod_remarks: clean(item.remarks) });
  }
  if (!list.length) {
    for (const item of res.media || []) {
      const link = abs(item.href);
      const name = clean(item.name);
      if (!link || !name || !link.includes('/edu-') || seen.has(link)) continue;
      seen.add(link);
      list.push({ vod_id: link, vod_name: name, vod_pic: abs(item.pic), vod_remarks: clean(item.remarks) });
    }
  }
  return list;
}
function mediaOf(html) {
  const h = (html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

export default class extends Spider {
  async getHtml(url, referer) {
    const r = await this.net.req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
    return (r && r.content) || '';
  }

  async postHtml(url, body) {
    const r = await this.net.req(url, {
      method: 'POST',
      body,
      headers: {
        'User-Agent': UA,
        'Referer': HOST + '/',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    return (r && r.content) || '';
  }

  async homeContent() {
    return {
      class: [
        { type_id: '1', type_name: '电影' },
        { type_id: '2', type_name: '连续剧' },
        { type_id: '3', type_name: '综艺' },
        { type_id: '4', type_name: '动漫' },
        { type_id: '67', type_name: '短剧' },
      ],
    };
  }

  async homeVideoContent() {
    const r = await this.categoryContent('1', '1', false, {});
    return { list: r.list };
  }

  async categoryContent(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const url = page <= 1 ? `${HOST}/list/${tid}.html` : `${HOST}/list/${tid}_${page}.html`;
    const list = parseCards(await this.getHtml(url));
    return {
      page,
      pagecount: page + (list.length ? 1 : 0),
      limit: Math.max(1, list.length),
      total: list.length,
      list,
    };
  }

  async searchContent(key, quick, pg) {
    const html = await this.postHtml(`${HOST}/search.php`, `searchword=${encodeURIComponent(key)}`);
    return { list: parseCards(html) };
  }

  async detailContent(ids) {
    const url = abs(ids[0]);
    const html = await this.getHtml(url);
    const res = hq(html, { queries: {
      h1: { selector: 'h1', fields: { t: {} } },
      doctitle: { selector: 'title', fields: { t: {} } },
      pic1: { selector: '.stui-content__thumb img', fields: { v: { attribute: 'data-original' } } },
      pic2: { selector: 'img.lazyload', fields: { v: { attribute: 'data-original' } } },
      content1: { selector: '.detail-content', fields: { t: {} } },
      content2: { selector: '.stui-content__desc', fields: { t: {} } },
      playlists: { selector: 'ul.stui-content__playlist', fields: {
        names: { selector: 'li a', all: true },
        urls: { selector: 'li a', attribute: 'href', all: true },
      } },
    } });
    const title = (clean(res.h1 && res.h1[0] && res.h1[0].t) || clean(res.doctitle && res.doctitle[0] && res.doctitle[0].t).split('-')[0] || '').trim();
    const pic = abs((res.pic1 && res.pic1[0] && res.pic1[0].v) || (res.pic2 && res.pic2[0] && res.pic2[0].v));
    const content = (clean(res.content1 && res.content1[0] && res.content1[0].t) || clean(res.content2 && res.content2[0] && res.content2[0].t)).trim().slice(0, 300);

    const roads = [];
    const tabs = [];
    (res.playlists || []).forEach((ul, idx) => {
      const eps = [];
      (ul.names || []).forEach((n, i) => {
        const epName = clean(n);
        const epUrl = abs(ul.urls && ul.urls[i], url);
        if (epName && epUrl && epUrl.includes('/gov-')) eps.push(`${epName}$${epUrl}`);
      });
      if (eps.length) {
        tabs.push(`线路${idx + 1}`);
        roads.push(eps.join('#'));
      }
    });

    return {
      list: [{
        vod_id: url,
        vod_name: title,
        vod_pic: pic,
        vod_remarks: '',
        vod_content: content,
        vod_play_from: tabs.join('$$$'),
        vod_play_url: roads.join('$$$'),
      }],
    };
  }

  async playerContent(flag, id) {
    const url = abs(id);
    const html = await this.getHtml(url);
    const direct = mediaOf(html);
    if (direct) return { parse: 0, url: direct, header: { 'User-Agent': UA, 'Referer': url } };

    const ifrRes = hq(html, { queries: { ifr: { selector: 'iframe', fields: { src: { attribute: 'src' } } } } });
    const ifr = ifrRes.ifr && ifrRes.ifr[0] && ifrRes.ifr[0].src;
    if (ifr) {
      const ifrUrl = abs(ifr, url);
      const ifrHtml = await this.getHtml(ifrUrl, url);
      const m2 = mediaOf(ifrHtml);
      if (m2) return { parse: 0, url: m2, header: { 'User-Agent': UA, 'Referer': ifrUrl } };
      return { parse: 1, url: ifrUrl };
    }
    return { parse: 1, url };
  }
}
