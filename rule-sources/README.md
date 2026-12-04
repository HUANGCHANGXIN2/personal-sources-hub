# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录只维护一份 **TVBox 协议**配置：TVBox JSON（含 JAR）。

---

## TVBox 协议源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（`type: 3` JS 爬虫 / JAR 爬虫 + M3U 直播列表 + `hosts` 映射）
- **配置入口**：**[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)（TVBox JSON（含 JAR））**，内部引用均使用相对路径 `./rules/*.js`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`。
  - 6 个纯 JS 站点（全平台可用）：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）、`nuomi`（糯米影视）、`maoyan`（猫眼）、`ikun`（ikun）。
  - 1 个 JAR 站点（`csp_*`，由 `spider` 指定的 JAR 提供，需 Android 环境或已开启 JAR 桥接），关联 `./tvfan/Cloud-drive.txt`。
- **弹幕**：6 个纯 JS 站点在 `play()` 返回值中带 `danmaku` 字段，指向弹幕匹配代理 `/dm?title=&year=&ep=`（代理地址见各脚本顶部 `DANMAKU_PROXY` 常量）；JAR 站点不带弹幕。
- **FongMi 变体**：`tvbox/tvbox-fongmi.json` + `tvbox/rules-fongmi/` 为 FongMi QuickJS class 运行时专用版本（未接入弹幕）。
- **备用 JS 脚本（5 个，位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入配置。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。
