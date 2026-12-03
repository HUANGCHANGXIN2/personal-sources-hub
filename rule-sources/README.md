# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录仅保留 **TVBox 协议**规则源，任何兼容 TVBox JSON 协议的播放器均可直接导入。

---

## TVBox 协议源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（支持 `type: 3` JS 爬虫、JAR 爬虫、M3U 直播列表与 `hosts` 映射）
- **主配置入口**：[tvbox/tvbox.json](./tvbox/tvbox.json)（内部引用均使用相对路径 `./rules/*.js`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`）
- **已启用站点（7 个）**：
  - 动漫 JS 直链：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）
  - 影视 JS 直链：`maoyan`（猫眼）、`ikun`（ikun）
  - 影视 JAR 源：`玩偶`（玩偶哥哥 4K，关联 `./tvfan/Cloud-drive.txt`）、`糯米`（糯米）
- **备用 JS 脚本（5 个，位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入 `tvbox.json`。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。
