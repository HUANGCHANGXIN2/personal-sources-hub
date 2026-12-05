// 喜马拉雅｜听书 — 映匣独立 JS 有声源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 直连喜马拉雅官方免费专辑检索、章节列表与 Web 音频接口（纯 JS AES-128-ECB 解密，零外部依赖）；映匣自动使用音频播放器播放

import { clean, parseJson } from './_common.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const SEARCH_API = 'https://searchwsa.ximalaya.com/front/v1';
const TRACK_API = 'http://mobile.ximalaya.com/mobile/others/ca/album/track';
const PLAY_API = 'https://www.ximalaya.com/mobile-playpage/track/v3/baseInfo';
const PAGE_SIZE = 24;

// 喜马拉雅 Web 播放器音频地址 AES-128-ECB 密钥
const XM_KEY = [
    0xaa, 0xad, 0x3e, 0x4f, 0xd5, 0x40, 0xb0, 0xf7,
    0x9d, 0xca, 0x95, 0x60, 0x6e, 0x72, 0xbf, 0x93,
];

const CLASSES = [
    { type_id: 'hot', type_name: '有声书', kw: '有声小说', cat: '3' },
    { type_id: 'xuanhuan', type_name: '玄幻修仙', kw: '玄幻', cat: '3' },
    { type_id: 'dushi', type_name: '都市爽文', kw: '都市', cat: '3' },
    { type_id: 'xuanyi', type_name: '悬疑推理', kw: '悬疑', cat: '3' },
    { type_id: 'yanqing', type_name: '言情穿越', kw: '言情', cat: '3' },
    { type_id: 'wuxia', type_name: '武侠仙侠', kw: '武侠', cat: '3' },
    { type_id: 'kehuan', type_name: '科幻末世', kw: '科幻', cat: '3' },
    { type_id: 'lishi', type_name: '历史军事', kw: '历史', cat: '' },
    { type_id: 'pingshu', type_name: '相声评书', kw: '评书', cat: '12' },
    { type_id: 'guangboju', type_name: '广播剧', kw: '广播剧', cat: '' },
];

const SORT_OPT = {
    key: 'sort',
    name: '排序',
    value: [
        { n: '最热播放', v: 'play' },
        { n: '最新发布', v: 'recent' },
        { n: '综合推荐', v: 'relation' },
    ],
};

const HOT_GENRE_OPT = {
    key: 'genre',
    name: '题材',
    value: [
        { n: '全部', v: '' },
        { n: '玄幻', v: '玄幻' }, { n: '修仙', v: '修仙' }, { n: '都市', v: '都市' },
        { n: '悬疑', v: '悬疑' }, { n: '灵异', v: '灵异' }, { n: '言情', v: '言情' },
        { n: '穿越', v: '穿越' }, { n: '武侠', v: '武侠' }, { n: '科幻', v: '科幻' },
        { n: '历史', v: '历史' }, { n: '官场', v: '官场' }, { n: '相声', v: '相声' },
        { n: '评书', v: '评书' },
    ],
};

const FILTERS = {};
for (let i = 0; i < CLASSES.length; i++) {
    const c = CLASSES[i];
    FILTERS[c.type_id] = c.type_id === 'hot' ? [HOT_GENRE_OPT, SORT_OPT] : [SORT_OPT];
}

// --- 纯 JS Base64URL 解码 + AES-128-ECB 解密（零外部依赖，全端通用）---

const B64_LOOKUP = {};
const B64_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
for (let i = 0; i < B64_ALPHA.length; i++) B64_LOOKUP[B64_ALPHA[i]] = i;

function base64UrlToBytes(input) {
    let s = String(input || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    while (s.length % 4) s += '=';
    const out = [];
    for (let i = 0; i < s.length; i += 4) {
        const c0 = B64_LOOKUP[s[i]];
        const c1 = B64_LOOKUP[s[i + 1]];
        const c2 = s[i + 2] === '=' ? -1 : B64_LOOKUP[s[i + 2]];
        const c3 = s[i + 3] === '=' ? -1 : B64_LOOKUP[s[i + 3]];
        if (c0 === undefined || c1 === undefined) return null;
        out.push((c0 << 2) | (c1 >> 4));
        if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
        if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
    }
    return out;
}

const SBOX = [
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16,
];

const INV_SBOX = new Array(256);
for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i;

const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

function gmul(a, b) {
    let p = 0;
    for (let i = 0; i < 8; i++) {
        if (b & 1) p ^= a;
        const hi = a & 0x80;
        a = (a << 1) & 0xff;
        if (hi) a ^= 0x1b;
        b >>= 1;
    }
    return p;
}

function expandKey128(key) {
    const w = key.slice(0, 16);
    for (let i = 16; i < 176; i += 4) {
        let t0 = w[i - 4], t1 = w[i - 3], t2 = w[i - 2], t3 = w[i - 1];
        if (i % 16 === 0) {
            const tmp = t0;
            t0 = SBOX[t1] ^ RCON[(i / 16) - 1];
            t1 = SBOX[t2];
            t2 = SBOX[t3];
            t3 = SBOX[tmp];
        }
        w[i] = w[i - 16] ^ t0;
        w[i + 1] = w[i - 15] ^ t1;
        w[i + 2] = w[i - 14] ^ t2;
        w[i + 3] = w[i - 13] ^ t3;
    }
    return w;
}

const EXPANDED_KEY = expandKey128(XM_KEY);

function decryptBlock128(block, rk) {
    const s = block.slice(0, 16);
    const addRK = (round) => {
        const off = round * 16;
        for (let i = 0; i < 16; i++) s[i] ^= rk[off + i];
    };
    const invShiftRows = () => {
        let t;
        t = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = t;
        t = s[2]; s[2] = s[10]; s[10] = t; t = s[6]; s[6] = s[14]; s[14] = t;
        t = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = t;
    };
    const invSubBytes = () => {
        for (let i = 0; i < 16; i++) s[i] = INV_SBOX[s[i]];
    };
    const invMixColumns = () => {
        for (let c = 0; c < 4; c++) {
            const i = c * 4;
            const a0 = s[i], a1 = s[i + 1], a2 = s[i + 2], a3 = s[i + 3];
            s[i] = gmul(a0, 14) ^ gmul(a1, 11) ^ gmul(a2, 13) ^ gmul(a3, 9);
            s[i + 1] = gmul(a0, 9) ^ gmul(a1, 14) ^ gmul(a2, 11) ^ gmul(a3, 13);
            s[i + 2] = gmul(a0, 13) ^ gmul(a1, 9) ^ gmul(a2, 14) ^ gmul(a3, 11);
            s[i + 3] = gmul(a0, 11) ^ gmul(a1, 13) ^ gmul(a2, 9) ^ gmul(a3, 14);
        }
    };

    addRK(10);
    for (let r = 9; r >= 1; r--) {
        invShiftRows();
        invSubBytes();
        addRK(r);
        invMixColumns();
    }
    invShiftRows();
    invSubBytes();
    addRK(0);
    return s;
}

function bytesToUtf8(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) {
        s += '%' + (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    try {
        return decodeURIComponent(s);
    } catch {
        let out = '';
        for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
        return out;
    }
}

function decryptXmUrl(cipherText) {
    const bytes = base64UrlToBytes(cipherText);
    if (!bytes || bytes.length === 0 || bytes.length % 16 !== 0) return '';
    const plain = [];
    for (let i = 0; i < bytes.length; i += 16) {
        const dec = decryptBlock128(bytes.slice(i, i + 16), EXPANDED_KEY);
        for (let j = 0; j < 16; j++) plain.push(dec[j]);
    }
    const pad = plain[plain.length - 1];
    if (pad < 1 || pad > 16) return '';
    for (let i = plain.length - pad; i < plain.length; i++) {
        if (plain[i] !== pad) return '';
    }
    const url = bytesToUtf8(plain.slice(0, plain.length - pad)).trim();
    return /^https?:\/\//i.test(url) ? url : '';
}

function getJson(url, referer) {
    const headers = { 'User-Agent': UA };
    if (referer) headers.Referer = referer;
    const r = req(url, { headers, timeout: 15000 });
    return parseJson(r && r.content, null);
}

function fixCover(raw) {
    const u = clean(raw);
    if (!u) return '';
    if (u.startsWith('//')) return 'https:' + u;
    if (u.startsWith('http://')) return 'https://' + u.slice(7);
    if (u.startsWith('https://')) return u;
    return `https://imagev2.xmcdn.com/${u.replace(/^\/+/, '')}`;
}

function toVod(doc) {
    const tracks = parseInt(doc.tracks, 10) || 0;
    const finished = Number(doc.is_finished) === 2 ? '完本' : '';
    const remarks = [tracks ? `${tracks}集` : '', finished].filter(Boolean).join(' · ');
    return {
        vod_id: String(doc.id || ''),
        vod_name: clean(doc.title || ''),
        vod_pic: fixCover(doc.cover_path || ''),
        vod_remarks: remarks || clean(doc.nickname || ''),
    };
}

function queryAlbums(kw, page, sort, catId) {
    const params = [
        `kw=${encodeURIComponent(kw)}`,
        'core=album',
        `page=${page}`,
        `rows=${PAGE_SIZE}`,
        'device=iPhone',
        'is_paid=false',
        `condition=${encodeURIComponent(sort || 'play')}`,
    ];
    if (catId) params.push(`category_id=${encodeURIComponent(catId)}`);
    const data = getJson(`${SEARCH_API}?${params.join('&')}`);
    const resp = (data && data.response) || {};
    const docs = Array.isArray(resp.docs) ? resp.docs : [];
    const freeDocs = docs.filter((d) => d && d.id && !d.is_paid);
    const total = parseInt(resp.numFound, 10) || freeDocs.length;
    return {
        page,
        pagecount: Math.max(page, Math.min(100, Math.ceil(total / PAGE_SIZE))),
        limit: PAGE_SIZE,
        total,
        list: freeDocs.map(toVod),
    };
}

function classOf(tid) {
    for (let i = 0; i < CLASSES.length; i++) {
        if (CLASSES[i].type_id === tid) return CLASSES[i];
    }
    return CLASSES[0];
}

function init() {}

function home(filter) {
    const cls = CLASSES.map((c) => ({ type_id: c.type_id, type_name: c.type_name }));
    const res = queryAlbums('有声小说', 1, 'play', '3');
    return JSON.stringify({
        class: cls,
        filters: filter ? FILTERS : {},
        list: res.list,
    });
}

function homeVod() {
    return JSON.stringify({ list: queryAlbums('有声小说', 1, 'play', '3').list });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const c = classOf(tid);
    const kw = ex.genre ? String(ex.genre) : c.kw;
    const cat = ex.genre && (ex.genre === '相声' || ex.genre === '评书') ? '12' : c.cat;
    const sort = ex.sort ? String(ex.sort) : 'play';
    return JSON.stringify(queryAlbums(kw, page, sort, cat));
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: PAGE_SIZE, total: 0, list: [] });
    return JSON.stringify(queryAlbums(keyword, page, 'relation', ''));
}

function detail(id) {
    const albumId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    if (!/^\d+$/.test(albumId)) return JSON.stringify({ list: [] });

    const first = getJson(`${TRACK_API}/${albumId}/true/1/200`);
    const album = (first && first.album) || {};
    const tracksMeta = (first && first.tracks) || {};
    const maxPage = Math.max(1, Math.min(8, parseInt(tracksMeta.maxPageId, 10) || 1));

    const eps = [];
    const appendRows = (rows) => {
        if (!Array.isArray(rows)) return;
        for (let i = 0; i < rows.length; i++) {
            const t = rows[i];
            if (!t || !t.trackId) continue;
            if (t.isPaid && !t.isFree) continue;
            const title = clean(t.title || `第${eps.length + 1}集`).replace(/[#\$]/g, ' ');
            eps.push(`${title}$${t.trackId}`);
        }
    };

    appendRows(tracksMeta.list);
    for (let p = 2; p <= maxPage; p++) {
        const next = getJson(`${TRACK_API}/${albumId}/true/${p}/200`);
        appendRows(next && next.tracks && next.tracks.list);
    }

    const totalTracks = parseInt(tracksMeta.totalCount || album.tracks, 10) || eps.length;
    return JSON.stringify({
        list: [{
            vod_id: albumId,
            vod_name: clean(album.title || ''),
            vod_pic: fixCover(album.coverLarge || album.coverMiddle || album.coverOrigin || ''),
            vod_actor: clean(album.nickname || ''),
            vod_remarks: totalTracks ? `共${totalTracks}集` : '',
            vod_content: clean(album.intro || album.shortIntro || '').slice(0, 500),
            vod_play_from: '喜马拉雅官方直连',
            vod_play_url: eps.join('#'),
        }],
    });
}

function play(flag, id) {
    const trackId = clean(id);
    if (!/^\d+$/.test(trackId)) return JSON.stringify({ parse: 0, url: '' });

    const stamp = Date.now();
    const data = getJson(
        `${PLAY_API}/${stamp}?device=web&trackId=${trackId}&trackQualityLevel=1`,
        `https://www.ximalaya.com/sound/${trackId}`
    );
    const info = (data && data.trackInfo) || {};
    const list = Array.isArray(info.playUrlList) ? info.playUrlList.slice() : [];
    list.sort((a, b) => (Number(b.qualityLevel) || 0) - (Number(a.qualityLevel) || 0));

    let audioUrl = '';
    if (info.isAuthorized !== false) {
        for (let i = 0; i < list.length; i++) {
            const dec = decryptXmUrl(list[i] && list[i].url);
            if (dec) {
                audioUrl = dec;
                break;
            }
        }
    }

    return JSON.stringify({
        parse: 0,
        url: audioUrl,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
