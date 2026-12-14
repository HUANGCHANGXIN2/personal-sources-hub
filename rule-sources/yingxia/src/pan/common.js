// [INPUT]: 无外部依赖，运行时可选读取全局 ENV.get()
// [OUTPUT]: 导出网盘通用常量、视频/噪音目录判定、体积与自然排序、ENV 读取与多网盘分享提取函数
// [POS]: rule-sources/yingxia/src/pan 的共享基础模块，被 quark_uc.js、baidu.js 与 huajuan.js 调用
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

export const TEMP_DIR_NAME = 'YingxiaTemp';
export const VIDEO_EXT_RE = /\.(?:mp4|mkv|avi|mov|wmv|flv|webm|m4v|ts|m2ts|mts|rmvb|rm|mpg|mpeg|3gp|vob|ogv|iso)$/i;
const NON_VIDEO_EXT_RE = /\.(?:zip|rar|7z|tar|gz|bz2|xz|srt|ass|ssa|sup|sub|idx|vtt|jpg|jpeg|png|gif|webp|bmp|svg|nfo|txt|md|pdf|doc|docx|xls|xlsx|apk|exe|dmg|pkg|url|lnk|torrent|html|htm|json|xml)$/i;
const DISGUISED_VIDEO_MIN_BYTES = 50 * 1024 * 1024;
const NOISE_DIR_RE = /^(?:字幕|外挂字幕|sub|subs|subtitles?)$|(?:^|[\s_\-[【(])(?:广告|宣传|推广|关注|公众号|加群|群聊|二维码|福利|免责|说明|教程|防失联)(?:$|[\s_\-\]】)])/i;

export function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isPlayableVideo(fileName, category, sizeBytes) {
    const name = String(fileName || '').trim();
    if (!name) return false;
    if (VIDEO_EXT_RE.test(name)) return true;
    if (Number(category) === 1 && !NON_VIDEO_EXT_RE.test(name)) return true;
    if (Number(sizeBytes) >= DISGUISED_VIDEO_MIN_BYTES && !NON_VIDEO_EXT_RE.test(name)) return true;
    return false;
}

export function isNoiseDir(dirName) {
    return NOISE_DIR_RE.test(String(dirName || '').trim());
}

export function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n >= 1073741824) return `${(n / 1073741824).toFixed(1)}GB`;
    if (n >= 1048576) return `${Math.round(n / 1048576)}MB`;
    return `${Math.round(n / 1024)}KB`;
}

export function naturalCompare(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'zh-CN', { numeric: true, sensitivity: 'base' });
}

export function readEnvKey(key) {
    try {
        if (typeof ENV !== 'undefined' && ENV && typeof ENV.get === 'function') {
            return String(ENV.get(key) || '').trim();
        }
    } catch {}
    return '';
}

export function extractAllPanShares(html) {
    const out = [];
    const seen = {};
    const src = String(html || '');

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
