// 荐片影视｜直连 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 数据走荐片公开 JSON 接口（www.zxfmj.com），电影/剧集/动漫/综艺全覆盖、0 贴片广告直连 m3u8 + 类型/地区/年份/排序全筛 + 弹幕

const API = 'https://www.zxfmj.com';
const DEFAULT_IMG_HOST = 'https://img.cqkgy.com';
const UA = 'okhttp/4.12.0';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

let imgHost = '';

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

function getJson(path) {
    const url = /^https?:\/\//i.test(path) ? path : `${API}${path}`;
    const r = req(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        timeout: 15000,
    });
    try {
        return JSON.parse((r && r.content) || 'null');
    } catch {
        return null;
    }
}

function resolveImgHost() {
    if (imgHost) return imgHost;
    const saved = String(local.get('jianpian', 'imgHost') || '').trim();
    if (saved && /^https?:\/\//i.test(saved)) {
        imgHost = saved;
        return imgHost;
    }
    try {
        const d = getJson('/api/v2/settings/resourceDomainConfig');
        const doms = String((d && d.data && d.data.imgDomain) || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (doms.length) {
            imgHost = /^https?:\/\//i.test(doms[0]) ? doms[0] : `https://${doms[0]}`;
            local.set('jianpian', 'imgHost', imgHost);
            return imgHost;
        }
    } catch {}
    imgHost = DEFAULT_IMG_HOST;
    return imgHost;
}

function picUrl(path) {
    const p = clean(path);
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return p;
    if (p.startsWith('//')) return `https:${p}`;
    return `${resolveImgHost()}${p.startsWith('/') ? p : '/' + p}`;
}

function toVod(row) {
    const score = row.score && String(row.score) !== '0' ? `${row.score}分` : '';
    const mask = clean(row.mask || '');
    const remarks = mask || score;
    return {
        vod_id: String(row.id),
        vod_name: clean(row.title || ''),
        vod_pic: picUrl(row.path || row.tvimg || row.thumbnail || ''),
        vod_remarks: remarks,
        vod_year: String(row.year || ''),
    };
}

const CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '3', type_name: '动漫' },
    { type_id: '4', type_name: '综艺' },
];

// 官方 /api/crumb/filterOptions 实测精确筛选项 ID
const FILTER_GROUPS = [
    {
        key: 'type',
        name: '类型',
        value: [
            { n: '全部', v: '0' },
            { n: '剧情', v: '1' }, { n: '爱情', v: '2' }, { n: '动画', v: '3' }, { n: '喜剧', v: '4' },
            { n: '战争', v: '5' }, { n: '古装', v: '7' }, { n: '奇幻', v: '8' }, { n: '冒险', v: '9' },
            { n: '动作', v: '10' }, { n: '科幻', v: '11' }, { n: '悬疑', v: '12' }, { n: '犯罪', v: '13' },
            { n: '家庭', v: '14' }, { n: '传记', v: '15' }, { n: '运动', v: '16' }, { n: '惊悚', v: '18' },
            { n: '历史', v: '21' }, { n: '音乐', v: '22' }, { n: '武侠', v: '24' }, { n: '恐怖', v: '25' },
        ],
    },
    {
        key: 'area',
        name: '地区',
        value: [
            { n: '全部', v: '0' },
            { n: '国产', v: '1' }, { n: '中国香港', v: '3' }, { n: '中国台湾', v: '6' },
            { n: '美国', v: '5' }, { n: '韩国', v: '18' }, { n: '日本', v: '2' },
        ],
    },
    {
        key: 'year',
        name: '年份',
        value: [
            { n: '全部', v: '0' },
            { n: '2026', v: '162' }, { n: '2025', v: '107' }, { n: '2024', v: '119' }, { n: '2023', v: '153' },
            { n: '2022', v: '101' }, { n: '2021', v: '118' }, { n: '2020', v: '16' }, { n: '2019', v: '7' },
            { n: '2018', v: '2' }, { n: '2017', v: '3' }, { n: '2016', v: '22' }, { n: '2015以前', v: '2015' },
        ],
    },
    {
        key: 'sort',
        name: '排序',
        value: [
            { n: '最热', v: 'hot' },
            { n: '最新', v: 'update' },
            { n: '评分', v: 'rating' },
        ],
    },
];

function init() {}

function home(filter) {
    const filters = {};
    if (filter) {
        for (let i = 0; i < CLASSES.length; i++) {
            filters[CLASSES[i].type_id] = FILTER_GROUPS;
        }
    }
    const d1 = getJson('/api/crumb/list?fcate_pid=1&category_id=&area=0&year=0&type=0&sort=hot&page=1');
    const d2 = getJson('/api/crumb/list?fcate_pid=2&category_id=&area=0&year=0&type=0&sort=hot&page=1');
    const list = []
        .concat(((d1 && d1.data) || []).map(toVod))
        .concat(((d2 && d2.data) || []).map(toVod));
    return JSON.stringify({ class: CLASSES, filters, list });
}

function homeVod() {
    const d1 = getJson('/api/crumb/list?fcate_pid=1&category_id=&area=0&year=0&type=0&sort=hot&page=1');
    const d2 = getJson('/api/crumb/list?fcate_pid=2&category_id=&area=0&year=0&type=0&sort=hot&page=1');
    const list = []
        .concat(((d1 && d1.data) || []).map(toVod))
        .concat(((d2 && d2.data) || []).map(toVod));
    return JSON.stringify({ list });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const area = encodeURIComponent(ex.area || '0');
    const year = encodeURIComponent(ex.year || '0');
    const type = encodeURIComponent(ex.type || '0');
    const sort = encodeURIComponent(ex.sort || 'hot');
    const d = getJson(`/api/crumb/list?fcate_pid=${encodeURIComponent(tid || '1')}&category_id=&area=${area}&year=${year}&type=${type}&sort=${sort}&page=${page}`);
    const rows = (d && d.data) || [];
    return JSON.stringify({
        page,
        pagecount: rows.length >= 15 ? page + 1 : page,
        limit: rows.length,
        total: rows.length,
        list: rows.map(toVod),
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return JSON.stringify({ page, pagecount: 1, limit: 20, total: 0, list: [] });
    const d = getJson(`/api/v2/search/videoV2?key=${encodeURIComponent(keyword)}&page=${page}`);
    const rows = (d && d.data) || [];
    return JSON.stringify({
        page,
        pagecount: rows.length >= 15 ? page + 1 : page,
        limit: rows.length,
        total: rows.length,
        list: rows.map(toVod),
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    if (!vodId) return JSON.stringify({ list: [] });
    const d = getJson(`/api/video/detailv2?id=${encodeURIComponent(vodId)}`);
    const info = (d && d.data) || null;
    if (!info) return JSON.stringify({ list: [] });

    const title = clean(info.title || '');
    const year = clean(info.year || '');
    const area = clean(info.area || '');
    const pic = picUrl(info.thumbnail || info.tvimg || info.path || '');
    const content = clean(info.description || '').slice(0, 500);
    const actors = Array.isArray(info.actors) ? info.actors.map((a) => (typeof a === 'string' ? a : a.name)).filter(Boolean).join(', ') : '';
    const directors = Array.isArray(info.directors) ? info.directors.map((a) => (typeof a === 'string' ? a : a.name)).filter(Boolean).join(', ') : '';
    const types = Array.isArray(info.types) ? info.types.map((t) => t && t.name).filter(Boolean).join(' / ') : '';

    const playFrom = [];
    const playUrl = [];
    const groups = Array.isArray(info.source_list_source) ? info.source_list_source : [];
    for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        const gName = clean(g.name || `线路${i + 1}`);
        const items = Array.isArray(g.source_list) ? g.source_list : [];
        const eps = [];
        for (let j = 0; j < items.length; j++) {
            const it = items[j];
            const u = clean(it.url || '');
            if (!u || !/^https?:\/\//i.test(u)) continue;
            const epName = clean(it.source_name || it.weight || `第${j + 1}集`).replace(/[#\$]/g, ' ');
            eps.push(`${epName}$${u}`);
        }
        if (eps.length) {
            playFrom.push(gName);
            playUrl.push(dmRoad(eps.join('#'), title, year));
        }
    }

    if (!playFrom.length && Array.isArray(info.m3u8_list) && info.m3u8_list.length) {
        const eps = [];
        for (let j = 0; j < info.m3u8_list.length; j++) {
            const it = info.m3u8_list[j];
            const u = clean(it.url || '');
            if (u && /^https?:\/\//i.test(u)) {
                eps.push(`${clean(it.title || `第${j + 1}集`).replace(/[#\$]/g, ' ')}$${u}`);
            }
        }
        if (eps.length) {
            playFrom.push('直连线路');
            playUrl.push(dmRoad(eps.join('#'), title, year));
        }
    }

    return JSON.stringify({
        list: [{
            vod_id: String(info.id || vodId),
            vod_name: title,
            vod_pic: pic,
            vod_year: year,
            vod_area: area,
            type_name: types,
            vod_director: directors,
            vod_actor: actors,
            vod_remarks: clean(info.mask || (info.score ? `${info.score}分` : '')),
            vod_content: content,
            vod_play_from: playFrom.join('$$$'),
            vod_play_url: playUrl.join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const url = clean(dm.id);
    return JSON.stringify({
        parse: 0,
        url,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA },
    });
}

export default { init, home, homeVod, category, detail, search, play };
