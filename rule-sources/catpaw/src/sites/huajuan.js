'use strict';

// [INPUT]: 依赖 ./_pan_cms 的 createPanCmsSite 共享网盘站点引擎
// [OUTPUT]: 导出 CatPawOpen 站点模块：{ meta, init, home, category, detail, search, play }（花卷4K｜影视）
// [POS]: rule-sources/catpaw/src/sites 的花卷 4K 网盘影视站点（MXTheme，HTTPS 直连，作为玩偶哥哥 4K 容灾互补源）
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const { createPanCmsSite } = require('./_pan_cms');

module.exports = createPanCmsSite({
  meta: {
    key: 'huajuan',
    name: '花卷4K｜影视',
    type: 3,
    api: '/spider/huajuan/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  defaultMirrors: [
    'https://www.huanjuanwp.shop',
  ],
  defaultClasses: [
    { type_id: '22', type_name: '臻彩严选' },
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '3', type_name: '动漫' },
    { type_id: '21', type_name: '综艺' },
  ],
  configKey: 'huajuan',
});
