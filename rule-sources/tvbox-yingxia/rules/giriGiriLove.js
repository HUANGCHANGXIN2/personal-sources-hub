// GiriGiriLove — 映匣 JS 爬虫，由 Kazumi 规则 giriGiriLove v2.7 转换（2026-12-02）
// 站点: https://ani.girigirilove.com（接口: https://m3u8.girigirilove.com）
const HOST = 'https://ani.girigirilove.com';
const API = 'https://m3u8.girigirilove.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function getJson(url) {
  const r = req(url, { headers: { 'User-Agent': UA, 'Referer': HOST + '/' } });
  try { return JSON.parse(r.content || '{}'); } catch { return {}; }
}
function pic(u) {
  if (!u) return '';
  return /^https?:\/\//.test(u) ? u : `${HOST}/${String(u).replace(/^\//, '')}`;
}
function rows(j) { return (j && j.info && j.info.rows) || []; }
function toVod(x) {
  return {
    vod_id: String(x.vod_id), vod_name: x.vod_name || '',
    vod_pic: pic(x.vod_pic), vod_remarks: x.vod_remarks || '',
    vod_year: x.vod_year || '', vod_area: x.vod_area || '',
  };
}

const FILTERS = [
  { key: 'class', name: '类型', value: [
    { n: '全部', v: '' }, { n: '热血', v: '热血' }, { n: '战斗', v: '战斗' }, { n: '搞笑', v: '搞笑' },
    { n: '日常', v: '日常' }, { n: '恋爱', v: '恋爱' }, { n: '冒险', v: '冒险' }, { n: '奇幻', v: '奇幻' },
    { n: '科幻', v: '科幻' }, { n: '校园', v: '校园' }, { n: '机甲', v: '机甲' },
  ] },
  { key: 'year', name: '年份', value: [
    { n: '全部', v: '' }, { n: '2026', v: '2026' }, { n: '2025', v: '2025' }, { n: '2024', v: '2024' },
    { n: '2023', v: '2023' }, { n: '2022', v: '2022' }, { n: '2021', v: '2021' }, { n: '2020', v: '2020' },
  ] },
];

export default {
  home() {
    const cls = [
      { type_id: '2', type_name: '日漫' }, { type_id: '3', type_name: '欧美动漫' },
      { type_id: '21', type_name: '剧场版' }, { type_id: '20', type_name: '真人剧集' },
    ];
    const filters = {};
    for (const c of cls) filters[c.type_id] = FILTERS;
    return { class: cls, filters };
  },
  category(tid, pg, filter, extend) {
    const page = parseInt(pg, 10) || 1;
    const ext = extend || {};
    let q = `${API}/api.php/Vod/get_list?offset=${(page - 1) * 24}&limit=24&type_id=${encodeURIComponent(tid)}`;
    if (ext.class) q += `&vod_class=${encodeURIComponent(ext.class)}`;
    if (ext.year) q += `&vod_year=${encodeURIComponent(ext.year)}`;
    const j = getJson(q);
    const list = rows(j).map(toVod);
    const total = (j && j.info && j.info.total) || list.length;
    return { page, pagecount: Math.max(1, Math.ceil(total / 24)), limit: list.length, total, list };
  },
  search(wd, quick, pg) {
    const page = parseInt(pg, 10) || 1;
    const j = getJson(`${API}/api.php/Vod/get_list?vod_name=${encodeURIComponent(wd)}&offset=${(page - 1) * 24}&limit=24`);
    return { list: rows(j).map(toVod) };
  },
  detail(id) {
    const j = getJson(`${API}/api.php/Vod/get_detail?vod_id=${encodeURIComponent(id)}`);
    const info = j.info || {};
    const froms = String(info.vod_play_from || '').split('$$$').filter(Boolean);
    const roads = String(info.vod_play_url || '').split('$$$').filter(Boolean);
    return { list: [{
      vod_id: String(info.vod_id || id),
      vod_name: info.vod_name || '',
      vod_pic: pic(info.vod_pic),
      vod_remarks: info.vod_remarks || '',
      vod_year: info.vod_year || '', vod_area: info.vod_area || '',
      vod_actor: info.vod_actor || '', vod_director: info.vod_director || '',
      vod_content: info.vod_blurb || info.vod_content || '',
      vod_play_from: roads.map((_, i) => froms[i] || `线路${i + 1}`).join('$$$'),
      vod_play_url: roads.join('$$$'),
    }] };
  },
  play(flag, id) {
    const url = String(id || '');
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) return { parse: 0, url, header: { 'User-Agent': UA, 'Referer': HOST + '/' } };
    return { parse: 1, url };
  },
};
