# 映匣原生 JS 片源（`rule-sources/yingxia/`）

面向 **映匣（Yingxia，`jo32/tvbox-silicon`）** 打造的纯 JavaScript（`type: 3`）片源目录，零 JAR / 零加固壳，兼容 **macOS（Node）与 iPhone / iPad / Apple TV（QuickJS-ng）**，同时不影响原有的 `rule-sources/tvbox/`。

## 目录结构

```text
rule-sources/yingxia/
├── tvbox.json          # 订阅入口（已附带直播列表与 DoH）
├── README.md
└── sites/
    ├── xfdmnext.js     # 动漫｜稀饭动漫Next（Supabase 公开接口 + 直链播放）
    └── wogg.js         # 影视｜玩偶哥哥4K（多域名容灾 + 夸克/UC 目录展开与 4K 解析）
```

## 订阅地址（推送到 GitHub 后可用）

- **jsDelivr**：`https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/yingxia/tvbox.json`

## 本地开发与调试（`yingxia` CLI）

```powershell
# 静态检查（校验 QuickJS / iPhone / Apple TV 兼容性）
yingxia lint rule-sources\yingxia\tvbox.json

# 按 iPhone QuickJS 引擎全链路检测
yingxia check rule-sources\yingxia\tvbox.json --device iphone

# 局域网热重载推送到同一 Wi-Fi 下的映匣 App
yingxia serve rule-sources\yingxia
```

## 玩偶哥哥 4K 网盘 Cookie 说明

> **安全提示**：仓库内的 `tvbox.json` 中 `quark_cookie` / `uc_cookie` 必须保持为空字符串，**严禁提交个人真实 Cookie 到公开仓库**。

- 不配置 Cookie 时，玩偶哥哥仍可正常浏览首页、分类、搜索，并在详情页自动展开夸克 / UC 4K 剧集列表与文件大小。
- 如需实际播放 4K 原画 / 转码流，请仅在**本地副本**或本机 `yingxia serve` 调试时的 `ext.quark_cookie` / `ext.uc_cookie` 中填写你自己的网盘 Cookie。
