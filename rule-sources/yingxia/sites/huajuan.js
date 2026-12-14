// 花卷4K｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.huanjuanwp.shop — 4K 夸克网盘直连（通过映匣原生 ENV.get('quark_cookie') 读取网盘登录态）+ 弹幕

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, parseJson, toOptions } from './_common.js';

const DEFAULT_HOST = 'https://www.huanjuanwp.shop';
const QUARK_API = 'https://drive-pc.quark.cn';
const QUARK_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) quark-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch';
const TEMP_DIR_NAME = 'YingxiaTemp';
const VIDEO_EXT_RE = /\.(?:mp4|mkv|avi|mov|wmv|flv|webm|m4v|ts|m2ts|rmvb|mpg|mpeg)$/i;

let host = DEFAULT_HOST;
let cachedSaveDirId = '';
let cachedCookieKey = '';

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
        const nm = block.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: im ? absUrl(im[1], host) : '',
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
        const nm = chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
        seen[vodId] = 1;
        list.push({
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: im ? absUrl(im[1], host) : '',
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

function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n >= 1073741824) return `${(n / 1073741824).toFixed(1)}GB`;
    if (n >= 1048576) return `${Math.round(n / 1048576)}MB`;
    return `${Math.round(n / 1024)}KB`;
}

function naturalCompare(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'zh-CN', { numeric: true, sensitivity: 'base' });
}

function readQuarkCookie() {
    try {
        if (typeof ENV !== 'undefined' && ENV && typeof ENV.get === 'function') {
            return String(ENV.get('quark_cookie') || '').trim();
        }
    } catch {}
    return '';
}

function quarkReq(path, method, cookie, bodyObj) {
    const headers = {
        'User-Agent': QUARK_UA,
        Referer: 'https://pan.quark.cn/',
        Origin: 'https://pan.quark.cn',
        Accept: 'application/json, text/plain, */*',
    };
    if (cookie) headers.Cookie = cookie;
    const opts = { method: method || 'GET', headers, timeout: 12000 };
    if (bodyObj !== undefined) {
        headers['Content-Type'] = 'application/json';
        opts.data = JSON.stringify(bodyObj);
    }
    const res = req(`${QUARK_API}${path}`, opts);
    return parseJson(res && res.content, {}) || {};
}

function extractQuarkShares(html) {
    const out = [];
    const seen = {};
    const re = /https?:\/\/pan\.quark\.cn\/s\/([a-zA-Z0-9]+)(?:\?[^"'\s<>]*)?/gi;
    let m;
    while ((m = re.exec(String(html || ''))) !== null) {
        const pwdId = m[1];
        if (seen[pwdId]) continue;
        seen[pwdId] = 1;
        const full = m[0];
        const pm = full.match(/[?&](?:pwd|passcode)=([a-zA-Z0-9]+)/i);
        out.push({ pwdId, passcode: pm ? pm[1] : '' });
        if (out.length >= 4) break;
    }
    return out;
}

function listQuarkShareVideos(share, cookie) {
    const tokRes = quarkReq('/1/clouddrive/share/sharepage/token?pr=ucpro&fr=pc', 'POST', cookie, {
        pwd_id: share.pwdId,
        passcode: share.passcode || '',
    });
    if (Number(tokRes.code) !== 0 || !tokRes.data || !tokRes.data.stoken) {
        return null;
    }
    const stoken = String(tokRes.data.stoken);
    const videos = [];

    function walk(pdirFid, depth) {
        if (depth > 3 || videos.length >= 120) return;
        const qs = `pr=ucpro&fr=pc&pwd_id=${encodeURIComponent(share.pwdId)}&stoken=${encodeURIComponent(stoken)}&pdir_fid=${encodeURIComponent(pdirFid)}&force=0&_page=1&_size=100&_fetch_banner=0&_fetch_share=0&_fetch_total=1&_sort=file_type:asc,file_name:asc`;
        const pageRes = quarkReq(`/1/clouddrive/share/sharepage/detail?${qs}`, 'GET', cookie);
        const items = (pageRes && pageRes.data && pageRes.data.list) || [];
        for (let i = 0; i < items.length && videos.length < 120; i++) {
            const it = items[i];
            if (!it || !it.fid) continue;
            const fname = String(it.file_name || '');
            if (it.dir) {
                if (!/广告|宣传|字幕|福利|二维码|关注/i.test(fname)) {
                    walk(String(it.fid), depth + 1);
                }
            } else if (VIDEO_EXT_RE.test(fname) || Number(it.category) === 1) {
                videos.push({
                    fid: String(it.fid),
                    token: String(it.share_fid_token || ''),
                    name: fname,
                    size: Number(it.size || 0),
                });
            }
        }
    }

    walk('0', 0);
    videos.sort((a, b) => naturalCompare(a.name, b.name));
    return { pwdId: share.pwdId, stoken, videos };
}

function ensureSaveDir(cookie) {
    const key = cookie.slice(0, 32) + ':' + cookie.length;
    if (cachedSaveDirId && cachedCookieKey === key) return cachedSaveDirId;
    const listRes = quarkReq(
        '/1/clouddrive/file/sort?pr=ucpro&fr=pc&pdir_fid=0&_page=1&_size=100&_fetch_total=1&_fetch_sub_dirs=0&_sort=file_type:asc,updated_at:desc',
        'GET',
        cookie
    );
    if (Number(listRes.code) !== 0) return '';
    const items = (listRes.data && listRes.data.list) || [];
    for (let i = 0; i < items.length; i++) {
        if (items[i] && items[i].dir && items[i].file_name === TEMP_DIR_NAME && items[i].fid) {
            cachedSaveDirId = String(items[i].fid);
            cachedCookieKey = key;
            return cachedSaveDirId;
        }
    }
    const createRes = quarkReq('/1/clouddrive/file?pr=ucpro&fr=pc', 'POST', cookie, {
        pdir_fid: '0',
        file_name: TEMP_DIR_NAME,
        pdir_save_all: false,
        scene: 'link',
    });
    if (Number(createRes.code) === 0 && createRes.data && createRes.data.fid) {
        cachedSaveDirId = String(createRes.data.fid);
        cachedCookieKey = key;
        return cachedSaveDirId;
    }
    return '';
}

function resolveQuarkDirectUrl(pwdId, stoken, fid, shareFidToken, cookie) {
    const dirId = ensureSaveDir(cookie);
    if (!dirId) return { url: '', msg: '夸克登录态失效，请在映匣「设置 › 网盘账号」重新登录夸克。' };

    const saveRes = quarkReq('/1/clouddrive/share/sharepage/save?pr=ucpro&fr=pc', 'POST', cookie, {
        fid_list: [fid],
        fid_token_list: [shareFidToken],
        to_pdir_fid: dirId,
        pwd_id: pwdId,
        stoken,
        pdir_fid: '0',
        scene: 'link',
    });

    let targetFid = '';
    let shouldDelete = false;
    if (Number(saveRes.code) === 41017) {
        // Own share: play directly via fid
        targetFid = fid;
    } else if (Number(saveRes.code) === 0 && saveRes.data && saveRes.data.task_id) {
        const taskId = String(saveRes.data.task_id);
        for (let i = 0; i < 12; i++) {
            const tRes = quarkReq(
                `/1/clouddrive/task?pr=ucpro&fr=pc&task_id=${encodeURIComponent(taskId)}&retry_index=${i}`,
                'GET',
                cookie
            );
            const st = Number(tRes && tRes.data && tRes.data.status);
            if (st === 2) {
                const fids = tRes.data && tRes.data.save_as && tRes.data.save_as.save_as_top_fids;
                if (Array.isArray(fids) && fids[0]) {
                    targetFid = String(fids[0]);
                    shouldDelete = true;
                }
                break;
            }
            if (st === 3) break;
        }
    }

    if (!targetFid) {
        return { url: '', msg: '夸克转存失败，请检查网盘容量或重新登录夸克。' };
    }

    let playUrl = '';
    const dlRes = quarkReq('/1/clouddrive/file/download?pr=ucpro&fr=pc', 'POST', cookie, { fids: [targetFid] });
    const dlList = Array.isArray(dlRes.data) ? dlRes.data : [];
    if (dlList[0] && dlList[0].download_url) {
        playUrl = String(dlList[0].download_url);
    }

    if (!playUrl) {
        const tcRes = quarkReq('/1/clouddrive/file/v2/play?pr=ucpro&fr=pc', 'POST', cookie, {
            fid: targetFid,
            resolutions: 'normal,low,high,super,2k,4k',
            supports: 'fmp4,m3u8',
        });
        const vlist = (tcRes && tcRes.data && tcRes.data.video_list) || [];
        const rank = { '4k': 6, '2k': 5, super: 4, high: 3, low: 2, normal: 1 };
        let bestRank = -1;
        for (let i = 0; i < vlist.length; i++) {
            const v = vlist[i];
            if (!v || !v.video_info || !v.video_info.url) continue;
            const r = rank[String(v.resolution || '').toLowerCase()] || 0;
            if (r > bestRank) {
                bestRank = r;
                playUrl = String(v.video_info.url);
            }
        }
    }

    if (shouldDelete) {
        try {
            quarkReq('/1/clouddrive/file/delete?pr=ucpro&fr=pc', 'POST', cookie, {
                action_type: 2,
                filelist: [targetFid],
                exclude_fids: [],
            });
        } catch {}
    }

    return { url: playUrl, msg: playUrl ? '' : '夸克播放地址获取失败，请稍后重试。' };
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
    const tm = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
    const vodName = stripTags(tm ? tm[1] : '').replace(/[-_｜|].*$/, '').trim() || `影片 ${vodId}`;
    const pm = html.match(/class="module-item-pic"[\s\S]{0,600}<img[^>]+(?:data-original|data-src|src)="([^"]+)"/i);
    const ym = html.match(/\/year\/(\d{4})\.html/i);
    const am = html.match(/\/area\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
    const cm = html.match(/class="module-info-introduction-content"[^>]*>([\s\S]*?)<\/div>/i);

    const year = ym ? ym[1] : '';
    const cookie = readQuarkCookie();
    const shares = extractQuarkShares(html);

    const playFrom = [];
    const playUrl = [];
    let qIdx = 0;
    for (let i = 0; i < shares.length; i++) {
        const listed = listQuarkShareVideos(shares[i], cookie);
        if (!listed || !listed.videos.length) continue;
        qIdx += 1;
        const eps = [];
        for (let j = 0; j < listed.videos.length; j++) {
            const v = listed.videos[j];
            const base = v.name.replace(VIDEO_EXT_RE, '').replace(/[$#]/g, ' ').trim() || `第${j + 1}集`;
            const sz = formatSize(v.size);
            const label = sz ? `${base} [${sz}]` : base;
            const payload = [listed.pwdId, listed.stoken, v.fid, v.token].map(encodeURIComponent).join('|');
            eps.push(`${label}$${payload}`);
        }
        playFrom.push(qIdx > 1 ? `夸克4K#${qIdx}` : '夸克4K');
        playUrl.push(dmRoad(eps.join('#'), vodName, year));
    }

    return JSON.stringify({
        list: [{
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: pm ? absUrl(pm[1], host) : '',
            vod_year: year,
            vod_area: stripTags(am ? am[1] : ''),
            vod_content: stripTags(cm ? cm[1] : ''),
            vod_play_from: playFrom.length ? playFrom.join('$$$') : '提示',
            vod_play_url: playUrl.length ? playUrl.join('$$$') : '暂无可用夸克网盘资源$none',
        }],
    });
}

function play(flag, id) {
    const dm = dmOf(id);
    if (!dm.id || dm.id === 'none') {
        return JSON.stringify({ parse: 0, url: '', danmaku: dm.danmaku });
    }
    const cookie = readQuarkCookie();
    if (!cookie) {
        return JSON.stringify({
            parse: 0,
            url: '',
            danmaku: dm.danmaku,
            msg: '未配置夸克 Cookie，请在映匣「设置 › 网盘账号」登录夸克并允许本订阅访问。',
        });
    }
    const parts = String(dm.id).split('|').map(decodeURIComponent);
    if (parts.length < 4) {
        return JSON.stringify({ parse: 0, url: '', danmaku: dm.danmaku });
    }
    const resolved = resolveQuarkDirectUrl(parts[0], parts[1], parts[2], parts[3], cookie);
    return JSON.stringify({
        parse: 0,
        url: resolved.url || '',
        danmaku: dm.danmaku,
        msg: resolved.msg || undefined,
        header: {
            'User-Agent': QUARK_UA,
            Referer: 'https://pan.quark.cn/',
            Cookie: cookie,
        },
    });
}

export default { init, home, homeVod, category, detail, search, play };
