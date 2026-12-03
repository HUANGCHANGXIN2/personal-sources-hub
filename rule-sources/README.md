# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录按**协议标准**组织，任何兼容对应协议的客户端均可直接导入。

---

## 1. TVBox 协议源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（支持 `type: 3` JS 爬虫、JAR 爬虫、M3U 直播列表与 `hosts` 映射）
- **主配置入口**：[tvbox/tvbox.json](./tvbox/tvbox.json)（内部引用均使用相对路径 `./rules/*.js`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`）
- **已启用站点（7 个）**：
  - 动漫 JS 直链：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）
  - 影视 JS 直链：`maoyan`（猫眼）、`ikun`（ikun）
  - 影视 JAR 源：`玩偶`（玩偶哥哥 4K，关联 `./tvfan/Cloud-drive.txt`）、`糯米`（糯米）
- **备用 JS 脚本（5 个，位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入 `tvbox.json`。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。

---

## 2. Legado 协议源（`legado/`）

源自 `aoaostar/legado`，已去重清洗并剔除不通用类型（`httpTTS`、`theme`、`readConfig`）。

- **索引文件**：[legado/index.json](./legado/index.json)
- **精简说明**：仅保留精选且处于启用状态的**纯文本小说源（`bookSourceType=0`）**，已剔除海量杂乱低质源、已禁用/失效源，以及听书、漫画、视频、图片、书评、搜索引擎等非小说条目；`replace-rules.json` 与 `rss-sources.json` 属于不同协议数据结构，需独立保留并从各自入口导入。

| 文件 | 协议标准 | 条目数 | 大小 | 说明 |
|---|---|---|---|---|
| `book-sources.json` | Legado `BookSource` JSON (`type=0`) | 186 条 | ~0.92 MB | 纯小说精选源（XIU2 / 破冰 / 关耳女频等去重启用项；起点中文已适配 `m.qidian.com` 移动版直连） |
| `replace-rules.json` | Legado `ReplaceRule` JSON | 20 条 | ~36 KB | 正文净化替换规则 |
| `rss-sources.json` | Legado `RssSource` JSON | 2 条 | ~0.8 KB | RSS 订阅源 |

---

## 3. `idj1` 漫画插件协议源（`idj1-comic/`）

- **协议标准**：`idj1` QuickJS 无 `eval` / 无 `Proxy` 沙箱插件订阅协议（源自 `venera-configs` 转换）
- **订阅入口**：[idj1-comic/subscription.json](./idj1-comic/subscription.json)
- **离线单插件包**：`idj1-comic/bundles/*.idjplugin`（29 个站点）
- **审计报告**：[idj1-comic/report.json](./idj1-comic/report.json)（记录全部 29 个站点的 `http` / `media` 域名白名单及 4 个因沙箱限制被排除的站点）
- **分级提示**：部分站点带有 `"adult": true` 标记，请按需自行控制启用范围。
