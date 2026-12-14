# 规则源说明（`rule-sources/`）

> **仅供参考和个人使用**。本目录按客户端独立分目录维护规则源，避免不同客户端协议与运行环境互相耦合。

---

## 当前已收录客户端

| 客户端 | 目录 | 订阅入口 | 说明 |
|---|---|---|---|
| **映匣（Yingxia）** | [`yingxia/`](./yingxia/) | [`yingxia/api.json`](./yingxia/api.json) | **映匣专用**：11 个精选片源（9 独立 JS 含花卷4K + 2 JAR，覆盖影视/动漫/有声听书）+ 4 条实时可播直播源，全端适配 macOS / iOS / iPadOS / tvOS |
| **i短剧（iDuanJu）** | [`iduanju/`](./iduanju/) | [`iduanju/subscription.json`](./iduanju/subscription.json) | **i短剧全端专用（移动端 + PC）**：15 个全年龄 `idj1` 插件（6 自建影视/动漫含弹幕 + 9 官方短剧/小说/漫画/音乐源） |
| **CatPawOpen / ReelFlow2** | [`catpaw/`](./catpaw/) | [`catpaw/index.js.md5`](./catpaw/index.js.md5) | **CatPawOpen / ReelFlow2 专用**：单文件零依赖 Node.js 18 CommonJS 服务端包，集成 12 个精选片源（含玩偶哥哥4K、花卷4K、热播APP、红果短剧与 8 个直连/动漫/听书源）+ `⚙配置·中枢`（请使用 GitHub Raw 或 `ghfast.top` 镜像导入，勿用 jsDelivr，因 `cdn.jsdelivr.net` 会以 HTTP 403 拦截 `.md5` 后缀） |

> 详情请分别查看 [yingxia/README.md](./yingxia/README.md)、[iduanju/README.md](./iduanju/README.md) 与 [catpaw/README.md](./catpaw/README.md)。

---

## 维护与扩展约定

1. **客户端隔离**：当前 `yingxia/api.json` 为映匣专用配置，不承诺兼容其他非映匣客户端；后续新增其他客户端（如 i短剧插件等）时，在 `rule-sources/` 下新建对应独立目录维护。
2. **文档同步**：每次增删片源、调整目录结构或新增客户端源时，同步更新对应子目录 `README.md`、本文件及根目录 [README.md](../README.md)。
3. **发布前校验**：提交前运行 `python3 scripts/validate_all.py`，确保 JSON、脚本引用、JAR MD5 与隐私安全检查全部通过。
