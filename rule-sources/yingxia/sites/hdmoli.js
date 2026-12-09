// HDmoli茉莉｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.hdmoli.me（备用 https://www.hdmoli.org）— 无广告高清影视直连解析（SmartPlay AES-128-CBC）+ 全筛 + 弹幕

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, extractPlayerAaaa, parseJson } from './_common.js';

const CANDIDATE_HOSTS = [
    'https://www.hdmoli.me',
    'https://www.hdmoli.org',
];

const SMARTPLAY_API_DEFAULT = 'https://hd.ticktockwow.com/smartplay-cache/api/webvideo_ty.php';
const ARTPLAYER_SALT = 'RY7e48naFXPsLJC';

let activeHost = '';

const YEARS = [
    { n: '全部', v: '' },
    { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' }, { n: '2023', v: '2023' },
    { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' }, { n: '2019', v: '2019' },
    { n: '2018', v: '2018' }, { n: '2017', v: '2017' }, { n: '2016', v: '2016' }, { n: '2015', v: '2015' },
];

const SORT_OPT = {
    key: 'by',
    name: '排序',
    value: [
        { n: '最新', v: 'time' },
        { n: '人气', v: 'hits' },
        { n: '评分', v: 'score' },
    ],
};

const FILTERS = {
    '1': [
        {
            key: 'sub',
            name: '类型',
            value: [
                { n: '全部', v: '1' }, { n: '动作', v: '6' }, { n: '喜剧', v: '7' }, { n: '爱情', v: '8' },
                { n: '科幻', v: '9' }, { n: '恐怖', v: '10' }, { n: '剧情', v: '11' }, { n: '战争', v: '12' },
            ],
        },
        { key: 'year', name: '年份', value: YEARS },
        SORT_OPT,
    ],
    '2': [
        {
            key: 'sub',
            name: '地区',
            value: [
                { n: '全部', v: '2' }, { n: '国产剧', v: '13' }, { n: '港台剧', v: '14' },
                { n: '日韩剧', v: '15' }, { n: '海外剧', v: '16' },
            ],
        },
        { key: 'year', name: '年份', value: YEARS },
        SORT_OPT,
    ],
    '4': [
        {
            key: 'sub',
            name: '地区',
            value: [
                { n: '全部', v: '4' }, { n: '国产动漫', v: '24' }, { n: '日韩动漫', v: '25' },
                { n: '港台动漫', v: '26' }, { n: '欧美动漫', v: '27' },
            ],
        },
        { key: 'year', name: '年份', value: YEARS },
        SORT_OPT,
    ],
};

// -------------------- 纯 JS 密码学原语（兼容 QuickJS 与 Node 18） --------------------

function utf8ToBytes(str) {
    const s = String(str || '');
    const out = [];
    for (let i = 0; i < s.length; i++) {
        let code = s.charCodeAt(i);
        if (code < 0x80) {
            out.push(code);
        } else if (code < 0x800) {
            out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
            const next = s.charCodeAt(++i);
            const cp = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
            out.push(
                0xf0 | (cp >> 18),
                0x80 | ((cp >> 12) & 0x3f),
                0x80 | ((cp >> 6) & 0x3f),
                0x80 | (cp & 0x3f)
            );
        } else {
            out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
    }
    return out;
}

function bytesToUtf8(bytes) {
    let out = '';
    let i = 0;
    while (i < bytes.length) {
        const c = bytes[i++];
        if (c < 0x80) {
            out += String.fromCharCode(c);
        } else if (c >= 0xc0 && c < 0xe0 && i < bytes.length) {
            out += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
        } else if (c >= 0xe0 && c < 0xf0 && i + 1 < bytes.length) {
            const c2 = bytes[i++];
            const c3 = bytes[i++];
            out += String.fromCharCode(((c & 0x0f) << 12) | ((c2 & 0x3f) << 6) | (c3 & 0x3f));
        } else if (c >= 0xf0 && i + 2 < bytes.length) {
            const c2 = bytes[i++];
            const c3 = bytes[i++];
            const c4 = bytes[i++];
            const cp = (((c & 0x07) << 18) | ((c2 & 0x3f) << 12) | ((c3 & 0x3f) << 6) | (c4 & 0x3f)) - 0x10000;
            out += String.fromCharCode(0xd800 | (cp >> 10), 0xdc00 | (cp & 0x3ff));
        }
    }
    return out;
}

function base64ToBytes(b64) {
    const table = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const str = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const out = [];
    for (let i = 0; i < str.length; i += 4) {
        const a = table.indexOf(str[i]);
        const b = table.indexOf(str[i + 1]);
        const c = str[i + 2] === '=' ? -1 : table.indexOf(str[i + 2]);
        const d = str[i + 3] === '=' ? -1 : table.indexOf(str[i + 3]);
        if (a < 0 || b < 0) break;
        out.push((a << 2) | (b >> 4));
        if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
        if (d >= 0) out.push(((c & 3) << 6) | d);
    }
    return out;
}

const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K = [];
for (let i = 0; i < 64; i++) {
    MD5_K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);
}

function md5Hex(input) {
    const msg = utf8ToBytes(input);
    const bitLen = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    const lo = bitLen >>> 0;
    const hi = Math.floor(bitLen / 0x100000000) >>> 0;
    msg.push(
        lo & 0xff, (lo >>> 8) & 0xff, (lo >>> 16) & 0xff, (lo >>> 24) & 0xff,
        hi & 0xff, (hi >>> 8) & 0xff, (hi >>> 16) & 0xff, (hi >>> 24) & 0xff
    );

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    const m = new Array(16);

    for (let off = 0; off < msg.length; off += 64) {
        for (let j = 0; j < 16; j++) {
            const p = off + j * 4;
            m[j] = (msg[p] | (msg[p + 1] << 8) | (msg[p + 2] << 16) | (msg[p + 3] << 24)) >>> 0;
        }
        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;
        for (let i = 0; i < 64; i++) {
            let f;
            let g;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) % 16;
            } else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) % 16;
            } else {
                f = c ^ (b | ~d);
                g = (7 * i) % 16;
            }
            const sum = (a + f + MD5_K[i] + m[g]) >>> 0;
            const s = MD5_S[i];
            const rot = ((sum << s) | (sum >>> (32 - s))) >>> 0;
            a = d;
            d = c;
            c = b;
            b = (b + rot) >>> 0;
        }
        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }

    const words = [a0, b0, c0, d0];
    let hex = '';
    for (let i = 0; i < 4; i++) {
        const w = words[i];
        for (let j = 0; j < 4; j++) {
            const byte = (w >>> (j * 8)) & 0xff;
            hex += (byte < 16 ? '0' : '') + byte.toString(16);
        }
    }
    return hex;
}

const AES_SBOX = [
    0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
    0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
    0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
    0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
    0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
    0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
    0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
    0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
    0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
    0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
    0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
    0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
    0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
    0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
    0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
    0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
];
const AES_INV_SBOX = new Array(256);
for (let i = 0; i < 256; i++) AES_INV_SBOX[AES_SBOX[i]] = i;
const AES_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

function gfMul(a, b) {
    let p = 0;
    let x = a;
    let y = b;
    for (let i = 0; i < 8; i++) {
        if (y & 1) p ^= x;
        const hi = x & 0x80;
        x = (x << 1) & 0xff;
        if (hi) x ^= 0x1b;
        y >>>= 1;
    }
    return p;
}

function aes128ExpandKey(keyBytes) {
    const rk = keyBytes.slice(0, 16);
    for (let i = 4; i < 44; i++) {
        let t0 = rk[(i - 1) * 4];
        let t1 = rk[(i - 1) * 4 + 1];
        let t2 = rk[(i - 1) * 4 + 2];
        let t3 = rk[(i - 1) * 4 + 3];
        if (i % 4 === 0) {
            const tmp = t0;
            t0 = AES_SBOX[t1] ^ AES_RCON[i / 4 - 1];
            t1 = AES_SBOX[t2];
            t2 = AES_SBOX[t3];
            t3 = AES_SBOX[tmp];
        }
        rk.push(
            rk[(i - 4) * 4] ^ t0,
            rk[(i - 4) * 4 + 1] ^ t1,
            rk[(i - 4) * 4 + 2] ^ t2,
            rk[(i - 4) * 4 + 3] ^ t3
        );
    }
    return rk;
}

function aes128DecryptBlock(block, rk) {
    const s = block.slice(0, 16);
    for (let i = 0; i < 16; i++) s[i] ^= rk[160 + i];

    for (let round = 9; round >= 0; round--) {
        // InvShiftRows
        let t = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = t;
        t = s[2]; s[2] = s[10]; s[10] = t;
        t = s[6]; s[6] = s[14]; s[14] = t;
        t = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = t;
        // InvSubBytes + AddRoundKey
        const base = round * 16;
        for (let i = 0; i < 16; i++) s[i] = AES_INV_SBOX[s[i]] ^ rk[base + i];
        // InvMixColumns (except after round 0)
        if (round > 0) {
            for (let c = 0; c < 4; c++) {
                const idx = c * 4;
                const a0 = s[idx];
                const a1 = s[idx + 1];
                const a2 = s[idx + 2];
                const a3 = s[idx + 3];
                s[idx] = gfMul(a0, 14) ^ gfMul(a1, 11) ^ gfMul(a2, 13) ^ gfMul(a3, 9);
                s[idx + 1] = gfMul(a0, 9) ^ gfMul(a1, 14) ^ gfMul(a2, 11) ^ gfMul(a3, 13);
                s[idx + 2] = gfMul(a0, 13) ^ gfMul(a1, 9) ^ gfMul(a2, 14) ^ gfMul(a3, 11);
                s[idx + 3] = gfMul(a0, 11) ^ gfMul(a1, 13) ^ gfMul(a2, 9) ^ gfMul(a3, 14);
            }
        }
    }
    return s;
}

function aes128CbcDecrypt(cipherB64, keyStr, ivStr) {
    const cipher = base64ToBytes(cipherB64);
    if (!cipher.length || cipher.length % 16 !== 0) return '';
    const keyBytes = utf8ToBytes(keyStr);
    const ivBytes = utf8ToBytes(ivStr);
    if (keyBytes.length < 16 || ivBytes.length < 16) return '';

    const rk = aes128ExpandKey(keyBytes);
    const out = [];
    let prev = ivBytes.slice(0, 16);
    for (let off = 0; off < cipher.length; off += 16) {
        const blk = cipher.slice(off, off + 16);
        const dec = aes128DecryptBlock(blk, rk);
        for (let i = 0; i < 16; i++) out.push(dec[i] ^ prev[i]);
        prev = blk;
    }

    const pad = out[out.length - 1];
    if (pad < 1 || pad > 16 || pad > out.length) return '';
    for (let i = out.length - pad; i < out.length; i++) {
        if (out[i] !== pad) return '';
    }
    return bytesToUtf8(out.slice(0, out.length - pad));
}

function decryptMoliUrl(rawOrCipher, timestamp) {
    const text = String(rawOrCipher || '').trim();
    if (!text) return '';
    if (/^https?:\/\//i.test(text)) return text;
    if (!timestamp) return '';
    const hash = md5Hex(`${timestamp}${ARTPLAYER_SALT}`);
    const iv = hash.slice(0, 16);
    const key = hash.slice(16, 32);
    const plain = aes128CbcDecrypt(text, key, iv).trim();
    return /^https?:\/\//i.test(plain) ? plain : '';
}

// -------------------- 站点请求与页面解析 --------------------

function resolveHost(forceRefresh) {
    if (!forceRefresh && activeHost) return activeHost;
    if (!forceRefresh) {
        const saved = String(local.get('hdmoli', 'host') || '').replace(/\/+$/, '');
        if (saved && /^https?:\/\//i.test(saved)) {
            activeHost = saved;
            return activeHost;
        }
    }
    for (let i = 0; i < CANDIDATE_HOSTS.length; i++) {
        const cand = CANDIDATE_HOSTS[i];
        try {
            const r = req(`${cand}/`, { headers: { 'User-Agent': UA }, timeout: 8000 });
            if (r && r.code >= 200 && r.code < 400 && String(r.content || '').includes('HDmoli')) {
                activeHost = cand;
                local.set('hdmoli', 'host', cand);
                return activeHost;
            }
        } catch {}
    }
    activeHost = CANDIDATE_HOSTS[0];
    return activeHost;
}

function fetchHtml(path, referer) {
    const host = resolveHost(false);
    const url = /^https?:\/\//i.test(path) ? path : `${host}${path.startsWith('/') ? path : '/' + path}`;
    let r = req(url, { headers: { 'User-Agent': UA, Referer: referer || `${host}/` }, timeout: 15000 });
    if (!r || r.code < 200 || r.code >= 400 || !r.content) {
        const retryHost = resolveHost(true);
        if (retryHost !== host) {
            const retryUrl = /^https?:\/\//i.test(path)
                ? path.replace(host, retryHost)
                : `${retryHost}${path.startsWith('/') ? path : '/' + path}`;
            r = req(retryUrl, { headers: { 'User-Agent': UA, Referer: referer || `${retryHost}/` }, timeout: 15000 });
        }
    }
    return (r && r.content) || '';
}

function abs(u, base) {
    return absUrl(u, base || resolveHost(false));
}

function parseVodId(href) {
    const m = String(href || '').match(/\/movie\/index(\d+)\.html/i);
    return m ? m[1] : '';
}

function parseCards(html) {
    const list = [];
    const seen = {};
    const boxes = pdfa(html, '.myui-vodlist__box');
    for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        const href = pdfh(box, 'a.myui-vodlist__thumb&&href') || pdfh(box, 'h4 a&&href');
        const vodId = parseVodId(href);
        if (!vodId || seen[vodId]) continue;
        seen[vodId] = true;
        const name = clean(pdfh(box, 'a.myui-vodlist__thumb&&title') || pdfh(box, 'h4 a&&title') || pdfh(box, 'h4 a&&Text'));
        if (!name) continue;
        const pic = abs(pdfh(box, 'a.myui-vodlist__thumb&&data-original') || pdfh(box, 'img&&data-original') || pdfh(box, 'img&&src'));
        const remarks = clean(pdfh(box, '.pic-text&&Text'));
        list.push({ vod_id: vodId, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list;
}

function parseSearchCards(html) {
    const list = [];
    const seen = {};
    const items = pdfa(html, '.myui-vodlist__media li');
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const href = pdfh(item, 'a.myui-vodlist__thumb&&href') || pdfh(item, 'h4 a&&href');
        const vodId = parseVodId(href);
        if (!vodId || seen[vodId]) continue;
        seen[vodId] = true;
        const name = clean(pdfh(item, 'h4 a&&Text') || pdfh(item, 'a.myui-vodlist__thumb&&title'));
        if (!name) continue;
        const pic = abs(pdfh(item, 'a.myui-vodlist__thumb&&data-original') || pdfh(item, 'img&&data-original') || pdfh(item, 'img&&src'));
        const remarks = clean(pdfh(item, '.pic-text&&Text'));
        list.push({ vod_id: vodId, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list.length ? list : parseCards(html);
}

function init(ext) {
    if (typeof ext === 'string' && /^https?:\/\//i.test(ext.trim())) {
        activeHost = ext.trim().replace(/\/+$/, '');
    }
}

function home(filter) {
    const classes = [
        { type_id: '1', type_name: '电影' },
        { type_id: '2', type_name: '剧集' },
        { type_id: '4', type_name: '动画' },
    ];
    const list = parseCards(fetchHtml('/')).slice(0, 36);
    return JSON.stringify({ class: classes, filters: filter ? FILTERS : {}, list });
}

function homeVod() {
    const list = parseCards(fetchHtml('/')).slice(0, 36);
    return JSON.stringify({ list });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const id = String(ex.sub || tid || '1');
    const by = ex.by ? encodeURIComponent(ex.by) : '';
    const year = ex.year ? encodeURIComponent(ex.year) : '';
    const hasFilter = Boolean(ex.sub || by || year);

    let path;
    if (hasFilter) {
        // 仅使用纯数字子分类 + ASCII 排序/年份，避免 Cloudflare 对路径中文编码返回 403
        const seg = [id, '', by, '', '', '', '', '', page > 1 ? String(page) : '', '', '', year];
        path = `/show/${seg.join('-')}.html`;
    } else {
        path = page <= 1 ? `/mlist/index${id}.html` : `/mlist/index${id}-${page}.html`;
    }
    const list = parseCards(fetchHtml(path));
    return JSON.stringify({
        page,
        pagecount: list.length >= 20 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: 20, total: 0, list: [] });
    const path = page <= 1
        ? `/search/-------------.html?wd=${encodeURIComponent(keyword)}`
        : `/search/${encodeURIComponent(keyword)}----------${page}---.html`;
    const list = parseSearchCards(fetchHtml(path));
    return JSON.stringify({
        page,
        pagecount: list.length >= 10 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const host = resolveHost(false);
    const path = /^\d+$/.test(vodId) ? `/movie/index${vodId}.html` : vodId;
    const html = fetchHtml(path);

    const h1 = clean(pdfh(html, 'h1&&Text'));
    const remarks = clean(pdfh(html, 'h1 font&&Text'));
    const title = remarks && h1.endsWith(remarks) ? clean(h1.slice(0, -remarks.length)) : h1;
    const pic = abs(pdfh(html, '.myui-content__thumb a&&data-original') || pdfh(html, '.myui-content__thumb img&&data-original') || pdfh(html, '.myui-content__thumb img&&src'));
    const content = clean(pdfh(html, '.myui-content__detail .desc&&Text') || pdfh(html, '.sketch&&Text')).slice(0, 500);
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/);
    const year = ym ? ym[1] : '';

    const tabEls = pdfa(html, 'ul.nav-tabs li a');
    const tabMap = {};
    for (let i = 0; i < tabEls.length; i++) {
        const href = String(pdfh(tabEls[i], 'a&&href') || '').replace(/^#/, '');
        const label = clean(pdfh(tabEls[i], 'a&&Text'));
        if (href && label) tabMap[href] = label;
    }

    const panes = pdfa(html, '.tab-pane');
    const primaryRoads = [];
    const secondaryRoads = [];
    const fallbackRoads = [];
    for (let i = 0; i < panes.length; i++) {
        const pane = panes[i];
        const idM = pane.match(/id="(playlist\d+)"/i);
        const pid = idM ? idM[1] : `playlist${i}`;
        const label = tabMap[pid] || `线路${i + 1}`;
        const links = pdfa(pane, 'a');
        const eps = [];
        for (let j = 0; j < links.length; j++) {
            const epName = clean(pdfh(links[j], 'a&&Text'));
            const epHref = pdfh(links[j], 'a&&href');
            if (epName && epHref && epHref.includes('/play/')) {
                eps.push(`${epName}$${abs(epHref, `${host}/`)}`);
            }
        }
        if (!eps.length) continue;
        const isPan = /夸克|百度|网盘|云盘|阿里|迅雷|115|UC/i.test(label);
        if (isPan) {
            fallbackRoads.push({ name: label, eps: eps.join('#') });
        } else if (/^线路8$/i.test(label)) {
            // 线路8（lbyy）常返回维护提示视频，排在主线路之后
            secondaryRoads.push({ name: label, eps: eps.join('#') });
        } else {
            primaryRoads.push({ name: label, eps: eps.join('#') });
        }
    }

    const directRoads = primaryRoads.concat(secondaryRoads);
    const chosen = directRoads.length ? directRoads : fallbackRoads;
    return JSON.stringify({
        list: [{
            vod_id: vodId,
            vod_name: title || h1,
            vod_pic: pic,
            vod_year: year,
            vod_remarks: remarks,
            vod_content: content,
            vod_play_from: chosen.map((r) => r.name).join('$$$'),
            vod_play_url: chosen.map((r) => dmRoad(r.eps, title || h1, year)).join('$$$'),
        }],
    });
}

function resolveArtplayerDirect(host, playUrl, rawUrl) {
    const artUrl = `${host}/static/player/artplayer/?url=${encodeURIComponent(rawUrl)}`;
    const artRes = req(artUrl, {
        headers: { 'User-Agent': UA, Referer: playUrl },
        timeout: 15000,
    });
    const artHtml = (artRes && artRes.content) || '';
    if (!artHtml) return '';

    const isSmart = /const\s+isSmartPlay\s*=\s*true\b/.test(artHtml);
    const playPageUrlMatch = artHtml.match(/const\s+playPageUrl\s*=\s*"([^"]*)"/);
    const seedMatch = artHtml.match(/const\s+secretKeySeed\s*=\s*"([^"]*)"/);
    const tsMatch = artHtml.match(/const\s+timestamp\s*=\s*"([^"]*)"/);
    const qualsMatch = artHtml.match(/const\s+qualities\s*=\s*(\[[^\n]*\]);/);

    const playPageUrl = playPageUrlMatch ? playPageUrlMatch[1].replace(/\\\//g, '/') : '';
    const seed = seedMatch ? seedMatch[1].replace(/\\\//g, '/') : '';
    const ts = tsMatch ? tsMatch[1] : '';

    if (isSmart && playPageUrl) {
        const t = Math.floor(Date.now() / 1000);
        const signature = md5Hex(String(t));
        const apiRes = req(SMARTPLAY_API_DEFAULT, {
            method: 'POST',
            headers: {
                'User-Agent': UA,
                'Content-Type': 'application/json',
                Origin: host,
            },
            body: JSON.stringify({ vkey: playPageUrl, code: seed, t, signature }),
            timeout: 15000,
        });
        const data = parseJson(apiRes && apiRes.content, null);
        if (data && data.url) {
            const decrypted = decryptMoliUrl(data.url, ts);
            if (decrypted) return decrypted;
        }
    }

    if (qualsMatch) {
        const quals = parseJson(qualsMatch[1], []);
        if (Array.isArray(quals)) {
            for (let i = 0; i < quals.length; i++) {
                const candidate = quals[i] && quals[i].url;
                if (!candidate) continue;
                const decrypted = decryptMoliUrl(candidate, ts);
                if (decrypted) return decrypted;
            }
        }
    }

    return '';
}

function play(flag, id) {
    const dm = dmOf(id);
    const host = resolveHost(false);
    const playUrl = abs(dm.id, `${host}/`);
    const html = fetchHtml(playUrl, `${host}/`);
    const pa = extractPlayerAaaa(html);

    if (pa && pa.url) {
        let raw = String(pa.url || '').trim();
        try { raw = decodeURIComponent(raw); } catch {}
        const from = String(pa.from || '').trim().toLowerCase();

        // 1. 已经是直连流地址
        if (/^https?:\/\//i.test(raw) && /\.(m3u8|mp4)(\?|$)/i.test(raw)) {
            return JSON.stringify({
                parse: 0,
                url: raw,
                danmaku: dm.danmaku,
                header: { 'User-Agent': UA },
            });
        }

        // 2. 网盘线路不返回 parse:1，直接提示切线
        if (/^(quark|ucpan|baidu|ali|xunlei|115)$/.test(from) || /^https?:\/\/(?:pan\.(?:quark|baidu)|drive\.uc)/i.test(raw)) {
            return JSON.stringify({
                parse: 0,
                url: '',
                danmaku: dm.danmaku,
                msg: '当前为网盘分享线路，请切换至其他在线直连线路播放',
            });
        }

        // 3. 通过 artplayer + SmartPlay 接口解密获取真实直连流（MP4 / M3U8）
        if (raw) {
            const directUrl = resolveArtplayerDirect(host, playUrl, raw);
            if (directUrl) {
                return JSON.stringify({
                    parse: 0,
                    url: directUrl,
                    danmaku: dm.danmaku,
                    header: { 'User-Agent': UA },
                });
            }
        }
    }

    return JSON.stringify({
        parse: 0,
        url: '',
        danmaku: dm.danmaku,
        msg: 'HDmoli 当前线路未获取到直连流地址，请切换其他线路重试',
    });
}

export default { init, home, homeVod, category, detail, search, play };
