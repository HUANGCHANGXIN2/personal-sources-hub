// 糯米影视｜直连 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://v.nmvod.cn — 电影/剧集/综艺/动漫直链 m3u8 + 弹幕

const HOST = 'https://v.nmvod.cn';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

function dmSuffix(title, year, ep) {
    return '@@dm@@' + encodeURIComponent(title || '') + '|' + (year || '') + '|' + (ep || 1);
}

function dmOf(id) {
    const s = String(id || '');
    const i = s.indexOf('@@dm@@');
    if (i < 0) return { id: s, danmaku: '' };
    const p = s.slice(i + 6).split('|');
    return {
        id: s.slice(0, i),
        danmaku: `${DANMAKU_PROXY}/dm?title=${p[0] || ''}&year=${p[1] || ''}&ep=${p[2] || '1'}`,
    };
}

function epNum(label, idx) {
    const s = String(label || '');
    const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/)
        || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i)
        || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
    return m ? parseInt(m[1], 10) : idx + 1;
}

function dmRoad(road, title, year) {
    return String(road || '')
        .split('#')
        .filter(Boolean)
        .map((e, i) => e + dmSuffix(title, year, epNum(e.split('$')[0], i)))
        .join('#');
}

function getHtml(url, referer) {
    const r = req(url, {
        headers: { 'User-Agent': UA, Referer: referer || `${HOST}/` },
        timeout: 15000,
    });
    return (r && r.content) || '';
}

function postHtml(url, body) {
    const r = req(url, {
        method: 'POST',
        body,
        headers: {
            'User-Agent': UA,
            Referer: `${HOST}/`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
    });
    return (r && r.content) || '';
}

function abs(u, base) {
    const raw = String(u || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return 'https:' + raw;
    try {
        return new URL(raw, base || `${HOST}/`).href;
    } catch {
        return `${HOST}${raw.startsWith('/') ? raw : '/' + raw}`;
    }
}

function parseCards(html) {
    const list = [];
    const seen = {};
    const items = pdfa(html, 'ul.stui-vodlist li');
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const link = pd(item, 'a.stui-vodlist__thumb&&href', `${HOST}/`) || pd(item, 'h4 a&&href', `${HOST}/`);
        const name = String(pdfh(item, 'h4 a&&title') || pdfh(item, 'h4 a&&Text') || pdfh(item, 'a.stui-vodlist__thumb&&title') || '').trim();
        if (!link || !name || !link.includes('/edu-') || seen[link]) continue;
        seen[link] = true;
        const pic = abs(pdfh(item, 'a.stui-vodlist__thumb&&data-original') || pdfh(item, 'img&&data-original') || pdfh(item, 'img&&src'));
        const remarks = String(pdfh(item, '.pic-text&&Text') || '').trim();
        list.push({ vod_id: link, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list;
}

function parseSearchCards(html) {
    const list = [];
    const seen = {};
    const items = pdfa(html, 'ul.stui-vodlist__media li');
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const link = pd(item, 'h3.title a&&href', `${HOST}/`) || pd(item, 'a.stui-vodlist__thumb&&href', `${HOST}/`);
        const name = String(pdfh(item, 'h3.title a&&Text') || pdfh(item, 'h3.title a&&title') || '').trim();
        if (!link || !name || !link.includes('/edu-') || seen[link]) continue;
        seen[link] = true;
        const pic = abs(pdfh(item, 'a.stui-vodlist__thumb&&data-original') || pdfh(item, 'img&&data-original') || pdfh(item, 'img&&src'));
        const remarks = String(pdfh(item, '.pic-text&&Text') || '').trim();
        list.push({ vod_id: link, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list;
}

function mediaOf(html) {
    const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
    const m = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
    return m ? m[0] : '';
}

function init() {}

function home() {
    const classes = [
        { type_id: '1', type_name: '电影' },
        { type_id: '2', type_name: '连续剧' },
        { type_id: '4', type_name: '综艺' },
        { type_id: '3', type_name: '动漫' },
    ];
    const list = parseCards(getHtml(`${HOST}/`)).slice(0, 36);
    return JSON.stringify({ class: classes, list });
}

function homeVod() {
    const list = parseCards(getHtml(`${HOST}/`)).slice(0, 36);
    return JSON.stringify({ list });
}

function category(tid, pg) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const id = String(tid || '1');
    const url = page <= 1 ? `${HOST}/list/${id}.html` : `${HOST}/list/${id}_${page}.html`;
    const list = parseCards(getHtml(url));
    return JSON.stringify({
        page,
        pagecount: page + (list.length ? 1 : 0),
        limit: list.length,
        total: list.length,
        list,
    });
}

function search(wd) {
    const keyword = String(wd || '').trim();
    if (!keyword) return JSON.stringify({ list: [] });
    const html = postHtml(`${HOST}/search.php`, `searchword=${encodeURIComponent(keyword)}`);
    const list = parseSearchCards(html);
    return JSON.stringify({ list: list.length ? list : parseCards(html) });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const url = abs(vodId);
    const html = getHtml(url);
    const title = String(pdfh(html, 'h1&&Text') || String(pdfh(html, 'title&&Text') || '').split('-')[0] || '').trim();
    const pic = abs(pdfh(html, '.stui-content__thumb img&&data-original') || pdfh(html, 'img.lazyload&&data-original'));
    const content = String(pdfh(html, '.detail-content&&Text') || pdfh(html, '.stui-content__desc&&Text') || '').trim().slice(0, 300);

    const roads = [];
    const tabs = [];
    const uls = pdfa(html, 'ul.stui-content__playlist');
    for (let idx = 0; idx < uls.length; idx++) {
        const eps = [];
        const links = pdfa(uls[idx], 'li a');
        for (let j = 0; j < links.length; j++) {
            const epName = String(pdfh(links[j], 'a&&Text') || '').trim();
            const epUrl = pd(links[j], 'a&&href', url);
            if (epName && epUrl && epUrl.includes('/gov-')) {
                eps.push(`${epName}$${epUrl}`);
            }
        }
        if (eps.length) {
            tabs.push(`线路${idx + 1}`);
            roads.push(eps.join('#'));
        }
    }

    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/);
    const year = ym ? ym[1] : '';

    return JSON.stringify({
        list: [{
            vod_id: url,
            vod_name: title,
            vod_pic: pic,
            vod_year: year,
            vod_remarks: '',
            vod_content: content,
            vod_play_from: tabs.join('$$$'),
            vod_play_url: roads.map((r) => dmRoad(r, title, year)).join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const url = abs(dm.id);
    const html = getHtml(url);
    const direct = mediaOf(html);
    if (direct) {
        return JSON.stringify({ parse: 0, url: direct, danmaku: dm.danmaku, header: { 'User-Agent': UA, Referer: url } });
    }

    const ifr = pdfh(html, 'iframe&&src');
    if (ifr) {
        const ifrUrl = abs(ifr, url);
        const ifrHtml = getHtml(ifrUrl, url);
        const m2 = mediaOf(ifrHtml);
        if (m2) {
            return JSON.stringify({ parse: 0, url: m2, danmaku: dm.danmaku, header: { 'User-Agent': UA, Referer: ifrUrl } });
        }
        return JSON.stringify({ parse: 1, url: ifrUrl, danmaku: dm.danmaku, header: { 'User-Agent': UA, Referer: url } });
    }
    return JSON.stringify({ parse: 1, url, danmaku: dm.danmaku, header: { 'User-Agent': UA, Referer: `${HOST}/` } });
}

export default { init, home, homeVod, category, detail, search, play };
