'use strict';

const { req, isStrictTlsHost, installJitlessFetchFallback } = require('./http');
const { pdfa, pdfh, pd, parseHtml, decodeEntities } = require('./html');
const { local } = require('./local');

function base64Encode(str) {
  return Buffer.from(String(str || ''), 'utf8').toString('base64');
}

function base64Decode(str) {
  try {
    return Buffer.from(String(str || ''), 'base64').toString('utf8');
  } catch (_) {
    return '';
  }
}

function sleep(ms) {
  const delay = Math.max(0, Number(ms) || 0);
  return new Promise((resolve) => setTimeout(resolve, delay));
}

module.exports = {
  req,
  isStrictTlsHost,
  installJitlessFetchFallback,
  pdfa,
  pdfh,
  pd,
  parseHtml,
  decodeEntities,
  local,
  base64Encode,
  base64Decode,
  sleep,
};
