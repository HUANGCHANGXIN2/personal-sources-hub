// HDmoli茉莉｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.hdmoli.me（备用 https://www.hdmoli.org）— 无广告高清欧美/日韩电影剧集直连 + 类型/地区/年份/语言/排序全筛 + 弹幕

const CANDIDATE_HOSTS = [
    'https://www.hdmoli.me',
    'https://www.hdmoli.org',
];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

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
    const raw = clean(u).replace(/&amp;/g, '&');
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return 'https:' + raw;
    const host = resolveHost(false);
    try {
        return new URL(raw, base || `${host}/`).href;
    } catch {
        return `${host}${raw.startsWith('/') ? raw : '/' + raw}`;
    }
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

function playerAaaa(html) {
    const i = html.indexOf('player_aaaa');
    if (i < 0) return null;
    const j = html.indexOf('{', i);
    if (j < 0) return null;
    let depth = 0;
    for (let k = j; k < html.length; k++) {
        if (html[k] === '{') depth++;
        else if (html[k] === '}') {
            depth--;
            if (depth === 0) {
                try { return JSON.parse(html.slice(j, k + 1)); } catch { return null; }
            }
        }
    }
    return null;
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
    const directRoads = [];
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
        if (isPan) fallbackRoads.push({ name: label, eps: eps.join('#') });
        else directRoads.push({ name: label, eps: eps.join('#') });
    }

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

function play(flag, id) {
    const dm = dmOf(id);
    const host = resolveHost(false);
    const playUrl = abs(dm.id, `${host}/`);
    const html = fetchHtml(playUrl, `${host}/`);
    const pa = playerAaaa(html);

    if (pa && pa.url) {
        let raw = String(pa.url || '').trim();
        try { raw = decodeURIComponent(raw); } catch {}
        if (/^https?:\/\//i.test(raw) && /\.(m3u8|mp4)(\?|$)/i.test(raw)) {
            return JSON.stringify({
                parse: 0,
                url: raw,
                danmaku: dm.danmaku,
                header: { 'User-Agent': UA, Referer: `${host}/` },
            });
        }
        if (raw && !/^https?:\/\/pan\.(quark|baidu)/i.test(raw)) {
            const artUrl = `${host}/static/player/artplayer/?url=${encodeURIComponent(raw)}`;
            return JSON.stringify({
                parse: 1,
                url: artUrl,
                danmaku: dm.danmaku,
                header: { 'User-Agent': UA, Referer: playUrl },
            });
        }
    }

    return JSON.stringify({
        parse: 1,
        url: playUrl,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA, Referer: `${host}/` },
    });
}

export default { init, home, homeVod, category, detail, search, play };
