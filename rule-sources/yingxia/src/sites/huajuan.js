// [INPUT]: 依赖 ../../sites/_common.js 的基础工具；依赖 ../pan/{common,quark_uc,baidu}.js 的网盘解析能力；依赖运行时 req()
// [OUTPUT]: 默认导出花卷4K片源接口对象 { init, home, homeVod, category, detail, search, play }
// [POS]: rule-sources/yingxia/src/sites 的花卷4K源码入口，经 build.mjs 编译输出至 ../../sites/huajuan.js
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, parseJson, toOptions } from '../../sites/_common.js';
import { VIDEO_EXT_RE, extractAllPanShares, formatSize, readEnvKey } from '../pan/common.js';
import { PROVIDERS, listQuarkOrUcShare, resolvePanDirectUrl } from '../pan/quark_uc.js';
import { listBaiduShare, resolveBaiduDirectUrl } from '../pan/baidu.js';

const DEFAULT_HOST = 'https://www.huanjuanwp.shop';
let host = DEFAULT_HOST;

const CLASSES = [
    { type_id: '22', type_name: '臻彩严选' },
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '3', type_name: '动漫' },
    { type_id: '21', type_name: '综艺' },
];

const GENRES_BY_TYPE = {
    '22': ['喜剧', '爱情', '动作', '科幻', '剧情', '悬疑', '犯罪', '惊悚', '战争', '奇幻', '动画'],
    '1': ['喜剧', '爱情', '动作', '科幻', '剧情', '悬疑', '犯罪', '惊悚', '战争', '奇幻', '动画', '冒险', '恐怖'],
    '2': ['古装', '战争', '青春', '喜剧', '科幻', '犯罪', '动作', '奇幻', '剧情', '悬疑', '爱情', '武侠'],
    '3': ['动画', '奇幻', '冒险', '热血', '科幻', '喜剧', '动作', '校园', '悬疑'],
    '21': ['脱口秀', '真人秀', '搞笑', '音乐', '访谈', '竞演', '生活'],
};
const AREAS = ['大陆', '香港', '台湾', '美国', '日本', '韩国', '英国', '法国', '泰国', '德国', '印度', '其他'];
const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016'];
const SORTS = [
    { n: '时间排序', v: 'time' },
    { n: '人气排序', v: 'hits' },
    { n: '评分排序', v: 'score' },
];

function buildFilters() {
    const out = {};
    for (let i = 0; i < CLASSES.length; i++) {
        const tid = CLASSES[i].type_id;
        out[tid] = [
            { key: 'class', name: '剧情', value: toOptions(GENRES_BY_TYPE[tid] || GENRES_BY_TYPE['1']) },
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
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
    );
}

function normalizeSlashList(rawHtml) {
    const text = stripTags(rawHtml);
    if (!text) return '';
    const seen = {};
    const parts = text.split(/\s*\/\s*/);
    const out = [];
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
        `<span[^>]*class="module-info-item-title"[^>]*>${label}[：:]\\s*<\\/span>\\s*<div[^>]*class="module-info-item-content"[^>]*>([\\s\\S]*?)<\\/div>`,
        'i'
    );
    const m = String(html || '').match(re);
    return m ? normalizeSlashList(m[1]) : '';
}

function extractDetailClasses(html) {
    const out = [];
    const seen = {};
    const re = /<a[^>]+href="[^"]*\/vod\/show\/class\/[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(String(html || ''))) !== null) {
        const name = stripTags(m[1]);
        if (!name || seen[name]) continue;
        seen[name] = 1;
        out.push(name);
    }
    return out.join(' / ');
}

function extractDetailMeta(html, vodId) {
    const tm = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
    const vodName = stripTags(tm ? tm[1] : '').replace(/[-_｜|].*$/, '').trim() || `影片 ${vodId}`;

    const posterBox = (
        html.match(/class="module-info-poster"[\s\S]{0,800}<img[^>]+>/i)
        || html.match(/class="module-item-pic"[\s\S]{0,600}<img[^>]+>/i)
        || ['']
    )[0];
    const pm = posterBox.match(/\bdata-original="([^"]+)"/i)
        || posterBox.match(/\bdata-src="([^"]+)"/i)
        || posterBox.match(/\bsrc="([^"]+)"/i);
    const rawPic = pm ? pm[1] : '';
    const vodPic = rawPic && !/lazy\.svg$/i.test(rawPic) ? absUrl(rawPic, host) : '';

    const ym = html.match(/\/year\/(\d{4})\.html/i);
    const am = html.match(/\/area\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
    const cm = html.match(/class="module-info-introduction-content"[^>]*>([\s\S]*?)<\/div>/i);

    const episodes = extractInfoField(html, '集数');
    const note = extractInfoField(html, '备注');
    const updated = extractInfoField(html, '更新');
    const remarksParts = [];
    if (episodes) remarksParts.push(episodes);
    if (note && note !== episodes) remarksParts.push(note);

    return {
        vod_id: vodId,
        vod_name: vodName,
        vod_pic: vodPic,
        type_name: extractDetailClasses(html),
        vod_year: ym ? ym[1] : '',
        vod_area: stripTags(am ? am[1] : ''),
        vod_director: extractInfoField(html, '导演'),
        vod_actor: extractInfoField(html, '主演'),
        vod_remarks: remarksParts.join(' · ') || updated,
        vod_time: updated,
        vod_content: stripTags(cm ? cm[1] : ''),
    };
}

function fetchHtml(url) {
    const res = req(url, {
        headers: {
            'User-Agent': UA,
            Referer: `${host}/`,
            'Accept-Language': 'zh-CN,zh;q=0.9',
        },
        timeout: 12000,
    });
    return (res && res.content) || '';
}

function parsePosterCards(html, limit) {
    const list = [];
    const seen = {};
    const matches = String(html || '').match(/<a\b[^>]*class="[^"]*module-poster-item[^"]*"[^>]*>[\s\S]*?<\/a>/gi) || [];
    for (let i = 0; i < matches.length && list.length < limit; i++) {
        const block = matches[i];
        const hm = block.match(/href="([^"]*\/vod\/detail\/id\/(\d+)\.html)"/i);
        if (!hm) continue;
        const vodId = hm[2];
        if (seen[vodId]) continue;
        const tm = block.match(/<a\b[^>]*title="([^"]+)"/i)
            || block.match(/class="module-poster-item-title"[^>]*>([\s\S]*?)<\/div>/i)
            || block.match(/<img[^>]+alt="([^"]+)"/i);
        const vodName = stripTags(tm ? tm[1] : '');
        if (!vodName) continue;
        const im = block.match(/<img[^>]+data-original="([^"]+)"/i)
            || block.match(/<img[^>]+data-src="([^"]+)"/i)
            || block.match(/<img[^>]+src="([^"]+)"/i);
        const rawPic = im ? im[1] : '';
        const nm = block.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: rawPic && !/lazy\.svg$/i.test(rawPic) ? absUrl(rawPic, host) : '',
            vod_remarks: stripTags(nm ? nm[1] : ''),
        });
    }
    return list;
}

function parseSearchCards(html) {
    const list = [];
    const seen = {};
    const parts = String(html || '').split(/<div\s+class="module-card-item[^"]*"/i);
    for (let i = 1; i < parts.length; i++) {
        const chunk = parts[i].slice(0, 3200);
        const hm = chunk.match(/href="([^"]*\/vod\/detail\/id\/(\d+)\.html)"/i);
        if (!hm) continue;
        const vodId = hm[2];
        if (seen[vodId]) continue;
        const tm = chunk.match(/class="module-card-item-title"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)
            || chunk.match(/<img[^>]+alt="([^"]+)"/i);
        const vodName = stripTags(tm ? tm[1] : '');
        if (!vodName) continue;
        const im = chunk.match(/<img[^>]+data-original="([^"]+)"/i)
            || chunk.match(/<img[^>]+data-src="([^"]+)"/i)
            || chunk.match(/<img[^>]+src="([^"]+)"/i);
        const rawPic = im ? im[1] : '';
        const nm = chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: rawPic && !/lazy\.svg$/i.test(rawPic) ? absUrl(rawPic, host) : '',
            vod_remarks: stripTags(nm ? nm[1] : ''),
        });
    }
    return list.length ? list : parsePosterCards(html, 60);
}

function parsePageCount(html, curPage) {
    const pm = String(html || '').match(/id="page"[\s\S]{0,2500}<\/div>/i);
    const scope = pm ? pm[0] : '';
    let maxP = curPage;
    const re = /\/page\/(\d+)(?:\/|\.html)/gi;
    let m;
    while ((m = re.exec(scope)) !== null) {
        const p = parseInt(m[1], 10);
        if (p > maxP) maxP = p;
    }
    return maxP;
}

function init(cfg) {
    const ext = typeof cfg === 'string' ? cfg.trim() : '';
    if (/^https?:\/\//i.test(ext)) {
        host = ext.replace(/\/+$/, '');
    }
    return '';
}

function home() {
    const html = fetchHtml(`${host}/`);
    return JSON.stringify({
        class: CLASSES,
        filters: buildFilters(),
        list: parsePosterCards(html, 40),
    });
}

function homeVod() {
    const html = fetchHtml(`${host}/`);
    return JSON.stringify({ list: parsePosterCards(html, 40) });
}

function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ext = typeof extend === 'string' ? parseJson(extend, {}) : (extend || {});
    const parts = [];
    if (ext.area) parts.push('area', encodeURIComponent(ext.area));
    if (ext.by) parts.push('by', encodeURIComponent(ext.by));
    if (ext.class) parts.push('class', encodeURIComponent(ext.class));
    parts.push('id', encodeURIComponent(String(tid || '1')));
    if (page > 1) parts.push('page', String(page));
    if (ext.year) parts.push('year', encodeURIComponent(ext.year));

    const html = fetchHtml(`${host}/index.php/vod/show/${parts.join('/')}.html`);
    const list = parsePosterCards(html, 60);
    const pagecount = parsePageCount(html, page);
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
    const html = fetchHtml(`${host}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`);
    const list = parseSearchCards(html);
    const pagecount = parsePageCount(html, page);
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

    const html = fetchHtml(`${host}/index.php/vod/detail/id/${encodeURIComponent(vodId)}.html`);
    const meta = extractDetailMeta(html, vodId);
    const shares = extractAllPanShares(html);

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
