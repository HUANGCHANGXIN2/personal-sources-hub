# 安全规范与使用边界（SECURITY）

本项目（**Personal Sources Hub**）聚合了 iOS 侧载软件源（App 源）与纯 JS TVBox 协议解析规则（规则源），**仅供技术参考和个人使用**。为避免凭据泄露、恶意包投毒及合规风险，维护与使用时必须严格遵守以下安全规范。

---

## 1. 使用范围与合规边界

1. **仅限个人学习、测试与自用备份**：禁止将本仓库或衍生镜像用于商业分发、引流牟利、代签售卖或面向公众的公开传播。
2. **零内容托管原则**：仓库仅保存公开的元数据（JSON）、纯文本规则脚本（JS）与开源配置索引，**不得上传**任何受版权保护的影视音频文件、商业付费软件破解包或不可审计的第三方二进制 JAR。
3. **遵守当地法律法规**：使用者需自行评估目标站点与客户端在所在地区的合规性，因不当使用产生的全部责任由使用者自行承担。

---

## 2. 隐私与凭据保护红线（严禁提交）

以下信息**绝对禁止**写入 Git 仓库、提交记录、配置注释或 Issue 中：

- **网盘与站点凭据**：夸克、UC、阿里云盘等 Cookie / Refresh Token 仅在客户端本地绑定，严禁写入仓库文件。
- **iOS 签名与开发者资产**：严禁提交 Apple ID 密码、应用专用密码、`.p12` 证书、`.mobileprovision` 描述文件、私钥（`.pem` / `.key`）。
- **个人访问令牌**：严禁提交 GitHub PAT（`ghp_*` / `github_pat_*`）、WebDAV 账号密码、代理订阅链接或个人 API Key。
- **本地私有覆盖**：若确需在本地存放个人配置，请使用 `.local.txt` / `.local.json` 后缀（已在 `.gitignore` 中默认忽略）。

---

## 3. App 源（`app-sources/`）安全规范

1. **来源可信与 HTTPS 强制**：
   - `downloadURL` 必须指向原项目官方 GitHub Releases 或开发者官方域名，且**强制使用 `https://`**。
   - 严禁收录来源不明的二次打包、注入广告/劫持动态库（dylib）或去除校验的修改版 IPA。
2. **元数据与权限一致**：
   - 新增或更新版本时，`bundleIdentifier`、`version`、`buildVersion`、`size`（精确字节数）必须与 IPA 内 `Info.plist` 及实际文件一致。
   - `appPermissions.privacy` 与 `entitlements` 必须如实反映 IPA 声明的系统权限（如相册、相机、局域网、面容 ID），不得隐瞒。
3. **未签名包侧载风险提示**：
   - 未签名 IPA（`-unsigned.ipa`）必须由使用者通过个人开发者账号或 AltStore / SideStore 在本地自行重签；请勿向不可信的第三方在线签名平台上传个人证书。

---

## 4. 规则源（`rule-sources/tvbox/`）安全规范

1. **二进制 JAR 风险**：`jar/fan.txt` 仅由 `tvbox-jar.json` 引用（用于「玩偶哥哥 4K」`csp_WoGGGuard`，`tvbox.json` 为纯 JS 无 JAR 版本）；虽已在 `tvbox-jar.json` 中通过 `;md5;fa149671d3bfb3a718b98c77f47cef45` 锁定校验和防止篡改，但仍属于非源码构建的第三方二进制，仅建议在独立/受控播放器环境中使用。
2. **网盘凭据红线**：`rule-sources/tvbox/tvfan/Cloud-drive.txt` 必须保持纯注释空模板，严禁提交真实网盘 Cookie / Token。
3. **明文 HTTP 直播源提示**：`tvbox.json` / `tvbox-jar.json` 中的部分第三方直播源（如 `http://193.123.86.190:14888/...`）使用明文 HTTP 或自定义 `hosts` 映射，存在链路劫持与可用性波动风险，请勿在其中传输任何个人敏感数据。

---

## 5. 提交前安全自检清单

每次修改配置、更新规则或升级应用版本后，推送前必须执行：

```bash
python3 scripts/validate_all.py
```

确认以下检查全部通过：

- [ ] `app-sources/altstore/source.json` 结构合法，所有 `downloadURL` 均为 HTTPS 且版本元数据完整。
- [ ] `rule-sources/tvbox/tvbox.json` 不含 `spider` 与 `csp_*` 站点，所有相对路径 JS 脚本存在。
- [ ] `rule-sources/tvbox/tvbox-jar.json` 所有相对路径脚本存在，且 `jar/fan.txt` 的 MD5 与配置一致。
- [ ] `rule-sources/tvbox/tvfan/Cloud-drive.txt` 不包含任何非注释行（无真实网盘凭据）。
- [ ] 全仓库敏感信息扫描未检出 Token、私钥或个人凭据。
