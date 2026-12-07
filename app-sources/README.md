# App 源说明（`app-sources/`）

> **仅供参考和个人使用**。本目录仅维护软件源索引元数据，不托管任何 `.ipa` 安装包文件；所有下载链接均直连原开发者官方发布页。

## 目录内容

- [altstore/source.json](./altstore/source.json)：AltStore / SideStore 标准软件源配置文件。

## 当前收录应用（5 款）

| 应用名称 | Bundle ID | 开发者 | 最新版本 | 最低系统 | 说明 |
|---|---|---|---|---|---|
| i短剧 | `com.local.STV` | `my-name-is-alan` | `1.0.15` (build 16) | iOS 16.0+ | 开源多源聚合空壳播放器（短剧/视频/漫画/小说/音乐/TVBox），未签名 IPA 需自签侧载 |
| Yingxia 映匣 | `com.jo32.yingxia.ios` | `jo32` | `1.8.43` (build 82) | iOS 17.0+ | 原生 TVBox 播放器，支持点播、直播、网盘、WebDAV 与插件 |
| 文析助手 | `com.asterlink.app` | `z7786` | `2.6.0` (build 260) | iOS 13.0+ | 开源跨平台聚合网盘解析与管理工具，未签名 IPA 需自签侧载 |
| Piko | `dev.piko.pikpak.ios` | `NihilDigit` | `1.7.0` (build 1007000) | iOS 15.0+ | 开源 PikPak 第三方客户端（AGPL-3.0），未签名 IPA 需自签侧载 |
| Zangetsu | `com.spyou.zangetsu` | `Spyou` | `2.3.7` (build 23703) | iOS 15.0+ | 开源动漫/影视/漫画/轻小说聚合客户端，官方 Release 包，侧载需自签 |

## 更新规范

1. 在 `altstore/source.json` 对应应用的 `versions` 数组**最前面**插入新版本条目。
2. 核对并如实填写以下字段：
   - `bundleIdentifier`、`version`、`buildVersion`：必须与 IPA 内 `Info.plist` 完全一致。
   - `downloadURL`：必须使用官方 HTTPS 直链。
   - `size`：IPA 文件的精确字节数。
   - `appPermissions`：如有新增系统权限，必须同步更新。
3. 将 `website` 与 `identifier` 修改为你自己的仓库信息后，执行 `python3 scripts/validate_all.py` 验证通过再推送。
