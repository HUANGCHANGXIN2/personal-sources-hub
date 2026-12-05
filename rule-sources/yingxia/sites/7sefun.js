// 七色番｜动漫 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.7sefun.top — 优先七色B线（ndx → art.php 直出 1080P MP4）+ A线自动直连 yun.92cj.com 播放器 + 弹幕

const HOST = 'https://www.7sefun.top';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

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

function fetchText(url, referer) {
    const r = req(url, {
        headers: { 'User-Agent': UA, Referer: referer || `${HOST}/` },
        timeout: 15000,
    });
    return (r && r.content) || '';
}

function abs(u, base) {
    const raw = String(u || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return 'https:' + raw;
    try {
        return new URL(raw, base || `${HOST}/`).href;
    } catch {
        return `${HOST}${raw.startsWith('/') ? raw : '/' + raw}`;
    }
}

function picOf(html) {
    const p = pdfh(html, '.module-item-pic img&&data-src')
        || pdfh(html, '.module-item-pic img&&data-original')
        || pdfh(html, '.video-cover img&&data-src')
        || pdfh(html, '.video-cover img&&data-original')
        || pdfh(html, 'img.lazyload&&data-src')
        || pdfh(html, 'img.lazyload&&data-original')
        || pdfh(html, 'img&&data-src')
        || pdfh(html, 'img&&data-original')
        || pdfh(html, 'img&&src');
    return p && !p.includes('loading.gif') && !p.includes('logo.png') ? abs(p) : '';
}

function cards(html) {
    const list = [];
    const seen = {};
    const searchItems = pdfa(html, '.module-search-item');
    for (let i = 0; i < searchItems.length; i++) {
        const item = searchItems[i];
        const name = String(pdfh(item, 'h3 a&&Text') || '').trim();
        const link = pd(item, 'h3 a&&href', `${HOST}/`);
        if (!name || !link || seen[link]) continue;
        seen[link] = true;
        list.push({
            vod_id: link,
            vod_name: name,
            vod_pic: picOf(item),
            vod_remarks: String(pdfh(item, '.video-serial&&Text') || '').trim(),
        });
    }
    if (!list.length) {
        const modItems = pdfa(html, '.module-item');
        for (let i = 0; i < modItems.length; i++) {
            const item = modItems[i];
            const name = String(pdfh(item, '.module-item-pic a&&title') || pdfh(item, 'img&&alt') || '').trim();
            const link = pd(item, '.module-item-pic a&&href', `${HOST}/`);
            if (!name || !link || seen[link]) continue;
            seen[link] = true;
            list.push({
                vod_id: link,
                vod_name: name,
                vod_pic: picOf(item),
                vod_remarks: String(pdfh(item, '.module-item-text&&Text') || pdfh(item, '.module-item-caption&&Text') || '').replace(/\s+/g, ' ').trim(),
            });
        }
    }
    return list;
}

function b64Decode(str) {
    try {
        if (typeof base64Decode === 'function') return base64Decode(str);
    } catch {}
    try {
        return atob(str);
    } catch {
        return '';
    }
}

function decodePlayer(u) {
    const raw = String(u || '').trim();
    const tries = [];
    try { tries.push(decodeURIComponent(b64Decode(raw))); } catch {}
    try { tries.push(b64Decode(decodeURIComponent(raw))); } catch {}
    try { tries.push(decodeURIComponent(raw)); } catch {}
    tries.push(raw);
    for (let i = 0; i < tries.length; i++) {
        const t = String(tries[i] || '').trim();
        if (/^https?:\/\//i.test(t) || /^[a-z0-9]+_[A-Za-z0-9_-]+$/.test(t)) return t;
    }
    return raw;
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

function mediaOf(html) {
    const h = String(html || '').replace(/\\\//g, '/').replace(/\\u0026/g, '&');
    const matches = h.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/gi) || [];
    for (let i = 0; i < matches.length; i++) {
        const u = matches[i];
        if (/storage\.googleapis\.com\/img\.cjgxs10|huawei\.com\/.*tvc-video/i.test(u)) continue;
        return u;
    }
    return '';
}

function resolveArtPlayer(from, vodId, rawUrl) {
    const artUrl = `${HOST}/addons/dp/player/art.php?key=0&from=${encodeURIComponent(from || 'ndx')}&id=${encodeURIComponent(vodId || '')}&uid=0&url=${encodeURIComponent(rawUrl)}&jump=`;
    const html = fetchText(artUrl, `${HOST}/addons/dp/player/index.php`);
    if (!html) return '';
    const cfgIdx = html.indexOf('var config');
    if (cfgIdx >= 0) {
        const slice = html.slice(cfgIdx, cfgIdx + 1600).replace(/\\\//g, '/');
        const m = slice.match(/"url"\s*:\s*"(https?:\/\/[^"]+)"/i);
        if (m && m[1] && !/storage\.googleapis\.com\/img\.cjgxs10/i.test(m[1])) {
            return m[1];
        }
    }
    return mediaOf(html);
}

// 解析 lmm21.com 播放页：提取直链或直接映射到其真实 yun.92cj.com 播放器页
function resolveLmmPage(lmmUrl, refPage) {
    const lh = fetchText(lmmUrl, refPage || `${HOST}/`);
    if (!lh) return null;
    const direct = mediaOf(lh);
    if (direct) return { url: direct, referer: lmmUrl };

    const lp = playerAaaa(lh);
    if (lp && lp.url) {
        const lfrom = String(lp.from || '').trim().toLowerCase();
        const lurl = decodePlayer(lp.url);
        if (/^https?:\/\//i.test(lurl) && /\.(m3u8|mp4)(\?|$)/i.test(lurl)) {
            return { url: lurl, referer: lmmUrl };
        }
        const refQ = encodeURIComponent(lmmUrl);
        const vidQ = encodeURIComponent(lurl);
        let iframeUrl = '';
        if (lfrom === 'dpmp4') {
            iframeUrl = `https://yun.92cj.com/mp4hls/?type=mp4&vid=${vidQ}&referer=${refQ}`;
        } else if (lfrom === 'hls') {
            iframeUrl = `https://yun.92cj.com/mp4hls/?type=hls&vid=${vidQ}&referer=${refQ}`;
        } else if (lfrom === 'dpwxv') {
            iframeUrl = `https://yun.92cj.com/yunbox/?type=wxv&vid=${vidQ}&referer=${refQ}`;
        } else if (lfrom === 'migu') {
            iframeUrl = `https://yun.92cj.com/yunbox/?type=migu&vid=${vidQ}&referer=${refQ}`;
        } else if (lfrom === 'iqiyi') {
            iframeUrl = `https://yun.92cj.com/iqiyi.php?url=${vidQ}`;
        }
        if (iframeUrl) {
            return { parse: 1, url: iframeUrl, referer: lmmUrl };
        }
    }
    return { parse: 1, url: lmmUrl, referer: refPage || `${HOST}/` };
}

function resolvePlayPage(playPageUrl) {
    const html = fetchText(playPageUrl, `${HOST}/`);
    const pa = playerAaaa(html);
    if (pa && pa.url) {
        const u = decodePlayer(pa.url);
        const from = String(pa.from || '');
        const vid = String(pa.id || '');
        if (/^https?:\/\//i.test(u) && /\.(m3u8|mp4)(\?|$)/i.test(u)) {
            return { url: u, referer: '' };
        }
        // ndx / 非 URL token（如 ali_xxx）直接走站方 art.php 解析出 1080P MP4 直链
        if (from === 'ndx' || !/^https?:\/\//i.test(u)) {
            const direct = resolveArtPlayer(from || 'ndx', vid, u);
            if (direct) return { url: direct, referer: '' };
        }
        // lmm / lmm21.com 线路：直接解析其真实 yun.92cj.com 播放器页（绕开失效的 ec.php）
        if (/lmm\d*\.com/i.test(u) || from === 'lmm') {
            const res = resolveLmmPage(u, playPageUrl);
            if (res) return res;
        }
        if (/^https?:\/\//i.test(u)) {
            const m2 = mediaOf(fetchText(u, playPageUrl));
            if (m2) return { url: m2, referer: u };
        }
        const artDirect = resolveArtPlayer(from || 'ndx', vid, u);
        if (artDirect) return { url: artDirect, referer: '' };
        if (/^https?:\/\//i.test(u)) {
            return { parse: 1, url: u, referer: playPageUrl };
        }
    }
    const direct = mediaOf(html);
    if (direct) return { url: direct, referer: '' };
    return null;
}

function playHeaders(streamUrl, referer) {
    if (referer && !/ctyunxs\.cn|kechuangai\.com|jxdunrui\.top/i.test(streamUrl)) {
        return { 'User-Agent': UA, Referer: referer };
    }
    return { 'User-Agent': UA };
}

const FILTERS_WITH_AREA = [
    {
        key: 'class',
        name: '类型',
        value: [
            { n: '全部', v: '' }, { n: '热血', v: '热血' }, { n: '战斗', v: '战斗' }, { n: '搞笑', v: '搞笑' },
            { n: '日常', v: '日常' }, { n: '奇幻', v: '奇幻' }, { n: '科幻', v: '科幻' }, { n: '异世界', v: '异世界' },
            { n: '穿越', v: '穿越' }, { n: '恋爱', v: '恋爱' }, { n: '校园', v: '校园' }, { n: '冒险', v: '冒险' },
            { n: '悬疑', v: '悬疑' }, { n: '治愈', v: '治愈' }, { n: '后宫', v: '后宫' }, { n: '百合', v: '百合' },
        ],
    },
    {
        key: 'area',
        name: '地区',
        value: [
            { n: '全部', v: '' }, { n: '日本', v: '日本' }, { n: '中国', v: '中国' }, { n: '美国', v: '美国' }, { n: '韩国', v: '韩国' },
        ],
    },
    {
        key: 'year',
        name: '年份',
        value: [
            { n: '全部', v: '' }, { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' },
            { n: '2023', v: '2023' }, { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' },
            { n: '2019', v: '2019' }, { n: '2018', v: '2018' }, { n: '2017', v: '2017' }, { n: '2016', v: '2016' },
        ],
    },
    {
        key: 'by',
        name: '排序',
        value: [
            { n: '时间', v: 'time' },
            { n: '人气', v: 'hits' },
            { n: '评分', v: 'score' },
        ],
    },
];

// 国漫(5)/美番(6) 一级 Tab 已按地区划分，二级不再重复显示「地区」
const FILTERS_NO_AREA = FILTERS_WITH_AREA.filter((f) => f.key !== 'area');

function showUrl(tid, page, ext) {
    const seg = [tid, '', '', '', '', '', '', '', '', '', '', ''];
    if (ext) {
        if (ext.area) seg[1] = encodeURIComponent(ext.area);
        if (ext.by) seg[2] = ext.by;
        if (ext.class) seg[3] = encodeURIComponent(ext.class);
        if (ext.year) seg[11] = ext.year;
    }
    seg[8] = page > 1 ? String(page) : '';
    return `${HOST}/vodshow/${seg.join('-')}.html`;
}

function init() {}

function home(filter) {
    const cls = [
        { type_id: '1', type_name: 'TV番剧' },
        { type_id: '2', type_name: '剧场电影' },
        { type_id: '5', type_name: '国漫' },
        { type_id: '6', type_name: '美番' },
        { type_id: '4', type_name: '特摄剧' },
        { type_id: '7', type_name: '动态漫画' },
    ];
    const filters = {};
    if (filter) {
        for (let i = 0; i < cls.length; i++) {
            const tid = cls[i].type_id;
            filters[tid] = (tid === '5' || tid === '6') ? FILTERS_NO_AREA : FILTERS_WITH_AREA;
        }
    }
    const list = cards(fetchText(`${HOST}/`)).slice(0, 36);
    return JSON.stringify({ class: cls, filters, list });
}

function homeVod() {
    const list = cards(fetchText(`${HOST}/`)).slice(0, 36);
    return JSON.stringify({ list });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const list = cards(fetchText(showUrl(tid || '1', page, extend || {})));
    return JSON.stringify({
        page,
        pagecount: page + (list.length ? 1 : 0),
        limit: list.length,
        total: list.length,
        list,
    });
}

function search(wd, quick, pg) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const html = fetchText(`${HOST}/vodsearch/-------------.html?wd=${encodeURIComponent(String(wd || '').trim())}&page=${page}`);
    const list = cards(html);
    return JSON.stringify({
        page,
        pagecount: page + (list.length >= 10 ? 1 : 0),
        limit: list.length,
        total: list.length,
        list,
    });
}

function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const url = abs(vodId);
    const html = fetchText(url);
    const name = String(pdfh(html, 'h1&&Text') || '').trim();
    const tabs = pdfa(html, '.module-tab-item').map((t) => String(pdfh(t, '&&Text') || '').replace(/\d+$/, '').trim());
    const blocks = pdfa(html, '.module-tab-content .module-blocklist');
    const named = [];
    for (let i = 0; i < blocks.length; i++) {
        const eps = pdfa(blocks[i], '.sort-item a')
            .map((a) => `${String(pdfh(a, 'a&&Text') || '').trim()}$${pd(a, 'a&&href', url)}`)
            .filter((e) => e.includes('$http'));
        if (eps.length) {
            const tName = tabs[i] || `线路${i + 1}`;
            const priority = /B线|ndx/i.test(tName) ? 2 : /A线|lmm/i.test(tName) ? 0 : 1;
            named.push({ name: tName, eps: eps.join('#'), priority });
        }
    }
    named.sort((a, b) => b.priority - a.priority);

    const ym = html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    const year = ym ? ym[1] : '';
    return JSON.stringify({
        list: [{
            vod_id: url,
            vod_name: name,
            vod_pic: picOf(html),
            vod_year: year,
            vod_remarks: String(pdfh(html, '.video-serial&&Text') || '').trim(),
            vod_content: String(pdfh(html, '.video-info-content&&Text') || pdfh(html, '.video-info-item&&Text') || '').trim().slice(0, 500),
            vod_play_from: named.map((r) => r.name).join('$$$'),
            vod_play_url: named.map((r) => dmRoad(r.eps, name, year)).join('$$$'),
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    const url = abs(dm.id);
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) {
        return JSON.stringify({ parse: 0, url, danmaku: dm.danmaku, header: playHeaders(url, '') });
    }

    const primary = resolvePlayPage(url);
    if (primary && !primary.parse && primary.url) {
        return JSON.stringify({
            parse: 0,
            url: primary.url,
            danmaku: dm.danmaku,
            header: playHeaders(primary.url, primary.referer),
        });
    }

    // 若当前选的是 A 线（-1-）且未直接拿到 MP4/M3U8，先尝试同集 B 线（-2-）获取直链 MP4
    const lineM = url.match(/^(.*\/vodplay\/\d+-)(\d+)(-\d+\.html.*)$/i);
    if (lineM) {
        const altLine = lineM[2] === '1' ? '2' : '1';
        const altUrl = `${lineM[1]}${altLine}${lineM[3]}`;
        const alt = resolvePlayPage(altUrl);
        if (alt && !alt.parse && alt.url) {
            return JSON.stringify({
                parse: 0,
                url: alt.url,
                danmaku: dm.danmaku,
                header: playHeaders(alt.url, alt.referer),
            });
        }
    }

    if (primary && primary.url) {
        return JSON.stringify({
            parse: 1,
            url: primary.url,
            danmaku: dm.danmaku,
            header: { 'User-Agent': UA, Referer: primary.referer || url },
        });
    }
    return JSON.stringify({ parse: 1, url, danmaku: dm.danmaku, header: { 'User-Agent': UA, Referer: `${HOST}/` } });
}

export default { init, home, homeVod, category, detail, search, play };
