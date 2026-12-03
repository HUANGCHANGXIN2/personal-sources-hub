// 量子资源 — 映匣 JS 爬虫（MacCMS 采集 API，2026-12-02 实测）
// 分类用叶子分类（父分类接口返回空）；线路保留直链与网盘分享页两种。
const API = 'https://cj.lzcaiji.com/api.php/provide/vod';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const CLASSES = [[29,'国产动漫'],[30,'日韩动漫'],[31,'欧美动漫'],[32,'港台动漫'],[33,'海外动漫'],[6,'动作片'],[7,'喜剧片'],[9,'科幻片'],[11,'剧情片'],[13,'国产剧'],[15,'韩国剧'],[16,'欧美剧'],[22,'日本剧'],[25,'大陆综艺'],[27,'日韩综艺']];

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
    vod_remarks: x.vod_remarks || '',
  };
}
function isDirect(u) { return /\.(m3u8|mp4)(\?|$)/i.test(u || ''); }
function isShare(u) { return /\/s\/|pan\.|quark\.cn|aliyun|alipan|uc\.cn|115\.com|123pan/i.test(u || ''); }

export default {
  home() {
    return { class: CLASSES.map((c) => ({ type_id: String(c[0]), type_name: c[1] })) };
  },
  category(tid, pg) {
    const page = parseInt(pg, 10) || 1;
    const d = api({ ac: 'detail', t: tid, pg: page }) || {};
    const list = (d.list || []).map(toVod);
    return { page, pagecount: Math.max(1, Number(d.pagecount || 1)), limit: 20, total: Number(d.total || list.length), list };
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
      urls.push(road);
    });
    return { list: [{
      vod_id: String(x.vod_id || id),
      vod_name: x.vod_name || '',
      vod_pic: x.vod_pic || '',
      vod_remarks: x.vod_remarks || '',
      vod_content: String(x.vod_content || '').replace(/<[^>]+>/g, ''),
      vod_play_from: names.join('$$$'),
      vod_play_url: urls.join('$$$'),
    }] };
  },
  play(flag, id) {
    if (isDirect(id)) return { parse: 0, url: id, header: { 'User-Agent': UA } };
    if (isShare(id)) return { parse: 0, url: id };
    return { parse: 1, url: id };
  },
};
