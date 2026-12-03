// 橘子动漫 (mgnacg) — 映匣 JS 爬虫，由 Kazumi 规则 mgnacg v1.2 转换（2026-12-02）
// 站点: https://www.mgnacg.com
const HOST = 'https://www.mgnacg.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function text(url, referer) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': referer || HOST + '/' } });
  return r.content || '';
}
function abs(u, base) { try { return new URL(u, base || HOST + '/').href; } catch { return u || ''; } }
function mediaOf(html) {
  const h = html.replace(/\\\//g, '/').replace(/\\u0026/g, '&');
  const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
  return m ? m[0] : '';
}
function cleanTab(t) {
  return t.replace(/\d+$/, '').trim();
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
function parseBaseOf(from) {
  const js = text(`${HOST}/static/js/playerconfig.js`);
  const m = js.match(/player_list\s*=\s*(\{.*?\}),MacPlayerConfig\.downer_list/s);
  if (m) {
    try {
      const list = JSON.parse(m[1]);
      if (list[from] && list[from].parse) return list[from].parse;
    } catch {}
  }
  return '';
}
function md5hex(s) {
  if (typeof nativeCrypto === 'function') return nativeCrypto({ op: 'hash', alg: 'md5', dataText: s }).hex;
  return CryptoJS.MD5(s).toString();
}
function aesDecryptB64(b64, keyText, ivText) {
  if (typeof nativeCrypto === 'function') {
    return nativeCrypto({ op: 'aes', encrypt: false, mode: 'CBC', padding: true, keyText, ivText, data: b64, output: 'text' }).text;
  }
  return CryptoJS.AES.decrypt(b64, CryptoJS.enc.Utf8.parse(keyText), { iv: CryptoJS.enc.Utf8.parse(ivText), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }).toString(CryptoJS.enc.Utf8);
}
function decryptParseUrl(cipher, vpId, csId) {
  const a = String(vpId).replace('now_', '');
  const b = String(csId).replace('now_', '');
  const pairs = [];
  for (let i = 0; i < b.length; i++) pairs.push({ id: b[i], text: a[i] });
  pairs.sort((x, y) => x.id - y.id);
  const seed = pairs.map((p) => p.text).join('');
  const md5 = md5hex(seed + 'Mknacg123321');
  return aesDecryptB64(cipher, md5.substring(16), md5.substring(0, 16));
}

export default {
  home() {
    return { class: [{ type_id: 'all', type_name: '最新' }] };
  },
  category(tid, pg) {
    const page = parseInt(pg, 10) || 1;
    if (page > 1) return { page, pagecount: 1, limit: 0, total: 0, list: [] };
    const list = [];
    for (const item of pdfa(text(`${HOST}/`), '.public-list-box')) {
      const link = pd(item, 'a.public-list-exp&&href', HOST + '/');
      const name = pdfh(item, 'a.public-list-exp&&title');
      if (!name || !link) continue;
      const m = link.match(/\/media\/(\d+)/);
      if (!m) continue;
      list.push({
        vod_id: m[1], vod_name: name,
        vod_pic: abs(pdfh(item, 'img&&data-src')),
        vod_remarks: pdfh(item, '.public-list-prb&&Text'),
      });
    }
    return { page, pagecount: page + (list.length ? 1 : 0), limit: list.length, total: list.length, list };
  },
  search(wd) {
    const body = text(`${HOST}/index.php/ajax/suggest?mid=1&wd=${encodeURIComponent(wd)}`);
    let j = {};
    try { j = JSON.parse(body); } catch {}
    const list = (j.list || []).map((x) => ({
      vod_id: String(x.id), vod_name: x.name, vod_pic: x.pic || '', vod_remarks: '',
    }));
    return { list };
  },
  detail(id) {
    const vid = String(id).match(/\d+/)[0];
    const url = `${HOST}/media/${vid}.html`;
    const html = text(url);
    const tabs = pdfa(html, '.anthology-tab a').map((t) => cleanTab(pdfh(t, '&&Text'))).filter(Boolean);
    const roads = [];
    for (const ul of pdfa(html, 'ul.anthology-list-play')) {
      const eps = pdfa(ul, 'li a').map((a) => `${pdfh(a, 'a&&Text')}$${pd(a, 'a&&href', url)}`).filter((e) => e.includes('$http'));
      if (eps.length) roads.push(eps.join('#'));
    }
    const title = pdfh(html, 'title&&Text').replace(/^《|》.*$/g, '').trim() || pdfh(html, 'h1&&Text');
    return { list: [{
      vod_id: vid,
      vod_name: title,
      vod_pic: abs(pdfh(html, '.detail img&&src') || pdfh(html, 'img&&data-src')),
      vod_remarks: '',
      vod_content: '',
      vod_play_from: roads.map((_, i) => tabs[i] || `线路${i + 1}`).join('$$$'),
      vod_play_url: roads.join('$$$'),
    }] };
  },
  play(flag, id) {
    const url = abs(id);
    const html = text(url);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
      const base = parseBaseOf(pa.from || '');
      if (base) {
        const parseUrl = base + pa.url;
        const page = text(parseUrl, url);
        const cm = page.match(/"url":\s*"([^"]+)"/);
        if (cm) {
          const cipher = cm[1];
          if (/^https?:\/\//.test(cipher)) return { parse: 0, url: cipher, header: { 'User-Agent': UA, 'Referer': parseUrl } };
          const vp = (page.match(/<meta name="viewport"[^>]*id="([^"]+)"/) || [])[1] || '';
          const cs = (page.match(/<meta charset="UTF-8" id="([^"]+)"/) || [])[1] || '';
          try {
            const out = decryptParseUrl(cipher, vp, cs);
            if (/^https?:\/\//.test(out)) return { parse: 0, url: out, header: { 'User-Agent': UA, 'Referer': parseUrl } };
          } catch {}
        }
        const m2 = mediaOf(page);
        if (m2) return { parse: 0, url: m2, header: { 'User-Agent': UA, 'Referer': parseUrl } };
        return { parse: 1, url: parseUrl };
      }
    }
    const m = mediaOf(html);
    if (m) return { parse: 0, url: m, header: { 'User-Agent': UA, 'Referer': url } };
    return { parse: 1, url };
  },
};
