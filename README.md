# Personal Sources Hub（个人软件源与规则源聚合仓库）

> **重要声明：本项目所有内容仅供技术参考与个人学习自用，严禁用于商业用途或违法违规传播。**  
> 本仓库不托管任何应用安装包（IPA）或受版权保护的音视频正文内容，仅整理公开的软件源元数据与通用协议解析规则。使用前请先阅读 [SECURITY.md](./SECURITY.md)。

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
| **TVBox JSON（纯 JS 免桥接）** (`type: 3` JS + M3U) | 点播（6 个纯 JS 直链站点，含纯 JS 糯米）+ 直播（5 源），**无 JAR、全平台通用、免安卓桥接** | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/tvbox/tvbox.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/tvbox/tvbox.json` |
| **TVBox JSON（含玩偶 JAR 版）** (`type: 3` JS / JAR + M3U) | 点播（6 个纯 JS + 玩偶哥哥 4K JAR）+ 直播（5 源），玩偶需 Android 环境或 JAR 桥接 | Raw: `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/tvbox/tvbox-jar.json`<br>CDN: `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/tvbox/tvbox-jar.json` |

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
2. **安全规范**：严禁在提交中写入个人 Cookie、网盘 Token、签名证书或密码；修改或引入任何外部规则/IPA 前，必须遵循 [SECURITY.md](./SECURITY.md)。
3. **版权与下架**：所有应用与上游规则的知识产权归原开发者或原站点所有。如涉及权益问题，请直接停止使用并删除对应条目。
