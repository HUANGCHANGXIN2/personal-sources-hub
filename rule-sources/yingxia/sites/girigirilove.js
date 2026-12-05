// GiriGiriLove｜动漫 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 数据走站方 API（m3u8.girigirilove.com/api.php/Vod），自建无广告 m3u8/mp4 直链 + 弹幕

const API = 'https://m3u8.girigirilove.com/api.php/Vod';
const SITE_REF = 'https://ani.girigirilove.com/';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const GENRES = ['奇幻', '剧情', '校园', '冒险', '日常', '热血', '科幻', '异世界', '悬疑', '恋爱', '搞笑', '战斗', '治愈', '恐怖', '运动', '音乐', '魔法', '百合'];
const SEASONS = ['一月', '四月', '七月', '十月'];
const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015'];
const SORTS = [
    { n: '最新更新', v: '' },
    { n: '人气最高', v: 'vod_hits' },
    { n: '评分最高', v: 'vod_score' },
];
const PAGE_SIZE = 24;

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

function getJson(url) {
    const r = req(url, {
        headers: { 'User-Agent': UA, Referer: SITE_REF },
        timeout: 15000,
    });
    try {
        return JSON.parse((r && r.content) || 'null');
    } catch {
        return null;
    }
}

function listUrl(params) {
    const q = Object.keys(params)
        .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
        .map((k) => `${k}=${encodeURIComponent(params[k])}`)
        .join('&');
    return `${API}/get_list?${q}`;
}

function toVod(row) {
    return {
        vod_id: String(row.vod_id),
        vod_name: String(row.vod_name || ''),
        vod_pic: String(row.vod_pic || ''),
        vod_remarks: String(row.vod_remarks || ''),
        vod_year: String(row.vod_year || ''),
        vod_area: String(row.vod_area || ''),
    };
}

function init() {}

function home(filter) {
    const classes = [
        { type_id: 'all', type_name: '全部' },
        { type_id: '2', type_name: '日漫' },
        { type_id: '21', type_name: '剧场版' },
        { type_id: '3', type_name: '美漫' },
        { type_id: '20', type_name: '真人' },
        { type_id: '24', type_name: '副音轨' },
        { type_id: '26', type_name: '舞台LIVE' },
    ];
    const filters = {};
    if (filter) {
        for (let i = 0; i < classes.length; i++) {
            const c = classes[i];
            filters[c.type_id] = [
                { key: 'genre', name: '类型', value: [{ n: '全部', v: '' }].concat(GENRES.map((g) => ({ n: g, v: g }))) },
                { key: 'season', name: '季度', value: [{ n: '全部', v: '' }].concat(SEASONS.map((s) => ({ n: s, v: s }))) },
                { key: 'year', name: '年份', value: [{ n: '全部', v: '' }].concat(YEARS.map((y) => ({ n: y, v: y }))) },
                { key: 'order', name: '排序', value: SORTS },
            ];
        }
    }
    const d = getJson(listUrl({ vod_name: '', offset: 0, limit: PAGE_SIZE }));
    const rows = (d && d.info && d.info.rows) || [];
    return JSON.stringify({ class: classes, filters, list: rows.map(toVod) });
}

function homeVod() {
    const d = getJson(listUrl({ vod_name: '', offset: 0, limit: PAGE_SIZE }));
    const rows = (d && d.info && d.info.rows) || [];
    return JSON.stringify({ list: rows.map(toVod) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const params = { vod_name: '', offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE };
    if (tid && tid !== 'all') params.type_id = String(tid);
    if (ex.genre) params.vod_class = String(ex.genre);
    if (ex.season) params.vod_area = String(ex.season);
    if (ex.year) params.vod_year = String(ex.year);
    if (ex.order) params.order = String(ex.order);
    const d = getJson(listUrl(params));
    const info = (d && d.info) || {};
    const rows = info.rows || [];
    const total = parseInt(info.total, 10) || rows.length;
    return JSON.stringify({
        page,
        pagecount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        limit: PAGE_SIZE,
        total,
        list: rows.map(toVod),
    });
}

function search(wd, quick, pg) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const d = getJson(listUrl({ vod_name: String(wd || '').trim(), offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE }));
    const info = (d && d.info) || {};
    const rows = info.rows || [];
    const total = parseInt(info.total, 10) || rows.length;
    return JSON.stringify({
        page,
        pagecount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        limit: PAGE_SIZE,
        total,
        list: rows.map(toVod),
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const d = getJson(`${API}/get_detail?vod_id=${encodeURIComponent(vodId)}`);
    const info = (d && d.info) || {};
    const from = String(info.vod_play_from || '').split('$$$');
    const urls = String(info.vod_play_url || '').split('$$$');
    const title = String(info.vod_name || '');
    const year = String(info.vod_year || '');
    return JSON.stringify({
        list: [{
            vod_id: String(info.vod_id || vodId),
            vod_name: title,
            vod_pic: String(info.vod_pic || ''),
            vod_remarks: String(info.vod_remarks || ''),
            vod_year: year,
            vod_area: String(info.vod_area || ''),
            vod_content: String(info.vod_blurb || info.vod_content || '').replace(/<[^>]+>/g, '').trim().slice(0, 500),
            vod_play_from: from.join('$$$'),
            vod_play_url: urls.map((u) => dmRoad(u, title, year)).join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const url = dm.id;
    if (/\.(mp4|m3u8)(\?|$)/i.test(url)) {
        return JSON.stringify({
            parse: 0,
            url,
            danmaku: dm.danmaku,
            header: { 'User-Agent': UA, Referer: SITE_REF },
        });
    }
    return JSON.stringify({
        parse: 1,
        url: `https://pl.girigirilove.com/addons/aplyer/atom.php?key=0&url=${encodeURIComponent(url)}`,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA, Referer: SITE_REF },
    });
}

export default { init, home, homeVod, category, detail, search, play };
