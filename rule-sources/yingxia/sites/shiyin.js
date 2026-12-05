// 拾音听书｜听书 — 映匣独立 JS 有声源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://m.i275.com（275 拾音盘）— 聚合全网热门多人有声剧/广播剧（含《青山》头陀渊、《剑来》声娱/大斌、《诡秘之主》等完整全本），直出 M4A 音轨

import { DESKTOP_UA as UA, absUrl, clean, parseJson } from './_common.js';

const HOST = 'https://m.i275.com';
const TRACK_PAGE_SIZE = 300;
const MAX_TRACK_PAGES = 20; // 最多加载 6,000 集，覆盖《剑来》等超长篇完整全本

const CLASSES = [
    { type_id: 'hot', type_name: '热门榜' },
    { type_id: '玄幻', type_name: '玄幻修仙' },
    { type_id: '都市', type_name: '都市权谋' },
    { type_id: '悬疑', type_name: '悬疑灵异' },
    { type_id: '武侠', type_name: '武侠仙侠' },
    { type_id: '历史', type_name: '历史架空' },
    { type_id: '科幻', type_name: '科幻末世' },
    { type_id: '言情', type_name: '言情穿越' },
    { type_id: '评书', type_name: '评书相声' },
    { type_id: '广播剧', type_name: '广播剧' },
];

let cachedUid = 0;

function apiReq(path, method, body, timeout) {
    const headers = {
        'User-Agent': UA,
        Referer: `${HOST}/`,
        Origin: HOST,
        'Content-Type': 'application/json',
    };
    const opts = { method: method || 'GET', headers, timeout: timeout || 20000 };
    if (body !== undefined && body !== null) {
        opts.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const r = req(`${HOST}${path}`, opts);
    return {
        code: r ? r.code : 0,
        json: parseJson(r && r.content, null),
    };
}

function getDeviceId() {
    let did = '';
    try { did = clean(local.get('shiyin', 'device_id')); } catch {}
    if (!did) {
        did = 'yx_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e8).toString(36);
        try { local.set('shiyin', 'device_id', did); } catch {}
    }
    return did;
}

function ensureUid() {
    if (cachedUid > 0) return cachedUid;
    try {
        const saved = parseInt(local.get('shiyin', 'uid'), 10);
        if (saved > 0) {
            cachedUid = saved;
            return cachedUid;
        }
    } catch {}
    const res = apiReq('/api/auth/device-login', 'POST', {
        device_id: getDeviceId(),
        platform: 'h5',
    }, 15000);
    const uid = parseInt(res.json && res.json.data && res.json.data.user_id, 10) || 0;
    if (uid > 0) {
        cachedUid = uid;
        try { local.set('shiyin', 'uid', String(uid)); } catch {}
    }
    return cachedUid;
}

function coverOf(raw) {
    const u = clean(raw);
    if (!u) return '';
    return absUrl(u, HOST);
}

function packVodId(item) {
    const localAid = parseInt(item.album_id, 10) || 0;
    const bookId = clean(item.book_id || item.id || '');
    const title = clean(item.title || '').slice(0, 60);
    const author = clean(item.author || '').slice(0, 30);
    const teller = clean(item.teller || item.announcer || '').slice(0, 30);
    const cover = coverOf(item.cover_url || item.cover || '');
    const meta = [
        encodeURIComponent(title),
        encodeURIComponent(author),
        encodeURIComponent(teller),
        encodeURIComponent(cover),
    ].join('|');
    if (localAid > 0) return `L:${localAid}@@${meta}`;
    return `B:${bookId}@@${meta}`;
}

function unpackVodId(raw) {
    const s = String(raw || '');
    const sep = s.indexOf('@@');
    const head = sep >= 0 ? s.slice(0, sep) : s;
    const parts = sep >= 0 ? s.slice(sep + 2).split('|') : [];
    const dec = (x) => {
        try { return decodeURIComponent(x || ''); } catch { return x || ''; }
    };
    return {
        kind: head.startsWith('L:') ? 'L' : 'B',
        id: head.replace(/^[LB]:/, ''),
        title: dec(parts[0]),
        author: dec(parts[1]),
        teller: dec(parts[2]),
        cover: dec(parts[3]),
    };
}

function toVod(item) {
    const count = parseInt(item.count || item.track_count || item.episodes, 10) || 0;
    const teller = clean(item.teller || item.announcer || '');
    const author = clean(item.author || '');
    const remarks = [
        count ? `${count}集` : '',
        teller || author,
    ].filter(Boolean).join(' · ');
    return {
        vod_id: packVodId(item),
        vod_name: clean(item.title || ''),
        vod_pic: coverOf(item.cover_url || item.cover || ''),
        vod_remarks: remarks,
    };
}

function rankSearchItems(items, keyword) {
    const kw = clean(keyword).toLowerCase();
    const score = (it) => {
        const title = clean(it.title || '').toLowerCase();
        const author = clean(it.author || '').toLowerCase();
        const count = parseInt(it.count || it.track_count || it.episodes, 10) || 0;
        const extracted = it.extracted || (parseInt(it.album_id, 10) > 0) ? 1 : 0;
        let pts = 0;
        if (title === kw) pts += 1000;
        else if (title.startsWith(kw)) pts += 600;
        else if (title.includes(kw)) pts += 300;
        if (author && author.includes(kw)) pts += 200;
        if (extracted) pts += 120;
        if (count > 0) pts += Math.min(200, Math.floor(Math.log(count + 1) * 30));
        return pts;
    };
    const filtered = items.filter((it) => it && clean(it.title));
    const nonZero = filtered.filter((it) => (parseInt(it.count || it.track_count || it.episodes, 10) || 0) > 0 || it.extracted || !it.id);
    const pool = nonZero.length >= 3 ? nonZero : filtered;
    return pool.slice().sort((a, b) => score(b) - score(a));
}

function fetchRank(limit) {
    const res = apiReq(`/tingyou-app/rank?type=extract&limit=${limit || 40}`, 'GET', null, 20000);
    const items = (res.json && res.json.data && res.json.data.items) || [];
    return Array.isArray(items) ? items : [];
}

function fetchSearch(keyword, page) {
    const res = apiReq(
        `/tingyou-app/search?keyword=${encodeURIComponent(keyword)}&page=${page}&client=h5`,
        'GET',
        null,
        20000
    );
    const data = (res.json && res.json.data) || res.json || {};
    const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.list) ? data.list : []);
    const total = parseInt(data.total, 10) || items.length;
    return { items, total };
}

function sleepSync(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        // 短暂轮询等待服务端提取任务完成（通常 1~2 秒）
    }
}

function resolveAlbumId(bookId) {
    const uid = ensureUid();
    if (!uid) return 0;
    const imp = apiReq('/tingyou-app/import', 'POST', {
        user_id: uid,
        album_id: String(bookId),
    }, 20000);
    const idata = (imp.json && imp.json.data) || {};
    let realId = parseInt(idata.album_id, 10) || 0;
    if (realId > 0) return realId;

    const taskId = clean(idata.task_id || '');
    if (!taskId) return 0;

    for (let attempt = 0; attempt < 12; attempt++) {
        sleepSync(1200);
        const st = apiReq(`/tingyou-app/import/status?task_id=${encodeURIComponent(taskId)}`, 'GET', null, 15000);
        const sd = (st.json && st.json.data) || {};
        const status = String(sd.status || '').toLowerCase();
        if (parseInt(sd.album_id, 10) > 0 && (status === 'done' || status === 'completed' || status === 'success' || status === 'finished')) {
            return parseInt(sd.album_id, 10);
        }
        if (status === 'failed' || status === 'error') {
            return 0;
        }
    }
    return 0;
}

function loadTracks(albumId, uid) {
    const userParam = uid > 0 ? uid : -1;
    const eps = [];
    let total = 0;
    for (let page = 1; page <= MAX_TRACK_PAGES; page++) {
        const res = apiReq(
            `/api/albums/${albumId}/tracks?user_id=${userParam}&page=${page}&page_size=${TRACK_PAGE_SIZE}`,
            'GET',
            null,
            20000
        );
        const rows = (res.json && Array.isArray(res.json.data)) ? res.json.data : [];
        if (page === 1) total = parseInt(res.json && res.json.total, 10) || rows.length;
        for (let i = 0; i < rows.length; i++) {
            const t = rows[i];
            if (!t || !t.id) continue;
            const label = clean(t.title || `第${t.track_no || (eps.length + 1)}集`).replace(/[#\$]/g, ' ');
            eps.push(`${label}$${t.id}`);
        }
        if (!rows.length || rows.length < TRACK_PAGE_SIZE || eps.length >= total) break;
    }
    return { eps, total: total || eps.length };
}

function init() {}

function home() {
    const list = fetchRank(40).map(toVod);
    return JSON.stringify({ class: CLASSES, list });
}

function homeVod() {
    return JSON.stringify({ list: fetchRank(40).map(toVod) });
}

function category(tid, pg) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!tid || tid === 'hot') {
        const list = page === 1 ? fetchRank(50).map(toVod) : [];
        return JSON.stringify({ page, pagecount: 1, limit: list.length, total: list.length, list });
    }
    const res = fetchSearch(String(tid), page);
    const ranked = rankSearchItems(res.items, String(tid));
    return JSON.stringify({
        page,
        pagecount: res.items.length >= 10 ? page + 1 : page,
        limit: ranked.length,
        total: res.total,
        list: ranked.map(toVod),
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: 20, total: 0, list: [] });
    const res = fetchSearch(keyword, page);
    const ranked = rankSearchItems(res.items, keyword);
    return JSON.stringify({
        page,
        pagecount: res.items.length >= 10 ? page + 1 : page,
        limit: ranked.length,
        total: res.total,
        list: ranked.map(toVod),
    });
}

function detail(id) {
    const rawId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const info = unpackVodId(rawId);
    let albumId = 0;
    let uid = cachedUid || -1;

    if (info.kind === 'L') {
        albumId = parseInt(info.id, 10) || 0;
    } else if (info.id) {
        albumId = resolveAlbumId(info.id);
        uid = cachedUid || -1;
    }

    if (!albumId) return JSON.stringify({ list: [] });
    const loaded = loadTracks(albumId, uid);

    return JSON.stringify({
        list: [{
            vod_id: rawId,
            vod_name: info.title || `有声书 #${albumId}`,
            vod_pic: info.cover,
            vod_director: info.author,
            vod_actor: info.teller,
            vod_remarks: loaded.total ? `共${loaded.total}集` : '',
            vod_play_from: '拾音直连',
            vod_play_url: loaded.eps.join('#'),
        }],
    });
}

function play(flag, id) {
    const trackId = clean(id);
    if (!trackId) return JSON.stringify({ parse: 0, url: '' });
    return JSON.stringify({
        parse: 0,
        url: `${HOST}/api/audio/${encodeURIComponent(trackId)}`,
        header: { 'User-Agent': UA, Referer: `${HOST}/` },
    });
}

export default { init, home, homeVod, category, detail, search, play };
