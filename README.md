# Personal Sources Hub（个人软件源与规则源聚合仓库）

> **重要声明：本项目所有内容仅供技术参考与个人学习自用，严禁用于商业用途或违法违规传播。**  
> 本仓库不托管任何应用安装包（IPA）或受版权保护的音视频正文内容，仅整理公开的软件源元数据与解析规则。使用前请先阅读 [SECURITY.md](./SECURITY.md)。

---

## 快速导入地址

### 一、App 源（AltStore / SideStore）

| 协议标准 | 相对路径 | 导入地址 |
|---|---|---|
| **AltStore Source JSON** | `app-sources/altstore/source.json` | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/app-sources/altstore/source.json` |

> 当前收录 10 款应用，详见 [app-sources/README.md](./app-sources/README.md)。

### 二、规则源（按客户端独立维护）

| 适用客户端 | 配置入口 | 导入地址（推荐 jsDelivr CDN） |
|---|---|---|
| **映匣（Yingxia）专用** | `rule-sources/yingxia/api.json` | Raw（推荐，无 CDN 缓存延迟）: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`<br>国内直连镜像（ghfast.top）: `https://ghfast.top/https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`<br>CDN 备用: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub/rule-sources/yingxia/api.json` |
| **i短剧（iDuanJu）全端专用** | `rule-sources/iduanju/subscription.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub/rule-sources/iduanju/subscription.json`<br>Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/iduanju/subscription.json` |
| **CatPawOpen / ReelFlow2 专用** | `rule-sources/catpaw/index.js.md5` | Raw（推荐，ReelFlow2 内置 GitHub API 兜底）: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/catpaw/index.js.md5`<br>国内直连镜像（ghfast.top）: `https://ghfast.top/https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/catpaw/index.js.md5` |

> - **映匣**：11 个精选影视/动漫/有声片源（含花卷4K ENV 夸克直连）+ 4 条实时可播直播源，详见 [rule-sources/yingxia/README.md](./rule-sources/yingxia/README.md)。
> - **i短剧（移动端 + PC 全端）**：15 个纯净 `idj1` 插件（6 自建影视/动漫含弹幕 + 9 官方短剧/小说/漫画/音乐源），详见 [rule-sources/iduanju/README.md](./rule-sources/iduanju/README.md)。
> - **CatPawOpen / ReelFlow2**：单文件零外部依赖 Node.js 18 CommonJS 服务端包，集成 12 个全年龄片源（玩偶哥哥4K / 花卷4K / 热播APP / 红果短剧 + 8 个直连/动漫/听书源）与 `⚙配置·中枢`。请勿对 `.md5` 入口使用 jsDelivr（`cdn.jsdelivr.net` 全局拦截 `.md5` 后缀并返回 HTTP 403），详见 [rule-sources/catpaw/README.md](./rule-sources/catpaw/README.md)。

---

## 仓库目录结构

```text
personal-sources-hub/
├── app-sources/
│   ├── altstore/
│   │   ├── source.json           # AltStore / SideStore 软件源
│   │   └── upstreams.json        # 上游发布源映射表
│   └── README.md
├── rule-sources/
│   ├── yingxia/                  # 映匣（Yingxia）专用订阅目录
│   │   ├── api.json              # 映匣订阅主入口
│   │   ├── sites/                # 独立 JS 片源脚本（共享 _common.js）
│   │   ├── jar/fan.txt           # 自托管 Spider JAR（玩偶哥哥4K / 热播APP）
│   │   ├── tvfan/Cloud-drive.txt # 网盘配置空模板（不含个人 Cookie）
│   │   └── README.md
│   ├── iduanju/                  # i短剧（iDuanJu）全端专用 idj1 插件目录
│   │   ├── subscription.json     # i短剧订阅主入口（6 自建 + 9 官方外链）
│   │   ├── plugins/              # 独立单文件 idj1 插件（manifest.json + main.js）
│   │   └── README.md
│   ├── catpaw/                   # CatPawOpen / ReelFlow2 专用 Node.js 18 CommonJS 包
│   │   ├── index.js              # 单文件独立服务端包（含 index.js.md5）
│   │   ├── index.config.js       # 零凭据默认配置（含 index.config.js.md5）
│   │   ├── build.mjs             # 纯 Node 零依赖打包与异步转换脚本
│   │   ├── src/                  # 服务端、运行时、网盘解析与片源源码
│   │   └── README.md
│   └── README.md                 # 规则源目录导航与扩展规范
├── .github/workflows/validate.yml # CI 离线门禁与每日定时在线探活/上游巡检
├── scripts/
│   ├── validate_all.py           # 仓库完整性、MD5/SHA256、GEB 同构与安全规范校验脚本
│   └── check_altstore_updates.py # AltStore 上游版本一键巡检与草稿生成脚本
├── SECURITY.md
└── README.md
```

---

## 本地校验命令

仅需 Python 3.10+（零第三方依赖）：

```bash
# 离线全仓校验（结构、MD5/SHA256、GEB 文档同构与密钥卫生）
python3 scripts/validate_all.py

# 在线探活（检查全部 iconURL 与最新 downloadURL HTTP 200 及字节数）
python3 scripts/validate_all.py --online

# 远程 IPA Info.plist 核验（HTTP Range 零全量下载核对包内版本与 Bundle ID）
python3 scripts/validate_all.py --online --inspect-ipa

# 一键巡检 AltStore 全部应用上游新版本（支持 --markdown / --json / --apply / --dry-run）
python3 scripts/check_altstore_updates.py
python3 scripts/check_altstore_updates.py --apply --dry-run
```

校验覆盖 AltStore JSON 合法性（含 Bundle ID 唯一性、`iconURL` HTTPS 与 README 计数同步）、映匣 `api.json` 脚本引用与孤立文件检查、JAR MD5 核对、`Cloud-drive.txt` 零密钥检查、i短剧 `idj1` 插件 SHA256 核对、CatPawOpen `index.js` / `index.config.js` MD5 与 `start()` 导出校验、GEB `CLAUDE.md` 同构校验及敏感凭证扫描。

---

## 安全与免责声明

1. **个人自用与参考**：本仓库仅作为个人配置归档与协议格式参考，不对任何第三方站点的可用性、内容合法性或持续性作保证。
2. **安全规范**：严禁在提交中写入个人 Cookie、网盘 Token、签名证书或密码；修改或引入任何外部规则/IPA 前，必须遵循 [SECURITY.md](./SECURITY.md)。
3. **版权与下架**：所有应用与上游规则的知识产权归原开发者或原站点所有。如涉及权益问题，请直接停止使用并删除对应条目。
