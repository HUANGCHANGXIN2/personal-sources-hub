// giriGiriLove — 映匣 JS 爬虫，由 Kazumi 规则 giriGiriLove（api 9，v2.7）转换
// 数据走站方 API（m3u8.girigirilove.com/api.php/Vod），播放为 mp4/m3u8 直链
const API = 'https://m3u8.girigirilove.com/api.php/Vod';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

// 弹幕：播放结果带 danmaku 地址（通用匹配代理，按剧名+年份+集序匹配弹弹play兼容服务）
const DANMAKU_PROXY = 'https://danmu-api.hcx0629.workers.dev/danmu2026x';
function dmSuffix(title, year, ep) { return '@@dm@@' + encodeURIComponent(title || '') + '|' + (year || '') + '|' + (ep || 1); }
function dmOf(id) {
  const s = String(id); const i = s.indexOf('@@dm@@');
  if (i < 0) return { id: s, danmaku: '' };
  const p = s.slice(i + 6).split('|');
  return { id: s.slice(0, i), danmaku: DANMAKU_PROXY + '/dm?title=' + (p[0] || '') + '&year=' + (p[1] || '') + '&ep=' + (p[2] || '1') };
}
function epNum(label, idx) {
  const s = String(label || '');
  const m = s.match(/第\s*(\d{1,4})\s*[集话話期回]/) || s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i) || s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
  return m ? parseInt(m[1], 10) : idx + 1;
}
function dmRoad(road, title, year) {
  return road.split('#').filter(Boolean).map((e, i) => e + dmSuffix(title, year, epNum(e.split('$')[0], i))).join('#');
}

const GENRES = ['奇幻', '剧情', '校园', '冒险', '日常', '热血', '科幻', '异世界', '悬疑', '恐怖', '运动', '音乐', '魔法'];
const SEASONS = ['一月', '四月', '七月', '十月'];
const YEARS = [];
for (let y = 2026; y >= 2015; y--) YEARS.push(String(y));
const PAGE_SIZE = 24;

function getJson(url) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': 'https://ani.girigirilove.com/' } });
  try { return JSON.parse(r && r.content ? r.content : 'null'); } catch (e) { return null; }
}

function listUrl(params) {
  const q = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .map((k) => `${k}=${encodeURIComponent(params[k])}`)
    .join('&');
  return `${API}/get_list?${q}`;
}

function toVod(row) {
  return {
    vod_id: String(row.vod_id),
    vod_name: row.vod_name || '',
    vod_pic: row.vod_pic || '',
    vod_remarks: row.vod_remarks || '',
    vod_year: row.vod_year || '',
    vod_area: row.vod_area || '',
  };
}

export default {
  home() {
    const classes = [
      { type_id: 'all', type_name: '全部' },
      { type_id: '2', type_name: '日漫' },
      { type_id: '21', type_name: '剧场版' },
      { type_id: '3', type_name: '美漫' },
      { type_id: '20', type_name: '真人' },
      { type_id: '24', type_name: '副音轨' },
      { type_id: '26', type_name: '舞台LIVE' },
    ];
    const filters = {};
    for (const c of classes) {
      filters[c.type_id] = [
        { key: 'genre', name: '类型', value: [{ n: '全部', v: '' }].concat(GENRES.map((g) => ({ n: g, v: g }))) },
        { key: 'season', name: '季度', value: [{ n: '全部', v: '' }].concat(SEASONS.map((s) => ({ n: s, v: s }))) },
        { key: 'year', name: '时间', value: [{ n: '全部', v: '' }].concat(YEARS.map((y) => ({ n: y, v: y }))) },
      ];
    }
    return { class: classes, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const params = { vod_name: '', offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE };
    if (tid && tid !== 'all') params.type_id = String(tid);
    if (extend && extend.genre) params.vod_class = String(extend.genre);
    if (extend && extend.season) params.vod_area = String(extend.season);
    if (extend && extend.year) params.vod_year = String(extend.year);
    const d = getJson(listUrl(params));
    const info = (d && d.info) || {};
    const rows = info.rows || [];
    const total = parseInt(info.total, 10) || rows.length;
    return {
      page,
      pagecount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      limit: PAGE_SIZE,
      total,
      list: rows.map(toVod),
    };
  },
  search(wd) {
    const d = getJson(listUrl({ vod_name: wd || '', offset: 0, limit: PAGE_SIZE }));
    const rows = (d && d.info && d.info.rows) || [];
    return { list: rows.map(toVod) };
  },
  detail(id) {
    const d = getJson(`${API}/get_detail?vod_id=${encodeURIComponent(id)}`);
    const info = (d && d.info) || {};
    const from = String(info.vod_play_from || '').split('$$$');
    const urls = String(info.vod_play_url || '').split('$$$');
    const title = info.vod_name || '';
    const year = info.vod_year || '';
    return {
      list: [{
        vod_id: String(info.vod_id || id),
        vod_name: title,
        vod_pic: info.vod_pic || '',
        vod_remarks: info.vod_remarks || '',
        vod_year: year,
        vod_area: info.vod_area || '',
        vod_content: (info.vod_blurb || info.vod_content || '').replace(/<[^>]+>/g, '').slice(0, 500),
        vod_play_from: from.join('$$$'),
        vod_play_url: urls.map((u) => dmRoad(u, title, year)).join('$$$'),
      }],
    };
  },
  play(flag, id) {
    const dm = dmOf(id);
    const url = dm.id;
    if (/\.(mp4|m3u8)(\?|$)/i.test(url)) {
      return { parse: 0, url, danmaku: dm.danmaku, header: { 'User-Agent': UA, 'Referer': 'https://ani.girigirilove.com/' } };
    }
    return { parse: 1, url: `https://pl.girigirilove.com/addons/aplyer/atom.php?key=0&url=${encodeURIComponent(url)}`, danmaku: dm.danmaku };
  },
};
