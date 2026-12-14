'use strict';

// [INPUT]: 依赖 ./_pan_cms 的 createPanCmsSite 共享网盘站点引擎
// [OUTPUT]: 导出 CatPawOpen 站点模块：{ meta, init, home, category, detail, search, play }（玩偶哥哥4K｜影视）
// [POS]: rule-sources/catpaw/src/sites 的玩偶哥哥 4K 镜像配置模块，支持运行时 wogg.url 覆盖
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const { createPanCmsSite } = require('./_pan_cms');

module.exports = createPanCmsSite({
  meta: {
    key: 'wogg',
    name: '玩偶哥哥4K｜影视',
    type: 3,
    api: '/spider/wogg/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  defaultMirrors: [
    'https://tv.yydsys.top',
    'https://www.wogg.net',
    'https://wogg.xxooo.cf',
    'https://woggpan.333232.xyz',
    'https://wogg.link',
  ],
  defaultClasses: [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '剧集' },
    { type_id: '4', type_name: '动漫' },
    { type_id: '3', type_name: '综艺' },
    { type_id: '5', type_name: '短剧' },
    { type_id: '20', type_name: '纪录片' },
  ],
  configKey: 'wogg',
  credKey: 'wogg_url',
});
