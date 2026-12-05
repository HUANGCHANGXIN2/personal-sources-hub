// 在线之家｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.zxzjhd.com — 3GB+ 真 1080P 原画直连（0 贴片广告）+ 类型/地区/年份/排序全筛 + 弹幕

const HOST = 'https://www.zxzjhd.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const PIC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '美剧' },
    { type_id: '3', type_name: '韩剧' },
    { type_id: '4', type_name: '日剧' },
    { type_id: '5', type_name: '泰剧' },
    { type_id: '6', type_name: '动漫' },
];

const FILTER_GROUPS = [
    {
        key: 'class',
        name: '类型',
        value: [
            { n: '全部', v: '' }, { n: '剧情', v: '剧情' }, { n: '喜剧', v: '喜剧' }, { n: '动作', v: '动作' },
            { n: '爱情', v: '爱情' }, { n: '科幻', v: '科幻' }, { n: '奇幻', v: '奇幻' }, { n: '悬疑', v: '悬疑' },
            { n: '犯罪', v: '犯罪' }, { n: '惊悚', v: '惊悚' }, { n: '恐怖', v: '恐怖' }, { n: '冒险', v: '冒险' },
            { n: '战争', v: '战争' }, { n: '动画', v: '动画' },
        ],
    },
    {
        key: 'area',
        name: '地区',
        value: [
            { n: '全部', v: '' }, { n: '欧美', v: '欧美' }, { n: '韩国', v: '韩国' }, { n: '日本', v: '日本' },
            { n: '大陆', v: '大陆' }, { n: '香港', v: '香港' }, { n: '台湾', v: '台湾' }, { n: '泰国', v: '泰国' },
            { n: '印度', v: '印度' }, { n: '俄罗斯', v: '俄罗斯' }, { n: '其他', v: '其他' },
        ],
    },
    {
        key: 'year',
        name: '年份',
        value: [
            { n: '全部', v: '' },
            { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' }, { n: '2023', v: '2023' },
            { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' }, { n: '2019', v: '2019' },
            { n: '2018', v: '2018' }, { n: '2017', v: '2017' }, { n: '2016', v: '2016' }, { n: '2015', v: '2015' },
        ],
    },
    {
        key: 'by',
        name: '排序',
        value: [
            { n: '最新', v: 'time' },
            { n: '人气', v: 'hits' },
            { n: '评分', v: 'score' },
        ],
    },
];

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

function fetchHtml(path, referer) {
    const url = /^https?:\/\//i.test(path) ? path : `${HOST}${path.startsWith('/') ? path : '/' + path}`;
    const r = req(url, {
        headers: { 'User-Agent': UA, Referer: referer || `${HOST}/` },
        timeout: 15000,
    });
    return (r && r.content) || '';
}

function abs(u, base) {
    const raw = clean(u).replace(/&amp;/g, '&');
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return `https:${raw}`;
    try {
        return new URL(raw, base || `${HOST}/`).href;
    } catch {
        return `${HOST}${raw.startsWith('/') ? raw : '/' + raw}`;
    }
}

function fixPic(u) {
    const p = abs(u);
    if (!p) return '';
    if (p.includes('douban')) {
        return `${p}@Referer=https://api.douban.com/@User-Agent=${PIC_UA}`;
    }
    return p;
}

function parseVodId(href) {
    const m = String(href || '').match(/\/voddetail\/(\d+)\.html/i);
    return m ? m[1] : '';
}

function parseCards(html) {
    const list = [];
    const seen = {};
    const boxes = pdfa(html, '.stui-vodlist__box');
    for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        const href = pdfh(box, 'a.stui-vodlist__thumb&&href') || pdfh(box, 'h4 a&&href');
        const vodId = parseVodId(href);
        if (!vodId || seen[vodId]) continue;
        seen[vodId] = true;
        const name = clean(pdfh(box, 'a.stui-vodlist__thumb&&title') || pdfh(box, 'h4 a&&title') || pdfh(box, 'h4 a&&Text'));
        if (!name) continue;
        const pic = fixPic(pdfh(box, 'a.stui-vodlist__thumb&&data-original') || pdfh(box, 'img&&data-original') || pdfh(box, 'img&&src'));
        const remarks = clean(pdfh(box, '.pic-text&&Text'));
        list.push({ vod_id: vodId, vod_name: name, vod_pic: pic, vod_remarks: remarks });
    }
    return list;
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

function init() {}

function home(filter) {
    const filters = {};
    if (filter) {
        for (let i = 0; i < CLASSES.length; i++) {
            filters[CLASSES[i].type_id] = FILTER_GROUPS;
        }
    }
    const list = parseCards(fetchHtml('/')).slice(0, 36);
    return JSON.stringify({ class: CLASSES, filters, list });
}

function homeVod() {
    const list = parseCards(fetchHtml('/')).slice(0, 36);
    return JSON.stringify({ list });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const id = String(tid || '1');
    const ex = extend && typeof extend === 'object' ? extend : {};
    const area = ex.area ? encodeURIComponent(ex.area) : '';
    const by = ex.by ? encodeURIComponent(ex.by) : '';
    const cls = ex.class ? encodeURIComponent(ex.class) : '';
    const year = ex.year ? encodeURIComponent(ex.year) : '';
    const seg = [id, area, by, cls, '', '', '', '', page > 1 ? String(page) : '', '', '', year];
    const path = `/vodshow/${seg.join('-')}.html`;
    const list = parseCards(fetchHtml(path));
    return JSON.stringify({
        page,
        pagecount: list.length >= 12 ? page + 1 : page,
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
        ? `/vodsearch/-------------.html?wd=${encodeURIComponent(keyword)}`
        : `/vodsearch/${encodeURIComponent(keyword)}----------${page}---.html`;
    const list = parseCards(fetchHtml(path));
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
    const path = /^\d+$/.test(vodId) ? `/voddetail/${vodId}.html` : vodId;
    const html = fetchHtml(path);

    const title = clean(pdfh(html, 'h1.title&&Text') || pdfh(html, 'h1&&Text'));
    const pic = fixPic(pdfh(html, '.stui-content__thumb a&&data-original') || pdfh(html, '.stui-content__thumb img&&data-original') || pdfh(html, '.stui-content__thumb img&&src'));
    const content = clean(pdfh(html, '.detail-content&&Text') || pdfh(html, '.stui-content__desc&&Text')).slice(0, 500);
    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/);
    const year = ym ? ym[1] : '';

    // 提取每条播放线路（优先保留在线高码直连线路，过滤纯网盘分享线路）
    const heads = pdfa(html, '.stui-vodlist__head h3').map((h) => clean(pdfh(h, 'h3&&Text')));
    const uls = pdfa(html, 'ul.stui-content__playlist');
    const directRoads = [];
    const fallbackRoads = [];

    for (let i = 0; i < uls.length; i++) {
        const label = heads[i] || `线路${i + 1}`;
        const links = pdfa(uls[i], 'li a');
        const eps = [];
        for (let j = 0; j < links.length; j++) {
            const epName = clean(pdfh(links[j], 'a&&Text')).replace(/[#\$]/g, ' ');
            const epHref = pdfh(links[j], 'a&&href');
            if (epName && epHref && epHref.includes('/vodplay/')) {
                eps.push(`${epName}$${abs(epHref, `${HOST}/`)}`);
            }
        }
        if (!eps.length) continue;
        if (/网盘|云盘|夸克|百度|阿里|迅雷|115|UC/i.test(label)) {
            fallbackRoads.push({ name: label, eps: eps.join('#') });
        } else {
            directRoads.push({ name: label, eps: eps.join('#') });
        }
    }

    const chosen = directRoads.length ? directRoads : fallbackRoads;
    return JSON.stringify({
        list: [{
            vod_id: vodId,
            vod_name: title,
            vod_pic: pic,
            vod_year: year,
            vod_remarks: '',
            vod_content: content,
            vod_play_from: chosen.map((r) => r.name).join('$$$'),
            vod_play_url: chosen.map((r) => dmRoad(r.eps, title, year)).join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const playUrl = abs(dm.id, `${HOST}/`);
    const html = fetchHtml(playUrl, `${HOST}/`);
    const pa = playerAaaa(html);

    if (pa && pa.url) {
        let raw = String(pa.url || '').trim();
        try { raw = decodeURIComponent(raw); } catch {}
        if (/^https?:\/\//i.test(raw) && /\.(m3u8|mp4)(\?|$)/i.test(raw)) {
            return JSON.stringify({
                parse: 0,
                url: raw,
                danmaku: dm.danmaku,
                header: { 'User-Agent': UA, Referer: `${HOST}/` },
            });
        }
    }

    // 在线之家高码原画线路（ex.zxzja.com）校验父页来源，直接将站方 vodplay 页交给映匣内置嗅探
    return JSON.stringify({
        parse: 1,
        url: playUrl,
        danmaku: dm.danmaku,
        header: { 'User-Agent': UA, Referer: `${HOST}/` },
    });
}

export default { init, home, homeVod, category, detail, search, play };
