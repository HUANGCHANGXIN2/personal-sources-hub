// 红牛影视｜直连 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 数据走红牛资源公开接口（hongniuzy3/hongniuzy2 多镜像自动容灾）：12 万全库兜底、0 切片广告（仅保留 hnm3u8 高码直连）+ 类型/地区/年份全筛 + 弹幕

import { MOBILE_UA as UA, clean, dmOf, dmRoad, parseJson } from './_common.js';

// 优先直连源站镜像（规避 Cloudflare 移动端 TLS 抖动/拦截），失败自动顺延并记忆健康镜像
const APIS = [
    'https://www.hongniuzy3.com/api.php/provide/vod',
    'https://www.hongniuzy2.com/api.php/provide/vod',
    'https://hongniuzy3.com/api.php/provide/vod',
    'http://www.hongniuzy3.com/api.php/provide/vod',
];
let activeApiIdx = 0;

// 剔除伦理(21)/擦边短剧(50) 及非影视预告/体育杂项
const BLOCKED_HOME_TYPES = { 21: 1, 50: 1, 29: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1 };
const ADULT_TYPES = { 21: 1, 50: 1 };
const ADULT_RE = /伦理|情色|色情|成人|福利|三级|写真|擦边|里番|无码|有码/i;

// 按 电影 / 连续剧 / 综艺 / 动漫 / 短剧 规范分组
const GROUPS = [
    {
        id: 'movie',
        name: '电影',
        subs: [
            [5, '动作片'], [6, '喜剧片'], [7, '爱情片'], [8, '科幻片'],
            [9, '恐怖片'], [10, '剧情片'], [11, '战争片'], [19, '纪录片'], [20, '动漫电影'],
        ],
    },
    {
        id: 'tv',
        name: '连续剧',
        subs: [
            [12, '国产剧'], [15, '欧美剧'], [18, '韩剧'], [13, '港澳剧'],
            [14, '日剧'], [16, '台湾剧'], [17, '泰剧'],
        ],
    },
    {
        id: 'variety',
        name: '综艺',
        subs: [
            [39, '大陆综艺'], [40, '日韩综艺'], [41, '港台综艺'], [42, '欧美综艺'],
        ],
    },
    {
        id: 'anime',
        name: '动漫',
        subs: [
            [36, '中国动漫'], [37, '日本动漫'], [38, '欧美动漫'],
        ],
    },
    {
        id: 'short',
        name: '短剧',
        subs: [
            [43, '古装仙侠'], [44, '现代都市'], [45, '穿越年代'], [46, '言情总裁'],
            [47, '重生民国'], [48, '反转爽剧'], [49, '脑洞悬疑'], [51, 'AI漫剧'],
        ],
    },
];

const AREAS = ['中国大陆', '中国香港', '中国台湾', '美国', '韩国', '日本', '英国', '泰国', '法国', '印度'];
const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015'];

function isCleanVod(x) {
    if (!x) return false;
    const tid = parseInt(x.type_id, 10);
    if (ADULT_TYPES[tid]) return false;
    if (ADULT_RE.test(String(x.type_name || '')) || ADULT_RE.test(String(x.vod_name || ''))) return false;
    return Boolean(x.vod_id && x.vod_name);
}

function api(params) {
    const qs = Object.keys(params)
        .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
        .map((k) => `${k}=${encodeURIComponent(params[k])}`)
        .join('&');
    for (let attempt = 0; attempt < APIS.length; attempt++) {
        const idx = (activeApiIdx + attempt) % APIS.length;
        const r = req(`${APIS[idx]}?${qs}`, {
            headers: { 'User-Agent': UA, Accept: 'application/json' },
            timeout: 7000,
        });
        const data = parseJson(r && r.content, null);
        if (data && Array.isArray(data.list)) {
            activeApiIdx = idx;
            return data;
        }
    }
    return null;
}

function toVod(x) {
    return {
        vod_id: String(x.vod_id),
        vod_name: clean(x.vod_name || ''),
        vod_pic: clean(x.vod_pic || ''),
        vod_year: x.vod_year ? String(x.vod_year) : '',
        vod_remarks: clean(x.vod_remarks || ''),
    };
}

function groupOf(tid) {
    const id = String(tid || '').trim();
    for (let i = 0; i < GROUPS.length; i++) {
        if (GROUPS[i].id === id) return GROUPS[i];
    }
    return GROUPS[0];
}

function isAllowedLeaf(tid) {
    const n = parseInt(tid, 10);
    if (Number.isNaN(n) || ADULT_TYPES[n]) return false;
    for (let i = 0; i < GROUPS.length; i++) {
        const subs = GROUPS[i].subs;
        for (let j = 0; j < subs.length; j++) {
            if (subs[j][0] === n) return true;
        }
    }
    return false;
}

function matchArea(vodArea, target) {
    if (!target) return true;
    const a = String(vodArea || '');
    if (target === '中国大陆') return /大陆|内地|中国(?!香港|台湾)/.test(a);
    if (target === '中国香港') return a.includes('香港');
    if (target === '中国台湾') return a.includes('台湾');
    return a.includes(target);
}

function matchYear(vodYear, target) {
    if (!target) return true;
    const y = parseInt(vodYear, 10);
    if (target === 'earlier') return !Number.isNaN(y) && y < 2015;
    return String(vodYear || '').includes(target);
}

function fetchLeaf(t, pg) {
    const d = api({ ac: 'detail', t, pg }) || {};
    return {
        list: (Array.isArray(d.list) ? d.list : []).filter(isCleanVod),
        pagecount: Math.max(1, parseInt(d.pagecount, 10) || 1),
        total: parseInt(d.total, 10) || 0,
    };
}

function fetchHomeList() {
    // 单次请求拉取全库最新 20 条（剔除伦理/擦边/体育杂项），显著降低首页耗时与移动端超时风险
    const d = api({ ac: 'detail', pg: 1 }) || {};
    const list = [];
    const seen = {};
    const raw = Array.isArray(d.list) ? d.list : [];
    for (let i = 0; i < raw.length; i++) {
        const it = raw[i];
        const tid = parseInt(it && it.type_id, 10);
        if (!isCleanVod(it) || BLOCKED_HOME_TYPES[tid] || seen[it.vod_id]) continue;
        seen[it.vod_id] = true;
        list.push(it);
    }
    // 若首页条数偏少（例如最新批次含较多杂项），补一次国产剧叶子
    if (list.length < 14) {
        const extra = fetchLeaf(12, 1).list;
        for (let i = 0; i < extra.length && list.length < 24; i++) {
            const it = extra[i];
            if (!seen[it.vod_id]) {
                seen[it.vod_id] = true;
                list.push(it);
            }
        }
    }
    return list;
}

function normalizeDirectUrl(rawUrl) {
    const u = clean(rawUrl);
    if (!u) return '';
    if (/\.(m3u8|mp4)(\?|$)/i.test(u)) return u;
    if (/^https?:\/\/[^/]+\/play\/[A-Za-z0-9_-]+\/?$/i.test(u)) {
        return `${u.replace(/\/+$/, '')}/index.m3u8`;
    }
    return '';
}

function normalizeRoadDirect(road) {
    const eps = String(road || '').split('#').filter(Boolean);
    const out = [];
    for (let i = 0; i < eps.length; i++) {
        const seg = eps[i];
        const idx = seg.indexOf('$');
        const label = idx >= 0 ? seg.slice(0, idx) : `第${i + 1}集`;
        const rawUrl = idx >= 0 ? seg.slice(idx + 1) : seg;
        const direct = normalizeDirectUrl(rawUrl);
        if (direct) {
            out.push(`${label}$${direct}`);
        }
    }
    return out.join('#');
}

function init() {}

function home(filter) {
    const classes = GROUPS.map((g) => ({ type_id: g.id, type_name: g.name }));
    const filters = {};
    if (filter) {
        const areaVals = [{ n: '全部', v: '' }].concat(AREAS.map((a) => ({ n: a, v: a })));
        const yearVals = [{ n: '全部', v: '' }]
            .concat(YEARS.map((y) => ({ n: y, v: y })))
            .concat([{ n: '更早', v: 'earlier' }]);
        for (let i = 0; i < GROUPS.length; i++) {
            const g = GROUPS[i];
            const subVals = [{ n: '全部', v: '' }].concat(g.subs.map((s) => ({ n: s[1], v: String(s[0]) })));
            // 连续剧/综艺/动漫的子分类本身已按地区划分，不再重复放「地区」筛选；短剧亦无地区筛选必要
            if (g.id === 'movie') {
                filters[g.id] = [
                    { key: 'sub', name: '类型', value: subVals },
                    { key: 'area', name: '地区', value: areaVals },
                    { key: 'year', name: '年份', value: yearVals },
                ];
            } else if (g.id === 'tv' || g.id === 'variety' || g.id === 'anime') {
                filters[g.id] = [
                    { key: 'sub', name: '地区', value: subVals },
                    { key: 'year', name: '年份', value: yearVals },
                ];
            } else {
                filters[g.id] = [
                    { key: 'sub', name: '类型', value: subVals },
                    { key: 'year', name: '年份', value: yearVals },
                ];
            }
        }
    }
    const list = fetchHomeList();
    return JSON.stringify({ class: classes, filters, list: list.map(toVod) });
}

function homeVod() {
    const list = fetchHomeList();
    return JSON.stringify({ list: list.map(toVod) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const directLeaf = isAllowedLeaf(tid) ? String(parseInt(tid, 10)) : '';
    const g = groupOf(tid);
    const sub = ex.sub ? String(ex.sub) : directLeaf;
    const area = ex.area ? String(ex.area) : '';
    const year = ex.year ? String(ex.year) : '';
    const needClientFilter = Boolean(area || year);
    const startMs = Date.now();

    // 选定了具体子类型时直接查单叶子分类；若有地区/年份筛选则在时间预算内顺扫最多 3 页
    if (sub) {
        const picked = [];
        let maxPages = 1;
        let maxTotal = 0;
        const scanMax = needClientFilter ? 3 : 1;
        for (let offset = 0; offset < scanMax; offset++) {
            const p = needClientFilter ? (page - 1) * scanMax + offset + 1 : page;
            const res = fetchLeaf(sub, p);
            maxPages = res.pagecount;
            if (res.total > maxTotal) maxTotal = res.total;
            for (let i = 0; i < res.list.length; i++) {
                const it = res.list[i];
                if (matchArea(it.vod_area, area) && matchYear(it.vod_year, year)) {
                    picked.push(it);
                }
            }
            if (p >= res.pagecount || picked.length >= 20 || (Date.now() - startMs) > 5500) break;
        }
        return JSON.stringify({
            page,
            pagecount: needClientFilter ? Math.max(page, Math.ceil(maxPages / scanMax)) : maxPages,
            limit: Math.max(20, picked.length),
            total: Math.max(picked.length, maxTotal),
            list: picked.map(toVod),
        });
    }

    // 选「全部」时最多合并 2 个核心子分类（控制在 1~2 次请求内，避免移动端触发超时）
    const repSubs = g.subs.slice(0, 2).map((s) => s[0]);
    const merged = [];
    const seen = {};
    let maxPc = 1;
    let totalSum = 0;
    for (let i = 0; i < repSubs.length; i++) {
        if (i > 0 && merged.length >= 16 && (Date.now() - startMs) > 3500) break;
        const res = fetchLeaf(repSubs[i], page);
        if (res.pagecount > maxPc) maxPc = res.pagecount;
        totalSum += res.total;
        for (let j = 0; j < res.list.length; j++) {
            const it = res.list[j];
            if (seen[it.vod_id]) continue;
            if (!matchArea(it.vod_area, area) || !matchYear(it.vod_year, year)) continue;
            seen[it.vod_id] = true;
            merged.push(it);
        }
    }

    // 若开启地区/年份筛选且首页未命中，在时间预算内补扫第 2 页
    if (needClientFilter && merged.length === 0 && page === 1 && (Date.now() - startMs) < 5500) {
        const res2 = fetchLeaf(repSubs[0], 2);
        for (let j = 0; j < res2.list.length; j++) {
            const it = res2.list[j];
            if (seen[it.vod_id]) continue;
            if (!matchArea(it.vod_area, area) || !matchYear(it.vod_year, year)) continue;
            seen[it.vod_id] = true;
            merged.push(it);
        }
    }

    merged.sort((a, b) => String(b.vod_time || '').localeCompare(String(a.vod_time || '')));
    return JSON.stringify({
        page,
        pagecount: maxPc,
        limit: Math.max(20, merged.length),
        total: Math.max(merged.length, totalSum),
        list: merged.map(toVod),
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: 20, total: 0, list: [] });
    const d = api({ ac: 'detail', wd: keyword, pg: page }) || {};
    const rows = (Array.isArray(d.list) ? d.list : []).filter(isCleanVod);
    return JSON.stringify({
        page,
        pagecount: Math.max(1, parseInt(d.pagecount, 10) || 1),
        limit: Math.max(20, rows.length),
        total: parseInt(d.total, 10) || rows.length,
        list: rows.map(toVod),
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const d = api({ ac: 'detail', ids: vodId }) || {};
    const x = Array.isArray(d.list) ? d.list[0] : null;
    if (!x || !isCleanVod(x)) return JSON.stringify({ list: [] });

    const title = clean(x.vod_name || '');
    const year = x.vod_year ? String(x.vod_year) : '';
    const froms = String(x.vod_play_from || '').split('$$$');
    const urls = String(x.vod_play_url || '').split('$$$');

    // 仅保留直连无广 m3u8 线路（优先 hnm3u8），自动过滤 hnyun 网页播放器线路；若仅存 hnyun 则转为 /index.m3u8 直链
    const directLines = [];
    const fallbackLines = [];
    for (let i = 0; i < froms.length; i++) {
        const f = clean(froms[i]);
        const u = clean(urls[i] || '');
        if (!f || !u) continue;
        const isNativeM3u8 = /m3u8/i.test(f) || /\.(m3u8|mp4)(\?|$|#)/i.test(u);
        if (isNativeM3u8) {
            directLines.push({
                name: /hnm3u8/i.test(f) ? '红牛高码直连' : f,
                url: dmRoad(u, title, year),
                priority: /hnm3u8/i.test(f) ? 3 : 2,
            });
        } else {
            const converted = normalizeRoadDirect(u);
            if (converted) {
                fallbackLines.push({
                    name: '红牛直连备用',
                    url: dmRoad(converted, title, year),
                    priority: 1,
                });
            }
        }
    }
    const lines = directLines.length > 0 ? directLines : fallbackLines;
    lines.sort((a, b) => b.priority - a.priority);

    return JSON.stringify({
        list: [{
            vod_id: String(x.vod_id || vodId),
            vod_name: title,
            vod_pic: clean(x.vod_pic || ''),
            vod_year: year,
            vod_area: clean(x.vod_area || ''),
            type_name: clean(x.type_name || ''),
            vod_actor: clean(x.vod_actor || ''),
            vod_director: clean(x.vod_director || ''),
            vod_remarks: clean(x.vod_remarks || ''),
            vod_content: clean(String(x.vod_content || x.vod_blurb || '').replace(/<[^>]+>/g, '')).slice(0, 500),
            vod_play_from: lines.map((l) => l.name).join('$$$'),
            vod_play_url: lines.map((l) => l.url).join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const rawUrl = clean(dm.id);
    const direct = normalizeDirectUrl(rawUrl);
    if (direct) {
        return JSON.stringify({
            parse: 0,
            url: direct,
            danmaku: dm.danmaku,
            header: { 'User-Agent': UA },
        });
    }
    // 兜底：若传入非直链页面，尝试抓页提取直连 m3u8/mp4，确保始终返回 parse: 0
    if (/^https?:\/\//i.test(rawUrl)) {
        const r = req(rawUrl, { headers: { 'User-Agent': UA }, timeout: 8000 });
        const body = String((r && r.content) || '').replace(/\\\//g, '/');
        const m = body.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i);
        if (m && m[0]) {
            return JSON.stringify({
                parse: 0,
                url: m[0],
                danmaku: dm.danmaku,
                header: { 'User-Agent': UA, Referer: rawUrl },
            });
        }
    }
    return JSON.stringify({
        parse: 0,
        url: rawUrl,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
