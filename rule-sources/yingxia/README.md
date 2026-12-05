# 映匣专用片源（`rule-sources/yingxia/`）

面向 **映匣（Yingxia，`jo32/tvbox-silicon`）** 优化的订阅目录，独立于 `rule-sources/tvbox/`，不改动原有文件。

## 为什么采用「JS 直连 + 单站 JAR 网盘」混合配置？

- **直连动漫/影视站（如 `xfdmnext`）**：采用纯 JS（`type: 3`），兼容 macOS（Node）与 iPhone / iPad / Apple TV（QuickJS-ng），内置「直连签发 → 切默认线路重试 → 云端 T4 容灾 → 网页嗅探」四级播放兜底，并对含中文路径的播放地址做安全编码。
- **4K 网盘站（`wogg` 玩偶哥哥4K）**：核对映匣源码可知，映匣 App 里已登录的夸克 / UC / 百度 / 115 账号（`CloudDriveAccounts`）目前**仅自动注入给 `JAR` / `CatPawOpen` 宿主，不透传给普通 `type: 3` JS 脚本**。因此在 `tvbox.json` 中仅对 `wogg` 单站配置 `"jar": "../tvbox/jar/fan.txt;..."`（不挂全局 `spider`），即可直接复用你在映匣中已登录的夸克账号播放 4K 原画，同时不影响其他 JS 站的秒开体验。
- `sites/wogg.js` 保留作为纯 JS 参考版（如需脱离 JAR 使用，可在本地副本 `ext` 中自行填入 `quark_cookie` / `uc_cookie`）。

## 订阅地址

- **jsDelivr**：`https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/yingxia/tvbox.json`

## 本地调试（`yingxia` CLI）

```powershell
yingxia lint rule-sources\yingxia\tvbox.json
yingxia check rule-sources\yingxia\tvbox.json --site xfdmnext --device iphone
yingxia run rule-sources\yingxia\tvbox.json wogg home
yingxia serve rule-sources\yingxia
```
