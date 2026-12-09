'use strict';

// [INPUT]: 依赖 ./common 提供的分享解析、JSON 请求、自然排序、脱敏错误与 PlayCache
// [OUTPUT]: 导出 UCDrive 客户端类与默认实例：UC 网盘分享列表递归、临时转存、自有分享兼容、直链/转码播放地址提取与临时文件清理
// [POS]: rule-sources/catpaw/src/pan 的 UC 网盘协议实现，无硬编码凭据，运行时动态注入 Cookie 与可选 Token
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

const {
  isVideoFile,
  isSubtitleFile,
  isNoiseDir,
  formatSize,
  naturalCompare,
  createProviderError,
  parseShareUrl,
  fetchJson,
  sleep,
  cookieFingerprint,
  PlayCache,
} = require('./common');

const UC_API_BASE = 'https://pc-api.uc.cn';
const UC_REFERER = 'https://drive.uc.cn/';
const UC_ORIGIN = 'https://drive.uc.cn';
const UC_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch';
const TEMP_DIR_NAME = 'CatPawTemp';
const OWN_SHARE_CODE = 41017;

class UCDrive {
  constructor(options = {}) {
    this.apiBase = options.apiBase || UC_API_BASE;
    this.tempDirName = options.tempDirName || TEMP_DIR_NAME;
    this.cookie = '';
    this.token = '';
    this.saveDirId = '';
    this.saveDirCookieKey = '';
    this.shareTokenCache = new Map();
    this.playCache = new PlayCache(options.playCacheTtlMs || 5 * 60 * 1000);
    this.httpJson = options.httpJson || fetchJson;
  }

  setCredentials(cookie, token = '') {
    const nextCookie = String(cookie || '').trim();
    const nextToken = String(token || '').trim();
    if (nextCookie !== this.cookie || nextToken !== this.token) {
      this.cookie = nextCookie;
      this.token = nextToken;
      this.saveDirId = '';
      this.saveDirCookieKey = '';
    }
    return { cookie: this.cookie, token: this.token };
  }

  _querySuffix() {
    return this.token ? `pr=UCBrowser&fr=pc&ut=${encodeURIComponent(this.token)}` : 'pr=UCBrowser&fr=pc';
  }

  _headers(includeCookie = false, extra = {}) {
    const headers = {
      'User-Agent': UC_UA,
      Referer: UC_REFERER,
      Origin: UC_ORIGIN,
      Accept: 'application/json, text/plain, */*',
      ...extra,
    };
    if (includeCookie && this.cookie) {
      headers.Cookie = this.cookie;
    }
    return headers;
  }

  async playHeaders() {
    const headers = {
      'User-Agent': UC_UA,
      Referer: UC_REFERER,
    };
    if (this.cookie) {
      headers.Cookie = this.cookie;
    }
    return headers;
  }

  async getShareToken(pwdId, passcode = '') {
    const cacheKey = `${pwdId}:${passcode}`;
    const cached = this.shareTokenCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value;
    }

    const res = await this.httpJson(
      `${this.apiBase}/1/clouddrive/share/sharepage/token?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(Boolean(this.cookie), { 'Content-Type': 'application/json' }),
        body: { pwd_id: pwdId, passcode: passcode || '' },
      }
    );

    const payload = res.data || {};
    if (Number(payload.code) !== 0 || !payload.data || !payload.data.stoken) {
      throw createProviderError('UC分享解析失败', payload, '分享已失效或需要提取码');
    }

    const value = {
      pwdId,
      stoken: String(payload.data.stoken),
      title: String(payload.data.title || ''),
    };
    this.shareTokenCache.set(cacheKey, {
      value,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    return value;
  }

  async _fetchSharePage(pwdId, stoken, pdirFid, page = 1, size = 100) {
    const qs = new URLSearchParams({
      pr: 'UCBrowser',
      fr: 'pc',
      pwd_id: pwdId,
      stoken,
      pdir_fid: pdirFid || '0',
      force: '0',
      _page: String(page),
      _size: String(size),
      _fetch_banner: '0',
      _fetch_share: '0',
      _fetch_total: '1',
      _sort: 'file_type:asc,file_name:asc',
    });
    if (this.token) qs.set('ut', this.token);

    const res = await this.httpJson(
      `${this.apiBase}/1/clouddrive/share/sharepage/detail?${qs.toString()}`,
      {
        method: 'GET',
        headers: this._headers(Boolean(this.cookie)),
      }
    );

    const payload = res.data || {};
    if (Number(payload.code) !== 0) {
      throw createProviderError('UC分享目录读取失败', payload, '无法获取分享文件列表');
    }

    return {
      list: Array.isArray(payload.data?.list) ? payload.data.list : [],
      total: Number(payload.metadata?._total || 0),
    };
  }

  async listShareFiles(shareUrl, options = {}) {
    const parsed = typeof shareUrl === 'string' ? parseShareUrl(shareUrl) : shareUrl;
    if (!parsed || parsed.provider !== 'uc') {
      throw new Error('无效的 UC 网盘分享链接');
    }

    const maxDepth = options.maxDepth !== undefined ? options.maxDepth : 4;
    const maxFiles = options.maxFiles !== undefined ? options.maxFiles : 300;
    const maxPagesPerDir = options.maxPagesPerDir !== undefined ? options.maxPagesPerDir : 5;

    const tokenInfo = await this.getShareToken(parsed.pwdId, parsed.passcode);
    const videos = [];
    const subtitles = [];
    const visited = new Set();

    const walk = async (pdirFid, depth, pathSegments) => {
      if (depth > maxDepth || videos.length >= maxFiles || visited.has(pdirFid)) return;
      visited.add(pdirFid);

      const subDirs = [];
      let page = 1;
      const pageSize = 100;

      while (page <= maxPagesPerDir && videos.length < maxFiles) {
        const { list, total } = await this._fetchSharePage(
          parsed.pwdId,
          tokenInfo.stoken,
          pdirFid,
          page,
          pageSize
        );
        if (!list.length) break;

        for (const item of list) {
          if (item.dir) {
            if (!isNoiseDir(item.file_name)) {
              subDirs.push({
                fid: String(item.fid),
                name: String(item.file_name || ''),
              });
            }
          } else if (isVideoFile(item)) {
            videos.push({
              provider: 'uc',
              pwdId: parsed.pwdId,
              stoken: tokenInfo.stoken,
              fid: String(item.fid),
              shareFidToken: String(item.share_fid_token || ''),
              fileName: String(item.file_name || ''),
              size: Number(item.size || 0),
              sizeText: formatSize(item.size),
              folderPath: pathSegments.join('/'),
              shareUrl: parsed.url,
            });
            if (videos.length >= maxFiles) break;
          } else if (isSubtitleFile(item)) {
            subtitles.push({
              fid: String(item.fid),
              shareFidToken: String(item.share_fid_token || ''),
              fileName: String(item.file_name || ''),
              folderPath: pathSegments.join('/'),
            });
          }
        }

        if (list.length < pageSize || (total > 0 && page * pageSize >= total)) {
          break;
        }
        page += 1;
      }

      for (const dir of subDirs) {
        if (videos.length >= maxFiles) break;
        await walk(dir.fid, depth + 1, pathSegments.concat(dir.name));
      }
    };

    await walk('0', 0, []);

    videos.sort((a, b) => {
      const folderCmp = naturalCompare(a.folderPath, b.folderPath);
      if (folderCmp !== 0) return folderCmp;
      return naturalCompare(a.fileName, b.fileName);
    });

    return {
      provider: 'uc',
      pwdId: parsed.pwdId,
      stoken: tokenInfo.stoken,
      title: tokenInfo.title,
      videos,
      subtitles,
    };
  }

  async ensureSaveDir() {
    if (!this.cookie) {
      throw new Error('未配置 UC 网盘 Cookie');
    }
    const ck = cookieFingerprint(`${this.cookie}:${this.token}`);
    if (this.saveDirId && this.saveDirCookieKey === ck) {
      return this.saveDirId;
    }

    const qs = new URLSearchParams({
      pr: 'UCBrowser',
      fr: 'pc',
      pdir_fid: '0',
      _page: '1',
      _size: '100',
      _fetch_total: '1',
      _fetch_sub_dirs: '0',
      _sort: 'file_type:asc,updated_at:desc',
    });
    if (this.token) qs.set('ut', this.token);

    const listRes = await this.httpJson(
      `${this.apiBase}/1/clouddrive/file/sort?${qs.toString()}`,
      {
        method: 'GET',
        headers: this._headers(true),
      }
    );
    const listPayload = listRes.data || {};
    if (Number(listPayload.code) !== 0) {
      throw createProviderError('UC网盘登录态失效', listPayload, '请重新配置有效的 UC Cookie');
    }

    const existing = (listPayload.data?.list || []).find(
      (item) => item && item.dir && item.file_name === this.tempDirName
    );
    if (existing && existing.fid) {
      this.saveDirId = String(existing.fid);
      this.saveDirCookieKey = ck;
      return this.saveDirId;
    }

    const createRes = await this.httpJson(
      `${this.apiBase}/1/clouddrive/file?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(true, { 'Content-Type': 'application/json' }),
        body: {
          pdir_fid: '0',
          file_name: this.tempDirName,
          pdir_save_all: false,
          scene: 'link',
        },
      }
    );
    const createPayload = createRes.data || {};
    if (Number(createPayload.code) !== 0 || !createPayload.data?.fid) {
      throw createProviderError('UC临时目录创建失败', createPayload, '无法创建播放缓存目录');
    }

    this.saveDirId = String(createPayload.data.fid);
    this.saveDirCookieKey = ck;
    return this.saveDirId;
  }

  async saveFile(file, saveDirId) {
    const res = await this.httpJson(
      `${this.apiBase}/1/clouddrive/share/sharepage/save?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(true, { 'Content-Type': 'application/json' }),
        body: {
          fid_list: [file.fid],
          fid_token_list: [file.shareFidToken || file.share_fid_token || ''],
          to_pdir_fid: saveDirId,
          pwd_id: file.pwdId || file.pwd_id,
          stoken: file.stoken,
          pdir_fid: '0',
          scene: 'link',
        },
      }
    );
    return res.data || {};
  }

  async querySaveFid(taskId, maxAttempts = 15) {
    for (let i = 0; i < maxAttempts; i += 1) {
      const qs = new URLSearchParams({
        pr: 'UCBrowser',
        fr: 'pc',
        task_id: String(taskId),
        retry_index: String(i),
      });
      if (this.token) qs.set('ut', this.token);

      const res = await this.httpJson(
        `${this.apiBase}/1/clouddrive/task?${qs.toString()}`,
        {
          method: 'GET',
          headers: this._headers(true),
        }
      );
      const payload = res.data || {};
      const status = Number(payload.data?.status);
      if (status === 2) {
        const fids = payload.data?.save_as?.save_as_top_fids;
        if (Array.isArray(fids) && fids[0]) {
          return String(fids[0]);
        }
        return '';
      }
      if (status === 3 || (Number(payload.code) !== 0 && Number(payload.code) !== 32003)) {
        throw createProviderError('UC转存任务失败', payload, '转存任务异常中止');
      }
      await sleep(300);
    }
    throw new Error('UC转存任务超时，请稍后重试');
  }

  async getDownloadUrl(fid) {
    const res = await this.httpJson(
      `${this.apiBase}/1/clouddrive/file/download?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(true, { 'Content-Type': 'application/json' }),
        body: { fids: [fid] },
      }
    );
    const payload = res.data || {};
    const list = Array.isArray(payload.data) ? payload.data : [];
    const first = list[0];
    return first && typeof first.download_url === 'string' ? first.download_url : '';
  }

  async getTranscodingLinks(fid) {
    const res = await this.httpJson(
      `${this.apiBase}/1/clouddrive/file/v2/play?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(true, { 'Content-Type': 'application/json' }),
        body: {
          fid,
          resolutions: 'normal,low,high,super,2k,4k',
          supports: 'fmp4,m3u8',
        },
      }
    );
    const payload = res.data || {};
    const videoList = Array.isArray(payload.data?.video_list) ? payload.data.video_list : [];
    const rank = { '4k': 6, '2k': 5, super: 4, high: 3, low: 2, normal: 1 };
    return videoList
      .filter((v) => v && v.video_info && v.video_info.url)
      .map((v) => ({
        resolution: String(v.resolution || ''),
        url: String(v.video_info.url),
        width: Number(v.video_info.width || 0),
        height: Number(v.video_info.height || 0),
        rank: rank[String(v.resolution || '').toLowerCase()] || 0,
      }))
      .sort((a, b) => b.rank - a.rank);
  }

  async waitPlayLinksReady(fid, maxAttempts = 4) {
    let downUrl = '';
    let playUrl = '';
    let qualities = [];

    for (let i = 0; i < maxAttempts; i += 1) {
      const [dlResult, tcResult] = await Promise.allSettled([
        this.getDownloadUrl(fid),
        this.getTranscodingLinks(fid),
      ]);

      if (dlResult.status === 'fulfilled' && dlResult.value) {
        downUrl = dlResult.value;
      }
      if (tcResult.status === 'fulfilled' && Array.isArray(tcResult.value) && tcResult.value.length) {
        qualities = tcResult.value;
        playUrl = qualities[0].url;
      }

      if (downUrl || playUrl) {
        return {
          playUrl: downUrl || playUrl,
          downUrl: downUrl || playUrl,
          transcodeUrl: playUrl,
          qualities,
        };
      }
      await sleep(500);
    }

    return { playUrl: '', downUrl: '', transcodeUrl: '', qualities: [] };
  }

  async deleteQuietly(fid) {
    if (!fid || !this.cookie) return;
    await this.httpJson(
      `${this.apiBase}/1/clouddrive/file/delete?${this._querySuffix()}`,
      {
        method: 'POST',
        headers: this._headers(true, { 'Content-Type': 'application/json' }),
        body: {
          action_type: 2,
          filelist: [fid],
          exclude_fids: [],
        },
        retries: 0,
      }
    );
  }

  async createPlayLinks(file, cacheKey, quality = '4k') {
    if (!this.cookie) {
      throw new Error('未配置 UC 网盘 Cookie');
    }

    const fullCacheKey = `${cookieFingerprint(`${this.cookie}:${this.token}`)}:${cacheKey || file.fid}`;
    const cached = this.playCache.get(fullCacheKey, quality);
    if (cached) return cached;

    let temporaryFid = '';
    try {
      this.saveDirId = await this.ensureSaveDir();
      const saved = await this.saveFile(file, this.saveDirId);
      let fid = '';

      if (Number(saved?.code) === OWN_SHARE_CODE) {
        if (typeof file.fid !== 'string' || !file.fid) {
          throw new Error('UC自有分享缺少原文件标识，请刷新资源后重试');
        }
        fid = file.fid;
      } else {
        const taskId = saved?.data?.task_id;
        if (!taskId) {
          throw createProviderError(
            'UC转存失败',
            saved,
            '接口未返回转存任务，请检查分享状态、登录和网盘空间'
          );
        }
        temporaryFid = await this.querySaveFid(taskId);
        if (!temporaryFid) {
          throw new Error('UC转存任务未返回文件标识');
        }
        fid = temporaryFid;
      }

      const links = await this.waitPlayLinksReady(fid);
      if (!links?.playUrl && !links?.downUrl) {
        throw new Error('UC播放地址为空');
      }

      const result = {
        playUrl: links.downUrl || links.playUrl,
        downUrl: links.downUrl || links.playUrl,
        transcodeUrl: links.transcodeUrl || '',
        qualities: links.qualities || [],
        headers: await this.playHeaders(),
      };
      this.playCache.put(fullCacheKey, quality, result);
      return result;
    } finally {
      if (temporaryFid) {
        try {
          await this.deleteQuietly(temporaryFid);
        } catch (_) {
          // Best-effort cleanup of temporary saved file.
        }
      }
    }
  }
}

const defaultUC = new UCDrive();

module.exports = {
  UCDrive,
  defaultUC,
  UC_API_BASE,
  UC_REFERER,
  UC_UA,
  OWN_SHARE_CODE,
};
