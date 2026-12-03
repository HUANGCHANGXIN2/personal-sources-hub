# 安全规范与使用边界（SECURITY）

本项目（**Personal Sources Hub**）聚合了 iOS 侧载软件源（App 源）与多客户端第三方解析规则（规则源），**仅供技术参考和个人使用**。为避免凭据泄露、恶意包投毒及合规风险，维护与使用时必须严格遵守以下安全规范。

---

## 1. 使用范围与合规边界

1. **仅限个人学习、测试与自用备份**：禁止将本仓库或衍生镜像用于商业分发、引流牟利、代签售卖或面向公众的公开传播。
2. **零内容托管原则**：仓库仅保存公开的元数据（JSON）、规则脚本（JS）与开源配置索引，**不得上传**任何受版权保护的影视、音频、电子书、漫画文件或商业付费软件破解包。
3. **遵守当地法律法规**：使用者需自行评估目标站点与客户端在所在地区的合规性，因不当使用产生的全部责任由使用者自行承担。

---

## 2. 隐私与凭据保护红线（严禁提交）

以下信息**绝对禁止**写入 Git 仓库、提交记录、配置注释或 Issue 中：

- **网盘与站点凭据**：`rule-sources/tvbox-yingxia/tvfan/Cloud-drive.txt` 必须始终保持**纯注释空模板**状态；夸克、UC、阿里云盘等 Cookie / Refresh Token 仅在客户端本地绑定，严禁写入仓库文件。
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

## 4. 规则源（`rule-sources/`）安全与沙箱规范

1. **iDuanJu 漫画插件（`idj-venera`，`idj1` 沙箱）**：
   - 插件运行于 QuickJS 受限沙箱，**禁止**动态代码执行（`eval` / `new Function`）、内网 IP 访问及未声明端口请求。
   - 每个插件的 `manifest.json` 必须最小化声明 `permissions.http` 与 `permissions.media` 域名白名单，并通过 `node scripts/validate_idj.mjs` 校验完整性与 SHA-256 摘要。
   - 标记 `"adult": true` 的插件仅按需手动启用，勿在公共设备或未成年人可接触的环境中使用。
2. **映匣 / TVBox 规则源（`tvbox-yingxia`）**：
   - **二进制 JAR 风险**：`jar/fan.txt` 为第三方编译的 TVBox 爬虫 JAR 包，虽已在 `yingxia.json` 中通过 `;md5;fa149671d3bfb3a718b98c77f47cef45` 锁定校验和防止篡改，但仍属于非源码构建的第三方二进制；仅建议在独立/受控播放器环境中使用，勿赋予多余系统权限。
   - **JS 爬虫与明文 HTTP 提示**：`yingxia.json` 中的部分第三方直播源（如 `http://193.123.86.190:14888/...`）使用明文 HTTP 或自定义 `hosts` 映射，存在链路劫持与可用性波动风险，请勿在其中传输任何个人敏感数据。
3. **Legado 书源（`idj-legado`）**：
   - 书源包含第三方站点抓取规则与少量 JS 片段，已通过脚本过滤不支持的 `Packages.android.*` / `Packages.dalvik.*` 调用；若某书源提示网页登录/Cookie 验证，切勿在非官方陌生站点输入你的常用密码。

---

## 5. 提交前安全自检清单

每次修改配置、更新规则或升级应用版本后，推送前必须执行：

```bash
python3 scripts/validate_all.py
```

确认以下检查全部通过：

- [ ] `app-sources/altstore/source.json` 结构合法，所有 `downloadURL` 均为 HTTPS 且版本元数据完整。
- [ ] `rule-sources/tvbox-yingxia/yingxia.json` 所有相对路径脚本存在，且 `jar/fan.txt` 的 MD5 与配置一致。
- [ ] `rule-sources/tvbox-yingxia/tvfan/Cloud-drive.txt` 不包含任何非注释行（无真实网盘凭据）。
- [ ] 全仓库敏感信息扫描未检出 Token、私钥或个人凭据。
- [ ] `node scripts/validate_idj.mjs` 全部漫画插件与书源校验通过。
