# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录提供 **TVBox 协议**双配置：默认纯 JS 版免桥接全平台通用，JAR 版在 6 个纯 JS 站点基础上额外保留「玩偶哥哥 4K」JAR 源。

---

## TVBox 协议源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（`type: 3` JS 爬虫 / JAR 爬虫 + M3U 直播列表 + `hosts` 映射）
- **双配置入口**（内部引用均使用相对路径 `./rules/*.js`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`）：
  1. **[tvbox/tvbox.json](./tvbox/tvbox.json)（纯 JS 免桥接版，全平台通用）**：
     - 不含 `spider` 与 `csp_*` 站点，无需 Android JAR 桥接。
     - 启用 6 个纯 JS 直链站点：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）、`nuomi`（糯米影视）、`maoyan`（猫眼）、`ikun`（ikun）。
  2. **[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)（含玩偶 JAR 版，适用于 Android 端或已开启 JAR 桥接的设备）**：
     - 在上述 6 个纯 JS 站点基础上，额外保留 `玩偶`（玩偶哥哥 4K，`csp_WoGGGuard`，关联 `./tvfan/Cloud-drive.txt`）。
- **备用 JS 脚本（5 个，位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入任一配置。
- **直播源**：两份配置均内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。
