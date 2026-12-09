'use strict';

const runtime = require('./runtime');
const compiled = require('./runtime/yingxia_compiled');

const SITE_METAS = [
  {
    key: 'bttwoo',
    name: '两个BT｜影视',
    type: 3,
    api: '/spider/bttwoo/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: 'hdmoli',
    name: 'HDmoli茉莉｜影视',
    type: 3,
    api: '/spider/hdmoli/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: 'hongniu',
    name: '红牛影视｜直连',
    type: 3,
    api: '/spider/hongniu/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: 'nuomi',
    name: '糯米影视｜直连',
    type: 3,
    api: '/spider/nuomi/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 0,
    changeable: 1,
  },
  {
    key: 'xfdmnext',
    name: '稀饭动漫Next｜动漫',
    type: 3,
    api: '/spider/xfdmnext/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: 'girigirilove',
    name: 'GiriGiriLove｜动漫',
    type: 3,
    api: '/spider/girigirilove/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: '7sefun',
    name: '七色番｜动漫',
    type: 3,
    api: '/spider/7sefun/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 1,
    changeable: 1,
  },
  {
    key: 'shiyin',
    name: '拾音听书｜听书',
    type: 3,
    api: '/spider/shiyin/3',
    searchable: 1,
    quickSearch: 1,
    filterable: 0,
    changeable: 1,
  },
];

function parseResult(raw, fallback) {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    try {
      return JSON.parse(trimmed);
    } catch (_) {
      return fallback;
    }
  }
  if (typeof raw === 'object') return raw;
  return fallback;
}

function wrapYingxiaSite(meta, factory, common) {
  const spider = factory(runtime, common);

  return {
    meta: { ...meta },

    async init(cfg) {
      if (typeof spider.init !== 'function') return {};
      let ext = '';
      if (typeof cfg === 'string') {
        ext = cfg;
      } else if (cfg && typeof cfg === 'object') {
        if (typeof cfg.ext === 'string') ext = cfg.ext;
        else if (cfg.ext && typeof cfg.ext === 'object') ext = JSON.stringify(cfg.ext);
        else if (typeof cfg.siteUrl === 'string') ext = JSON.stringify(cfg);
      }
      await spider.init(ext);
      return {};
    },

    async home(params = {}) {
      const filter = params.filter !== undefined ? Boolean(params.filter) : true;
      const res = parseResult(await spider.home(filter), { class: [], filters: {}, list: [] });
      if (!Array.isArray(res.class)) res.class = [];
      if (!Array.isArray(res.list)) res.list = [];
      if (!res.filters || typeof res.filters !== 'object') res.filters = {};
      return res;
    },

    async homeVod() {
      if (typeof spider.homeVod === 'function') {
        const res = parseResult(await spider.homeVod(), { list: [] });
        if (!Array.isArray(res.list)) res.list = [];
        return res;
      }
      const res = parseResult(await spider.home(false), { list: [] });
      return { list: Array.isArray(res.list) ? res.list : [] };
    },

    async category(params = {}) {
      const id = String(params.id !== undefined ? params.id : '');
      const page = String(params.page !== undefined ? params.page : 1);
      const filter = params.filter !== undefined ? Boolean(params.filter) : true;
      const extend = params.filters && typeof params.filters === 'object' ? params.filters : {};
      const res = parseResult(await spider.category(id, page, filter, extend), {
        page: Number(page) || 1,
        pagecount: 1,
        limit: 0,
        total: 0,
        list: [],
      });
      if (!Array.isArray(res.list)) res.list = [];
      return res;
    },

    async detail(params = {}) {
      const id = params.id !== undefined ? params.id : '';
      const res = parseResult(await spider.detail(id), { list: [] });
      if (!Array.isArray(res.list)) res.list = [];
      return res;
    },

    async search(params = {}) {
      const wd = String(params.wd !== undefined ? params.wd : '');
      const quick = Boolean(params.quick);
      const page = String(params.page !== undefined ? params.page : 1);
      const res = parseResult(await spider.search(wd, quick, page), {
        page: Number(page) || 1,
        pagecount: 1,
        limit: 0,
        total: 0,
        list: [],
      });
      if (!Array.isArray(res.list)) res.list = [];
      return res;
    },

    async play(params = {}) {
      const flag = String(params.flag || '');
      const id = String(params.id || '');
      const flags = Array.isArray(params.flags) ? params.flags : [];
      const res = parseResult(await spider.play(flag, id, flags), {
        parse: 0,
        url: '',
      });
      if (res.header && typeof res.header === 'string') {
        try {
          res.header = JSON.parse(res.header);
        } catch (_) {}
      }
      return res;
    },
  };
}

function createExistingSites() {
  const common = compiled.createCommon();
  const map = Object.create(null);
  const list = [];

  for (const meta of SITE_METAS) {
    const factory = compiled.sites[meta.key];
    if (typeof factory !== 'function') {
      throw new Error(`Missing compiled yingxia site factory: ${meta.key}`);
    }
    const wrapped = wrapYingxiaSite(meta, factory, common);
    map[meta.key] = wrapped;
    list.push(wrapped);
  }

  return { list, map };
}

module.exports = {
  SITE_METAS,
  createExistingSites,
};
