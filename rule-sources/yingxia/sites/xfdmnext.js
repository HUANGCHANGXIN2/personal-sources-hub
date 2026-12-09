// 稀饭动漫Next｜动漫 — 映匣独立 JS 片源（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）
// 直连稀饭动漫公开 Supabase 多镜像接口与播放签发接口，含缓存、限流切换、跨线路容灾与弹幕（纯 parse:0 直连）。

import { MOBILE_UA as UA, clean, dmOf, dmRoad, parseJson } from './_common.js';

const HOST = 'https://next.xifanacg.com';
const API_KEY = 'sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA';

// 稀饭动漫官网前端内置的公开 Supabase 多线路节点，任一节点限流或超时时自动无缝切换
const API_BASES = [
    'https://api.xifanacg.com',
    'https://supa.xifanacg.com',
    'https://api2.xifandm.net',
    'https://rzmsnqblptbceicadbyd.galentwww.cn',
];

let activeApiIdx = 0;
const rateLimitedUntil = {};
const playbackCache = {};
const playbackCacheOrder = [];

const CLASSES = [
    { type_id: 'all', type_name: '全部' },
    { type_id: 'tv', type_name: 'TV番剧' },
    { type_id: 'movie', type_name: '剧场版' },
    { type_id: 'ova', type_name: 'OVA' },
    { type_id: 'oad', type_name: 'OAD' },
    { type_id: 'web', type_name: 'WEB' },
    { type_id: 'other', type_name: '其他' },
];

const YEAR_OPTIONS = [{ n: '全部', v: '' }];
for (let y = 2026; y >= 2007; y--) {
    YEAR_OPTIONS.push({ n: String(y), v: String(y) });
}
YEAR_OPTIONS.push({ n: '更早', v: 'older' });

const FILTER_GROUPS = [
    {
        key: 'sort',
        name: '排序',
        value: [
            { n: '最近更新', v: '' },
            { n: '评分最高', v: 'bangumi_score' },
            { n: '最新上映', v: 'release_date' },
            { n: '最多观看', v: 'view_count' },
            { n: '最新入库', v: 'created_at' },
        ],
    },
    {
        key: 'finished',
        name: '状态',
        value: [
            { n: '全部', v: '' },
            { n: '连载中', v: '0' },
            { n: '已完结', v: '1' },
        ],
    },
    {
        key: 'year',
        name: '年份',
        value: YEAR_OPTIONS,
    },
    {
        key: 'region',
        name: '地区',
        value: [
            { n: '全部', v: '' },
            { n: '日本', v: '日本' },
            { n: '中国', v: '中国' },
            { n: '欧美', v: '欧美' },
        ],
    },
    {
        key: 'tag',
        name: '类型',
        value: [
            { n: '全部', v: '' },
            { n: '奇幻', v: '奇幻' },
            { n: '战斗', v: '战斗' },
            { n: '冒险', v: '冒险' },
            { n: '恋爱', v: '恋爱' },
            { n: '搞笑', v: '搞笑' },
            { n: '校园', v: '校园' },
            { n: '日常', v: '日常' },
            { n: '科幻', v: '科幻' },
            { n: '悬疑', v: '悬疑' },
            { n: '异世界', v: '异世界' },
            { n: '热血', v: '热血' },
            { n: '治愈', v: '治愈' },
            { n: '百合', v: '百合' },
        ],
    },
];

const FILTERS = {};
for (const cls of CLASSES) {
    FILTERS[cls.type_id] = FILTER_GROUPS;
}

function json(value) {
    return JSON.stringify(value);
}

function apiHeaders(extra) {
    return Object.assign(
        {
            'User-Agent': UA,
            Referer: `${HOST}/`,
            Origin: HOST,
            apikey: API_KEY,
            Authorization: `Bearer ${API_KEY}`,
        },
        extra || {}
    );
}

function orderedApiBases() {
    const now = Date.now();
    const healthy = [];
    const cooled = [];
    for (let i = 0; i < API_BASES.length; i++) {
        const idx = (activeApiIdx + i) % API_BASES.length;
        const base = API_BASES[idx];
        const until = rateLimitedUntil[base] || 0;
        if (until > now) cooled.push({ idx, base, until });
        else healthy.push({ idx, base });
    }
    cooled.sort((a, b) => a.until - b.until);
    return healthy.concat(cooled);
}

function markBaseRateLimited(base, retryAfterSec) {
    const sec = Math.max(15, Math.min(Number(retryAfterSec) || 60, 1800));
    rateLimitedUntil[base] = Date.now() + sec * 1000;
}

function requestApi(subpath, options) {
    const candidates = orderedApiBases();
    let lastRes = null;
    for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        const res = req(`${cand.base}${subpath}`, options);
        lastRes = res;
        const code = res ? res.code : 0;
        if (code >= 200 && code < 300) {
            activeApiIdx = cand.idx;
            return res;
        }
        if (code === 429) {
            const data = parseJson(res && res.content, null);
            markBaseRateLimited(cand.base, data && data.retry_after);
            continue;
        }
        if (code === 0 || code >= 500) {
            continue;
        }
        // 4xx（除 429）属于业务状态，无需切换镜像重放
        return res;
    }
    return lastRes;
}

function toVod(row) {
    const epInfo = row.remarks
        || (row.is_finished && row.total_episodes
            ? `全${row.total_episodes}集`
            : row.current_episodes
                ? `更新至${row.current_episodes}集`
                : '');
    const score = row.bangumi_score ? `评分 ${row.bangumi_score}` : '';
    return {
        vod_id: String(row.id),
        vod_name: clean(row.title),
        vod_pic: String(row.cover_url || '').replace('/r/1200/', '/r/400/'),
        vod_year: row.release_year ? String(row.release_year) : '',
        vod_remarks: [clean(epInfo), score].filter(Boolean).join(' · '),
    };
}

function postRpc(name, payload) {
    const res = requestApi(`/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        timeout: 15000,
    });
    if (!res || res.code < 200 || res.code >= 300) {
        throw new Error(`稀饭动漫接口 ${name} 返回 HTTP ${res ? res.code : 0}`);
    }
    return parseJson(res.content, null);
}

function queryCategory(tid, pg, extend) {
    const page = Math.max(1, parseInt(pg, 10) || 1);
    const pageSize = 24;
    const ex = extend && typeof extend === 'object' ? extend : {};

    const params = [
        'select=id,title,cover_url,release_year,remarks,current_episodes,total_episodes,is_finished,bangumi_score',
        'is_published=eq.true',
        `limit=${pageSize}`,
        `offset=${(page - 1) * pageSize}`,
    ];

    if (tid && tid !== 'all') {
        params.push(`format=eq.${encodeURIComponent(tid)}`);
    }
    if (ex.region) {
        params.push(`region=eq.${encodeURIComponent(ex.region)}`);
    }
    if (ex.tag) {
        const safeTag = String(ex.tag).replace(/["\\]/g, '');
        params.push(`meta_tags=cs.${encodeURIComponent(`{"${safeTag}"}`)}`);
    }
    if (ex.year === 'older') {
        params.push('release_year=lt.2007');
    } else if (ex.year) {
        params.push(`release_year=eq.${encodeURIComponent(ex.year)}`);
    }
    if (ex.finished === '1') {
        params.push('is_finished=eq.true');
    } else if (ex.finished === '0') {
        params.push('is_finished=eq.false');
    }

    const sortMap = {
        bangumi_score: 'bangumi_score.desc.nullslast,id.desc',
        release_date: 'release_date.desc.nullslast,id.desc',
        view_count: 'view_count.desc.nullslast,id.desc',
        created_at: 'created_at.desc.nullslast,id.desc',
    };
    params.push(`order=${sortMap[ex.sort] || 'last_episode_available_at.desc.nullslast,updated_at.desc'}`);

    const res = requestApi(`/rest/v1/animes?${params.join('&')}`, {
        headers: apiHeaders({ Prefer: 'count=exact' }),
        timeout: 15000,
    });
    if (!res || res.code < 200 || res.code >= 300) {
        throw new Error(`稀饭动漫列表接口返回 HTTP ${res ? res.code : 0}`);
    }

    const rows = parseJson(res.content, []);
    const list = Array.isArray(rows) ? rows.map(toVod).filter((x) => x.vod_id && x.vod_name) : [];

    let total = list.length;
    const rangeHeader = (res.headers && (res.headers['content-range'] || res.headers['Content-Range'])) || '';
    const totalMatch = String(rangeHeader).match(/\/(\d+)$/);
    if (totalMatch) {
        total = parseInt(totalMatch[1], 10) || total;
    }
    const pagecount = total > pageSize ? Math.ceil(total / pageSize) : (list.length >= pageSize ? page + 1 : page);

    return { page, pagecount, limit: pageSize, total, list };
}

async function init(ext) {
    // 无需额外初始化
}

async function home(filter) {
    let list = [];
    try {
        list = queryCategory('all', 1, {}).list;
    } catch {
        list = [];
    }
    return json({ class: CLASSES, filters: filter ? FILTERS : {}, list });
}

async function homeVod() {
    const r = queryCategory('all', 1, {});
    return json({ list: r.list });
}

async function category(tid, pg, filter, extend) {
    return json(queryCategory(tid, pg, extend));
}

async function detail(id) {
    const vodId = Array.isArray(id) ? String(id[0] || '') : String(id || '');
    const numericId = parseInt(vodId, 10);
    if (!numericId) return json({ list: [] });

    const data = postRpc('get_anime_detail', { p_id: numericId }) || {};
    const anime = data.anime || {};
    const sources = Array.isArray(data.sources) ? data.sources : [];

    // 记录每集可用的全部 source_id，便于单线路失效时无感切线容灾
    const epSourcesMap = {};
    for (let si = 0; si < sources.length; si++) {
        const s = sources[si];
        const sid = Number(s && s.id);
        if (!sid) continue;
        const rawEps = Array.isArray(s.episodes) ? s.episodes : [];
        for (let ei = 0; ei < rawEps.length; ei++) {
            const epId = rawEps[ei] && rawEps[ei].id;
            if (!epId) continue;
            if (!epSourcesMap[epId]) epSourcesMap[epId] = [];
            if (epSourcesMap[epId].indexOf(sid) < 0) epSourcesMap[epId].push(sid);
        }
    }

    const playFrom = [];
    const playUrl = [];
    for (let si = 0; si < sources.length; si++) {
        const s = sources[si];
        const rawEps = Array.isArray(s.episodes) ? s.episodes : [];
        const eps = [];
        for (let ei = 0; ei < rawEps.length; ei++) {
            const ep = rawEps[ei];
            const label = ep.episode_number != null
                ? `第${ep.episode_number}集`
                : clean(ep.title || `第${ei + 1}集`);
            const allSids = epSourcesMap[ep.id] || [s.id];
            const altSids = allSids.filter((x) => Number(x) !== Number(s.id));
            const playId = altSids.length
                ? `${anime.id || numericId}:${ep.id}:${s.id}:${altSids.join(',')}`
                : `${anime.id || numericId}:${ep.id}:${s.id}`;
            eps.push(`${label.replace(/[#\$]/g, ' ')}$${playId}`);
        }
        if (eps.length) {
            playFrom.push(clean(s.name || `线路${playFrom.length + 1}`).replace(/\$\$\$/g, ' '));
            playUrl.push(eps.join('#'));
        }
    }

    const title = clean(anime.title);
    const year = anime.release_year ? String(anime.release_year) : '';
    const tags = Array.isArray(anime.meta_tags) ? anime.meta_tags.join(' / ') : '';
    const vod = {
        vod_id: String(anime.id || numericId),
        vod_name: title,
        vod_pic: String(anime.cover_url || ''),
        vod_year: year,
        vod_remarks: clean(anime.remarks || (anime.is_finished ? `全${anime.total_episodes || ''}集` : '')),
        type_name: tags,
        vod_content: clean(anime.description || ''),
        vod_play_from: playFrom.join('$$$'),
        vod_play_url: playUrl.map((u) => dmRoad(u, title, year)).join('$$$'),
    };
    return json({ list: [vod] });
}

async function search(wd, quick, pg) {
    const keyword = clean(wd);
    const page = Math.max(1, parseInt(pg, 10) || 1);
    if (!keyword) return json({ page, pagecount: 1, limit: 24, total: 0, list: [] });

    const rows = postRpc('search_animes', {
        search_term: keyword,
        page_number: page,
        items_per_page: 24,
    });
    const list = Array.isArray(rows) ? rows.map(toVod).filter((x) => x.vod_id && x.vod_name) : [];
    return json({
        page,
        pagecount: list.length >= 24 ? page + 1 : page,
        limit: 24,
        total: list.length,
        list,
    });
}

function safeMediaUrl(raw) {
    const u = String(raw || '').trim();
    if (!/^https?:\/\//i.test(u)) return '';
    // 仅编码非 ASCII 字符与空格，避免破坏已有的 %XX 签名参数（苹果 AVPlayer 不接受裸中文 URL）
    return u.replace(/[^\x21-\x7e]/g, (ch) => encodeURIComponent(ch));
}

function buildPlayHeaders(streamUrl) {
    // apn.moedot.net 携带 Referer 会返回 HTTP 400，因此播放直链默认仅带 User-Agent
    if (/playxf\.top/i.test(streamUrl)) {
        return { 'User-Agent': UA, Referer: `${HOST}/` };
    }
    return { 'User-Agent': UA };
}

function readCachedPlayback(episodeId, sourceId) {
    const key = `${episodeId}:${sourceId}`;
    const entry = playbackCache[key];
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
        delete playbackCache[key];
        return null;
    }
    return entry;
}

function writeCachedPlayback(episodeId, sourceId, url, expiresAtUnix) {
    const key = `${episodeId}:${sourceId}`;
    const now = Date.now();
    const expMs = Number.isFinite(Number(expiresAtUnix)) && Number(expiresAtUnix) > 0
        ? Math.max(now + 60 * 1000, Number(expiresAtUnix) * 1000 - 30 * 1000)
        : now + 10 * 60 * 1000;
    if (!playbackCache[key]) {
        playbackCacheOrder.push(key);
        if (playbackCacheOrder.length > 64) {
            const oldest = playbackCacheOrder.shift();
            if (oldest) delete playbackCache[oldest];
        }
    }
    playbackCache[key] = {
        url,
        header: buildPlayHeaders(url),
        expiresAt: expMs,
    };
}

function tryIssuePlayback(episodeId, sourceId) {
    const cached = readCachedPlayback(episodeId, sourceId);
    if (cached) {
        return { url: cached.url, header: cached.header, code: 200 };
    }

    const payload = { action: 'fallback', episode_id: episodeId };
    if (sourceId > 0) payload.source_id = sourceId;

    const res = requestApi('/functions/v1/issue-web-playback', {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        timeout: 15000,
    });
    const code = res ? res.code : 0;
    const data = parseJson(res && res.content, null);
    if (data && data.ok) {
        const cands = Array.isArray(data.candidates) ? data.candidates : [];
        let chosen = null;
        for (let i = 0; i < cands.length; i++) {
            const c = cands[i];
            if (c && c.url && c.source_id) {
                const cUrl = safeMediaUrl(c.url);
                if (cUrl) writeCachedPlayback(episodeId, Number(c.source_id), cUrl, data.expires_at);
            }
            if (Number(c && c.source_id) === Number(sourceId)) {
                chosen = c;
            }
        }
        if (!chosen && cands.length) chosen = cands[0];
        const streamUrl = safeMediaUrl((chosen && chosen.url) || data.master_playlist || data.url || '');
        if (streamUrl) {
            writeCachedPlayback(episodeId, sourceId, streamUrl, data.expires_at);
            return { url: streamUrl, header: buildPlayHeaders(streamUrl), code };
        }
    }
    return { url: '', code, error: (data && data.error) || '' };
}

async function play(flag, id) {
    const dm = dmOf(id);
    const rawId = clean(dm.id);
    const parts = rawId.split(':');
    if (parts.length < 3) {
        return json({ parse: 0, url: '', danmaku: dm.danmaku, msg: '无效的稀饭动漫剧集参数' });
    }
    const episodeId = parseInt(parts[1], 10);
    const sourceId = parseInt(parts[2], 10);
    const altSids = parts[3]
        ? parts[3].split(',').map((s) => parseInt(s, 10)).filter((n) => n > 0 && n !== sourceId)
        : [];

    // 1. 优先签发当前选定线路（自动在 4 个官方 Supabase 节点间容灾切换）
    const first = tryIssuePlayback(episodeId, sourceId);
    if (first.url) {
        return json({ parse: 0, url: first.url, danmaku: dm.danmaku, header: first.header });
    }

    // 2. 当前线路不可用时，依次尝试本集其他可用 source_id（绝不返回 parse:1 网页地址）
    if (first.code !== 429) {
        for (let i = 0; i < altSids.length; i++) {
            const retry = tryIssuePlayback(episodeId, altSids[i]);
            if (retry.url) {
                return json({ parse: 0, url: retry.url, danmaku: dm.danmaku, header: retry.header });
            }
            if (retry.code === 429) break;
        }
    }

    const reason = first.code === 429
        ? '稀饭动漫播放接口当前触发频率限制，请稍等片刻后重试'
        : `稀饭动漫播放签发暂不可用（${first.error || `HTTP ${first.code}`}），请切换其他线路重试`;
    return json({
        parse: 0,
        url: '',
        danmaku: dm.danmaku,
        msg: reason,
    });
}

export default { init, home, homeVod, category, detail, search, play };
