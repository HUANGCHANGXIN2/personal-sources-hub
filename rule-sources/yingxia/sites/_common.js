// 映匣独立 JS 片源公共工具模块（兼容 Mac Node 与 iPhone/iPad/Apple TV QuickJS）

export const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';
export const DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

export function clean(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

export function parseJson(text, fallback = null) {
    try {
        return JSON.parse(text || '');
    } catch {
        return fallback;
    }
}

export function absUrl(rawUrl, baseUrl) {
    const raw = clean(rawUrl).replace(/&amp;/g, '&');
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return 'https:' + raw;
    const base = String(baseUrl || '').replace(/\/+$/, '');
    try {
        return new URL(raw, `${base}/`).href;
    } catch {
        return `${base}${raw.startsWith('/') ? raw : '/' + raw}`;
    }
}

export function dmSuffix(title, year, ep) {
    return '@@dm@@' + encodeURIComponent(title || '') + '|' + (year || '') + '|' + (ep || 1);
}

export function dmOf(id) {
    const s = String(id || '');
    const i = s.indexOf('@@dm@@');
    if (i < 0) return { id: s, danmaku: '' };
    const p = s.slice(i + 6).split('|');
    return {
        id: s.slice(0, i),
        danmaku: `${DANMAKU_PROXY}/dm?title=${p[0] || ''}&year=${p[1] || ''}&ep=${p[2] || '1'}`,
    };
}

export function epNum(label, idx) {
    const s = String(label || '');
    const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/)
        || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i)
        || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
    return m ? parseInt(m[1], 10) : idx + 1;
}

export function dmRoad(road, title, year) {
    return String(road || '')
        .split('#')
        .filter(Boolean)
        .map((e, i) => e + dmSuffix(title, year, epNum(e.split('$')[0], i)))
        .join('#');
}

export function extractPlayerAaaa(html) {
    const src = String(html || '');
    const i = src.indexOf('player_aaaa');
    if (i < 0) return null;
    const j = src.indexOf('{', i);
    if (j < 0) return null;
    let depth = 0;
    for (let k = j; k < src.length; k++) {
        if (src[k] === '{') depth++;
        else if (src[k] === '}') {
            depth--;
            if (depth === 0) {
                return parseJson(src.slice(j, k + 1), null);
            }
        }
    }
    return null;
}

export function toOptions(items, allLabel = '全部') {
    const opts = allLabel ? [{ n: allLabel, v: '' }] : [];
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        opts.push(typeof it === 'string' ? { n: it, v: it } : it);
    }
    return opts;
}
