# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录维护一份**双协议通用配置**：[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)，同时兼容 **映匣（`jo32/tvbox-silicon`）** 与 **i短剧（`my-name-is-alan/iDuanJu` 全平台：iOS / Android / Windows / macOS）**。

---

## 通用规则源（`tvbox/`）

- **协议标准**：TVBox `type: 4` 远程 T4 接口（Cloudflare Worker `https://tvbox.hcxdm26.dpdns.org/t4/*`，源码见 [workers/tvbox-t4/](../workers/tvbox-t4/)）+ JAR 爬虫 + M3U 直播列表 + i短剧 `idj1` 插件订阅
- **配置入口**：**[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)**
  - **7 个云端 T4 通用点播站点（通吃映匣 / MisaTV / FongMi / OK影视 / 影视仓 / i短剧移动端，全带弹幕）**：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）、`girigirilove`（giriGiriLove）、`nuomi`（糯米影视）、`maoyan`（猫眼）、`ikun`（ikun）。
    - 由 Cloudflare Worker 统一在云端抓取并缓存目录/搜索/详情（播放链接不缓存），彻底消除不同 TVBox 客户端的 JS 引擎方言差异，并改善国内直连海外源站 API（如稀饭动漫）的稳定性。
    - i短剧 Windows / macOS 桌面端（及移动端「插件订阅」入口）通过 **URL 链接导入**读取 `plugins` → 7 个本地 `idj1` 视频插件 + 上游外链 `红果短剧`（`com.iduanju.hongguo`，仅 i短剧可用）。
  - **1 个 JAR 站点**：`玩偶哥哥4K`（`csp_WoGGGuard`），由 `spider` 指定的 `./jar/fan.txt` 提供，关联 `./tvfan/Cloud-drive.txt`（支持 Android、映匣与 MisaTV）。
- **本地 JS 备份**：`tvbox/rules/` 与 `tvbox/rules-fongmi/` 保留本地 JS 版本，可按需切换。
- **弹幕**：T4 播放结果与 `idj1` 插件均接入弹幕匹配代理 `/dm?title=&year=&ep=`（`https://danmu.hcxdm26.dpdns.org/danmu2026x`）。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。
