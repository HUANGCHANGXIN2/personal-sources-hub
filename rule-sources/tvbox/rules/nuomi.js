// 糯米影视 (v.nmvod.cn) — 纯 JS 爬虫（直链 m3u8，免 JAR 桥接）
const HOST = 'https://v.nmvod.cn';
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

function getHtml(url, referer) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
  return (r && r.content) || '';
}

function postHtml(url, body) {
  const r = req(url, {
    method: 'post',
    data: body,
    body,
    headers: {
      'User-Agent': UA,
      'Referer': HOST + '/',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
  return (r && r.content) || '';
}

function abs(u, base) {
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith('//')) return 'https:' + u;
  try { return new URL(u, base || HOST + '/').href; } catch { return HOST + (u.startsWith('/') ? u : '/' + u); }
}

function parseCards(html) {
  const list = [];
  const seen = new Set();
  for (const item of pdfa(html, 'ul.stui-vodlist li')) {
    const link = pd(item, 'a.stui-vodlist__thumb&&href', HOST + '/') || pd(item, 'h4 a&&href', HOST + '/');
    const name = (pdfh(item, 'h4 a&&title') || pdfh(item, 'h4 a&&Text') || pdfh(item, 'a.stui-vodlist__thumb&&title') || '').trim();
    if (!link || !name || !link.includes('/edu-') || seen.has(link)) continue;
    seen.add(link);
    const pic = abs(pdfh(item, 'a.stui-vodlist__thumb&&data-original') || pdfh(item, 'img&&data-original') || pdfh(item, 'img&&src'));
    const remarks = (pdfh(item, '.pic-text&&Text') || '').trim();
    list.push({ vod_id: link, vod_name: name, vod_pic: pic, vod_remarks: remarks });
  }
  return list;
}

function parseSearchCards(html) {
  // 搜索页是 stui-vodlist__media 结构，与分类页的 stui-vodlist 不同，须单独解析
  const list = [];
  const seen = new Set();
  for (const item of pdfa(html, 'ul.stui-vodlist__media li')) {
    const link = pd(item, 'h3.title a&&href', HOST + '/') || pd(item, 'a.stui-vodlist__thumb&&href', HOST + '/');
    const name = (pdfh(item, 'h3.title a&&Text') || pdfh(item, 'h3.title a&&title') || '').trim();
    if (!link || !name || !link.includes('/edu-') || seen.has(link)) continue;
    seen.add(link);
    const pic = abs(pdfh(item, 'a.stui-vodlist__thumb&&data-original') || pdfh(item, 'img&&data-original') || pdfh(item, 'img&&src'));
    const remarks = (pdfh(item, '.pic-text&&Text') || '').trim();
    list.push({ vod_id: link, vod_name: name, vod_pic: pic, vod_remarks: remarks });
  }
  return list;
}

function mediaOf(html) {
  const h = (html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}

export default {
  home() {
    return {
      class: [
        { type_id: '1', type_name: '电影' },
        { type_id: '2', type_name: '连续剧' },
        { type_id: '3', type_name: '综艺' },
        { type_id: '4', type_name: '动漫' },
        { type_id: '67', type_name: '短剧' },
      ],
    };
  },
  category(tid, pg) {
    const page = parseInt(pg, 10) || 1;
    const url = page <= 1 ? `${HOST}/list/${tid}.html` : `${HOST}/list/${tid}_${page}.html`;
    const list = parseCards(getHtml(url));
    return {
      page,
      pagecount: page + (list.length ? 1 : 0),
      limit: list.length,
      total: list.length,
      list,
    };
  },
  search(wd) {
    const html = postHtml(`${HOST}/search.php`, `searchword=${encodeURIComponent(wd)}`);
    const list = parseSearchCards(html);
    return { list: list.length ? list : parseCards(html) };
  },
  detail(id) {
    const url = abs(id);
    const html = getHtml(url);
    const title = (pdfh(html, 'h1&&Text') || pdfh(html, 'title&&Text').split('-')[0] || '').trim();
    const pic = abs(pdfh(html, '.stui-content__thumb img&&data-original') || pdfh(html, 'img.lazyload&&data-original'));
    const content = (pdfh(html, '.detail-content&&Text') || pdfh(html, '.stui-content__desc&&Text') || '').trim().slice(0, 300);

    const roads = [];
    const tabs = [];
    const uls = pdfa(html, 'ul.stui-content__playlist');
    uls.forEach((ul, idx) => {
      const eps = [];
      for (const a of pdfa(ul, 'li a')) {
        const epName = (pdfh(a, 'a&&Text') || '').trim();
        const epUrl = pd(a, 'a&&href', url);
        if (epName && epUrl && epUrl.includes('/gov-')) {
          eps.push(`${epName}$${epUrl}`);
        }
      }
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
        vod_play_url: roads.map((r) => dmRoad(r, title, (html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || [])[1] || '')).join('$$$'),
      }],
    };
  },
  play(flag, id) {
    const dm = dmOf(id); const url = abs(dm.id);
    const html = getHtml(url);
    const direct = mediaOf(html);
    if (direct) return { parse: 0, url: direct, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': url } };

    const ifr = pdfh(html, 'iframe&&src');
    if (ifr) {
      const ifrUrl = abs(ifr, url);
      const ifrHtml = getHtml(ifrUrl, url);
      const m2 = mediaOf(ifrHtml);
      if (m2) return { parse: 0, url: m2, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': ifrUrl } };
      return { parse: 1, url: ifrUrl, danmaku: dm.danmaku };
    }
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
