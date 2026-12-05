// 听世界｜听书 — 映匣独立 JS 有声源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 数据走听世界公开 App 接口（app.365ting.com），纯 JSON 接口直出有声章节流；映匣自动使用音频播放器播放

import { clean, parseJson } from './_common.js';

const UA = 'TingShiJie/1.8.8 (m.i275.com)';
const SALT = 'J9gSpfUlzYxE8Hn5IXiGaD2jVMrwAm0K';
const DEFAULT_BASE = 'https://app.365ting.com/listen/Apitzg2025/';
const CONFIG_HOSTS = ['101.43.48.231', '117.72.112.234'];

// 剔除两性情感(49)，保留 10 个主流有声小说分类
const CLASSES = [
    { type_id: '6', type_name: '玄幻奇幻' },
    { type_id: '7', type_name: '都市言情' },
    { type_id: '10', type_name: '武侠仙侠' },
    { type_id: '11', type_name: '刑侦推理' },
    { type_id: '12', type_name: '探险科幻' },
    { type_id: '13', type_name: '重生穿越' },
    { type_id: '14', type_name: '恐怖惊悚' },
    { type_id: '15', type_name: '文学历史' },
    { type_id: '8', type_name: '宫斗女频' },
    { type_id: '9', type_name: '官场商战' },
];

let base = DEFAULT_BASE;

// --- 纯 JS MD5（零外部依赖，全端通用）---

function md5Hex(input) {
    const str = unescape(encodeURIComponent(String(input || '')));
    const bytes = [];
    for (let i = 0; i < str.length; i++) bytes.push(str.charCodeAt(i));

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const lo = bitLen >>> 0;
    const hi = Math.floor(bitLen / 0x100000000);
    bytes.push(lo & 255, (lo >>> 8) & 255, (lo >>> 16) & 255, (lo >>> 24) & 255);
    bytes.push(hi & 255, (hi >>> 8) & 255, (hi >>> 16) & 255, (hi >>> 24) & 255);

    const S = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];
    const K = [
        0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
        0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
        0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
        0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
        0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
        0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
        0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
        0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
    ];

    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const M = new Array(16);

    for (let i = 0; i < bytes.length; i += 64) {
        for (let j = 0; j < 16; j++) {
            const k = i + j * 4;
            M[j] = (bytes[k] | (bytes[k + 1] << 8) | (bytes[k + 2] << 16) | (bytes[k + 3] << 24)) >>> 0;
        }
        let A = a0, B = b0, C = c0, D = d0;
        for (let j = 0; j < 64; j++) {
            let F, g;
            if (j < 16) {
                F = (B & C) | ((~B) & D);
                g = j;
            } else if (j < 32) {
                F = (D & B) | ((~D) & C);
                g = (5 * j + 1) % 16;
            } else if (j < 48) {
                F = B ^ C ^ D;
                g = (3 * j + 5) % 16;
            } else {
                F = C ^ (B | (~D));
                g = (7 * j) % 16;
            }
            const sum = (A + F + K[j] + M[g]) >>> 0;
            const rot = ((sum << S[j]) | (sum >>> (32 - S[j]))) >>> 0;
            A = D;
            D = C;
            C = B;
            B = (B + rot) >>> 0;
        }
        a0 = (a0 + A) >>> 0;
        b0 = (b0 + B) >>> 0;
        c0 = (c0 + C) >>> 0;
        d0 = (d0 + D) >>> 0;
    }

    const words = [a0, b0, c0, d0];
    let hex = '';
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        for (let b = 0; b < 4; b++) {
            const v = (w >>> (b * 8)) & 255;
            hex += (v < 16 ? '0' : '') + v.toString(16);
        }
    }
    return hex;
}

function normalizeBase(addr) {
    let val = clean(addr || DEFAULT_BASE);
    if (!/^https?:\/\//i.test(val)) val = DEFAULT_BASE;
    return val.replace(/\/+$/, '') + '/';
}

function api(path) {
    const r = req(base + path, { headers: { 'User-Agent': UA }, timeout: 15000 });
    return parseJson(r && r.content, {});
}

function toBooks(list) {
    const out = [];
    const arr = Array.isArray(list) ? list : [];
    for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        if (!b || !b.id) continue;
        out.push({
            vod_id: String(b.id),
            vod_name: clean(b.bookTitle || ''),
            vod_pic: clean(b.bookImage || ''),
            vod_remarks: clean(b.bookAnchor || ''),
        });
    }
    return out;
}

function fetchCategory(tid, page) {
    const data = api(`appHomeByCategory?categoryId=${encodeURIComponent(tid)}&page=${page}&size=60`);
    return data && data.status === 0 ? toBooks(data.data) : [];
}

function init(ext) {
    if (typeof ext === 'string' && /^https?:\/\//i.test(ext.trim())) {
        base = normalizeBase(ext);
        return;
    }
    base = DEFAULT_BASE;
    for (let i = 0; i < CONFIG_HOSTS.length; i++) {
        try {
            const r = req(`http://${CONFIG_HOSTS[i]}:8090/config/tingchina2025.txt`, {
                headers: { 'User-Agent': UA },
                timeout: 6000,
            });
            const text = clean(r && r.content);
            if (/^https?:\/\//i.test(text)) {
                base = normalizeBase(text);
                return;
            }
        } catch {}
    }
}

function home() {
    return JSON.stringify({
        class: CLASSES,
        list: fetchCategory('6', 1).slice(0, 36),
    });
}

function homeVod() {
    return JSON.stringify({ list: fetchCategory('6', 1).slice(0, 36) });
}

function category(tid, pg) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const list = fetchCategory(String(tid || '6'), page);
    return JSON.stringify({
        page,
        pagecount: list.length >= 40 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

function search(wd) {
    const keyword = clean(wd);
    if (!keyword) return JSON.stringify({ list: [] });
    const data = api(`appSearch?client=babala-android&search=${encodeURIComponent(keyword)}&app_token=abcSEARCH-2025`);
    const list = data && data.status === 0 ? toBooks(data.data && data.data.bookData) : [];
    return JSON.stringify({ list });
}

function detail(id) {
    const bookId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const data = api(`book?bookId=${encodeURIComponent(bookId)}`);
    const book = data && data.status === 0 && data.data && data.data.bookData;
    if (!book) return JSON.stringify({ list: [] });

    const chapters = [];
    const totalCount = Math.max(0, parseInt(book.count, 10) || 0);
    const pages = Math.max(1, Math.min(20, Math.ceil(totalCount / 1000)));
    for (let page = 1; page <= pages; page++) {
        const res = api(`chapter?size=1000&page=${page}&sort=asc&bookId=${encodeURIComponent(bookId)}`);
        if (!res || res.status !== 0) continue;
        const rows = (res.data && res.data.list) || [];
        for (let i = 0; i < rows.length; i++) {
            const c = rows[i];
            if (!c || !c.chapterId) continue;
            const title = clean(c.title || `第${c.position || (chapters.length + 1)}集`).replace(/[#\$]/g, ' ');
            chapters.push(`${title}$${bookId}|${c.chapterId}`);
        }
    }

    return JSON.stringify({
        list: [{
            vod_id: bookId,
            vod_name: clean(book.bookTitle || ''),
            vod_pic: clean(book.bookImage || ''),
            vod_actor: clean(book.bookAnchor || ''),
            vod_remarks: totalCount ? `共${totalCount}集` : clean(book.bookAnchor || ''),
            vod_content: clean(book.bookDesc || '').slice(0, 500),
            vod_play_from: '听世界直连',
            vod_play_url: chapters.join('#'),
        }],
    });
}

function play(flag, id) {
    const parts = String(id || '').split('|');
    if (parts.length < 2) return JSON.stringify({ parse: 0, url: '' });
    const bookId = parts[0];
    const chapterId = parts[1];
    const time = String(Date.now());
    const sign = md5Hex(md5Hex(time + SALT) + SALT);
    const data = api(`AppGetChapterUrl2023?timeStamp=${time}&uid=&chapterId=${encodeURIComponent(chapterId)}&addItParapet=${sign}&bookId=${encodeURIComponent(bookId)}`);
    const url = data && data.status === 0 ? clean(data.src || '') : '';
    return JSON.stringify({
        parse: 0,
        url,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
