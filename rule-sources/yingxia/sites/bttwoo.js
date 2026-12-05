// 两个BT｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.bttwo.life — 1080P 无广告字节 CDN 直连 + 电影/电视剧/动漫全维度筛选（类型/地区/年份/画质/排序）+ 弹幕

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, parseJson } from './_common.js';

const DEFAULT_HOST = 'https://www.bttwo.life';
const PLAY_SECRET = 'nbmovie2024secretkey';

let host = DEFAULT_HOST;

const CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '电视剧' },
    { type_id: '3', type_name: '动漫' },
];

const FILTER_GROUPS = [
    {
        key: 'types',
        name: '类型',
        value: [
            { n: '全部', v: '' },
            { n: '剧情', v: '1' }, { n: '喜剧', v: '5' }, { n: '动作', v: '10' }, { n: '爱情', v: '6' },
            { n: '科幻', v: '14' }, { n: '悬疑', v: '2' }, { n: '惊悚', v: '4' }, { n: '恐怖', v: '3' },
            { n: '犯罪', v: '9' }, { n: '奇幻', v: '12' }, { n: '冒险', v: '18' }, { n: '动画', v: '11' },
            { n: '历史', v: '15' }, { n: '战争', v: '16' }, { n: '古装', v: '27' }, { n: '武侠', v: '31' },
            { n: '家庭', v: '19' }, { n: '传记', v: '28' }, { n: '灾难', v: '34' }, { n: '纪录片', v: '33' },
            { n: '音乐', v: '13' }, { n: '运动', v: '30' },
        ],
    },
    {
        key: 'areas',
        name: '地区',
        value: [
            { n: '全部', v: '' },
            { n: '中国大陆', v: '52' }, { n: '中国', v: '7' }, { n: '中国香港', v: '14' }, { n: '中国台湾', v: '21' },
            { n: '美国', v: '5' }, { n: '日本', v: '11' }, { n: '韩国', v: '12' }, { n: '英国', v: '30' },
            { n: '法国', v: '6' }, { n: '德国', v: '18' }, { n: '泰国', v: '33' }, { n: '印度', v: '34' },
            { n: '加拿大', v: '32' }, { n: '西班牙', v: '24' }, { n: '澳大利亚', v: '22' }, { n: '俄罗斯', v: '16' },
            { n: '意大利', v: '19' },
        ],
    },
    {
        key: 'years',
        name: '年份',
        value: [
            { n: '全部', v: '' },
            { n: '2026', v: '1' }, { n: '2025', v: '3' }, { n: '2024', v: '4' }, { n: '2023', v: '56' },
            { n: '2022', v: '13' }, { n: '2021', v: '2' }, { n: '2020', v: '6' }, { n: '2019', v: '8' },
            { n: '2018', v: '9' }, { n: '2017', v: '12' }, { n: '2016', v: '11' }, { n: '2015', v: '14' },
            { n: '2014', v: '15' }, { n: '2013', v: '22' }, { n: '2012', v: '10' }, { n: '2011', v: '17' },
            { n: '2010', v: '25' },
        ],
    },
    {
        key: 'tags',
        name: '画质',
        value: [
            { n: '全部', v: '' },
            { n: '4K', v: '1' },
            { n: '院线', v: '36' },
            { n: 'HD', v: '37' },
        ],
    },
    {
        key: 'sort_by',
        name: '排序',
        value: [
            { n: '最新上映', v: 'update_time' },
            { n: '最受欢迎', v: 'hits' },
            { n: '评分最高', v: 'score' },
        ],
    },
];

const FILTERS = {
    '1': FILTER_GROUPS,
    '2': FILTER_GROUPS,
    '3': FILTER_GROUPS,
};

// --- 纯 JS UTF-8 / Base64URL / SHA-256 / HMAC-SHA256（无 Node Buffer/crypto 依赖，全端通用）---

function utf8Bytes(str) {
    const out = [];
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        let code = s.charCodeAt(i);
        if (code < 0x80) {
            out.push(code);
        } else if (code < 0x800) {
            out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
            const low = s.charCodeAt(++i);
            code = 0x10000 + (((code & 0x3ff) << 10) | (low & 0x3ff));
            out.push(
                0xf0 | (code >> 18),
                0x80 | ((code >> 12) & 0x3f),
                0x80 | ((code >> 6) & 0x3f),
                0x80 | (code & 0x3f)
            );
        } else {
            out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
    }
    return out;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const has1 = i + 1 < bytes.length;
        const has2 = i + 2 < bytes.length;
        const b1 = has1 ? bytes[i + 1] : 0;
        const b2 = has2 ? bytes[i + 2] : 0;
        const n = (b0 << 16) | (b1 << 8) | b2;
        out += B64_CHARS[(n >> 18) & 63];
        out += B64_CHARS[(n >> 12) & 63];
        out += has1 ? B64_CHARS[(n >> 6) & 63] : '=';
        out += has2 ? B64_CHARS[n & 63] : '=';
    }
    return out;
}

const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(bytes) {
    const msg = bytes.slice();
    const bitLen = msg.length * 8;
    msg.push(0x80);
    while ((msg.length % 64) !== 56) msg.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    msg.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    msg.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Array(64);

    for (let i = 0; i < msg.length; i += 64) {
        for (let t = 0; t < 16; t++) {
            const j = i + t * 4;
            w[t] = ((msg[j] << 24) | (msg[j + 1] << 16) | (msg[j + 2] << 8) | msg[j + 3]) >>> 0;
        }
        for (let t = 16; t < 64; t++) {
            const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
            const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
            w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
        }
        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let t = 0; t < 64; t++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const ch = (e & f) ^ ((~e) & g);
            const t1 = (h + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const t2 = (S0 + maj) >>> 0;
            h = g; g = f; f = e; e = (d + t1) >>> 0;
            d = c; c = b; b = a; a = (t1 + t2) >>> 0;
        }
        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const digest = [];
    const hs = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (let i = 0; i < hs.length; i++) {
        digest.push((hs[i] >>> 24) & 255, (hs[i] >>> 16) & 255, (hs[i] >>> 8) & 255, hs[i] & 255);
    }
    return digest;
}

function hmacSha256Hex(message, secret) {
    let keyBytes = utf8Bytes(secret);
    if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes);
    const ipad = new Array(64);
    const opad = new Array(64);
    for (let i = 0; i < 64; i++) {
        const k = i < keyBytes.length ? keyBytes[i] : 0;
        ipad[i] = k ^ 0x36;
        opad[i] = k ^ 0x5c;
    }
    const inner = sha256Bytes(ipad.concat(utf8Bytes(message)));
    const outer = sha256Bytes(opad.concat(inner));
    let hex = '';
    for (let i = 0; i < outer.length; i++) {
        hex += (outer[i] < 16 ? '0' : '') + outer[i].toString(16);
    }
    return hex;
}

function playKey(userlink) {
    if (!userlink || userlink === '0') return '0';
    const key = utf8Bytes(PLAY_SECRET);
    const data = utf8Bytes(userlink);
    const out = new Array(data.length);
    for (let i = 0; i < data.length; i++) {
        out[i] = key[i % key.length] ^ data[i];
    }
    return bytesToBase64Url(out);
}

function fetchHtml(pathOrUrl, referer) {
    const url = /^https?:\/\//i.test(pathOrUrl)
        ? pathOrUrl
        : `${host}/${String(pathOrUrl || '').replace(/^\/+/, '')}`;
    const r = req(url, {
        headers: { 'User-Agent': UA, Referer: referer || `${host}/` },
        timeout: 15000,
    });
    return (r && r.content) || '';
}

function abs(u) {
    return absUrl(u, host);
}

function parseCards(html, selector, kind) {
    const list = [];
    const seen = {};
    const items = pdfa(html, selector);
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (/>VIP</i.test(item)) continue;
        const href = String(pdfh(item, 'a[href*=play]&&href') || '').replace(/^\/+/, '');
        const name = clean(pdfh(item, 'img.object-cover&&alt') || pdfh(item, 'img&&alt'));
        if (!href || !name || seen[href]) continue;
        seen[href] = true;
        const pic = abs(pdfh(item, 'img.object-cover&&data-src') || pdfh(item, 'img.object-cover&&src') || pdfh(item, 'img&&data-src'));
        const remarks = kind === 'home'
            ? clean(pdfh(item, 'span.text-right&&Text'))
            : kind === 'cate'
                ? clean(pdfh(item, 'span.text-text-muted&&Text'))
                : '';
        list.push({ vod_id: href, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list;
}

function init(ext) {
    try {
        const raw = typeof ext === 'string' ? ext.trim() : '';
        if (!raw) return;
        if (/^https?:\/\//i.test(raw)) {
            host = raw.replace(/\/+$/, '');
            return;
        }
        const cfg = JSON.parse(raw);
        if (cfg && typeof cfg.siteUrl === 'string' && /^https?:\/\//i.test(cfg.siteUrl)) {
            host = cfg.siteUrl.replace(/\/+$/, '');
        }
    } catch {}
}

function home(filter) {
    const html = fetchHtml('/');
    const list = parseCards(html, 'div[class*="4xl:grid-cols-8"] div[data-vod-id]', 'home');
    return JSON.stringify({
        class: CLASSES,
        filters: filter ? FILTERS : {},
        list,
    });
}

function homeVod() {
    const html = fetchHtml('/');
    return JSON.stringify({
        list: parseCards(html, 'div[class*="4xl:grid-cols-8"] div[data-vod-id]', 'home'),
    });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const params = [`classify=${encodeURIComponent(String(tid || '1'))}`];
    if (ex.types) params.push(`types=${encodeURIComponent(String(ex.types))}`);
    if (ex.areas) params.push(`areas=${encodeURIComponent(String(ex.areas))}`);
    if (ex.years) params.push(`years=${encodeURIComponent(String(ex.years))}`);
    if (ex.tags) params.push(`tags=${encodeURIComponent(String(ex.tags))}`);
    if (ex.sort_by) {
        params.push(`sort_by=${encodeURIComponent(String(ex.sort_by))}`);
        params.push('order=desc');
    }
    params.push(`page=${page}`);

    const html = fetchHtml(`filter?${params.join('&')}`);
    const list = parseCards(html, 'div[data-vod-id]', 'cate');
    return JSON.stringify({
        page,
        pagecount: list.length >= 20 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

function search(wd) {
    const keyword = clean(wd);
    if (!keyword) return JSON.stringify({ list: [] });
    const html = fetchHtml(`search?q=${encodeURIComponent(keyword)}`);
    return JSON.stringify({ list: parseCards(html, 'div.group.relative', 'search') });
}

function detail(id) {
    const vodId = String(Array.isArray(id) ? id[0] : id || '').replace(/^\/+/, '');
    const pageUrl = `${host}/${vodId}`;
    const html = fetchHtml(pageUrl, pageUrl);

    const title = clean(pdfh(html, 'h1&&Text'));
    const pic = abs(pdfh(html, 'meta[property="og:image"]&&content') || pdfh(html, 'img.object-cover&&data-src'));
    const content = clean(pdfh(html, 'p.text-xs.text-text-secondary.leading-relaxed&&Text')).slice(0, 500);

    let director = '';
    let actor = '';
    let writer = '';
    const infoBlocks = pdfa(html, 'div.grid.grid-cols-3.gap-2.text-xs > div');
    for (let i = 0; i + 1 < infoBlocks.length; i += 2) {
        const label = clean(pdfh(infoBlocks[i], '&&Text'));
        const val = clean(pdfh(infoBlocks[i + 1], '&&Text'));
        if (label === '导演') director = val;
        else if (label === '编剧') writer = val;
        else if (label === '主演') actor = val.replace(/\s+/g, '');
    }

    const ym = html.match(/(?:上映|年份|年代)[^\d]{0,16}(\d{4})/);
    const year = ym ? ym[1] : '';
    const ulMatch = html.match(/userlink:'([^']*)'/);
    const userlink = ulMatch ? ulMatch[1] : '';

    const epLinks = pdfa(html, 'div[style] a[href*=play]');
    const eps = [];
    for (let i = 0; i < epLinks.length; i++) {
        const a = epLinks[i];
        const epName = clean(pdfh(a, 'span[x-show]&&Text') || pdfh(a, 'a&&Text')) || `第${i + 1}集`;
        const epHref = String(pdfh(a, 'a&&href') || '').replace(/^\/+/, '');
        const clickAttr = String(pdfh(a, 'a&&@click.prevent') || '');
        const pidMatch = clickAttr.match(/handleEpisodeClick\(.*?,\s*'(\d+)'.*?\)/) || a.match(/handleEpisodeClick\(.*?,\s*'(\d+)'.*?\)/);
        const playId = pidMatch ? pidMatch[1] : '';
        if (!playId || !epHref) continue;
        const payload = `${playId}|${userlink}|${epHref}`;
        eps.push(`${epName.replace(/[#\$]/g, ' ')}$${payload}`);
    }

    return JSON.stringify({
        list: [{
            vod_id: vodId,
            vod_name: title,
            vod_pic: pic,
            vod_year: year,
            vod_remarks: writer,
            vod_director: director,
            vod_actor: actor,
            vod_content: content,
            vod_play_from: '两个BT高码直连',
            vod_play_url: dmRoad(eps.join('#'), title, year),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const parts = String(dm.id || '').split('|');
    if (parts.length < 3) {
        return JSON.stringify({ parse: 0, url: '', danmaku: dm.danmaku });
    }
    const playId = parts[0];
    const userlink = parts[1];
    const playUrl = parts.slice(2).join('|');
    const video = playUrl.replace(/^play\//, '');
    const time = String(Date.now());
    const sign = hmacSha256Hex(`${playId}:${time}:${video}`, video).slice(0, 32);
    const apiUrl = `${host}/video/play?p=${encodeURIComponent(playId)}&v=${encodeURIComponent(video)}&q=1080&s=${sign}&t=${time}&k=${encodeURIComponent(playKey(userlink))}`;

    const res = req(apiUrl, { headers: { 'User-Agent': UA, Referer: `${host}/${playUrl}` }, timeout: 15000 });
    const data = parseJson(res && res.content, {});
    const urls = (data && data.data && data.data.quality_urls) || [];
    const streamUrl = urls.length ? String(urls[urls.length - 1].url || '').trim() : '';

    return JSON.stringify({
        parse: 0,
        url: streamUrl,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
