// 花卷4K｜影视 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 站点: https://www.huanjuanwp.shop — 4K 夸克 / UC / 百度多网盘直连（ENV 原生读取登录态，兼容伪装后缀 .iso/.mp3 大视频与原画/转码回退）+ 弹幕

import { DESKTOP_UA as UA, absUrl, clean, dmOf, dmRoad, parseJson, toOptions } from './_common.js';

const DEFAULT_HOST = 'https://www.huanjuanwp.shop';
const TEMP_DIR_NAME = 'YingxiaTemp';
const VIDEO_EXT_RE = /\.(?:mp4|mkv|avi|mov|wmv|flv|webm|m4v|ts|m2ts|mts|rmvb|rm|mpg|mpeg|3gp|vob|ogv|iso)$/i;
const NON_VIDEO_EXT_RE = /\.(?:zip|rar|7z|tar|gz|bz2|xz|srt|ass|ssa|sup|sub|idx|vtt|jpg|jpeg|png|gif|webp|bmp|svg|nfo|txt|md|pdf|doc|docx|xls|xlsx|apk|exe|dmg|pkg|url|lnk|torrent|html|htm|json|xml)$/i;
const DISGUISED_VIDEO_MIN_BYTES = 50 * 1024 * 1024;
const NOISE_DIR_RE = /^(?:字幕|外挂字幕|sub|subs|subtitles?)$|(?:^|[\s_\-[【(])(?:广告|宣传|推广|关注|公众号|加群|群聊|二维码|福利|免责|说明|教程|防失联)(?:$|[\s_\-\]】)])/i;

const PROVIDERS = {
    quark: {
        label: '夸克4K',
        apiBase: 'https://drive-pc.quark.cn',
        referer: 'https://pan.quark.cn/',
        origin: 'https://pan.quark.cn',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) quark-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch',
        pr: 'ucpro',
        fr: 'pc',
        cookieKey: 'quark_cookie',
    },
    uc: {
        label: 'UC4K',
        apiBase: 'https://pc-api.uc.cn',
        referer: 'https://drive.uc.cn/',
        origin: 'https://drive.uc.cn',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch',
        pr: 'UCBrowser',
        fr: 'pc',
        cookieKey: 'uc_cookie',
    },
};

let host = DEFAULT_HOST;
const saveDirCache = {};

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

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPlayableVideo(fileName, category, sizeBytes) {
    const name = String(fileName || '').trim();
    if (!name) return false;
    if (VIDEO_EXT_RE.test(name)) return true;
    if (Number(category) === 1 && !NON_VIDEO_EXT_RE.test(name)) return true;
    // Anti-censorship disguised 4K video files (e.g. 12GB .mp3 or extensionless media)
    if (Number(sizeBytes) >= DISGUISED_VIDEO_MIN_BYTES && !NON_VIDEO_EXT_RE.test(name)) return true;
    return false;
}

function isNoiseDir(dirName) {
    return NOISE_DIR_RE.test(String(dirName || '').trim());
}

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

function readEnvKey(key) {
    try {
        if (typeof ENV !== 'undefined' && ENV && typeof ENV.get === 'function') {
            return String(ENV.get(key) || '').trim();
        }
    } catch {}
    return '';
}

function mergeRenewedCookie(providerKey, currentCookie, resHeaders) {
    if (!currentCookie || !resHeaders || typeof resHeaders !== 'object') return currentCookie;
    const rawSet = resHeaders['set-cookie'] || resHeaders['Set-Cookie'];
    if (!rawSet) return currentCookie;
    const text = Array.isArray(rawSet) ? rawSet.join('; ') : String(rawSet);
    const pm = text.match(/__puus=([^;\s,]+)/);
    if (!pm || !pm[1]) return currentCookie;
    const nextVal = `__puus=${pm[1]}`;
    const updated = /__puus=[^;\s]+/.test(currentCookie)
        ? currentCookie.replace(/__puus=[^;\s]+/, nextVal)
        : `${currentCookie}; ${nextVal}`;
    if (updated !== currentCookie) {
        try {
            if (typeof ENV !== 'undefined' && ENV && typeof ENV.set === 'function') {
                ENV.set(PROVIDERS[providerKey].cookieKey, updated);
            }
        } catch {}
    }
    return updated;
}

function panReq(providerKey, path, method, cookie, bodyObj) {
    const cfg = PROVIDERS[providerKey];
    const headers = {
        'User-Agent': cfg.ua,
        Referer: cfg.referer,
        Origin: cfg.origin,
        Accept: 'application/json, text/plain, */*',
    };
    if (cookie) headers.Cookie = cookie;
    const opts = {
        method: method || 'GET',
        headers,
        cookies: false,
        timeout: 12000,
    };
    if (bodyObj !== undefined) {
        headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(bodyObj);
    }
    const res = req(`${cfg.apiBase}${path}`, opts);
    if (cookie && res && res.headers) {
        mergeRenewedCookie(providerKey, cookie, res.headers);
    }
    return parseJson(res && res.content, {}) || {};
}

function extractAllPanShares(html) {
    const out = [];
    const seen = {};
    const src = String(html || '');

    // 1. Quark & UC shares
    const qRe = /https?:\/\/(pan\.quark\.cn|drive\.uc\.cn)\/s\/([a-zA-Z0-9]+)(?:\?[^"'\s<>]*)?/gi;
    let m;
    while ((m = qRe.exec(src)) !== null) {
        const provider = m[1].toLowerCase().indexOf('quark') >= 0 ? 'quark' : 'uc';
        const pwdId = m[2];
        const key = `${provider}:${pwdId}`;
        if (seen[key]) continue;
        seen[key] = 1;
        const pm = m[0].match(/[?&](?:pwd|passcode)=([a-zA-Z0-9]+)/i);
        out.push({ provider, pwdId, passcode: pm ? pm[1] : '' });
    }

    // 2. Baidu Netdisk shares
    const bRe = /https?:\/\/pan\.baidu\.com\/s\/([a-zA-Z0-9_-]+)(?:\?[^"'\s<>]*)?/gi;
    while ((m = bRe.exec(src)) !== null) {
        const rawCode = m[1];
        const surl = rawCode.startsWith('1') && rawCode.length > 10 ? rawCode.slice(1) : rawCode;
        const key = `baidu:${surl}`;
        if (seen[key]) continue;
        seen[key] = 1;
        const pm = m[0].match(/[?&](?:pwd|passcode)=([a-zA-Z0-9]+)/i);
        out.push({ provider: 'baidu', surl, rawCode, passcode: pm ? pm[1] : '' });
    }

    return out.slice(0, 8);
}

function listQuarkOrUcShare(share, cookie) {
    const cfg = PROVIDERS[share.provider];
    const tokRes = panReq(
        share.provider,
        `/1/clouddrive/share/sharepage/token?pr=${cfg.pr}&fr=${cfg.fr}`,
        'POST',
        cookie,
        { pwd_id: share.pwdId, passcode: share.passcode || '' }
    );
    if (Number(tokRes.code) !== 0 || !tokRes.data || !tokRes.data.stoken) {
        return { ok: false, message: String(tokRes.message || '分享已失效或需要提取码') };
    }
    const stoken = String(tokRes.data.stoken);
    const videos = [];

    function walk(pdirFid, depth) {
        if (depth > 4 || videos.length >= 160) return;
        const qs = `pr=${cfg.pr}&fr=${cfg.fr}&pwd_id=${encodeURIComponent(share.pwdId)}&stoken=${encodeURIComponent(stoken)}&pdir_fid=${encodeURIComponent(pdirFid)}&force=0&_page=1&_size=100&_fetch_banner=0&_fetch_share=0&_fetch_total=1&_sort=file_type:asc,file_name:asc`;
        const pageRes = panReq(share.provider, `/1/clouddrive/share/sharepage/detail?${qs}`, 'GET', cookie);
        const items = (pageRes && pageRes.data && pageRes.data.list) || [];
        for (let i = 0; i < items.length && videos.length < 160; i++) {
            const it = items[i];
            if (!it || !it.fid) continue;
            const fname = String(it.file_name || '');
            if (it.dir) {
                if (!isNoiseDir(fname)) {
                    walk(String(it.fid), depth + 1);
                }
            } else if (isPlayableVideo(fname, it.category, it.size)) {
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
    return { ok: true, provider: share.provider, pwdId: share.pwdId, stoken, videos };
}

function listBaiduShare(share) {
    const shareUrl = `https://pan.baidu.com/s/${share.rawCode}`;
    let randsk = '';
    if (share.passcode) {
        const vRes = req(
            `https://pan.baidu.com/share/verify?surl=${encodeURIComponent(share.surl)}&pwd=${encodeURIComponent(share.passcode)}&channel=chunlei&web=1&app_id=250528&clienttype=0`,
            {
                method: 'POST',
                headers: {
                    'User-Agent': UA,
                    Referer: shareUrl,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: `pwd=${encodeURIComponent(share.passcode)}&vcode=&vcode_str=`,
                cookies: false,
                timeout: 10000,
            }
        );
        const vj = parseJson(vRes && vRes.content, {});
        if (!vj || Number(vj.errno) !== 0 || !vj.randsk) {
            return { ok: false, message: '百度分享提取码验证失败或已失效' };
        }
        randsk = String(vj.randsk);
    }

    const bdCookie = randsk ? `BDCLND=${randsk}` : '';
    const pageRes = req(shareUrl, {
        headers: {
            'User-Agent': UA,
            ...(bdCookie ? { Cookie: bdCookie } : {}),
        },
        cookies: false,
        timeout: 10000,
    });
    const html = (pageRes && pageRes.content) || '';
    const mUk = html.match(/"share_uk"\s*:\s*"?(\d+)"?/);
    const mSid = html.match(/"shareid"\s*:\s*"?(\d+)"?/);
    if (!mUk || !mSid) {
        return { ok: false, message: '百度分享页已失效或无法解析' };
    }
    const shareUk = mUk[1];
    const shareId = mSid[1];
    const videos = [];

    function walkBaidu(dirPath, depth) {
        if (depth > 4 || videos.length >= 160) return;
        const extra = dirPath
            ? `dir=${encodeURIComponent(dirPath)}`
            : 'root=1';
        const lUrl = `https://pan.baidu.com/share/list?uk=${encodeURIComponent(shareUk)}&shareid=${encodeURIComponent(shareId)}&${extra}&order=name&desc=0&showempty=0&web=1&page=1&num=100&channel=chunlei&app_id=250528&clienttype=0`;
        const lRes = req(lUrl, {
            headers: {
                'User-Agent': UA,
                Referer: shareUrl,
                ...(bdCookie ? { Cookie: bdCookie } : {}),
            },
            cookies: false,
            timeout: 10000,
        });
        const lj = parseJson(lRes && lRes.content, {});
        if (!lj || Number(lj.errno) !== 0) return;
        const items = Array.isArray(lj.list) ? lj.list : [];
        for (let i = 0; i < items.length && videos.length < 160; i++) {
            const it = items[i];
            if (!it) continue;
            const fname = String(it.server_filename || '');
            if (Number(it.isdir) === 1) {
                if (!isNoiseDir(fname) && it.path) {
                    walkBaidu(String(it.path), depth + 1);
                }
            } else if (isPlayableVideo(fname, it.category, it.size)) {
                videos.push({
                    fsId: String(it.fs_id || ''),
                    name: fname,
                    size: Number(it.size || 0),
                });
            }
        }
    }

    walkBaidu('', 0);
    videos.sort((a, b) => naturalCompare(a.name, b.name));
    return { ok: true, provider: 'baidu', shareUk, shareId, randsk, rawCode: share.rawCode, videos };
}

function ensureSaveDir(providerKey, cookie) {
    const cfg = PROVIDERS[providerKey];
    const cacheKey = `${providerKey}:${cookie.slice(0, 24)}:${cookie.length}`;
    if (saveDirCache[cacheKey]) return saveDirCache[cacheKey];

    const listRes = panReq(
        providerKey,
        `/1/clouddrive/file/sort?pr=${cfg.pr}&fr=${cfg.fr}&pdir_fid=0&_page=1&_size=100&_fetch_total=1&_fetch_sub_dirs=0&_sort=file_type:asc,updated_at:desc`,
        'GET',
        cookie
    );
    if (Number(listRes.code) !== 0) return '';
    const items = (listRes.data && listRes.data.list) || [];
    for (let i = 0; i < items.length; i++) {
        if (items[i] && items[i].dir && items[i].file_name === TEMP_DIR_NAME && items[i].fid) {
            saveDirCache[cacheKey] = String(items[i].fid);
            return saveDirCache[cacheKey];
        }
    }

    const createRes = panReq(
        providerKey,
        `/1/clouddrive/file?pr=${cfg.pr}&fr=${cfg.fr}`,
        'POST',
        cookie,
        {
            pdir_fid: '0',
            file_name: TEMP_DIR_NAME,
            pdir_save_all: false,
            scene: 'link',
        }
    );
    if (Number(createRes.code) === 0 && createRes.data && createRes.data.fid) {
        saveDirCache[cacheKey] = String(createRes.data.fid);
        return saveDirCache[cacheKey];
    }
    return '';
}

async function resolvePanDirectUrl(providerKey, pwdId, stoken, fid, shareFidToken, cookie) {
    const cfg = PROVIDERS[providerKey];
    const dirId = ensureSaveDir(providerKey, cookie);
    if (!dirId) {
        return { url: '', msg: `${cfg.label}登录态失效，请在映匣「设置 › 网盘账号」重新登录并允许本订阅访问。` };
    }

    const saveRes = panReq(
        providerKey,
        `/1/clouddrive/share/sharepage/save?pr=${cfg.pr}&fr=${cfg.fr}`,
        'POST',
        cookie,
        {
            fid_list: [fid],
            fid_token_list: [shareFidToken],
            to_pdir_fid: dirId,
            pwd_id: pwdId,
            stoken,
            pdir_fid: '0',
            scene: 'link',
        }
    );

    let targetFid = '';
    let shouldDelete = false;
    if (Number(saveRes.code) === 41017) {
        targetFid = fid;
    } else if (Number(saveRes.code) === 0 && saveRes.data && saveRes.data.task_id) {
        const taskId = String(saveRes.data.task_id);
        for (let i = 0; i < 15; i++) {
            const tRes = panReq(
                providerKey,
                `/1/clouddrive/task?pr=${cfg.pr}&fr=${cfg.fr}&task_id=${encodeURIComponent(taskId)}&retry_index=${i}`,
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
            await sleep(300);
        }
    }

    if (!targetFid) {
        return { url: '', msg: `${cfg.label}转存失败（${saveRes.message || '请检查网盘容量或登录态'}）。` };
    }

    let playUrl = '';
    for (let attempt = 0; attempt < 4 && !playUrl; attempt++) {
        const dlRes = panReq(
            providerKey,
            `/1/clouddrive/file/download?pr=${cfg.pr}&fr=${cfg.fr}`,
            'POST',
            cookie,
            { fids: [targetFid] }
        );
        const dlList = Array.isArray(dlRes.data) ? dlRes.data : [];
        if (dlList[0] && dlList[0].download_url) {
            playUrl = String(dlList[0].download_url);
            break;
        }

        const tcRes = panReq(
            providerKey,
            `/1/clouddrive/file/v2/play?pr=${cfg.pr}&fr=${cfg.fr}`,
            'POST',
            cookie,
            {
                fid: targetFid,
                resolutions: 'normal,low,high,super,2k,4k',
                supports: 'fmp4,m3u8',
            }
        );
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
        if (!playUrl && attempt < 3) {
            await sleep(450);
        }
    }

    if (shouldDelete) {
        try {
            panReq(
                providerKey,
                `/1/clouddrive/file/delete?pr=${cfg.pr}&fr=${cfg.fr}`,
                'POST',
                cookie,
                { action_type: 2, filelist: [targetFid], exclude_fids: [] }
            );
        } catch {}
    }

    return { url: playUrl, msg: playUrl ? '' : `${cfg.label}直链获取失败，请稍后重试。` };
}

async function resolveBaiduDirectUrl(shareUk, shareId, randsk, rawCode, fsId, baiduCookie) {
    const fullCookie = randsk ? `${baiduCookie}; BDCLND=${randsk}` : baiduCookie;
    const shareReferer = `https://pan.baidu.com/s/${rawCode}`;

    // 1. Get bdstoken
    const tkRes = req('https://pan.baidu.com/api/gettemplatevariable?fields=%5B%22bdstoken%22%5D', {
        headers: { 'User-Agent': UA, Cookie: baiduCookie, Referer: 'https://pan.baidu.com/disk/main' },
        cookies: false,
        timeout: 10000,
    });
    const tkJson = parseJson(tkRes && tkRes.content, {});
    const bdstoken = (tkJson && tkJson.result && tkJson.result.bdstoken) || '';
    if (!bdstoken) {
        return { url: '', msg: '百度网盘登录态失效，请在映匣「设置 › 网盘账号」重新登录百度网盘。' };
    }

    // 2. Ensure /YingxiaTemp folder exists (ignore errno=-8 already exists)
    const dirPath = `/${TEMP_DIR_NAME}`;
    req(`https://pan.baidu.com/api/create?a=commit&channel=chunlei&web=1&app_id=250528&bdstoken=${encodeURIComponent(bdstoken)}&clienttype=0`, {
        method: 'POST',
        headers: {
            'User-Agent': UA,
            Cookie: baiduCookie,
            Referer: 'https://pan.baidu.com/disk/main',
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `path=${encodeURIComponent(dirPath)}&isdir=1&block_list=%5B%5D`,
        cookies: false,
        timeout: 10000,
    });

    // 3. Transfer shared file into /YingxiaTemp
    const trRes = req(
        `https://pan.baidu.com/share/transfer?shareid=${encodeURIComponent(shareId)}&from=${encodeURIComponent(shareUk)}&ondup=newcopy&async=1&channel=chunlei&web=1&app_id=250528&bdstoken=${encodeURIComponent(bdstoken)}&clienttype=0`,
        {
            method: 'POST',
            headers: {
                'User-Agent': UA,
                Cookie: fullCookie,
                Referer: shareReferer,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: `fsidlist=${encodeURIComponent('[' + fsId + ']')}&path=${encodeURIComponent(dirPath)}`,
            cookies: false,
            timeout: 12000,
        }
    );
    const trJson = parseJson(trRes && trRes.content, {});
    const extraList = (trJson && trJson.extra && trJson.extra.list) || [];
    const savedPath = (extraList[0] && extraList[0].to) || '';
    const savedFsId = (extraList[0] && extraList[0].to_fs_id) || '';
    if (!savedPath) {
        return { url: '', msg: `百度网盘转存失败（errno=${trJson.errno ?? '?'}），请检查网盘容量或登录态。` };
    }

    // 4. Resolve dlink (original high-bitrate) or M3U8 streaming fallback
    let playUrl = '';
    if (savedFsId) {
        const metaRes = req(
            `https://pan.baidu.com/api/filemetas?dlink=1&target=${encodeURIComponent(JSON.stringify([savedPath]))}&bdstoken=${encodeURIComponent(bdstoken)}`,
            {
                headers: { 'User-Agent': 'netdisk', Cookie: baiduCookie },
                cookies: false,
                timeout: 10000,
            }
        );
        const metaJson = parseJson(metaRes && metaRes.content, {});
        const dlink = (metaJson && metaJson.info && metaJson.info[0] && metaJson.info[0].dlink) || '';
        if (dlink) {
            const rdRes = req(dlink, {
                method: 'HEAD',
                headers: { 'User-Agent': 'netdisk', Cookie: baiduCookie },
                cookies: false,
                redirect: false,
                timeout: 10000,
            });
            const loc = rdRes && rdRes.headers && (rdRes.headers.location || rdRes.headers.Location);
            playUrl = loc ? String(loc) : dlink;
        }
    }
    if (!playUrl) {
        playUrl = `https://pan.baidu.com/api/streaming?path=${encodeURIComponent(savedPath)}&app_id=250528&clienttype=0&type=M3U8_AUTO_1080&vip=2`;
    }

    return {
        url: playUrl,
        header: { 'User-Agent': 'netdisk', Cookie: baiduCookie, Referer: 'https://pan.baidu.com/' },
        msg: '',
    };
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

    const year = ym ? ym[1] : '';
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
            playUrl.push(dmRoad(eps.join('#'), vodName, year));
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
            playUrl.push(dmRoad(eps.join('#'), vodName, year));
        }
    }

    const fallbackMsg = lastErr ? `分享暂不可用(${lastErr.replace(/[$#]/g, ' ')})` : '暂无可用网盘资源';
    return JSON.stringify({
        list: [{
            vod_id: vodId,
            vod_name: vodName,
            vod_pic: vodPic,
            vod_year: year,
            vod_area: stripTags(am ? am[1] : ''),
            vod_content: stripTags(cm ? cm[1] : ''),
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
