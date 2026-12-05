# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录维护一份**双协议通用配置**：[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)，同时兼容 **映匣（`jo32/tvbox-silicon`）** 与 **i短剧（`my-name-is-alan/iDuanJu` 全平台：iOS / Android / Windows / macOS）**。

---

## 通用规则源（`tvbox/`）

- **协议标准**：TVBox 配置 JSON（`spider` / `sites` / `lives` / `hosts` / `doh`）+ i短剧 `idj1` 插件订阅（`name` / `plugins`）
- **配置入口**：**[tvbox/tvbox-jar.json](./tvbox/tvbox-jar.json)**，内部引用均使用相对路径 `./rules/*.js`、`./idj-plugins/*/manifest.json`、`./jar/fan.txt`、`./tvfan/Cloud-drive.txt`。
  - **7 个纯 JS 点播站点（全平台可用，含弹幕）**：`xfdmnext`（稀饭动漫Next）、`7sefun`（七色番）、`MXdm`（MX动漫）、`girigirilove`（giriGiriLove）、`nuomi`（糯米影视）、`maoyan`（猫眼）、`ikun`（ikun）。
    - 映匣、MisaTV 与 i短剧 iOS / Android 的「TVBox 配置」入口读取 `sites` → `./rules/*.js`；
    - i短剧 Windows / macOS 桌面端（及移动端「插件订阅」入口）通过 **URL 链接导入**读取 `plugins` → 7 个本地 `idj1` 视频插件 + 上游外链 `红果短剧`（`com.iduanju.hongguo`，依赖 i短剧原生 CENC 解密，仅 i短剧可用）。
  - **1 个 JAR 站点**：`玩偶哥哥4K`（`csp_WoGGGuard`），由 `spider` 指定的 `./jar/fan.txt` 提供，关联 `./tvfan/Cloud-drive.txt`（需 Android 环境或已开启 JAR 桥接；桌面端不支持 JAR）。
- **弹幕**：7 个纯 JS 站点与对应的 7 个 `idj1` 插件均接入弹幕匹配代理 `/dm?title=&year=&ep=`（代理地址见各脚本顶部 `DANMAKU_PROXY` 常量）。
- **FongMi 变体**：`tvbox/tvbox-fongmi.json` + `tvbox/rules-fongmi/` 为 FongMi QuickJS class 运行时专用版本（未接入弹幕）。
- **备用 JS 脚本（位于 `tvbox/rules/`）**：`akianime.js`、`giriGiriLove.js`、`liangzi.js`、`mgnacg.js`、`mutefun.js`，可按需加入配置。
- **直播源**：内置 5 条 M3U / IPTV 直播源与 2 条 `hosts` 映射（桌面端 URL 订阅导入不会连带导入 `lives`，如需看直播请直接导入 M3U 链接）。
- **安全提醒**：`tvfan/Cloud-drive.txt` 必须保持空模板，严禁提交真实网盘 Cookie。
