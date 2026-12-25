// [INPUT]: 依赖 ../../sites/_common.js 的基础工具；依赖 ../pan/{common,quark_uc,baidu}.js 的网盘解析能力；依赖运行时 req()
// [OUTPUT]: 默认导出玩偶哥哥4K片源接口对象 { init, home, homeVod, category, detail, search, play }
// [POS]: rule-sources/yingxia/src/sites 的玩偶哥哥4K源码入口（JS 版，替代 csp_WoGGGuard JAR），经 build.mjs 编译输出至 ../../sites/wogg.js
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, parseJson, toOptions } from '../../sites/_common.js';
import { VIDEO_EXT_RE, extractAllPanShares, formatSize, readEnvKey } from '../pan/common.js';
import { PROVIDERS, listQuarkOrUcShare, resolvePanDirectUrl } from '../pan/quark_uc.js';
import { listBaiduShare, resolveBaiduDirectUrl } from '../pan/baidu.js';

// 镜像与分类对齐 CatPaw 版 wogg（rule-sources/catpaw/src/sites/wogg.js）
const DEFAULT_MIRRORS = [
    'https://tv.yydsys.top',
    'https://www.wogg.net',
    'https://wogg.xxooo.cf',
    'https://woggpan.333232.xyz',
    'https://wogg.link',
];

const DEFAULT_CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '4', type_name: '动漫' },
    { type_id: '3', type_name: '综艺' },
    { type_id: '5', type_name: '短剧' },
    { type_id: '20', type_name: '纪录片' },
];

const GENRES_BY_NAME = {
    电影: ['喜剧', '爱情', '动作', '科幻', '剧情', '悬疑', '犯罪', '惊悚', '战争', '奇幻', '动画', '冒险', '恐怖'],
    剧集: ['古装', '战争', '青春', '喜剧', '科幻', '犯罪', '动作', '奇幻', '剧情', '悬疑', '爱情', '武侠'],
    动漫: ['动画', '奇幻', '冒险', '热血', '科幻', '喜剧', '动作', '校园', '悬疑'],
    综艺: ['脱口秀', '真人秀', '搞笑', '音乐', '访谈', '竞演', '生活'],
    短剧: ['古装', '都市', '逆袭', '悬疑', '甜宠', '战神', '穿越', '奇幻'],
    纪录片: ['自然', '历史', '人文', '科技', '社会', '美食', '探险'],
};
const AREAS = ['大陆', '香港', '台湾', '美国', '日本', '韩国', '英国', '法国', '泰国', '德国', '印度', '其他'];
const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016'];
const SORTS = [
    { n: '时间排序', v: 'time' },
    { n: '人气排序', v: 'hits' },
    { n: '评分排序', v: 'score' },
];

let mirrors = DEFAULT_MIRRORS.slice();
let active = null; // { origin, mode: 'indexphp'|'rewrite', homeHtml, checkedAt }

function buildFilters(classes) {
    const out = {};
    for (let i = 0; i < classes.length; i++) {
        const tid = classes[i].type_id;
        out[tid] = [
            { key: 'class', name: '剧情', value: toOptions(GENRES_BY_NAME[classes[i].type_name] || GENRES_BY_NAME['电影']) },
            { key: 'area', name: '地区', value: toOptions(AREAS) },
            { key: 'year', name: '年份', value: toOptions(YEARS) },
            { key: 'by', name: '排序', value: SORTS },
        ];
    }
    return out;
}

function stripTags(s) {
    return clean(
        String(s || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&quot;/gi, '"')
            .replace(/&#39;/gi, "'")
    );
}

function fetchHtml(url, referer) {
    try {
        const res = req(url, {
            headers: {
                'User-Agent': UA,
                Referer: referer || `${mirrors[0]}/`,
                'Accept-Language': 'zh-CN,zh;q=0.9',
            },
            timeout: 12000,
        });
        return { code: (res && res.code) || 0, html: (res && res.content) || '' };
    } catch {
        return { code: 0, html: '' };
    }
}

function isBlockPage(code, html) {
    if (code === 403 || code === 503 || code === 520 || code === 522) return true;
    return /Just a moment|cf-browser-verification|challenges\.cloudflare\.com/i.test(String(html || '').slice(0, 4000));
}

function isValidCmsHtml(html) {
    return /module-item|module-poster-item|vod\/detail|voddetail|vod\/type|vodtype/i.test(String(html || ''));
}

function detectMode(html) {
    return /\/index\.php\/vod\/(?:detail|type|show)\//i.test(html) ? 'indexphp' : 'rewrite';
}

function resolveMirror(force) {
    if (!force && active && Date.now() - active.checkedAt < 10 * 60 * 1000) return active;
    for (let i = 0; i < mirrors.length; i++) {
        const origin = mirrors[i];
        const r = fetchHtml(`${origin}/`, `${origin}/`);
        if ((r.code === 200 || !r.code) && r.html && !isBlockPage(r.code, r.html) && isValidCmsHtml(r.html)) {
            active = { origin, mode: detectMode(r.html), homeHtml: r.html, checkedAt: Date.now() };
            return active;
        }
    }
    active = {
        origin: mirrors[0],
        mode: 'indexphp',
        homeHtml: '',
        checkedAt: Date.now() - 9 * 60 * 1000,
    };
    return active;
}

function fetchPage(buildPath) {
    let m = resolveMirror(false);
    let r = fetchHtml(buildPath(m.origin, m.mode), `${m.origin}/`);
    if (r.html && !isBlockPage(r.code, r.html)) return { mirror: m, html: r.html };
    m = resolveMirror(true);
    r = fetchHtml(buildPath(m.origin, m.mode), `${m.origin}/`);
    return { mirror: m, html: r.html };
}

function normalizeClassName(raw) {
    const name = stripTags(raw).replace(/^(?:多多|玩偶|木偶|小米|蜡笔|欧歌|花卷)/, '').replace(/片库$/, '').trim();
    return name === '纪录' ? '纪录片' : name;
}

function parseClasses(html) {
    const found = [];
    const seen = {};
    const re = /<a[^>]+href="([^"]*(?:\/vod\/type\/id\/(\d+)\.html|\/vodtype\/(\d+)\.html))"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(String(html || ''))) !== null) {
        const tid = m[2] || m[3];
        const name = normalizeClassName(m[4]);
        if (!tid || !name || seen[tid]) continue;
        if (/首页|留言|排行|专题|公告|求片|登录|注册|历史|最近/.test(name)) continue;
        seen[tid] = 1;
        found.push({ type_id: tid, type_name: name });
    }
    return found.length >= 2 ? found : DEFAULT_CLASSES;
}

function extractVodId(href) {
    const m = String(href || '').match(/\/vod\/detail\/id\/(\d+)\.html/i)
        || String(href || '').match(/\/voddetail\/(\d+)\.html/i);
    return m ? m[1] : '';
}

function picOf(block, origin) {
    const im = block.match(/<img[^>]+data-original="([^"]+)"/i)
        || block.match(/<img[^>]+data-src="([^"]+)"/i)
        || block.match(/<img[^>]+src="([^"]+)"/i);
    const raw = im ? im[1] : '';
    return raw && !/lazy\.svg$/i.test(raw) ? absUrl(raw, origin) : '';
}

function parseItems(html, origin, limit) {
    const list = [];
    const seen = {};
    const src = String(html || '');

    // MXTheme 模板（module-poster-item）
    const mx = src.match(/<a\b[^>]*class="[^"]*module-poster-item[^"]*"[^>]*>[\s\S]*?<\/a>/gi) || [];
    for (let i = 0; i < mx.length && list.length < limit; i++) {
        const block = mx[i];
        const hm = block.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
        const vodId = hm ? extractVodId(hm[1]) : '';
        if (!vodId || seen[vodId]) continue;
        const tm = block.match(/<a\b[^>]*title="([^"]+)"/i)
            || block.match(/class="module-poster-item-title"[^>]*>([\s\S]*?)<\/div>/i)
            || block.match(/<img[^>]+alt="([^"]+)"/i);
        const vodName = stripTags(tm ? tm[1] : '');
        if (!vodName) continue;
        const nm = block.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i)
            || block.match(/<div\s+class="module-item-text">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({ vod_id: vodId, vod_name: vodName, vod_pic: picOf(block, origin), vod_remarks: stripTags(nm ? nm[1] : '') });
    }
    if (list.length) return list;

    // 玩偶经典模板（module-item）
    const parts = src.split(/<div\s+class="module-item"/i);
    for (let i = 1; i < parts.length && list.length < limit; i++) {
        const chunk = parts[i].slice(0, 2600);
        const hm = chunk.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
        const vodId = hm ? extractVodId(hm[1]) : '';
        if (!vodId || seen[vodId]) continue;
        const tm = chunk.match(/class="module-item-style video-name"[\s\S]*?<a[^>]*title="([^"]+)"/i)
            || chunk.match(/class="module-item-style video-name"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)
            || chunk.match(/<img[^>]+alt="([^"]+)"/i);
        const vodName = stripTags(tm ? tm[1] : '');
        if (!vodName) continue;
        const nm = chunk.match(/<div\s+class="module-item-text">([\s\S]*?)<\/div>/i)
            || chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        let remarks = stripTags(nm ? nm[1] : '');
        if (!remarks) {
            const cap = chunk.match(/<div\s+class="module-item-caption">([\s\S]*?)<\/div>/i);
            if (cap) {
                const spans = [];
                const sre = /<span[^>]*>([\s\S]*?)<\/span>/gi;
                let sm;
                while ((sm = sre.exec(cap[1])) !== null) {
                    const t = stripTags(sm[1]);
                    if (t) spans.push(t);
                }
                remarks = spans.join(' · ');
            }
        }
        seen[vodId] = 1;
        list.push({ vod_id: vodId, vod_name: vodName, vod_pic: picOf(chunk, origin), vod_remarks: remarks });
    }
    return list;
}

function parseSearchItems(html, origin) {
    const list = [];
    const seen = {};
    const parts = String(html || '').split(/<div\s+class="(?:module-search-item|module-card-item[^"]*)"/i);
    for (let i = 1; i < parts.length; i++) {
        const chunk = parts[i].slice(0, 3200);
        const hm = chunk.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
        const vodId = hm ? extractVodId(hm[1]) : '';
        if (!vodId || seen[vodId]) continue;
        const tm = chunk.match(/class="module-card-item-title"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)
            || chunk.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)
            || chunk.match(/<img[^>]+alt="([^"]+)"/i);
        const vodName = stripTags(tm ? tm[1] : '');
        if (!vodName) continue;
        const nm = chunk.match(/<a[^>]+class="video-serial"[^>]*>([\s\S]*?)<\/a>/i)
            || chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({ vod_id: vodId, vod_name: vodName, vod_pic: picOf(chunk, origin), vod_remarks: stripTags(nm ? nm[1] : '') });
    }
    return list.length ? list : parseItems(html, origin, 60);
}

function parsePageCount(html, curPage) {
    const pm = String(html || '').match(/id="page"[\s\S]{0,2500}<\/div>/i);
    const scope = pm ? pm[0] : '';
    let maxP = curPage;
    const re = /(?:\/page\/(\d+)(?:\/|\.html)|---(\d+)---\.html)/gi;
    let m;
    while ((m = re.exec(scope)) !== null) {
        const p = parseInt(m[1] || m[2], 10);
        if (p > maxP) maxP = p;
    }
    return maxP;
}

function normalizeSlashList(rawHtml) {
    const text = stripTags(rawHtml);
    if (!text) return '';
    const seen = {};
    const out = [];
    const parts = text.split(/\s*\/\s*/);
    for (let i = 0; i < parts.length; i++) {
        const token = clean(parts[i]);
        if (!token || seen[token]) continue;
        seen[token] = 1;
        out.push(token);
    }
    return out.join(' / ');
}

function extractInfoField(html, label) {
    const re = new RegExp(
        `<span[^>]*>${label}[：:]\\s*<\\/span>\\s*<div[^>]*>([\\s\\S]*?)<\\/div>`,
        'i'
    );
    const m = String(html || '').match(re);
    return m ? normalizeSlashList(m[1]) : '';
}

function extractDetailMeta(html, vodId, origin) {
    const tm = html.match(/<h1[^>]+class="page-title"[^>]*>([\s\S]*?)<\/h1>/i)
        || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
        || html.match(/<title>([\s\S]*?)<\/title>/i);
    const vodName = stripTags(tm ? tm[1] : '').replace(/[-_｜|].*$/, '').trim() || `影片 ${vodId}`;

    const posterBox = (
        html.match(/class="(?:video-cover|module-info-poster|module-item-pic)"[\s\S]{0,800}<img[^>]+>/i) || ['']
    )[0];

    const ym = html.match(/\/year\/(\d{4})\.html/i)
        || html.match(/年代[：:]\s*<\/span>[\s\S]{0,120}?(\d{4})/i);
    const am = html.match(/\/area\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
    const cm = html.match(/class="video-info-item video-info-content[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
        || html.match(/class="module-info-introduction-content"[^>]*>([\s\S]*?)<\/div>/i)
        || html.match(/class="sqjj_a"[^>]*>([\s\S]*?)<\/span>/i);

    const classTags = [];
    const seenTags = {};
    const classRe = /<a[^>]+href="[^"]*\/vod\/show\/class\/[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    let ctm;
    while ((ctm = classRe.exec(html)) !== null) {
        const t = stripTags(ctm[1]);
        if (t && !seenTags[t]) {
            seenTags[t] = 1;
            classTags.push(t);
        }
    }
    const typeTag = html.match(/<span\s+class="video-tag-icon">([\s\S]*?)<\/span>/i);

    const episodes = extractInfoField(html, '集数');
    const note = extractInfoField(html, '备注');
    const updated = extractInfoField(html, '更新');
    const remarksParts = [];
    if (episodes) remarksParts.push(episodes);
    if (note && note !== episodes) remarksParts.push(note);

    return {
        vod_id: vodId,
        vod_name: vodName,
        vod_pic: picOf(posterBox, origin),
        type_name: classTags.length ? classTags.join(' / ') : stripTags(typeTag ? typeTag[1] : ''),
        vod_year: ym ? ym[1] : '',
        vod_area: stripTags(am ? am[1] : ''),
        vod_director: extractInfoField(html, '导演'),
        vod_actor: extractInfoField(html, '主演'),
        vod_remarks: remarksParts.join(' · ') || updated,
        vod_time: updated,
        vod_content: stripTags(cm ? cm[1] : ''),
    };
}

function showUrl(origin, mode, tid, page, ext) {
    if (mode === 'rewrite') {
        const segs = [
            encodeURIComponent(tid),
            encodeURIComponent(ext.area || ''),
            encodeURIComponent(ext.by || ''),
            encodeURIComponent(ext.class || ''),
            '', '', '', '', String(page), '', '',
            encodeURIComponent(ext.year || ''),
        ];
        return `${origin}/vodshow/${segs.join('-')}.html`;
    }
    const parts = [];
    if (ext.area) parts.push('area', encodeURIComponent(ext.area));
    if (ext.by) parts.push('by', encodeURIComponent(ext.by));
    if (ext.class) parts.push('class', encodeURIComponent(ext.class));
    parts.push('id', encodeURIComponent(tid));
    if (page > 1) parts.push('page', String(page));
    if (ext.year) parts.push('year', encodeURIComponent(ext.year));
    return `${origin}/index.php/vod/show/${parts.join('/')}.html`;
}

function init(cfg) {
    const ext = typeof cfg === 'string' ? cfg.trim() : '';
    if (/^https?:\/\//i.test(ext)) {
        const custom = ext.replace(/\/+$/, '');
        mirrors = [custom].concat(DEFAULT_MIRRORS.filter((m) => m !== custom));
        active = null;
    }
    return '';
}

function home() {
    const m = resolveMirror(false);
    const html = m.homeHtml || fetchPage((origin) => `${origin}/`).html;
    const classes = parseClasses(html);
    return JSON.stringify({
        class: classes,
        filters: buildFilters(classes),
        list: parseItems(html, m.origin, 60),
    });
}

function homeVod() {
    const m = resolveMirror(false);
    const html = m.homeHtml || fetchPage((origin) => `${origin}/`).html;
    return JSON.stringify({ list: parseItems(html, m.origin, 60) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ext = typeof extend === 'string' ? parseJson(extend, {}) : (extend || {});
    const typeId = String(tid || '1');
    const r = fetchPage((origin, mode) => showUrl(origin, mode, typeId, page, ext));
    const list = parseItems(r.html, r.mirror.origin, 80);
    const pagecount = parsePageCount(r.html, page);
    return JSON.stringify({
        page,
        pagecount,
        limit: list.length,
        total: pagecount * Math.max(list.length, 1),
        list,
    });
}

function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) {
        return JSON.stringify({ page, pagecount: 1, limit: 0, total: 0, list: [] });
    }
    const enc = encodeURIComponent(keyword);
    const r = fetchPage((origin, mode) => (mode === 'rewrite'
        ? `${origin}/vodsearch/${enc}----------${page}---.html`
        : `${origin}/index.php/vod/search/page/${page}/wd/${enc}.html`));
    const list = parseSearchItems(r.html, r.mirror.origin);
    const pagecount = parsePageCount(r.html, page);
    return JSON.stringify({
        page,
        pagecount,
        limit: list.length,
        total: list.length,
        list,
    });
}

function detail(id) {
    const vodId = String(Array.isArray(id) ? id[0] : id || '').trim();
    if (!vodId) return JSON.stringify({ list: [] });

    const r = fetchPage((origin, mode) => (mode === 'rewrite'
        ? `${origin}/voddetail/${encodeURIComponent(vodId)}.html`
        : `${origin}/index.php/vod/detail/id/${encodeURIComponent(vodId)}.html`));
    const meta = extractDetailMeta(r.html, vodId, r.mirror.origin);
    const shares = extractAllPanShares(r.html);

    const playFrom = [];
    const playUrl = [];
    const counts = { quark: 0, uc: 0, baidu: 0 };
    let lastErr = '';

    for (let i = 0; i < shares.length; i++) {
        const share = shares[i];
        if (share.provider === 'baidu') {
            const listed = listBaiduShare(share);
            if (!listed.ok || !listed.videos.length) {
                if (listed.message) lastErr = listed.message;
                continue;
            }
            counts.baidu += 1;
            const lineName = counts.baidu > 1 ? `百度4K#${counts.baidu}` : '百度4K';
            const eps = [];
            for (let j = 0; j < listed.videos.length; j++) {
                const v = listed.videos[j];
                const base = v.name.replace(VIDEO_EXT_RE, '').replace(/[$#]/g, ' ').trim() || `第${j + 1}集`;
                const sz = formatSize(v.size);
                const label = sz ? `${base} [${sz}]` : base;
                const payload = ['baidu', listed.shareUk, listed.shareId, listed.randsk, listed.rawCode, v.fsId]
                    .map(encodeURIComponent)
                    .join('|');
                eps.push(`${label}$${payload}`);
            }
            playFrom.push(lineName);
            playUrl.push(dmRoad(eps.join('#'), meta.vod_name, meta.vod_year));
        } else {
            const listed = listQuarkOrUcShare(share, '');
            if (!listed.ok || !listed.videos.length) {
                if (listed.message) lastErr = listed.message;
                continue;
            }
            counts[share.provider] += 1;
            const baseLabel = PROVIDERS[share.provider].label;
            const lineName = counts[share.provider] > 1 ? `${baseLabel}#${counts[share.provider]}` : baseLabel;
            const eps = [];
            for (let j = 0; j < listed.videos.length; j++) {
                const v = listed.videos[j];
                const base = v.name.replace(VIDEO_EXT_RE, '').replace(/[$#]/g, ' ').trim() || `第${j + 1}集`;
                const sz = formatSize(v.size);
                const label = sz ? `${base} [${sz}]` : base;
                const payload = [share.provider, listed.pwdId, listed.stoken, v.fid, v.token]
                    .map(encodeURIComponent)
                    .join('|');
                eps.push(`${label}$${payload}`);
            }
            playFrom.push(lineName);
            playUrl.push(dmRoad(eps.join('#'), meta.vod_name, meta.vod_year));
        }
    }

    const fallbackMsg = lastErr ? `分享暂不可用(${lastErr.replace(/[$#]/g, ' ')})` : '暂无可用网盘资源';
    return JSON.stringify({
        list: [{
            ...meta,
            vod_play_from: playFrom.length ? playFrom.join('$$$') : '提示',
            vod_play_url: playUrl.length ? playUrl.join('$$$') : `${fallbackMsg}$none`,
        }],
    });
}

async function play(flag, id) {
    const dm = dmOf(id);
    if (!dm.id || dm.id === 'none') {
        return JSON.stringify({ parse: 0, url: '', danmaku: dm.danmaku });
    }
    const parts = String(dm.id).split('|').map(decodeURIComponent);
    const providerKey = parts[0];

    if (providerKey === 'baidu' && parts.length >= 6) {
        const baiduCookie = readEnvKey('baidu_cookie');
        if (!baiduCookie) {
            return JSON.stringify({
                parse: 0,
                url: '',
                danmaku: dm.danmaku,
                msg: '未获取百度网盘登录态，请在映匣「设置 › 网盘账号」登录百度网盘并允许本订阅访问。',
            });
        }
        const resolved = await resolveBaiduDirectUrl(parts[1], parts[2], parts[3], parts[4], parts[5], baiduCookie);
        const out = {
            parse: 0,
            url: resolved.url || '',
            danmaku: dm.danmaku,
            header: resolved.header || { 'User-Agent': 'netdisk', Cookie: baiduCookie },
        };
        if (resolved.msg) out.msg = resolved.msg;
        return JSON.stringify(out);
    }

    const cfg = PROVIDERS[providerKey];
    if (!cfg || parts.length < 5) {
        return JSON.stringify({ parse: 0, url: '', danmaku: dm.danmaku });
    }

    const cookie = readEnvKey(cfg.cookieKey);
    if (!cookie) {
        return JSON.stringify({
            parse: 0,
            url: '',
            danmaku: dm.danmaku,
            msg: `未获取${cfg.label}登录态，请在映匣「设置 › 网盘账号」登录并允许本订阅访问。`,
        });
    }

    const resolved = await resolvePanDirectUrl(providerKey, parts[1], parts[2], parts[3], parts[4], cookie);
    const out = {
        parse: 0,
        url: resolved.url || '',
        danmaku: dm.danmaku,
        header: {
            'User-Agent': cfg.ua,
            Referer: cfg.referer,
            Cookie: cookie,
        },
    };
    if (resolved.msg) out.msg = resolved.msg;
    return JSON.stringify(out);
}

export default { init, home, homeVod, category, detail, search, play };
