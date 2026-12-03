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
- **文件合并说明**：原先拆分的精选文本、全量文本、媒体书源均为同构的 `BookSource` JSON 数组（仅 `bookSourceType` 字段区分类型），现已按 `bookSourceUrl` 去重合并为单个 `book-sources.json`（精选书源排前）；`replace-rules.json` 与 `rss-sources.json` 属于不同协议数据结构，需独立保留并从各自入口导入。

| 文件 | 协议标准 | 条目数 | 大小 | 说明 |
|---|---|---|---|---|
| `book-sources.json` | Legado `BookSource` JSON | 2,768 条 | ~15.5 MB | 文本 2,588（`type=0`）+ 有声 62（`type=1`）+ 漫画 115（`type=2`）+ 视频 3（`type=4`），精选书源优先排前；起点中文已适配 `m.qidian.com` 移动版直连 |
| `replace-rules.json` | Legado `ReplaceRule` JSON | 20 条 | ~36 KB | 正文净化替换规则 |
| `rss-sources.json` | Legado `RssSource` JSON | 2 条 | ~0.8 KB | RSS 订阅源 |

---

## 3. `idj1` 漫画插件协议源（`idj1-comic/`）

- **协议标准**：`idj1` QuickJS 无 `eval` / 无 `Proxy` 沙箱插件订阅协议（源自 `venera-configs` 转换）
- **订阅入口**：[idj1-comic/subscription.json](./idj1-comic/subscription.json)
- **离线单插件包**：`idj1-comic/bundles/*.idjplugin`（29 个站点）
- **审计报告**：[idj1-comic/report.json](./idj1-comic/report.json)（记录全部 29 个站点的 `http` / `media` 域名白名单及 4 个因沙箱限制被排除的站点）
- **分级提示**：部分站点带有 `"adult": true` 标记，请按需自行控制启用范围。
