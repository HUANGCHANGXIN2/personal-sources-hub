// 红牛影视｜直连 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 数据走红牛资源公开接口（hongniuzy2.com）：12 万全库兜底、实测 1.4Mbps 高码、0 切片广告（hnm3u8 直连优先）+ 类型/地区/年份全筛 + 弹幕

const API = 'https://www.hongniuzy2.com/api.php/provide/vod';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

// 剔除伦理(21)/擦边短剧(50)，按 电影 / 连续剧 / 综艺 / 动漫 / 短剧 规范分组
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
            [12, '国产剧'], [13, '港澳剧'], [15, '欧美剧'], [18, '韩剧'],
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

function clean(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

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

function api(params) {
    const qs = Object.keys(params)
        .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
        .map((k) => `${k}=${encodeURIComponent(params[k])}`)
        .join('&');
    const r = req(`${API}?${qs}`, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        timeout: 15000,
    });
    try {
        return JSON.parse((r && r.content) || 'null');
    } catch {
        return null;
    }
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
    for (let i = 0; i < GROUPS.length; i++) {
        if (GROUPS[i].id === tid) return GROUPS[i];
    }
    return GROUPS[0];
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
        list: Array.isArray(d.list) ? d.list : [],
        pagecount: Math.max(1, parseInt(d.pagecount, 10) || 1),
        total: parseInt(d.total, 10) || 0,
    };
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
    const hotMovies = fetchLeaf(5, 1).list.slice(0, 12);
    const hotDramas = fetchLeaf(12, 1).list.slice(0, 12);
    const hotUS = fetchLeaf(15, 1).list.slice(0, 12);
    const merged = hotMovies.concat(hotDramas).concat(hotUS);
    return JSON.stringify({ class: classes, filters, list: merged.map(toVod) });
}

function homeVod() {
    const hotMovies = fetchLeaf(5, 1).list.slice(0, 12);
    const hotDramas = fetchLeaf(12, 1).list.slice(0, 12);
    const hotUS = fetchLeaf(15, 1).list.slice(0, 12);
    return JSON.stringify({ list: hotMovies.concat(hotDramas).concat(hotUS).map(toVod) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const g = groupOf(tid);
    const sub = ex.sub ? String(ex.sub) : '';
    const area = ex.area ? String(ex.area) : '';
    const year = ex.year ? String(ex.year) : '';
    const needClientFilter = Boolean(area || year);

    // 选定了具体子类型时直接查单叶子分类；若有地区/年份筛选则顺扫最多 4 页凑齐结果
    if (sub) {
        const picked = [];
        let maxPages = 1;
        const scanMax = needClientFilter ? 4 : 1;
        for (let offset = 0; offset < scanMax; offset++) {
            const p = needClientFilter ? (page - 1) * scanMax + offset + 1 : page;
            const res = fetchLeaf(sub, p);
            maxPages = res.pagecount;
            for (let i = 0; i < res.list.length; i++) {
                const it = res.list[i];
                if (matchArea(it.vod_area, area) && matchYear(it.vod_year, year)) {
                    picked.push(it);
                }
            }
            if (p >= res.pagecount || picked.length >= 20) break;
        }
        return JSON.stringify({
            page,
            pagecount: needClientFilter ? Math.max(page, Math.ceil(maxPages / scanMax)) : maxPages,
            limit: picked.length,
            total: picked.length,
            list: picked.map(toVod),
        });
    }

    // 选「全部」时按分组代表子分类合并并按更新时间排序
    const repSubs = g.subs.slice(0, 4).map((s) => s[0]);
    const merged = [];
    const seen = {};
    let maxPc = 1;
    for (let i = 0; i < repSubs.length; i++) {
        const res = fetchLeaf(repSubs[i], page);
        if (res.pagecount > maxPc) maxPc = res.pagecount;
        for (let j = 0; j < res.list.length; j++) {
            const it = res.list[j];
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
        limit: merged.length,
        total: merged.length,
        list: merged.map(toVod),
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: 20, total: 0, list: [] });
    const d = api({ ac: 'detail', wd: keyword, pg: page }) || {};
    const rows = (Array.isArray(d.list) ? d.list : []).filter((x) => x.type_id !== 21 && x.type_id !== 50);
    return JSON.stringify({
        page,
        pagecount: Math.max(1, parseInt(d.pagecount, 10) || 1),
        limit: rows.length,
        total: parseInt(d.total, 10) || rows.length,
        list: rows.map(toVod),
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const d = api({ ac: 'detail', ids: vodId }) || {};
    const x = Array.isArray(d.list) ? d.list[0] : null;
    if (!x) return JSON.stringify({ list: [] });

    const title = clean(x.vod_name || '');
    const year = x.vod_year ? String(x.vod_year) : '';
    const froms = String(x.vod_play_from || '').split('$$$');
    const urls = String(x.vod_play_url || '').split('$$$');

    // 优先把直连无广 m3u8 线路（hnm3u8）排到第一位
    const lines = [];
    for (let i = 0; i < froms.length; i++) {
        const f = clean(froms[i]);
        const u = clean(urls[i] || '');
        if (!f || !u) continue;
        const isDirect = /m3u8/i.test(f) || /\.m3u8(\?|$|#)/i.test(u);
        lines.push({
            name: /hnm3u8/i.test(f) ? '红牛高码直连' : f,
            url: dmRoad(u, title, year),
            priority: isDirect ? 2 : 1,
        });
    }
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
    const url = clean(dm.id);
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) {
        return JSON.stringify({
            parse: 0,
            url,
            danmaku: dm.danmaku,
            header: { 'User-Agent': UA },
        });
    }
    return JSON.stringify({
        parse: 1,
        url,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
