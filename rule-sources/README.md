# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录收录三大类独立协议的规则源，请根据所用客户端分别导入，勿混用不同协议的订阅链接。

---

## 1. 映匣 / TVBox 规则源（`tvbox-yingxia/`）

源自 `HUANGCHANGXIN2/yingxia-kazumi-rules`，将实测可用的 KazumiRules 直链站点转换为映匣 / TVBox JS 爬虫，并整合影视点播与直播配置。

- **主配置入口**：[tvbox-yingxia/yingxia.json](./tvbox-yingxia/yingxia.json)
  - 已将原先指向旧仓库固定 commit 的 `api` URL 统一调整为相对路径（`./rules/*.js`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`），便于在新仓库或 CDN 镜像下直接使用。
- **已启用站点（7 个）**：
  - 动漫 JS 直链：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）
  - 影视 JS 直链：`maoyan`（猫眼）、`ikun`（ikun）
  - 影视 JAR 源：`玩偶`（玩偶哥哥 4K，关联 `./tvfan/Cloud-drive.txt`）、`糯米`（糯米）
- **额外保留的备用 JS 规则（`tvbox-yingxia/rules/` 中未在默认配置启用的 5 个脚本）**：
  - `akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`（可按需自行添加到 `yingxia.json` 的 `sites` 数组）
- **直播列表**：内置 5 条 M3U / IPTV 直播源（`lives`）与 2 条 `hosts` 映射。
- **安全提醒**：`tvfan/Cloud-drive.txt` 为空模板，**严禁**将个人网盘 Cookie 提交到仓库。

---

## 2. iDuanJu 漫画插件源（`idj-venera/`，`idj1` 协议）

源自 `venera-configs`，经 `scripts/build_venera_idj.py` 转换为适配 iDuanJu QuickJS 沙箱的 `idj1` 插件格式。

- **导入路径**：iDuanJu → `我的` → `插件` → `订阅 / 导入`
- **订阅入口**：[idj-venera/subscription.json](./idj-venera/subscription.json)
- **离线单插件包**：`idj-venera/bundles/*.idjplugin`（共 29 个站点）
- **审计报告**：[idj-venera/report.json](./idj-venera/report.json)（记录全部 29 个站点的域名白名单与 4 个被排除站点的原因：`lanraragi` / `komga` / `kavita` 因违反内网/端口限制排除，`hitomi` 因依赖运行时 `eval` 排除）
- **分级提示**：部分站点带有 `"adult": true` 标记，请按需自行控制启用范围。

---

## 3. iDuanJu 小说书源 / 订阅源 / 净化规则（`idj-legado/`）

源自 `aoaostar/legado`，经 `scripts/build_legado_idj.py` 去重清洗并剔除 iDuanJu 不支持的配置类型（`httpTTS`、`theme`、`readConfig`）。

- **导入路径**：iDuanJu → `小说` → `书源管理` / `净化规则`
- **索引与统计**：[idj-legado/index.json](./idj-legado/index.json)

| 文件 | 条目数 | 用途说明 |
|---|---|---|
| `book-sources-curated.json` | 213 条 | 精选文本书源（XIU2 / 破冰 / 关耳女频，**推荐优先导入**；起点中文已适配 `m.qidian.com` 移动版直连） |
| `book-sources-text.json` | 2,588 条 | 全量去重清洗后的文本书源（`type=0`） |
| `book-sources-media.json` | 180 条 | 有声 / 漫画 / 视频书源（`type=1/2/4`） |
| `rss-sources.json` | 2 条 | Legado RSS 订阅源 |
| `replace-rules.json` | 20 条 | 正文净化替换规则 |
