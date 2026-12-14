'use strict';

// [INPUT]: 依赖 ../pan 提供夸克/UC 分享解析能力，依赖 Node 18 内置 global fetch 与 URL
// [OUTPUT]: 导出 createPanCmsSite(options) 工厂函数，生成标准 CatPawOpen 网盘 4K 影视站点模块
// [POS]: rule-sources/catpaw/src/sites 的共享 AppleCMS 网盘站点引擎，兼容玩偶模板与 MXTheme（如花卷4K），由 wogg.js 与 huajuan.js 调用
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const pan = require('../pan');
const {
  extractEpisodeNumber,
  sanitizeErrorMessage,
} = require('../pan/common');

const DEFAULT_DANMAKU_PROXY = 'https://danmu.hcxdm26.dpdns.org/danmu2026x';

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';

function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function absUrl(rawUrl, origin) {
  const raw = String(rawUrl || '').trim().replace(/&amp;/g, '&');
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('//')) return `https:${raw}`;
  try {
    return new URL(raw, `${origin.replace(/\/+$/, '')}/`).href;
  } catch (_) {
    return `${origin.replace(/\/+$/, '')}/${raw.replace(/^\/+/, '')}`;
  }
}

function isCloudflareOrBlockPage(status, html) {
  if (status === 403 || status === 503 || status === 520 || status === 522) return true;
  const head = String(html || '').slice(0, 4000);
  if (/Just a moment|cf-browser-verification|challenges\.cloudflare\.com|window\.location\.replace\(['"]https?:\/\/[^'"]*\?ch=1/i.test(head)) {
    return true;
  }
  return false;
}

function isValidCmsHtml(html) {
  return /module-item|module-poster-item|vod\/detail|voddetail|vod\/type|vodtype/i.test(String(html || ''));
}

function detectUrlMode(html) {
  if (/\/index\.php\/vod\/(?:detail|type|show)\//i.test(html)) {
    return 'indexphp';
  }
  return 'rewrite';
}

async function fetchText(url, options = {}) {
  const timeoutMs = options.timeoutMs || 10000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': DESKTOP_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...(options.headers || {}),
      },
    });
    const html = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      url: res.url || url,
      html,
    };
  } finally {
    clearTimeout(timer);
  }
}

function extractVodId(href) {
  const s = String(href || '');
  const m =
    s.match(/\/vod\/detail\/id\/(\d+)\.html/i) ||
    s.match(/\/voddetail\/(\d+)\.html/i) ||
    s.match(/\/vod\/play\/id\/(\d+)\//i) ||
    s.match(/\/detail\/(\d+)/i);
  return m ? m[1] : '';
}

function normalizeClassName(raw) {
  const name = cleanText(raw)
    .replace(/^(?:多多|玩偶|木偶|小米|蜡笔|欧歌|花卷)/, '')
    .replace(/片库$/, '')
    .trim();
  if (!name) return '';
  if (name === '纪录') return '纪录片';
  return name;
}

function parseClassesFromHtml(html, defaultClasses) {
  const found = [];
  const seen = new Set();
  const re = /<a[^>]+href="([^"]*(?:\/vod\/type\/id\/(\d+)\.html|\/vodtype\/(\d+)\.html))"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const typeId = m[2] || m[3];
    const typeName = normalizeClassName(m[4]);
    if (!typeId || !typeName || seen.has(typeId)) continue;
    if (/首页|留言|排行|专题|公告|求片|登录|注册|历史|最近/.test(typeName)) continue;
    seen.add(typeId);
    found.push({ type_id: typeId, type_name: typeName });
  }
  return found.length >= 2 ? found : defaultClasses;
}

function parseModuleItems(html, origin, limit = 80) {
  const list = [];
  const seen = new Set();
  const src = String(html || '');

  // Support both classic Wogg (<div class="module-item">) and MXTheme (<a ... class="module-poster-item module-item">)
  const mxMatches = src.match(/<a\b[^>]*class="[^"]*module-poster-item[^"]*"[^>]*>[\s\S]*?<\/a>/gi);
  if (mxMatches && mxMatches.length > 0) {
    for (const block of mxMatches) {
      if (list.length >= limit) break;
      const hrefMatch = block.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
      if (!hrefMatch) continue;
      const vodId = extractVodId(hrefMatch[1]);
      if (!vodId || seen.has(vodId)) continue;

      const titleMatch =
        block.match(/<a\b[^>]*title="([^"]+)"/i) ||
        block.match(/class="module-poster-item-title"[^>]*>([\s\S]*?)<\/div>/i) ||
        block.match(/<img[^>]+alt="([^"]+)"/i);
      const vodName = cleanText(titleMatch ? titleMatch[1] : '');
      if (!vodName) continue;

      const imgMatch =
        block.match(/<img[^>]+data-original="([^"]+)"/i) ||
        block.match(/<img[^>]+data-src="([^"]+)"/i) ||
        block.match(/<img[^>]+src="([^"]+)"/i);
      const vodPic = imgMatch ? absUrl(imgMatch[1], origin) : '';

      const noteMatch =
        block.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i) ||
        block.match(/<div\s+class="module-item-text">([\s\S]*?)<\/div>/i);
      const vodRemarks = cleanText(noteMatch ? noteMatch[1] : '');

      seen.add(vodId);
      list.push({
        vod_id: vodId,
        vod_name: vodName,
        vod_pic: vodPic,
        vod_remarks: vodRemarks,
      });
    }
    if (list.length > 0) return list;
  }

  const parts = src.split(/<div\s+class="module-item"/i);
  for (let i = 1; i < parts.length && list.length < limit; i += 1) {
    const chunk = parts[i].slice(0, 2600);
    const hrefMatch = chunk.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
    if (!hrefMatch) continue;
    const vodId = extractVodId(hrefMatch[1]);
    if (!vodId || seen.has(vodId)) continue;

    const titleMatch =
      chunk.match(/class="module-item-style video-name"[\s\S]*?<a[^>]*title="([^"]+)"/i) ||
      chunk.match(/class="module-item-style video-name"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) ||
      chunk.match(/<a[^>]+href="[^"]*(?:vod\/detail|voddetail)[^"]*"[^>]+title="([^"]+)"/i) ||
      chunk.match(/<img[^>]+alt="([^"]+)"/i);
    const vodName = cleanText(titleMatch ? titleMatch[1] : '');
    if (!vodName) continue;

    const imgMatch =
      chunk.match(/<img[^>]+data-src="([^"]+)"/i) ||
      chunk.match(/<img[^>]+data-original="([^"]+)"/i) ||
      chunk.match(/<img[^>]+src="([^"]+)"/i);
    const vodPic = imgMatch ? absUrl(imgMatch[1], origin) : '';

    const noteMatch =
      chunk.match(/<div\s+class="module-item-text">([\s\S]*?)<\/div>/i) ||
      chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
    let vodRemarks = cleanText(noteMatch ? noteMatch[1] : '');
    if (!vodRemarks) {
      const capMatch = chunk.match(/<div\s+class="module-item-caption">([\s\S]*?)<\/div>/i);
      if (capMatch) {
        const spans = [...capMatch[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/gi)]
          .map((x) => cleanText(x[1]))
          .filter(Boolean);
        vodRemarks = spans.join(' · ');
      }
    }

    seen.add(vodId);
    list.push({
      vod_id: vodId,
      vod_name: vodName,
      vod_pic: vodPic,
      vod_remarks: vodRemarks,
    });
  }

  return list;
}

function parseSearchItems(html, origin) {
  const list = [];
  const seen = new Set();
  const src = String(html || '');

  // Support both classic Wogg (module-search-item) and MXTheme (module-card-item)
  const parts = src.split(/<div\s+class="(?:module-search-item|module-card-item[^"]*)"/i);
  for (let i = 1; i < parts.length; i += 1) {
    const chunk = parts[i].slice(0, 3200);
    const hrefMatch = chunk.match(/href="([^"]*(?:\/vod\/detail\/id\/\d+\.html|\/voddetail\/\d+\.html))"/i);
    if (!hrefMatch) continue;
    const vodId = extractVodId(hrefMatch[1]);
    if (!vodId || seen.has(vodId)) continue;

    const titleMatch =
      chunk.match(/class="module-card-item-title"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) ||
      chunk.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) ||
      chunk.match(/<a[^>]+class="video-serial"[^>]+title="([^"]+)"/i) ||
      chunk.match(/<img[^>]+alt="([^"]+)"/i);
    const vodName = cleanText(titleMatch ? titleMatch[1] : '');
    if (!vodName) continue;

    const imgMatch =
      chunk.match(/<img[^>]+data-original="([^"]+)"/i) ||
      chunk.match(/<img[^>]+data-src="([^"]+)"/i) ||
      chunk.match(/<img[^>]+src="([^"]+)"/i);
    const vodPic = imgMatch ? absUrl(imgMatch[1], origin) : '';

    const noteMatch =
      chunk.match(/<a[^>]+class="video-serial"[^>]*>([\s\S]*?)<\/a>/i) ||
      chunk.match(/<div\s+class="module-item-note">([\s\S]*?)<\/div>/i);
    const vodRemarks = cleanText(noteMatch ? noteMatch[1] : '');

    seen.add(vodId);
    list.push({
      vod_id: vodId,
      vod_name: vodName,
      vod_pic: vodPic,
      vod_remarks: vodRemarks,
    });
  }

  if (list.length === 0) {
    return parseModuleItems(html, origin, 60);
  }
  return list;
}

function parsePageCount(html, currentPage) {
  const pageBlockMatch = html.match(/id="page"[\s\S]{0,2500}<\/div>/i);
  const scope = pageBlockMatch ? pageBlockMatch[0] : '';
  let maxPage = currentPage;
  const re = /(?:\/page\/(\d+)(?:\/|\.html)|---(\d+)---\.html)/gi;
  let m;
  while ((m = re.exec(scope)) !== null) {
    const p = parseInt(m[1] || m[2], 10);
    if (Number.isFinite(p) && p > maxPage) maxPage = p;
  }
  return maxPage;
}

function buildDefaultFilters(classes) {
  const genresByName = {
    电影: ['喜剧', '爱情', '动作', '科幻', '剧情', '悬疑', '犯罪', '惊悚', '战争', '奇幻', '动画', '冒险', '恐怖'],
    剧集: ['古装', '战争', '青春', '喜剧', '科幻', '犯罪', '动作', '奇幻', '剧情', '悬疑', '爱情', '武侠'],
    动漫: ['动画', '奇幻', '冒险', '热血', '科幻', '喜剧', '动作', '校园', '悬疑'],
    综艺: ['脱口秀', '真人秀', '搞笑', '音乐', '访谈', '竞演', '生活'],
    短剧: ['古装', '都市', '逆袭', '悬疑', '甜宠', '战神', '穿越', '奇幻'],
    纪录片: ['自然', '历史', '人文', '科技', '社会', '美食', '探险'],
  };
  const areas = ['大陆', '香港', '台湾', '美国', '日本', '韩国', '英国', '法国', '泰国', '德国', '印度', '其他'];
  const years = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016'];
  const sortOptions = [
    { n: '时间排序', v: 'time' },
    { n: '人气排序', v: 'hits' },
    { n: '评分排序', v: 'score' },
  ];

  const toOpts = (arr) => [{ n: '全部', v: '' }].concat(arr.map((v) => ({ n: v, v })));
  const filters = {};

  for (const cls of classes) {
    const tid = String(cls.type_id);
    const genres = genresByName[cls.type_name] || genresByName['电影'];
    filters[tid] = [
      { key: 'class', name: '剧情', value: toOpts(genres) },
      { key: 'area', name: '地区', value: toOpts(areas) },
      { key: 'year', name: '年份', value: toOpts(years) },
      { key: 'by', name: '排序', value: sortOptions },
    ];
  }
  return filters;
}

function buildShowUrl(origin, mode, typeId, page, filters = {}) {
  const cls = String(filters.class || filters['3'] || '').trim();
  const area = String(filters.area || filters['1'] || '').trim();
  const lang = String(filters.lang || filters['4'] || '').trim();
  const year = String(filters.year || filters['11'] || '').trim();
  const letter = String(filters.letter || filters['5'] || '').trim();
  const by = String(filters.by || filters['2'] || '').trim();
  const pg = Math.max(1, parseInt(page, 10) || 1);

  if (mode === 'rewrite') {
    const segs = [
      encodeURIComponent(typeId),
      encodeURIComponent(area),
      encodeURIComponent(by),
      encodeURIComponent(cls),
      encodeURIComponent(lang),
      encodeURIComponent(letter),
      '',
      '',
      String(pg),
      '',
      '',
      encodeURIComponent(year),
    ];
    return `${origin}/vodshow/${segs.join('-')}.html`;
  }

  const parts = [];
  if (area) parts.push('area', encodeURIComponent(area));
  if (by) parts.push('by', encodeURIComponent(by));
  if (cls) parts.push('class', encodeURIComponent(cls));
  parts.push('id', encodeURIComponent(typeId));
  if (lang) parts.push('lang', encodeURIComponent(lang));
  if (letter) parts.push('letter', encodeURIComponent(letter));
  if (pg > 1) parts.push('page', String(pg));
  if (year) parts.push('year', encodeURIComponent(year));
  return `${origin}/index.php/vod/show/${parts.join('/')}.html`;
}

function buildSearchUrl(origin, mode, wd, page) {
  const pg = Math.max(1, parseInt(page, 10) || 1);
  const enc = encodeURIComponent(String(wd || '').trim());
  if (mode === 'rewrite') {
    return `${origin}/vodsearch/${enc}----------${pg}---.html`;
  }
  return `${origin}/index.php/vod/search/page/${pg}/wd/${enc}.html`;
}

function extractShareLinks(html) {
  const urls = [];
  const seen = new Set();
  const patterns = [
    /data-clipboard-text="([^"]+)"/gi,
    /href="(https?:\/\/(?:pan\.quark\.cn|drive\.uc\.cn)\/s\/[^"]+)"/gi,
    /(https?:\/\/(?:pan\.quark\.cn|drive\.uc\.cn)\/s\/[a-zA-Z0-9]+(?:\?[^"'\s<>]*)?)/gi,
  ];

  for (const re of patterns) {
    let m;
    while ((m = re.exec(html)) !== null) {
      const candidate = String(m[1] || '').replace(/&amp;/g, '&').trim();
      const parsed = pan.parseShareUrl(candidate);
      if (!parsed) continue;
      const dedupeKey = `${parsed.provider}:${parsed.pwdId}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      urls.push(parsed);
    }
  }
  return urls;
}

function normalizeSlashList(rawHtml) {
  const text = cleanText(rawHtml);
  if (!text) return '';
  const seen = new Set();
  const out = [];
  for (const part of text.split(/\s*\/\s*/)) {
    const token = part.trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out.join(' / ');
}

function parseDetailMetadata(html, vodId, origin) {
  const titleMatch =
    html.match(/<h1[^>]+class="page-title"[^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<title>([\s\S]*?)<\/title>/i);
  const vodName = cleanText(titleMatch ? titleMatch[1] : '').replace(/[-_｜|].*$/, '').trim();

  const posterBox = (
    html.match(/class="(?:video-cover|module-info-poster|module-item-pic)"[\s\S]{0,800}<img[^>]+>/i) || ['']
  )[0];
  const picMatch =
    posterBox.match(/\bdata-original="([^"]+)"/i) ||
    posterBox.match(/\bdata-src="([^"]+)"/i) ||
    posterBox.match(/\bsrc="([^"]+)"/i);
  const rawPic = picMatch ? picMatch[1] : '';
  const vodPic = rawPic && !/lazy\.svg$/i.test(rawPic) ? absUrl(rawPic, origin) : '';

  const yearMatch =
    html.match(/\/year\/(\d{4})\.html/i) ||
    html.match(/年代[：:]\s*<\/span>[\s\S]{0,120}?(\d{4})/i);
  const vodYear = yearMatch ? yearMatch[1] : '';

  const areaMatch = html.match(/\/area\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
  const vodArea = cleanText(areaMatch ? areaMatch[1] : '');

  const classTags = [];
  const seenTags = new Set();
  const classRe = /<a[^>]+href="[^"]*\/vod\/show\/class\/[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let cmTag;
  while ((cmTag = classRe.exec(html)) !== null) {
    const t = cleanText(cmTag[1]);
    if (t && !seenTags.has(t)) {
      seenTags.add(t);
      classTags.push(t);
    }
  }
  const typeMatch = html.match(/<span\s+class="video-tag-icon">([\s\S]*?)<\/span>/i);
  const typeName = classTags.length ? classTags.join(' / ') : cleanText(typeMatch ? typeMatch[1] : '');

  const extractField = (label) => {
    const re = new RegExp(
      `<span[^>]*>${label}[：:]\\s*<\\/span>\\s*<div[^>]*>([\\s\\S]*?)<\\/div>`,
      'i'
    );
    const m = html.match(re);
    return m ? normalizeSlashList(m[1]) : '';
  };

  const vodDirector = extractField('导演');
  const vodActor = extractField('主演');
  const episodes = extractField('集数');
  const note = extractField('备注');
  const updated = extractField('更新');
  const remarksParts = [episodes, note && note !== episodes ? note : ''].filter(Boolean);
  const vodRemarks = remarksParts.join(' · ') || updated;
  const contentMatch =
    html.match(/class="video-info-item video-info-content[^"]*"[^>]*>([\s\S]*?)<\/div>/i) ||
    html.match(/class="module-info-introduction-content"[^>]*>([\s\S]*?)<\/div>/i) ||
    html.match(/class="sqjj_a"[^>]*>([\s\S]*?)<\/span>/i);
  const vodContent = cleanText(contentMatch ? contentMatch[1] : '');

  return {
    vod_id: String(vodId),
    vod_name: vodName || `影片 ${vodId}`,
    vod_pic: vodPic,
    type_name: typeName,
    vod_year: vodYear,
    vod_area: vodArea,
    vod_remarks: vodRemarks,
    vod_time: updated,
    vod_actor: vodActor,
    vod_director: vodDirector,
    vod_content: vodContent,
  };
}

function formatEpisodeLabel(video) {
  const baseName = String(video.fileName || '')
    .replace(/\.(?:mp4|mkv|avi|mov|wmv|flv|webm|m4v|ts|m2ts|rmvb|iso)$/i, '')
    .replace(/[$#]/g, ' ')
    .trim();
  const sizeTag = video.sizeText ? ` [${video.sizeText}]` : '';
  return `${baseName || '正片'}${sizeTag}`;
}

async function expandShareLines(shareList, vodMeta, ctx) {
  const quarkCookie = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('quark') : '';
  const ucCookie = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('uc') : '';
  const ucToken = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('uc_token') : '';

  const targets = shareList.slice(0, 8);
  const results = await Promise.all(
    targets.map(async (parsed) => {
      try {
        const listed = await pan.listShareFiles(parsed, {
          quarkCookie,
          ucCookie,
          ucToken,
          maxDepth: 4,
          maxFiles: 200,
        });
        return { ok: true, parsed, listed };
      } catch (err) {
        return { ok: false, parsed, error: err };
      }
    })
  );

  const playFrom = [];
  const playUrl = [];
  const errors = [];
  const counts = { quark: 0, uc: 0 };

  for (const item of results) {
    const provider = item.parsed.provider;
    counts[provider] = (counts[provider] || 0) + 1;
    const baseLabel = provider === 'quark' ? '夸克4K' : 'UC4K';
    const lineName = counts[provider] > 1 ? `${baseLabel}#${counts[provider]}` : baseLabel;

    if (!item.ok || !item.listed || !item.listed.videos.length) {
      if (item.error && item.error.message) {
        errors.push(`${lineName}: ${sanitizeErrorMessage(item.error.message, '分享不可用')}`);
      }
      continue;
    }

    const episodes = item.listed.videos.map((v, idx) => {
      const label = formatEpisodeLabel(v);
      const ep = extractEpisodeNumber(v.fileName, idx);
      const payload = pan.encodePlayPayload({
        p: v.provider,
        pwd: v.pwdId,
        pass: item.parsed.passcode || '',
        st: v.stoken,
        fid: v.fid,
        tok: v.shareFidToken,
        fn: v.fileName,
        t: vodMeta.vod_name,
        y: vodMeta.vod_year,
        ep,
      });
      return `${label}$${payload}`;
    });

    playFrom.push(lineName);
    playUrl.push(episodes.join('#'));
  }

  return { playFrom, playUrl, errors };
}

function buildDanmakuUrl(ctx, title, year, ep) {
  const proxy = String((ctx && ctx.danmakuProxy) || DEFAULT_DANMAKU_PROXY).replace(/\/+$/, '');
  if (!title) return '';
  return `${proxy}/dm?title=${encodeURIComponent(title)}&year=${encodeURIComponent(year || '')}&ep=${encodeURIComponent(String(ep || 1))}`;
}

function createPanCmsSite({
  meta,
  defaultMirrors,
  defaultClasses,
  configKey = '',
  credKey = '',
}) {
  let activeMirror = null;
  let initOverrideUrl = '';

  function getConfiguredMirror(ctx) {
    const fromCred = credKey && ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential(credKey) : '';
    const cfgSection = configKey && ctx && ctx.config ? ctx.config[configKey] : null;
    const fromCfg =
      (cfgSection && cfgSection.url) ||
      (configKey && ctx && ctx.config && ctx.config[`${configKey}Url`]) ||
      '';
    const raw = String(fromCred || fromCfg || initOverrideUrl || '').trim();
    if (!raw || !/^https?:\/\//i.test(raw)) return '';
    return raw.replace(/\/+$/, '');
  }

  function buildMirrorCandidates(ctx) {
    const list = [];
    const custom = getConfiguredMirror(ctx);
    if (custom) list.push(custom);

    const cfgSection = configKey && ctx && ctx.config ? ctx.config[configKey] : null;
    const cfgMirrors = cfgSection && Array.isArray(cfgSection.mirrors) ? cfgSection.mirrors : [];
    for (const m of cfgMirrors) {
      const clean = String(m || '').trim().replace(/\/+$/, '');
      if (clean && /^https?:\/\//i.test(clean) && !list.includes(clean)) {
        list.push(clean);
      }
    }

    for (const m of defaultMirrors) {
      if (!list.includes(m)) list.push(m);
    }
    return list;
  }

  async function resolveMirror(ctx, forceRefresh = false) {
    const custom = getConfiguredMirror(ctx);
    if (
      !forceRefresh &&
      activeMirror &&
      Date.now() - activeMirror.checkedAt < 10 * 60 * 1000 &&
      (!custom || activeMirror.origin === custom)
    ) {
      return activeMirror;
    }

    const candidates = buildMirrorCandidates(ctx);
    for (const candidate of candidates) {
      try {
        const res = await fetchText(`${candidate}/`, { timeoutMs: 8000 });
        if (res.status === 200 && !isCloudflareOrBlockPage(res.status, res.html) && isValidCmsHtml(res.html)) {
          let finalOrigin = candidate;
          try {
            finalOrigin = new URL(res.url).origin;
          } catch (_) {}
          activeMirror = {
            origin: finalOrigin,
            mode: detectUrlMode(res.html),
            checkedAt: Date.now(),
            homeHtml: res.html,
          };
          return activeMirror;
        }
      } catch (_) {}
    }

    activeMirror = {
      origin: candidates[0] || defaultMirrors[0],
      mode: 'indexphp',
      checkedAt: Date.now() - 9 * 60 * 1000,
      homeHtml: '',
    };
    return activeMirror;
  }

  async function fetchMirrorPage(ctx, pathBuilder) {
    let mirror = await resolveMirror(ctx, false);
    let targetUrl = pathBuilder(mirror.origin, mirror.mode);
    try {
      const res = await fetchText(targetUrl, {
        timeoutMs: 12000,
        headers: { Referer: `${mirror.origin}/` },
      });
      if (res.status === 200 && !isCloudflareOrBlockPage(res.status, res.html)) {
        return { mirror, html: res.html };
      }
    } catch (_) {}

    mirror = await resolveMirror(ctx, true);
    targetUrl = pathBuilder(mirror.origin, mirror.mode);
    const retry = await fetchText(targetUrl, {
      timeoutMs: 12000,
      headers: { Referer: `${mirror.origin}/` },
    });
    return { mirror, html: retry.html };
  }

  async function init(cfg, ctx) {
    if (typeof cfg === 'string' && /^https?:\/\//i.test(cfg.trim())) {
      initOverrideUrl = cfg.trim().replace(/\/+$/, '');
    } else if (cfg && typeof cfg === 'object') {
      const maybeUrl = cfg.url || cfg.siteUrl || cfg.ext?.siteUrl || cfg.ext?.url || '';
      if (typeof maybeUrl === 'string' && /^https?:\/\//i.test(maybeUrl.trim())) {
        initOverrideUrl = maybeUrl.trim().replace(/\/+$/, '');
      }
    }
    await resolveMirror(ctx, false);
    return {};
  }

  async function home({ filter } = {}, ctx) {
    const mirror = await resolveMirror(ctx, false);
    let html = mirror.homeHtml;
    if (!html) {
      const res = await fetchMirrorPage(ctx, (origin) => `${origin}/`);
      html = res.html;
    }

    const classes = parseClassesFromHtml(html, defaultClasses);
    const filters = filter === false ? {} : buildDefaultFilters(classes);
    const list = parseModuleItems(html, mirror.origin, 60);

    return { class: classes, filters, list };
  }

  async function category({ id, page = 1, filters = {} } = {}, ctx) {
    const pg = Math.max(1, parseInt(page, 10) || 1);
    const typeId = String(id || (defaultClasses[0] && defaultClasses[0].type_id) || '1');
    const { mirror, html } = await fetchMirrorPage(ctx, (origin, mode) =>
      buildShowUrl(origin, mode, typeId, pg, filters)
    );
    const list = parseModuleItems(html, mirror.origin, 80);
    const pagecount = parsePageCount(html, pg);

    return {
      page: pg,
      pagecount,
      limit: list.length,
      total: pagecount * Math.max(list.length, 1),
      list,
    };
  }

  async function search({ wd = '', page = 1 } = {}, ctx) {
    const keyword = String(wd || '').trim();
    const pg = Math.max(1, parseInt(page, 10) || 1);
    if (!keyword) {
      return { page: pg, pagecount: 1, limit: 0, total: 0, list: [] };
    }

    const { mirror, html } = await fetchMirrorPage(ctx, (origin, mode) =>
      buildSearchUrl(origin, mode, keyword, pg)
    );
    const list = parseSearchItems(html, mirror.origin);
    const pagecount = parsePageCount(html, pg);

    return {
      page: pg,
      pagecount,
      limit: list.length,
      total: list.length,
      list,
    };
  }

  async function detail({ id } = {}, ctx) {
    const rawId = Array.isArray(id) ? id[0] : id;
    const vodId = String(rawId || '').trim();
    if (!vodId) {
      return { list: [] };
    }

    const { mirror, html } = await fetchMirrorPage(ctx, (origin, mode) =>
      mode === 'rewrite'
        ? `${origin}/voddetail/${encodeURIComponent(vodId)}.html`
        : `${origin}/index.php/vod/detail/id/${encodeURIComponent(vodId)}.html`
    );

    const vod = parseDetailMetadata(html, vodId, mirror.origin);
    const shares = extractShareLinks(html);
    const { playFrom, playUrl, errors } = await expandShareLines(shares, vod, ctx);

    if (playFrom.length > 0) {
      vod.vod_play_from = playFrom.join('$$$');
      vod.vod_play_url = playUrl.join('$$$');
    } else {
      const reason = errors.length
        ? errors[0].replace(/[$#]/g, ' ')
        : '暂无可用夸克/UC网盘资源';
      vod.vod_play_from = '提示';
      vod.vod_play_url = `${reason}$none://empty`;
    }

    return { list: [vod] };
  }

  async function play({ id } = {}, ctx) {
    const rawId = String(id || '').trim();
    const baseUrl = String((ctx && ctx.baseUrl) || 'http://127.0.0.1').replace(/\/+$/, '');
    const configUrl = `${baseUrl}/website`;

    if (!rawId || rawId === 'none://empty') {
      return {
        parse: 0,
        url: '',
        message: '当前资源暂无可用的夸克或 UC 网盘分享文件。',
        msg: '当前资源暂无可用的夸克或 UC 网盘分享文件。',
      };
    }

    const payload = pan.decodePlayPayload(rawId);
    if (!payload) {
      return {
        parse: 0,
        url: '',
        message: '播放标识无效，请刷新影片详情后重试。',
        msg: '播放标识无效，请刷新影片详情后重试。',
      };
    }

    const provider = String(payload.p || '').toLowerCase();
    const providerLabel = pan.getProviderLabel(provider);
    const danmaku = buildDanmakuUrl(ctx, payload.t, payload.y, payload.ep);

    const quarkCookie = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('quark') : '';
    const ucCookie = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('uc') : '';
    const ucToken = ctx && typeof ctx.getCredential === 'function' ? ctx.getCredential('uc_token') : '';

    const hasCookie = provider === 'quark' ? Boolean(quarkCookie) : Boolean(ucCookie);
    if (!hasCookie) {
      const message = `未配置${providerLabel} Cookie，请打开配置中心 (${configUrl}) 或在 ReelFlow2 网盘设置中绑定后重试。`;
      return {
        parse: 0,
        url: '',
        danmaku,
        error: 'MISSING_CREDENTIAL',
        provider,
        configUrl,
        message,
        msg: message,
      };
    }

    try {
      const resolved = await pan.resolvePlayUrl(payload, {
        quarkCookie,
        ucCookie,
        ucToken,
      });
      const out = {
        parse: 0,
        url: resolved.playUrl || resolved.downUrl || '',
        header: resolved.headers || {},
        headers: resolved.headers || {},
        danmaku,
      };
      if (resolved.qualities && resolved.qualities.length > 0) {
        out.qualities = resolved.qualities;
      }
      return out;
    } catch (err) {
      const safeMsg = sanitizeErrorMessage(err && err.message, `${providerLabel}播放地址解析失败`);
      return {
        parse: 0,
        url: '',
        danmaku,
        error: err && err.code ? String(err.code) : 'PAN_PLAY_ERROR',
        provider,
        configUrl,
        message: safeMsg,
        msg: safeMsg,
      };
    }
  }

  return { meta, init, home, category, detail, search, play };
}

module.exports = { createPanCmsSite };
