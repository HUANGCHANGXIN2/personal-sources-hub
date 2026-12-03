# Personal Sources Hub（个人软件源与规则源聚合仓库）

> **重要声明：本项目所有内容仅供技术参考与个人学习自用，严禁用于商业用途或违法违规传播。**  
> 本仓库不托管任何应用安装包（IPA）或受版权保护的音视频、漫画、小说正文内容，仅整理公开的软件源元数据与通用协议解析规则。使用前请先阅读 [SECURITY.md](./SECURITY.md)。

---

## 目录结构（按用途与协议分类）

```text
personal-sources-hub/
├── README.md                          # 总览、协议速查与导入地址
├── SECURITY.md                        # 安全规范、凭据红线、沙箱要求与提交自查清单
├── app-sources/                       # 【App 源】应用侧载与分发元数据
│   ├── README.md                      # 收录应用清单与更新规范
│   └── altstore/
│       └── source.json                # 协议：AltStore Source JSON
├── rule-sources/                      # 【规则源】按通用协议组织，不绑定单一客户端
│   ├── README.md                      # 各协议规则详情与合并说明
│   ├── tvbox/                         # 协议：TVBox JSON（点播 JS / JAR + 直播 M3U）
│   │   ├── tvbox.json                 # 主订阅配置（相对路径，便于迁移与镜像）
│   │   ├── rules/                     # 10 个 JS 爬虫脚本（5 个启用 + 5 个备用）
│   │   ├── jar/fan.txt                # TVBox 爬虫 JAR（含 MD5 校验）
│   │   └── tvfan/Cloud-drive.txt      # 网盘配置空模板（禁止填入真实凭据）
│   ├── legado/                        # 协议：Legado 书源 / RSS / 净化规则 JSON
│   │   ├── index.json                 # 统计与导入索引
│   │   ├── book-sources.json          # 合并后的全量去重书源（2,768 条，精选优先排前）
│   │   ├── rss-sources.json           # RSS 订阅源（2 条，独立数据结构）
│   │   └── replace-rules.json         # 正文净化规则（20 条，独立数据结构）
│   └── idj1-comic/                    # 协议：idj1 QuickJS 漫画插件订阅（29 站点）
│       ├── subscription.json          # 订阅入口
│       ├── report.json                # 转换与域名白名单审计报告
│       ├── plugins/                   # 29 个插件源码与 manifest
│       └── bundles/                   # 29 个离线安装包（*.idjplugin）
└── scripts/                           # 构建与自动化校验脚本
    ├── validate_all.py                # 全仓库统一校验（结构 + MD5 + 凭据扫描 + 规则测试）
    ├── validate_idj.mjs               # idj1 插件与 Legado 书源校验套件
    ├── build_venera_idj.py            # Venera 漫画源转 idj1 脚本
    └── build_legado_idj.py            # Legado 书源同步与清洗脚本
```

---

## 快速导入地址（按协议通用）

以下规则源均按**协议标准**组织，凡支持对应协议的客户端均可直接导入：

### 一、App 源

| 协议标准 | 相对路径 | 导入地址 |
|---|---|---|
| **AltStore Source JSON** | `app-sources/altstore/source.json` | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/app-sources/altstore/source.json` |

> 当前收录 4 款应用，详见 [app-sources/README.md](./app-sources/README.md)。

### 二、规则源

| 协议标准 | 内容说明 | 导入地址（Raw / jsDelivr CDN） |
|---|---|---|
| **TVBox JSON** (`type: 3` JS / JAR + M3U) | 点播（7 启用站点）+ 直播（5 源） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/tvbox/tvbox.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/tvbox/tvbox.json` |
| **Legado `BookSource` JSON** (`type=0/1/2/4`) | 合并后的全量去重书源（2,768 条，精选排前，含文本/有声/漫画/视频） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/legado/book-sources.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/legado/book-sources.json` |
| **Legado `ReplaceRule` JSON** | 正文净化替换规则（20 条） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/legado/replace-rules.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/legado/replace-rules.json` |
| **Legado `RssSource` JSON** | RSS 订阅源（2 条） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/legado/rss-sources.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/legado/rss-sources.json` |
| **`idj1` QuickJS 插件协议** | 漫画插件订阅（29 个站点，附 `.idjplugin` 离线包） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/idj1-comic/subscription.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/idj1-comic/subscription.json` |

> 各协议的详细说明与数据结构边界见 [rule-sources/README.md](./rule-sources/README.md)。

---

## 本地校验与维护命令

需要 Python 3.10+ 与 Node.js 18+：

```bash
# 全仓库统一校验（App 源格式、TVBox 配置与 JAR MD5、敏感凭据扫描、idj1 与 Legado 校验）
python3 scripts/validate_all.py

# 单独运行规则校验套件
node scripts/validate_idj.mjs
```

---

## 安全与免责声明

1. **个人自用与参考**：本仓库仅作为个人配置归档与协议格式参考，不对任何第三方站点的可用性、内容合法性或持续性作保证。
2. **安全规范**：严禁在提交中写入个人 Cookie、网盘 Token、签名证书或密码；修改或引入任何外部规则/JAR/IPA 前，必须遵循 [SECURITY.md](./SECURITY.md)。
3. **版权与下架**：所有应用与上游规则的知识产权归原开发者或原站点所有。如涉及权益问题，请直接停止使用并删除对应条目。
