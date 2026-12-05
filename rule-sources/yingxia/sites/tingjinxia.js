// 堇夏有声｜听书 — 映匣独立 JS 有声源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://m.ting15.com — 玄幻/悬疑/言情/评书/相声/戏曲全品类有声书 + 人气/时间排序；映匣自动使用音频播放器播放

import { absUrl, clean, parseJson } from './_common.js';

const UA = 'Mozilla/5.0 (Linux; Android 12; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
let site = 'https://m.ting15.com';

const CLASSES = [
    { type_id: 'wuxiaxuanhuan', type_name: '武侠玄幻' },
    { type_id: 'tuilixuanyi', type_name: '推理悬疑' },
    { type_id: 'kongbulingyi', type_name: '恐怖灵异' },
    { type_id: 'dushiyanqing', type_name: '都市言情' },
    { type_id: 'wenxuemingzhu', type_name: '官场职场' },
    { type_id: 'jiatinglunli', type_name: '家庭伦理' },
    { type_id: 'jingdianpingshu', type_name: '经典评书' },
    { type_id: 'xiangshengxiaopin', type_name: '相声小品' },
    { type_id: 'quyixiqu', type_name: '曲艺戏曲' },
    { type_id: 'yinyue', type_name: '助眠音频' },
];

const ORDER_FILTER = [
    {
        key: 'order',
        name: '排序',
        value: [
            { n: '默认', v: '' },
            { n: '按人气', v: 'hits' },
            { n: '按时间', v: 'addtime' },
        ],
    },
];

const FILTERS = {};
for (let i = 0; i < CLASSES.length; i++) {
    FILTERS[CLASSES[i].type_id] = ORDER_FILTER;
}

function getHtml(url) {
    try {
        const r = req(url, { headers: { 'User-Agent': UA, Referer: `${site}/` }, timeout: 15000 });
        return (r && r.content) || '';
    } catch {
        return '';
    }
}

function picWithHeaders(src) {
    const full = absUrl(src, site);
    return full ? `${full}@Referer=${site}/@User-Agent=${UA}` : '';
}

function parseBooks(html) {
    const list = [];
    const seen = {};
    let items = pdfa(html, '.clist > a[href]');
    if (!items.length) items = pdfa(html, 'section a[href$=".html"]');

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const href = clean(pdfh(item, 'a&&href'));
        if (!href || /^https?:\/\//i.test(href) || seen[href]) continue;
        let name = clean(pdfh(item, 'h3&&Text'));
        if (name.startsWith('[') && name.includes(']')) {
            name = clean(name.slice(name.indexOf(']') + 1));
        }
        const pic = picWithHeaders(pdfh(item, 'dt img&&src') || pdfh(item, 'img&&src'));
        if (!name || !pic) continue;
        seen[href] = true;

        let reader = '';
        const ps = pdfa(item, 'dd p');
        for (let j = 0; j < ps.length; j++) {
            const t = clean(pdfh(ps[j], '&&Text'));
            if (t.startsWith('播音')) {
                reader = clean(t.replace(/^播音[：:]/, ''));
                break;
            }
        }
        list.push({ vod_id: href, vod_name: name, vod_pic: pic, vod_remarks: reader });
    }
    return list;
}

function init(ext) {
    if (typeof ext === 'string' && /^https?:\/\//i.test(ext.trim())) {
        site = ext.trim().replace(/\/+$/, '');
    }
}

function home(filter) {
    return JSON.stringify({
        class: CLASSES,
        filters: filter ? FILTERS : {},
        list: parseBooks(getHtml(`${site}/`)),
    });
}

function homeVod() {
    return JSON.stringify({ list: parseBooks(getHtml(`${site}/`)) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const url = ex.order
        ? `${site}/${tid}/index${page}-order-${encodeURIComponent(ex.order)}.html`
        : `${site}/${tid}${page === 1 ? '/' : `/index${page}.html`}`;
    const html = getHtml(url);

    let pagecount = page;
    const spans = pdfa(html, '.cpage span');
    for (let i = 0; i < spans.length; i++) {
        const t = clean(pdfh(spans[i], '&&Text'));
        if (t.includes('/')) {
            const n = parseInt(t.split('/')[1], 10);
            if (n > 0) pagecount = n;
        }
    }
    const list = parseBooks(html);
    return JSON.stringify({
        page,
        pagecount,
        limit: list.length || 10,
        total: pagecount * 10,
        list,
    });
}

function search(wd) {
    const keyword = clean(wd);
    if (!keyword) return JSON.stringify({ list: [] });
    return JSON.stringify({ list: parseBooks(getHtml(`${site}/?s=ting-search-wd-${encodeURIComponent(keyword)}`)) });
}

function detail(id) {
    const bookPath = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const html = getHtml(absUrl(bookPath, site));

    let reader = '';
    let author = '';
    let state = '';
    const bps = pdfa(html, '.binfo p');
    for (let i = 0; i < bps.length; i++) {
        const t = clean(pdfh(bps[i], '&&Text'));
        if (t.startsWith('播音')) reader = clean(t.slice(3));
        else if (t.startsWith('作者')) author = clean(t.slice(3));
        else if (t.startsWith('状态')) state = clean(t.slice(3));
    }

    let intro = '';
    const ips = pdfa(html, '.intro p');
    for (let i = 0; i < ips.length; i++) {
        const t = clean(pdfh(ips[i], '&&Text'));
        if (t && !t.includes('下载APP') && t.length > 20) {
            intro = t.slice(0, 500);
            break;
        }
    }

    const eps = [];
    const links = pdfa(html, '.plist a.f');
    for (let i = 0; i < links.length; i++) {
        const href = clean(pdfh(links[i], 'a&&href'));
        const label = clean(pdfh(links[i], 'a&&Text'));
        if (href && label) {
            eps.push(`第${label.replace(/[#\$]/g, ' ')}集$${href}`);
        }
    }

    return JSON.stringify({
        list: [{
            vod_id: bookPath,
            vod_name: clean(pdfh(html, '.binfo h1&&Text')),
            vod_pic: picWithHeaders(pdfh(html, '.bimg img&&src')),
            vod_actor: reader,
            vod_director: author,
            vod_remarks: state,
            vod_content: intro,
            vod_play_from: '堇夏直连',
            vod_play_url: eps.join('#'),
        }],
    });
}

function play(flag, id) {
    const playUrl = absUrl(id, site);
    const html = getHtml(playUrl);
    const metaOf = (name) => clean(pdfh(html, `meta[name=${name}]&&content`));
    const book = metaOf('_b');
    const page = metaOf('_cp');
    const xt = metaOf('_c');
    const pay = metaOf('_p');

    let audioUrl = '';
    if (book && page) {
        const headers = {
            'User-Agent': UA,
            Referer: playUrl,
            'Content-Type': 'application/x-www-form-urlencoded',
        };
        if (xt) headers.xt = xt;
        try {
            const body = `bookId=${encodeURIComponent(book)}&isPay=${encodeURIComponent(pay)}&page=${encodeURIComponent(page)}`;
            const r = req(`${site}/?s=api-getneoplay`, { method: 'POST', body, headers, timeout: 15000 });
            const raw = String((r && r.content) || '').replace(/^\uFEFF/, '');
            const data = parseJson(raw, {});
            if (Number(data.status) === 1) {
                audioUrl = clean(data.ourl || data.url || '');
            }
        } catch {}
    }

    if (!audioUrl) {
        audioUrl = clean(pdfh(html, 'audio#player&&src'));
    }

    if (audioUrl) {
        return JSON.stringify({
            parse: 0,
            url: audioUrl,
            header: { 'User-Agent': UA, Referer: `${site}/` },
        });
    }
    return JSON.stringify({ parse: 1, url: playUrl, header: { 'User-Agent': UA } });
}

export default { init, home, homeVod, category, detail, search, play };
