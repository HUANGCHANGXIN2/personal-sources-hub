// 影视｜玩偶哥哥4K (wogg) — 映匣 / TVBox 通用 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 多域名自动探测 + 夸克/UC 分享目录自动展开 + 4K 原画/转码解析（Cookie 仅由用户本地/ext 传入，脚本不含任何凭据）。

const CANDIDATE_HOSTS = [
    'http://woggpan.888484.xyz',
    'https://wogg.xxooo.cf',
    'http://woggpan.333232.xyz',
    'http://www.wogg.net',
    'http://www.wogg.live',
];

const WEB_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';
const QUARK_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) quark-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch';
const UC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch';
const VIDEO_EXT_RE = /\.(mp4|mkv|avi|mov|ts|m2ts|flv|wmv|webm|rmvb|mpg|mpeg|m4v)$/i;

const CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '44', type_name: '臻彩' },
    { type_id: '6', type_name: '短漫剧' },
    { type_id: '3', type_name: '动漫' },
    { type_id: '4', type_name: '综艺' },
    { type_id: '46', type_name: '纪录片' },
    { type_id: '5', type_name: '音乐' },
];

const YEARS = [
    { n: '全部', v: '' },
    { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' },
    { n: '2023', v: '2023' }, { n: '2022', v: '2022' }, { n: '2021', v: '2021' },
    { n: '2020', v: '2020' }, { n: '2019', v: '2019' }, { n: '2018', v: '2018' },
    { n: '2017', v: '2017' }, { n: '2016', v: '2016' }, { n: '2015', v: '2015' },
];

const MOVIE_TYPES = [
    { n: '全部', v: '' }, { n: '喜剧', v: '喜剧' }, { n: '爱情', v: '爱情' },
    { n: '动作', v: '动作' }, { n: '恐怖', v: '恐怖' }, { n: '科幻', v: '科幻' },
    { n: '剧情', v: '剧情' }, { n: '犯罪', v: '犯罪' }, { n: '奇幻', v: '奇幻' },
    { n: '战争', v: '战争' }, { n: '悬疑', v: '悬疑' }, { n: '武侠', v: '武侠' },
    { n: '冒险', v: '冒险' }, { n: '古装', v: '古装' }, { n: '历史', v: '历史' },
];

const AREAS = [
    { n: '全部', v: '' }, { n: '大陆', v: '中国大陆' }, { n: '中国香港', v: '中国香港' },
    { n: '中国台湾', v: '中国台湾' }, { n: '美国', v: '美国' }, { n: '韩国', v: '韩国' },
    { n: '日本', v: '日本' }, { n: '英国', v: '英国' }, { n: '法国', v: '法国' },
    { n: '泰国', v: '泰国' }, { n: '其他', v: '其他' },
];

const FILTERS = {
    '1': [
        { key: '3', name: '类型', value: MOVIE_TYPES },
        { key: '11', name: '年代', value: YEARS },
        { key: '1', name: '地区', value: AREAS },
    ],
    '2': [
        { key: '3', name: '类型', value: MOVIE_TYPES },
        { key: '11', name: '年代', value: YEARS },
        { key: '1', name: '地区', value: AREAS },
    ],
    '44': [
        { key: '3', name: '类型', value: MOVIE_TYPES },
        { key: '11', name: '年代', value: YEARS },
        { key: '1', name: '地区', value: AREAS },
    ],
    '3': [
        { key: '11', name: '年代', value: YEARS },
        { key: '1', name: '地区', value: AREAS },
    ],
    '4': [
        { key: '11', name: '年代', value: YEARS },
        { key: '1', name: '地区', value: AREAS },
    ],
    '46': [{ key: '11', name: '年代', value: YEARS }],
    '6': [{ key: '11', name: '年代', value: YEARS }],
};

let activeHost = '';
let quarkCookie = '';
let ucCookie = '';

function json(value) {
    return JSON.stringify(value);
}

function clean(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

function parseJson(text, fallback) {
    try {
        return JSON.parse(text || '');
    } catch {
        return fallback;
    }
}

function trimSlash(u) {
    return String(u || '').replace(/\/+$/, '');
}

function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n >= 1073741824) return `${(n / 1073741824).toFixed(2)}G`;
    if (n >= 1048576) return `${(n / 1048576).toFixed(0)}M`;
    return `${(n / 1024).toFixed(0)}K`;
}

function fixPic(pic) {
    const p = clean(pic);
    if (!p) return '';
    if (p.includes('douban')) {
        return `${p.replace('/db.php?url=', '')}@Referer=https://api.douban.com/@User-Agent=${WEB_UA}`;
    }
    return p;
}

function resolveHost(forceRefresh) {
    if (!forceRefresh && activeHost) return activeHost;
    if (!forceRefresh) {
        const saved = trimSlash(local.get('wogg', 'host'));
        if (saved && /^https?:\/\//i.test(saved)) {
            activeHost = saved;
            return activeHost;
        }
    }
    for (let i = 0; i < CANDIDATE_HOSTS.length; i++) {
        const cand = trimSlash(CANDIDATE_HOSTS[i]);
        try {
            const res = req(`${cand}/`, {
                headers: { 'User-Agent': WEB_UA },
                timeout: 7000,
            });
            if (res && res.code >= 200 && res.code < 400 && String(res.content || '').includes('玩偶')) {
                activeHost = cand;
                local.set('wogg', 'host', cand);
                return activeHost;
            }
        } catch {
            // 尝试下一个候选域名
        }
    }
    activeHost = CANDIDATE_HOSTS[0];
    return activeHost;
}

function fetchHtml(path) {
    const host = resolveHost(false);
    const url = /^https?:\/\//i.test(path) ? path : `${host}${path.startsWith('/') ? path : `/${path}`}`;
    let res = req(url, { headers: { 'User-Agent': WEB_UA, Referer: `${host}/` }, timeout: 15000 });
    if (!res || res.code < 200 || res.code >= 400 || !String(res.content || '').includes('玩偶')) {
        const retryHost = resolveHost(true);
        if (retryHost !== host) {
            const retryUrl = /^https?:\/\//i.test(path)
                ? path.replace(host, retryHost)
                : `${retryHost}${path.startsWith('/') ? path : `/${path}`}`;
            res = req(retryUrl, { headers: { 'User-Agent': WEB_UA, Referer: `${retryHost}/` }, timeout: 15000 });
        }
    }
    if (!res || res.code < 200 || res.code >= 400) {
        throw new Error(`玩偶哥哥站点不可达（HTTP ${res ? res.code : 0}）`);
    }
    return String(res.content || '');
}

function parseVodId(href) {
    const m = String(href || '').match(/\/voddetail\/(\d+)\.html/);
    return m ? m[1] : '';
}

function cleanSlashes(text) {
    return clean(text).replace(/^\/+|\/+$/g, '').replace(/\/+/g, ' / ');
}

function naturalCompare(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    const re = /(\d+|\D+)/g;
    const pa = sa.match(re) || [];
    const pb = sb.match(re) || [];
    const len = Math.min(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
        if (pa[i] === pb[i]) continue;
        const na = /^\d+$/.test(pa[i]) ? parseInt(pa[i], 10) : NaN;
        const nb = /^\d+$/.test(pb[i]) ? parseInt(pb[i], 10) : NaN;
        if (!Number.isNaN(na) && !Number.isNaN(nb)) {
            if (na !== nb) return na - nb;
        }
        return pa[i] < pb[i] ? -1 : 1;
    }
    return pa.length - pb.length;
}

function parseModuleItems(html, maxItems) {
    const cards = pdfa(html, 'div.module-item');
    const limit = maxItems || cards.length;
    const seen = {};
    const list = [];
    for (let i = 0; i < cards.length && list.length < limit; i++) {
        const card = cards[i];
        const href = pdfh(card, 'div.module-item-pic>a&&href') || pdfh(card, 'a&&href');
        const vodId = parseVodId(href);
        if (!vodId || seen[vodId]) continue;
        seen[vodId] = true;
        const name = clean(
            pdfh(card, 'div.module-item-pic>a&&title')
            || pdfh(card, '.video-name a&&Text')
            || pdfh(card, 'img&&alt')
        );
        if (!name) continue;
        const pic = fixPic(
            pdfh(card, 'img&&data-src')
            || pdfh(card, 'img&&data-original')
            || pdfh(card, 'img&&src')
        );
        const remarks = clean(pdfh(card, 'div.module-item-text&&Text'));
        const year = clean(pdfh(card, 'div.module-item-caption span&&Text'));
        list.push({
            vod_id: vodId,
            vod_name: name,
            vod_pic: pic,
            vod_remarks: remarks,
            vod_year: year,
        });
    }
    return list;
}

// --- 夸克 / UC 网盘分享目录展开与 4K 播放解析 ------------------------------------------------

function driveConfig(kind) {
    if (kind === 'uc') {
        return {
            name: 'UC',
            api: 'https://pc-api.uc.cn',
            referer: 'https://drive.uc.cn/',
            ua: UC_UA,
            pr: 'UCBrowser',
            cookie: ucCookie || local.get('wogg', 'uc_cookie') || '',
        };
    }
    return {
        name: '夸克',
        api: 'https://drive-pc.quark.cn',
        referer: 'https://pan.quark.cn/',
        ua: QUARK_UA,
        pr: 'ucpro',
        cookie: quarkCookie || local.get('wogg', 'quark_cookie') || '',
    };
}

function driveHeaders(cfg, withCookie) {
    const h = {
        'User-Agent': cfg.ua,
        Referer: cfg.referer,
        'Content-Type': 'application/json',
    };
    if (withCookie && cfg.cookie) h.Cookie = cfg.cookie;
    return h;
}

function parseShareLink(rawUrl) {
    const text = clean(rawUrl);
    let m = text.match(/pan\.quark\.cn\/s\/([a-zA-Z0-9]+)/i);
    if (m) {
        const pwdM = text.match(/(?:pwd|passcode)=([a-zA-Z0-9]+)/i);
        return { kind: 'quark', pwdId: m[1], passcode: pwdM ? pwdM[1] : '', url: text };
    }
    m = text.match(/drive\.uc\.cn\/s\/([a-zA-Z0-9]+)/i);
    if (m) {
        const pwdM = text.match(/(?:pwd|passcode)=([a-zA-Z0-9]+)/i);
        return { kind: 'uc', pwdId: m[1], passcode: pwdM ? pwdM[1] : '', url: text };
    }
    return null;
}

function listShareVideos(share) {
    const cfg = driveConfig(share.kind);
    const headers = driveHeaders(cfg, Boolean(cfg.cookie));
    const tokRes = req(`${cfg.api}/1/clouddrive/share/sharepage/token?pr=${cfg.pr}&fr=pc`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ pwd_id: share.pwdId, passcode: share.passcode || '' }),
        timeout: 10000,
    });
    const tok = parseJson(tokRes && tokRes.content, null);
    const stoken = tok && tok.data && tok.data.stoken;
    if (!stoken) return [];

    const videos = [];
    const walk = (pdirFid, depth) => {
        if (depth > 3 || videos.length >= 120) return;
        const detUrl = `${cfg.api}/1/clouddrive/share/sharepage/detail?pr=${cfg.pr}&fr=pc`
            + `&pwd_id=${encodeURIComponent(share.pwdId)}`
            + `&stoken=${encodeURIComponent(stoken)}`
            + `&pdir_fid=${encodeURIComponent(pdirFid)}`
            + '&force=0&_page=1&_size=100&_sort=file_type:asc,file_name:asc';
        const detRes = req(detUrl, { headers, timeout: 10000 });
        const det = parseJson(detRes && detRes.content, null);
        const rows = (det && det.data && det.data.list) || [];
        const dirs = [];
        for (let i = 0; i < rows.length; i++) {
            const item = rows[i];
            if (item.dir) {
                dirs.push(item.fid);
            } else if (VIDEO_EXT_RE.test(String(item.file_name || ''))) {
                videos.push({
                    fid: String(item.fid || ''),
                    token: String(item.share_fid_token || ''),
                    name: clean(item.file_name || '正片'),
                    size: Number(item.size) || 0,
                    stoken,
                });
            }
        }
        for (let d = 0; d < dirs.length && videos.length < 120; d++) {
            walk(dirs[d], depth + 1);
        }
    };

    walk('0', 0);
    videos.sort((a, b) => naturalCompare(a.name, b.name));
    return videos;
}

function ensureTempFolder(cfg) {
    const cacheKey = `tmp_fid_${cfg.pr}`;
    const savedFid = local.get('wogg', cacheKey);
    const headers = driveHeaders(cfg, true);

    if (savedFid) {
        const chk = req(`${cfg.api}/1/clouddrive/file/sort?pr=${cfg.pr}&fr=pc&pdir_fid=${encodeURIComponent(savedFid)}&_page=1&_size=50`, {
            headers,
            timeout: 10000,
        });
        const cj = parseJson(chk && chk.content, null);
        if (cj && cj.status === 200 && cj.data) {
            // 顺手清理上次播放遗留的临时转存文件，避免占满网盘空间
            const oldList = (cj.data.list || []).map((x) => x.fid).filter(Boolean);
            if (oldList.length > 0) {
                req(`${cfg.api}/1/clouddrive/file/delete?pr=${cfg.pr}&fr=pc`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ action_type: 2, filelist: oldList, exclude_fids: [] }),
                    timeout: 10000,
                });
            }
            return savedFid;
        }
    }

    const rootRes = req(`${cfg.api}/1/clouddrive/file/sort?pr=${cfg.pr}&fr=pc&pdir_fid=0&_page=1&_size=100`, {
        headers,
        timeout: 10000,
    });
    const rootJson = parseJson(rootRes && rootRes.content, null);
    const rootList = (rootJson && rootJson.data && rootJson.data.list) || [];
    for (let i = 0; i < rootList.length; i++) {
        if (rootList[i].dir && rootList[i].file_name === 'TVBoxTmp') {
            local.set('wogg', cacheKey, String(rootList[i].fid));
            return String(rootList[i].fid);
        }
    }

    const mkRes = req(`${cfg.api}/1/clouddrive/file?pr=${cfg.pr}&fr=pc`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ pdir_fid: '0', file_name: 'TVBoxTmp', dir_path: '', dir_init_lock: false }),
        timeout: 10000,
    });
    const mkJson = parseJson(mkRes && mkRes.content, null);
    const fid = mkJson && mkJson.data && mkJson.data.fid;
    if (!fid) throw new Error(`${cfg.name}网盘凭据无效或已过期，请更新 Cookie`);
    local.set('wogg', cacheKey, String(fid));
    return String(fid);
}

function saveShareFile(cfg, pwdId, stoken, fid, shareFidToken, toPdirFid) {
    const headers = driveHeaders(cfg, true);
    const saveRes = req(`${cfg.api}/1/clouddrive/share/sharepage/save?pr=${cfg.pr}&fr=pc`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            fid_list: [fid],
            fid_token_list: [shareFidToken],
            to_pdir_fid: toPdirFid,
            pwd_id: pwdId,
            stoken,
            pdir_fid: '0',
            scene: 'link',
        }),
        timeout: 15000,
    });
    const saveJson = parseJson(saveRes && saveRes.content, null);
    const taskId = saveJson && saveJson.data && saveJson.data.task_id;
    if (!taskId) {
        throw new Error((saveJson && saveJson.message) || `${cfg.name}转存失败，请检查 Cookie 或网盘容量`);
    }

    for (let retry = 0; retry < 10; retry++) {
        const tRes = req(`${cfg.api}/1/clouddrive/task?pr=${cfg.pr}&fr=pc&task_id=${encodeURIComponent(taskId)}&retry_index=${retry}`, {
            headers,
            timeout: 10000,
        });
        const tj = parseJson(tRes && tRes.content, null);
        const saved = tj && tj.data && tj.data.save_as && tj.data.save_as.save_as_top_fids;
        if (Array.isArray(saved) && saved.length > 0) {
            return String(saved[0]);
        }
        if (tj && tj.data && tj.data.status === 2 && tj.data.affected_file_count > 0) {
            break;
        }
    }

    // 兜底从临时目录读取最新转存的文件
    const listRes = req(`${cfg.api}/1/clouddrive/file/sort?pr=${cfg.pr}&fr=pc&pdir_fid=${encodeURIComponent(toPdirFid)}&_page=1&_size=10&_sort=updated_at:desc`, {
        headers,
        timeout: 10000,
    });
    const lj = parseJson(listRes && listRes.content, null);
    const first = lj && lj.data && lj.data.list && lj.data.list[0];
    if (first && first.fid) return String(first.fid);
    throw new Error(`${cfg.name}转存超时`);
}

function resolveDrivePlay(kind, pwdId, stoken, fid, shareFidToken) {
    const cfg = driveConfig(kind);
    if (!cfg.cookie) {
        return {
            parse: 0,
            url: '',
            msg: `还没有配置${cfg.name} Cookie（请在 tvbox.json 的 ext 中填入 ${kind}_cookie 后播放 4K）`,
        };
    }

    const toPdirFid = ensureTempFolder(cfg);
    const myFid = saveShareFile(cfg, pwdId, stoken, fid, shareFidToken, toPdirFid);
    const headers = driveHeaders(cfg, true);

    const choices = [];
    // 1. 优先获取 4K 原画直链
    const dlRes = req(`${cfg.api}/1/clouddrive/file/download?pr=${cfg.pr}&fr=pc`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ fids: [myFid] }),
        timeout: 15000,
    });
    const dlJson = parseJson(dlRes && dlRes.content, null);
    const dlItem = dlJson && dlJson.data && dlJson.data[0];
    if (dlItem && dlItem.download_url) {
        choices.push('原画', dlItem.download_url);
    }

    // 2. 补充转码流（非会员大文件或兼容性兜底）
    const playRes = req(`${cfg.api}/1/clouddrive/file/v2/play?pr=${cfg.pr}&fr=pc`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ fid: myFid, resolutions: 'normal,low,high,super,2k,4k', supports: 'fmp4,m3u8' }),
        timeout: 15000,
    });
    const playJson = parseJson(playRes && playRes.content, null);
    const vlist = (playJson && playJson.data && playJson.data.video_list) || [];
    const labelMap = { '4k': '4K转码', '2k': '2K转码', super: '超清', high: '高清', normal: '流畅' };
    for (let i = 0; i < vlist.length; i++) {
        const v = vlist[i];
        const vUrl = v && v.video_info && v.video_info.url;
        if (vUrl) {
            choices.push(labelMap[v.resolution] || String(v.resolution || '转码'), vUrl);
        }
    }

    if (!choices.length) {
        return { parse: 0, url: '', msg: `${cfg.name}未返回可用播放地址，请检查账号状态或 Cookie` };
    }

    return {
        parse: 0,
        url: choices.length === 2 ? choices[1] : choices,
        header: {
            'User-Agent': cfg.ua,
            Referer: cfg.referer,
            Cookie: cfg.cookie,
        },
    };
}

// --- TVBox 标准生命周期方法 ----------------------------------------------------------------

async function init(ext) {
    let cfg = {};
    if (typeof ext === 'string' && ext.trim()) {
        const trimmed = ext.trim();
        if (trimmed.startsWith('{')) {
            cfg = parseJson(trimmed, {});
        } else if (/^https?:\/\//i.test(trimmed)) {
            cfg = { siteUrl: trimmed };
        }
    } else if (ext && typeof ext === 'object') {
        cfg = ext;
    }

    if (cfg.siteUrl || cfg.host) {
        activeHost = trimSlash(cfg.siteUrl || cfg.host);
    }
    if (cfg.quark_cookie || cfg.quarkCookie) {
        quarkCookie = String(cfg.quark_cookie || cfg.quarkCookie).trim();
        local.set('wogg', 'quark_cookie', quarkCookie);
    }
    if (cfg.uc_cookie || cfg.ucCookie) {
        ucCookie = String(cfg.uc_cookie || cfg.ucCookie).trim();
        local.set('wogg', 'uc_cookie', ucCookie);
    }
}

async function home(filter) {
    const html = fetchHtml('/');
    const list = parseModuleItems(html, 48);
    return json({ class: CLASSES, filters: filter ? FILTERS : {}, list });
}

async function homeVod() {
    const html = fetchHtml('/');
    return json({ list: parseModuleItems(html, 48) });
}

async function category(tid, pg, filter, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const ex = extend && typeof extend === 'object' ? extend : {};
    const area = encodeURIComponent(ex['1'] || '');
    const type = encodeURIComponent(ex['3'] || '');
    const letter = encodeURIComponent(ex['5'] || '');
    const year = encodeURIComponent(ex['11'] || '');
    const path = `/vodshow/${encodeURIComponent(tid || '1')}-${area}--${type}--${letter}---${page}---${year}.html`;
    const html = fetchHtml(path);
    const list = parseModuleItems(html);
    return json({
        page,
        pagecount: list.length >= 20 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

async function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    if (!vodId) return json({ list: [] });

    const html = fetchHtml(`/voddetail/${encodeURIComponent(vodId)}.html`);
    const title = clean(
        pdfh(html, 'div.video-cover div.module-item-pic img&&alt')
        || pdfh(html, 'h1.page-title&&Text')
        || pdfh(html, 'h1&&Text')
    );
    const pic = fixPic(
        pdfh(html, 'div.video-cover div.module-item-pic img&&data-src')
        || pdfh(html, 'div.video-cover div.module-item-pic img&&src')
    );

    let director = '';
    let actor = '';
    let year = '';
    let remarks = '';
    let content = '';
    const infoRows = pdfa(html, 'div.video-info-items');
    for (let i = 0; i < infoRows.length; i++) {
        const row = infoRows[i];
        const label = clean(pdfh(row, 'span.video-info-itemtitle&&Text'));
        const val = clean(pdfh(row, 'div.video-info-item&&Text'));
        if (label.includes('导演')) director = cleanSlashes(val);
        else if (label.includes('主演')) actor = cleanSlashes(val);
        else if (label.includes('年代')) year = val;
        else if (label.includes('备注')) remarks = val;
        else if (label.includes('剧情')) {
            content = clean(pdfh(row, 'p.sqjj_a&&Text') || val).replace('[收起部分]', '').trim();
        }
    }

    // 提取所有网盘分享链接并去重
    const linkEls = pdfa(html, 'div.module-row-info > a');
    const seenUrls = {};
    const shareUrls = [];
    for (let i = 0; i < linkEls.length; i++) {
        const u = clean(pdfh(linkEls[i], 'a&&data-clipboard-text'));
        if (u && /^https?:\/\//i.test(u) && !seenUrls[u]) {
            seenUrls[u] = true;
            shareUrls.push(u);
        }
    }

    const playFrom = [];
    const playUrl = [];
    let quarkIdx = 0;
    let ucIdx = 0;

    for (let i = 0; i < shareUrls.length; i++) {
        const parsed = parseShareLink(shareUrls[i]);
        if (!parsed) continue;
        let files = [];
        try {
            files = listShareVideos(parsed);
        } catch {
            files = [];
        }
        if (!files.length) continue;

        let lineName;
        if (parsed.kind === 'quark') {
            quarkIdx += 1;
            lineName = `夸克4K#${quarkIdx}`;
        } else {
            ucIdx += 1;
            lineName = `UC4K#${ucIdx}`;
        }

        const eps = files.map((f) => {
            const sz = formatSize(f.size);
            const epTitle = (sz ? `${f.name} [${sz}]` : f.name).replace(/[#\$]/g, ' ');
            const epId = `${parsed.kind}|${parsed.pwdId}|${encodeURIComponent(f.stoken)}|${f.fid}|${encodeURIComponent(f.token)}`;
            return `${epTitle}$${epId}`;
        });
        playFrom.push(lineName);
        playUrl.push(eps.join('#'));
    }

    if (!playFrom.length) {
        playFrom.push('网盘待补链');
        playUrl.push('暂无可用夸克或UC分享资源$empty');
    }

    return json({
        list: [{
            vod_id: vodId,
            vod_name: title,
            vod_pic: pic,
            vod_year: year,
            vod_remarks: remarks,
            vod_director: director,
            vod_actor: actor,
            vod_content: content,
            vod_play_from: playFrom.join('$$$'),
            vod_play_url: playUrl.join('$$$'),
        }],
    });
}

async function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return json({ page, pagecount: 1, limit: 20, total: 0, list: [] });

    const html = fetchHtml(`/vodsearch/-------------.html?wd=${encodeURIComponent(keyword)}&page=${page}`);
    const cards = pdfa(html, 'div.module-search-item');
    const list = [];
    for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const href = pdfh(card, 'div.video-info-header h3 a&&href') || pdfh(card, 'a&&href');
        const vodId = parseVodId(href);
        if (!vodId) continue;
        const name = clean(pdfh(card, 'div.video-info-header h3 a&&Text') || pdfh(card, 'a&&title'));
        const pic = fixPic(pdfh(card, 'div.module-item-pic img&&data-src') || pdfh(card, 'img&&src'));
        const remarks = clean(pdfh(card, 'div.video-info-header a.video-serial&&Text'));
        list.push({
            vod_id: vodId,
            vod_name: name,
            vod_pic: pic,
            vod_remarks: remarks,
        });
    }
    return json({
        page,
        pagecount: list.length >= 10 ? page + 1 : page,
        limit: list.length,
        total: list.length,
        list,
    });
}

async function play(flag, id, flags) {
    const parts = String(id || '').split('|');
    if (parts.length < 5 || (parts[0] !== 'quark' && parts[0] !== 'uc')) {
        return json({ parse: 0, url: '', msg: '该线路暂不可播放，请切换其他夸克/UC线路' });
    }
    const kind = parts[0];
    const pwdId = parts[1];
    const stoken = decodeURIComponent(parts[2] || '');
    const fid = parts[3];
    const shareFidToken = decodeURIComponent(parts[4] || '');
    try {
        return json(resolveDrivePlay(kind, pwdId, stoken, fid, shareFidToken));
    } catch (e) {
        return json({ parse: 0, url: '', msg: e && e.message ? e.message : String(e) });
    }
}

export default { init, home, homeVod, category, detail, search, play };
