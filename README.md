# Personal Sources Hub（个人软件源与规则源聚合仓库）

> **重要声明：本项目所有内容仅供技术参考与个人学习自用，严禁用于商业用途或违法违规传播。**  
> 本仓库不托管任何应用安装包（IPA）或受版权保护的音视频正文内容，仅整理公开的软件源元数据与通用协议解析规则。使用前请先阅读 [SECURITY.md](./SECURITY.md)。

---

## 目录结构（按用途与协议分类）

```text
personal-sources-hub/
├── README.md                          # 总览、协议速查与导入地址
├── SECURITY.md                        # 安全规范、凭据红线、合规要求与提交自查清单
├── app-sources/                       # 【App 源】应用侧载与分发元数据
│   ├── README.md                      # 收录应用清单与更新规范
│   └── altstore/
│       └── source.json                # 协议：AltStore Source JSON
├── rule-sources/                      # 【规则源】通用协议解析规则
│   ├── README.md                      # TVBox 协议源详情与维护说明
│   └── tvbox/                         # 协议：TVBox JSON（点播 JS / JAR + 直播 M3U）
│       ├── tvbox.json                 # 主订阅配置（相对路径，便于迁移与镜像）
│       ├── rules/                     # 10 个 JS 爬虫脚本（5 个启用 + 5 个备用）
│       ├── jar/fan.txt                # TVBox 爬虫 JAR（含 MD5 校验）
│       └── tvfan/Cloud-drive.txt      # 网盘配置空模板（禁止填入真实凭据）
└── scripts/
    └── validate_all.py                # 全仓库统一校验（App 源 + TVBox 配置与 MD5 + 凭据扫描）
```

---

## 快速导入地址（按协议通用）

凡支持对应协议的客户端均可直接导入：

### 一、App 源

| 协议标准 | 相对路径 | 导入地址 |
|---|---|---|
| **AltStore Source JSON** | `app-sources/altstore/source.json` | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/app-sources/altstore/source.json` |

> 当前收录 4 款应用，详见 [app-sources/README.md](./app-sources/README.md)。

### 二、规则源

| 协议标准 | 内容说明 | 导入地址（Raw / jsDelivr CDN） |
|---|---|---|
| **TVBox JSON** (`type: 3` JS / JAR + M3U) | 点播（7 启用站点）+ 直播（5 源） | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/tvbox/tvbox.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/tvbox/tvbox.json` |

> 站点与脚本详情见 [rule-sources/README.md](./rule-sources/README.md)。

---

## 本地校验命令

仅需 Python 3.10+（零第三方依赖）：

```bash
python3 scripts/validate_all.py
```

---

## 安全与免责声明

1. **个人自用与参考**：本仓库仅作为个人配置归档与协议格式参考，不对任何第三方站点的可用性、内容合法性或持续性作保证。
2. **安全规范**：严禁在提交中写入个人 Cookie、网盘 Token、签名证书或密码；修改或引入任何外部规则/JAR/IPA 前，必须遵循 [SECURITY.md](./SECURITY.md)。
3. **版权与下架**：所有应用与上游规则的知识产权归原开发者或原站点所有。如涉及权益问题，请直接停止使用并删除对应条目。
