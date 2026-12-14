// [INPUT]: 依赖 ../../sites/_common.js 的 DESKTOP_UA、parseJson；依赖 ./common.js 的网盘通用工具；依赖运行时 req()
// [OUTPUT]: 导出 listBaiduShare 与 resolveBaiduDirectUrl
// [POS]: rule-sources/yingxia/src/pan 的百度网盘协议适配器，负责分享列举、转存与 dlink/M3U8 直链解析
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

import { DESKTOP_UA as UA, parseJson } from '../../sites/_common.js';
import { TEMP_DIR_NAME, isNoiseDir, isPlayableVideo, naturalCompare } from './common.js';

export function listBaiduShare(share) {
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

export async function resolveBaiduDirectUrl(shareUk, shareId, randsk, rawCode, fsId, baiduCookie) {
    const fullCookie = randsk ? `${baiduCookie}; BDCLND=${randsk}` : baiduCookie;
    const shareReferer = `https://pan.baidu.com/s/${rawCode}`;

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
