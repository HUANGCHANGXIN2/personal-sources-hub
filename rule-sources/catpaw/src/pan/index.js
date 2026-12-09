'use strict';

// [INPUT]: 依赖 ./common、./quark 与 ./uc 模块
// [OUTPUT]: 导出统一网盘门面：parseShareUrl、listShareFiles、resolvePlayUrl、encodePlayPayload、decodePlayPayload 与底层客户端
// [POS]: rule-sources/catpaw/src/pan 的统一导出入口，屏蔽夸克与 UC 网盘差异供 wogg.js 调用
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const common = require('./common');
const quarkModule = require('./quark');
const ucModule = require('./uc');

const {
  parseShareUrl,
  encodeBase64Url,
  decodeBase64Url,
} = common;
const { QuarkDrive, defaultQuark } = quarkModule;
const { UCDrive, defaultUC } = ucModule;

const PROVIDER_LABELS = {
  quark: '夸克网盘',
  uc: 'UC网盘',
};

function getProviderLabel(provider) {
  return PROVIDER_LABELS[provider] || provider || '网盘';
}

function encodePlayPayload(payload) {
  return `pan://${encodeBase64Url(JSON.stringify(payload))}`;
}

function decodePlayPayload(rawId) {
  const text = String(rawId || '').trim();
  if (!text.startsWith('pan://')) return null;
  try {
    const json = decodeBase64Url(text.slice(6));
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

async function listShareFiles(shareUrl, options = {}) {
  const parsed = typeof shareUrl === 'string' ? parseShareUrl(shareUrl) : shareUrl;
  if (!parsed) {
    throw new Error('不支持的网盘分享链接');
  }

  if (parsed.provider === 'quark') {
    if (options.quarkCookie !== undefined) {
      defaultQuark.setCookie(options.quarkCookie);
    }
    return defaultQuark.listShareFiles(parsed, options);
  }

  if (parsed.provider === 'uc') {
    if (options.ucCookie !== undefined || options.ucToken !== undefined) {
      defaultUC.setCredentials(options.ucCookie || '', options.ucToken || '');
    }
    return defaultUC.listShareFiles(parsed, options);
  }

  throw new Error(`不支持的网盘类型：${parsed.provider}`);
}

async function resolvePlayUrl(filePayload, credentials = {}, options = {}) {
  const provider = String(filePayload?.p || filePayload?.provider || '').toLowerCase();
  const file = {
    pwdId: filePayload.pwd || filePayload.pwdId || '',
    stoken: filePayload.st || filePayload.stoken || '',
    fid: filePayload.fid || '',
    shareFidToken: filePayload.tok || filePayload.shareFidToken || '',
    fileName: filePayload.fn || filePayload.fileName || '',
  };

  if (provider === 'quark') {
    const cookie = String(credentials.quarkCookie || credentials.cookie || '').trim();
    if (!cookie) {
      const err = new Error('未配置夸克网盘 Cookie');
      err.code = 'MISSING_CREDENTIAL';
      err.provider = 'quark';
      throw err;
    }
    defaultQuark.setCookie(cookie);
    if (!file.stoken && file.pwdId) {
      const tokenInfo = await defaultQuark.getShareToken(file.pwdId, filePayload.pass || '');
      file.stoken = tokenInfo.stoken;
    }
    const cacheKey = `${file.pwdId}:${file.fid}`;
    return defaultQuark.createPlayLinks(file, cacheKey, options.quality || '4k');
  }

  if (provider === 'uc') {
    const cookie = String(credentials.ucCookie || credentials.cookie || '').trim();
    const token = String(credentials.ucToken || credentials.token || '').trim();
    if (!cookie) {
      const err = new Error('未配置 UC 网盘 Cookie');
      err.code = 'MISSING_CREDENTIAL';
      err.provider = 'uc';
      throw err;
    }
    defaultUC.setCredentials(cookie, token);
    if (!file.stoken && file.pwdId) {
      const tokenInfo = await defaultUC.getShareToken(file.pwdId, filePayload.pass || '');
      file.stoken = tokenInfo.stoken;
    }
    const cacheKey = `${file.pwdId}:${file.fid}`;
    return defaultUC.createPlayLinks(file, cacheKey, options.quality || '4k');
  }

  throw new Error(`不支持的网盘播放类型：${provider}`);
}

module.exports = {
  common,
  quark: defaultQuark,
  uc: defaultUC,
  QuarkDrive,
  UCDrive,
  PROVIDER_LABELS,
  getProviderLabel,
  parseShareUrl,
  listShareFiles,
  resolvePlayUrl,
  encodePlayPayload,
  decodePlayPayload,
};
