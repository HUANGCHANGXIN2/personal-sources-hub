// 猫眼资源 — 映匣 JS 爬虫（MacCMS 采集 API，2026-12-03 实测）
// 一级分类：电影/连续剧/综艺/动漫（动漫排最后）；二级分类走筛选（类型）。
// 父分类接口返回空，分类请求映射到叶子分类；选「全部」时合并子分类按更新时间排序。
// 线路保留直链与网盘分享页两种。
const API = 'https://www.maoyanzy.com/api.php/provide/vod';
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
const GROUPS = [
  { id: 'movie', name: '电影', subs: [[6,'动作'],[7,'喜剧'],[8,'爱情'],[9,'科幻'],[10,'恐怖'],[11,'剧情'],[12,'战争'],[20,'惊悚'],[22,'古装'],[24,'悬疑'],[25,'犯罪'],[27,'纪录'],[29,'动画'],[54,'奇幻']] },
  { id: 'tv', name: '连续剧', subs: [[13,'国产'],[14,'香港'],[15,'韩国'],[16,'欧美'],[30,'台湾'],[31,'日本'],[32,'海外'],[33,'泰国']] },
  { id: 'variety', name: '综艺', subs: [[34,'大陆'],[35,'港台'],[36,'日韩'],[37,'欧美']] },
  { id: 'anime', name: '动漫', subs: [[38,'国产'],[40,'日韩'],[39,'欧美']] },
];

const AREAS = ['中国大陆','中国香港','中国台湾','美国','日本','韩国','英国','法国','印度','泰国'];
const YEARS = ['2026','2025','2024','2023','2022','2021','2020','2019','2018','2017','2016','2015'];

function api(params) {
  const qs = Object.keys(params).map((k) => `${k}=${encodeURIComponent(params[k])}`).join('&');
  const r = req(`${API}?${qs}`, { headers: { 'User-Agent': UA } });
  try { return JSON.parse(r && r.content ? r.content : 'null'); } catch (e) { return null; }
}
function toVod(x) {
  return {
    vod_id: String(x.vod_id),
    vod_name: x.vod_name || '',
    vod_pic: x.vod_pic || '',
    vod_year: x.vod_year ? String(x.vod_year) : '',
    vod_remarks: x.vod_remarks || '',
  };
}
function isDirect(u) { return /\.(m3u8|mp4)(\?|$)/i.test(u || ''); }
function isShare(u) { return /\/s\/|pan\.|quark\.cn|aliyun|alipan|uc\.cn|115\.com|123pan/i.test(u || ''); }
function groupOf(tid) { return GROUPS.find((g) => g.id === tid) || GROUPS[0]; }
function fetchPage(t, page, year) {
  const params = { ac: 'detail', t, pg: page };
  if (year && year !== 'earlier') params.year = year;
  const d = api(params) || {};
  return { list: d.list || [], pagecount: Math.max(1, Number(d.pagecount || 1)), total: Number(d.total || 0) };
}
function passFilter(x, area, year) {
  if (area && !String(x.vod_area || '').includes(area)) return false;
  if (year === 'earlier' && !(parseInt(x.vod_year, 10) < 2015)) return false;
  return true;
}

export default {
  home() {
    const filters = {};
    GROUPS.forEach((g) => {
      filters[g.id] = [
        { key: 'sub', name: '类型', value: [{ n: '全部', v: '' }].concat(g.subs.map((s) => ({ n: s[1], v: String(s[0]) }))) },
        { key: 'area', name: '地区', value: [{ n: '全部', v: '' }].concat(AREAS.map((a) => ({ n: a, v: a }))) },
        { key: 'year', name: '时间', value: [{ n: '全部', v: '' }].concat(YEARS.map((y) => ({ n: y, v: y }))).concat([{ n: '更早', v: 'earlier' }]) },
      ];
    });
    return { class: GROUPS.map((g) => ({ type_id: g.id, type_name: g.name })), filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const g = groupOf(tid);
    const sub = extend && extend.sub ? String(extend.sub) : '';
    const area = extend && extend.area ? String(extend.area) : '';
    const year = extend && extend.year ? String(extend.year) : '';
    const leaves = sub ? [sub] : g.subs.map((s) => String(s[0]));
    let merged = [];
    let pagecount = 1;
    let total = 0;
    const needFilter = !!(area || year === 'earlier');
    const maxFetch = needFilter ? 3 : 1;
    for (const leaf of leaves) {
      for (let i = 0; i < maxFetch; i++) {
        const r = fetchPage(leaf, page + i, year);
        if (i === 0) { pagecount = Math.max(pagecount, r.pagecount); total += r.total; }
        merged = merged.concat(r.list.filter((x) => passFilter(x, area, year)));
        if (!needFilter || merged.length >= 60 || page + i >= r.pagecount) break;
      }
      if (merged.length >= 120) break;
    }
    const seen = new Set();
    merged = merged.filter((x) => { const id = String(x.vod_id); if (seen.has(id)) return false; seen.add(id); return true; });
    merged.sort((a, b) => String(b.vod_time || '').localeCompare(String(a.vod_time || '')));
    return { page, pagecount, limit: 30, total, list: merged.slice(0, 60).map(toVod) };
  },
  search(wd) {
    const d = api({ ac: 'detail', wd, pg: 1 }) || {};
    return { list: (d.list || []).map(toVod) };
  },
  detail(id) {
    const d = api({ ac: 'detail', ids: id }) || {};
    const x = (d.list || [])[0] || {};
    const froms = String(x.vod_play_from || '').split('$$$');
    const roads = String(x.vod_play_url || '').split('$$$');
    const names = [];
    const urls = [];
    roads.forEach((road, i) => {
      const eps = road.split('#').filter(Boolean);
      if (!eps.length) return;
      names.push(froms[i] || `线路${names.length + 1}`);
      urls.push(dmRoad(road, x.vod_name, x.vod_year));
    });
    return { list: [{
      vod_id: String(x.vod_id || id),
      vod_name: x.vod_name || '',
      vod_pic: x.vod_pic || '',
      vod_year: x.vod_year ? String(x.vod_year) : '',
      vod_remarks: x.vod_remarks || '',
      vod_content: String(x.vod_content || '').replace(/<[^>]+>/g, ''),
      vod_play_from: names.join('$$$'),
      vod_play_url: urls.join('$$$'),
    }] };
  },
  play(flag, id) {
    const dm = dmOf(id); id = dm.id;
    if (isDirect(id)) return { parse: 0, url: id, danmaku: dm.danmaku, header: { 'User-Agent': UA } };
    if (isShare(id)) return { parse: 0, url: id, danmaku: dm.danmaku };
    return { parse: 1, url: id, danmaku: dm.danmaku };
  },
};
