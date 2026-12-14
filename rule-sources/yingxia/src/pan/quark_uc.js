// [INPUT]: 依赖 ../../sites/_common.js 的 parseJson；依赖 ./common.js 的网盘通用工具；依赖运行时 req() 与 ENV
// [OUTPUT]: 导出 PROVIDERS 配置、listQuarkOrUcShare 与 resolvePanDirectUrl
// [POS]: rule-sources/yingxia/src/pan 的夸克与 UC 网盘协议适配器，负责分享递归列举、Cookie 续期与转存直链解析
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

import { parseJson } from '../../sites/_common.js';
import { TEMP_DIR_NAME, isNoiseDir, isPlayableVideo, naturalCompare, sleep } from './common.js';

export const PROVIDERS = {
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

const saveDirCache = {};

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

function panReq(providerKey, reqPath, method, cookie, bodyObj) {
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
    const res = req(`${cfg.apiBase}${reqPath}`, opts);
    if (cookie && res && res.headers) {
        mergeRenewedCookie(providerKey, cookie, res.headers);
    }
    return parseJson(res && res.content, {}) || {};
}

export function listQuarkOrUcShare(share, cookie) {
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

export async function resolvePanDirectUrl(providerKey, pwdId, stoken, fid, shareFidToken, cookie) {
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
