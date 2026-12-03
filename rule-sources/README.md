# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录仅保留 **100% 纯 JS + M3U 的 TVBox 协议配置**，不包含任何 Android JAR 二进制，iOS / Android 等支持 TVBox JS 协议的客户端均可免桥接直接导入。

---

## TVBox 协议源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（纯 `type: 3` JS 爬虫 + M3U 直播列表 + `hosts` 映射）
- **统一配置入口**：[tvbox/tvbox.json](./tvbox/tvbox.json)（内部引用均使用相对路径 `./rules/*.js`）
- **已启用站点（6 个，全部纯 JS 直链）**：
  - 动漫：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）
  - 影视：`nuomi`（糯米影视，直链 m3u8）、`maoyan`（猫眼）、`ikun`（ikun）
- **备用 JS 脚本（5 个，位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入 `tvbox.json`。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **未收录说明**：原 JAR 源中的「玩偶哥哥 4K」因公开域名普遍失效或存在 403 反爬拦截且依赖网盘鉴权，已移除以保证单配置 100% 纯 JS 免桥接。
