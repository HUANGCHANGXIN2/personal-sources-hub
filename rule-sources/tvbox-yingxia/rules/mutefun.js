// MuteFun动漫 (mutefun) — 映匣 JS 爬虫，由 Kazumi 规则 mutefun 转换（2026-12-02 实测）
// 站点对搜索/筛选页设图片验证码（云端 IP 触发；设备网络通常不触发），分类/详情/播放无验证。
const HOST = 'https://www.mutedm.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function text(url, referer) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
  return r && r.content ? r.content : '';
}
function cardsOf(html) {
  const list = [];
  const seen = new Set();
  for (const item of pdfa(html, 'a.video-card')) {
    const link = pd(item, 'a&&href', HOST + '/');
    const name = pdfh(item, '.video-card-title&&Text');
    if (!name || !link || seen.has(link)) continue;
    seen.add(link);
    list.push({
      vod_id: link, vod_name: name,
      vod_pic: pdfh(item, 'img&&src'),
      vod_remarks: pdfh(item, '.poster-status&&Text'),
    });
  }
  return list;
}
function mediaOf(html) {
  if (!html) return '';
  const m = String(html).replace(/\\\//g, '/').match(/https?:\/\/[^"'\s<>]+?\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/i);
  return m ? m[0] : '';
}

export default {
  home() {
    return { class: [
      { type_id: 'new', type_name: '今日更新' },
      { type_id: 'home', type_name: '推荐' },
    ] };
  },
  category(tid, pg) {
    const page = parseInt(pg, 10) || 1;
    if (page > 1) return { page, pagecount: 1, limit: 0, total: 0, list: [] };
    const url = tid === 'new' ? `${HOST}/new` : `${HOST}/`;
    const list = cardsOf(text(url));
    return { page, pagecount: 1, limit: list.length, total: list.length, list };
  },
  search(wd) {
    const html = text(`${HOST}/search?q=${encodeURIComponent(wd)}`);
    if (html.includes('captcha/verify')) return { list: [] };
    return { list: cardsOf(html) };
  },
  detail(id) {
    const url = /^https?:\/\//.test(id) ? id : `${HOST}/video/${id}`;
    const html = text(url);
    const roads = [];
    const names = [];
    for (const panel of pdfa(html, '.episode-panel')) {
      const eps = [];
      for (const a of pdfa(panel, '.episode-list a')) {
        const href = pd(a, 'a&&href', HOST + '/');
        const label = pdfh(a, 'a&&Text');
        if (href && label) eps.push(`${label}$${href}`);
      }
      if (!eps.length) continue;
      const head = (pdfh(panel, 'h2&&Text') || pdfh(panel, 'h3&&Text') || pdfh(panel, 'button&&Text') || `线路${names.length + 1}`).replace(/\s*·\s*\d+\s*集\s*$/, '');
      names.push(head);
      roads.push(eps.join('#'));
    }
    return { list: [{
      vod_id: url,
      vod_name: pdfh(html, 'h1&&Text'),
      vod_pic: pdfh(html, 'meta[property="og:image"]&&content'),
      vod_remarks: '',
      vod_content: pdfh(html, 'meta[property="og:description"]&&content'),
      vod_play_from: names.join('$$$'),
      vod_play_url: roads.join('$$$'),
    }] };
  },
  play(flag, id) {
    const url = id;
    const html = text(url, HOST + '/');
    const m = html.match(/MXPRO_DPLAYER_CONFIG\s*=\s*\{[\s\S]*?source:\s*("(?:[^"\\]|\\.)*")/);
    if (m) {
      try {
        const src = JSON.parse(m[1]);
        if (/\.(m3u8|mp4)(\?|$)/i.test(src)) return { parse: 0, url: src, header: { 'User-Agent': UA, 'Referer': url } };
      } catch (e) { /* fall through */ }
    }
    const media = mediaOf(html);
    if (media) return { parse: 0, url: media, header: { 'User-Agent': UA, 'Referer': url } };
    return { parse: 1, url };
  },
};
