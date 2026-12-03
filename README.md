# Personal Sources Hub（个人软件源与规则源聚合仓库）

> **重要声明：本项目所有内容仅供技术参考与个人学习自用，严禁用于商业用途或违法违规传播。**  
> 本仓库不托管任何应用安装包（IPA）或受版权保护的音视频、漫画、小说正文内容，仅整理公开的软件源元数据、开源客户端索引及解析规则脚本。使用前请先阅读 [SECURITY.md](./SECURITY.md)。

---

## 项目来源与结构定位

本项目整理并聚合了以下两个上游仓库的内容，并按职责将 **App 源（软件分发源）** 与 **规则源（内容解析/插件源）** 彻底分离：

- 上游 App 源与 iDuanJu 规则源：`HUANGCHANGXIN2/my-altstore-source`
- 上游映匣 / TVBox 规则源：`HUANGCHANGXIN2/yingxia-kazumi-rules`

### 目录结构

```text
personal-sources-hub/
├── README.md                          # 总览、导入速查与维护说明
├── SECURITY.md                        # 安全规范、凭据红线、沙箱要求与提交自查清单
├── app-sources/                       # 【App 源】应用侧载与分发元数据
│   ├── README.md                      # 收录应用清单与更新规范
│   └── altstore/
│       └── source.json                # AltStore / SideStore 软件源（4 款应用）
├── rule-sources/                      # 【规则源】影音 / 漫画 / 小说解析规则与插件
│   ├── README.md                      # 规则源分类说明与各客户端导入方式
│   ├── tvbox-yingxia/                 # 映匣 / TVBox 点播与直播配置
│   │   ├── yingxia.json               # 主订阅配置（已改为相对路径，便于迁移与镜像）
│   │   ├── rules/                     # 10 个 JS 爬虫脚本（5 个启用 + 5 个备用）
│   │   ├── jar/fan.txt                # TVBox 爬虫 JAR（含 MD5 校验）
│   │   └── tvfan/Cloud-drive.txt      # 网盘配置空模板（禁止填入真实凭据）
│   ├── idj-venera/                    # iDuanJu 漫画插件源（idj1 协议，29 站点）
│   │   ├── subscription.json          # 订阅入口
│   │   ├── report.json                # 转换与白名单审计报告
│   │   ├── plugins/                   # 29 个插件源码与 manifest
│   │   └── bundles/                   # 29 个离线安装包（*.idjplugin）
│   └── idj-legado/                    # iDuanJu 小说书源 / RSS / 净化规则
│       ├── index.json                 # 统计与导入索引
│       ├── book-sources-curated.json  # 精选文本书源（213 条）
│       ├── book-sources-text.json     # 全量去重文本书源（2,588 条）
│       ├── book-sources-media.json    # 有声 / 漫画 / 视频书源（180 条）
│       ├── rss-sources.json           # RSS 订阅源（2 条）
│       └── replace-rules.json         # 正文净化规则（20 条）
└── scripts/                           # 构建与自动化校验脚本
    ├── validate_all.py                # 全仓库统一校验（结构 + MD5 + 凭据扫描 + idj 测试）
    ├── validate_idj.mjs               # iDuanJu 漫画插件与书源校验套件
    ├── build_venera_idj.py            # Venera 漫画源同步与转换脚本
    └── build_legado_idj.py            # Legado 书源同步与清洗脚本
```

---

## 快速导入地址

以下链接可直接用于对应客户端（若 Fork 到其他仓库，请将 `HUANGCHANGXIN2/personal-sources-hub` 替换为你的 `<用户名>/<仓库名>`）：

### 一、App 源（软件侧载）

| 通道 | 适用客户端 | 相对路径 | 导入地址 |
|---|---|---|---|
| AltStore 软件源 | AltStore / SideStore / LiveContainer | `app-sources/altstore/source.json` | `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/app-sources/altstore/source.json` |

> 详见 [app-sources/README.md](./app-sources/README.md)。当前收录：**i短剧**、**Yingxia 映匣**、**文析助手**、**Piko**（共 4 款）。

### 二、规则源（内容解析 / 插件）

| 分类 | 适用客户端 / 入口 | 相对路径 | 推荐导入地址模板 |
|---|---|---|---|
| 映匣 / TVBox 点播+直播 | 映匣（Yingxia）/ TVBox 订阅配置 | `rule-sources/tvbox-yingxia/yingxia.json` | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/tvbox-yingxia/yingxia.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/tvbox-yingxia/yingxia.json` |
| iDuanJu 漫画插件源 (`idj1`) | iDuanJu → 我的 → 插件 → 订阅 / 导入 | `rule-sources/idj-venera/subscription.json` | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/idj-venera/subscription.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-venera/subscription.json` |
| iDuanJu 精选小说书源（213 条） | iDuanJu → 小说 → 书源管理 | `rule-sources/idj-legado/book-sources-curated.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-legado/book-sources-curated.json` |
| iDuanJu 全量小说书源（2,588 条） | iDuanJu → 小说 → 书源管理 | `rule-sources/idj-legado/book-sources-text.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-legado/book-sources-text.json` |
| iDuanJu 媒体书源（180 条） | iDuanJu → 小说 → 书源管理 | `rule-sources/idj-legado/book-sources-media.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-legado/book-sources-media.json` |
| iDuanJu RSS 订阅源（2 条） | iDuanJu → 小说 → 书源管理 | `rule-sources/idj-legado/rss-sources.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-legado/rss-sources.json` |
| iDuanJu 正文净化规则（20 条） | iDuanJu → 小说 → 净化规则 | `rule-sources/idj-legado/replace-rules.json` | CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj-legado/replace-rules.json` |

> 各规则源的站点详情、已知限制与排除清单见 [rule-sources/README.md](./rule-sources/README.md)。

---

## 本地校验与维护命令

需要 Python 3.10+ 与 Node.js 18+：

```bash
# 1. 运行全仓库统一校验（App 源格式、TVBox 配置与 JAR MD5、敏感凭据扫描、iDuanJu 插件与书源测试）
python3 scripts/validate_all.py

# 2. 单独运行 iDuanJu 漫画插件与书源校验套件
node scripts/validate_idj.mjs

# 3. 同步更新上游 Legado 书源（将 REPO_SLUG 改为你的仓库路径）
REPO_SLUG=YOUR_USER/personal-sources-hub python3 scripts/build_legado_idj.py

# 4. 同步更新上游 Venera 漫画插件源
REPO_SLUG=YOUR_USER/personal-sources-hub python3 scripts/build_venera_idj.py
```

---

## 安全与免责声明

1. **个人自用与参考**：本仓库仅作为个人配置归档与技术格式参考，不对任何第三方站点的可用性、内容合法性或持续性作保证。
2. **安全规范**：禁止在公开或私有提交中写入个人 Cookie、网盘 Token、签名证书或密码；修改或引入任何外部规则/JAR/IPA 前，必须遵循 [SECURITY.md](./SECURITY.md) 的核查要求。
3. **版权与下架**：所有应用与上游规则的知识产权归原开发者或原站点所有。如涉及权益问题，请直接停止使用并删除对应条目。
