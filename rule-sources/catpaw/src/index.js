'use strict';

const { installJitlessFetchFallback } = require('./runtime');
const { createExistingSites } = require('./sites_existing');
const { createServerApp } = require('./server');

installJitlessFetchFallback();

function tryLoad(loader) {
  try {
    return loader();
  } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND') return null;
    throw err;
  }
}

function buildApp() {
  const existing = createExistingSites();
  const wogg = tryLoad(() => require('./sites/wogg'));
  const huajuan = tryLoad(() => require('./sites/huajuan'));
  const rebo = tryLoad(() => require('./sites/rebo'));
  const hongguo = tryLoad(() => require('./sites/hongguo'));
  const configCenter = tryLoad(() => require('./config_center'));

  // Preserve curated ordering matching rule-sources/yingxia/api.json + 花卷4K + 红果短剧
  const ordered = [
    wogg,
    huajuan,
    existing.map.bttwoo,
    existing.map.hdmoli,
    existing.map.hongniu,
    existing.map.nuomi,
    rebo,
    hongguo,
    existing.map.xfdmnext,
    existing.map.girigirilove,
    existing.map['7sefun'],
    existing.map.shiyin,
  ].filter(Boolean);

  return createServerApp({
    sites: ordered,
    configCenter,
  });
}

const app = buildApp();

async function start(config) {
  return app.start(config);
}

async function stop() {
  return app.stop();
}

module.exports = {
  start,
  stop,
  getConfig: app.getConfig,
};

if (require.main === module && process.env.CAT_AUTOSTART !== '0') {
  start({ port: Number(process.env.PORT || 3000) })
    .then((info) => {
      console.log(`[CatPawOpen] Listening on ${info.url}`);
    })
    .catch((err) => {
      console.error('[CatPawOpen] Failed to start:', err);
      process.exitCode = 1;
    });
}
