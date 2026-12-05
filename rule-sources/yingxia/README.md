# 映匣（Yingxia）独立订阅目录

本目录专门维护给 **映匣（Yingxia / tvbox-silicon）** 使用的独立订阅清单与自维护片源，不修改仓库原有 `rule-sources/tvbox/` 文件。

## 订阅地址

- **国内加速（推荐 jsDelivr）**：
  `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/yingxia/api.json`
- **GitHub Raw（直连/代理备用）**：
  `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`

> 命名规范：映匣订阅入口统一使用 `api.json`（后续 iDuanJu 单独使用 `plugin`）；片源名称统一采用 **`片源名｜分类`** 格式。

## 当前片源清单（共 9 源：4K 网盘 + 高码 1080P 直连兜底 + 无广动漫）

| 片源名 | 类型 | 筛选支持 | 定位与特点 |
| :--- | :--- | :--- | :--- |
| **玩偶哥哥4K｜影视** | 自托管 JAR (`fan.txt`) | 类型 / 地区 / 年份 | 4K 网盘主力，自动复用你在映匣已登录的夸克 / UC 网盘账号 |
| **两个BT｜影视** | 自托管 JAR (`fan.txt`) | 电影 / 电视剧 / 动漫 | 实测字节 CDN 1.75Mbps 高码、**0 贴片广告** `parse: 0` 秒播直连 |
| **HDmoli茉莉｜影视** | 纯 JS (`sites/hdmoli.js`) | 类型 / 地区子分类 / 年份 / 排序 | 无广告高质量欧美 / 日韩电影剧集直连（自动优先直连线路）+ 弹幕 |
| **红牛影视｜直连** | 纯 JS (`sites/hongniu.js`) | 类型 / 地区 / 年份 | 12 万全库兜底、实测 1.4Mbps 高码、**0 切片广告** HLS 直连 + 弹幕 |
| **糯米影视｜直连** | 纯 JS (`sites/nuomi.js`) | 4 大分类（站方无多维筛选） | 电影 / 连续剧 / 综艺 / 动漫直连 m3u8 + 弹幕 |
| **热播APP｜直连** | 自托管 JAR (`fan.txt`) | 10 大地区/分类 | 热播国产剧/电影/综艺更新快（若第 1 条测试线失败，切换 `lz` / `ff` 线路） |
| **稀饭动漫Next｜动漫** | 纯 JS (`sites/xfdmnext.js`) | 地区 / 类型 / 年份 / 状态 / 排序 | Supabase 接口直连 MP4/M3U8 + 弹幕（内置多级兜底） |
| **GiriGiriLove｜动漫** | 纯 JS (`sites/girigirilove.js`) | 类型 / 季度 / 年份 / 排序 | 站方 API 自建无水印 **0 广告**高画质日漫直连 + 弹幕 |
| **七色番｜动漫** | 纯 JS (`sites/7sefun.js`) | 类型 / 地区 / 年份 / 排序 | 优先 B 线直出 **0 广告** 1080P MP4，A 线自动解析 `yun.92cj.com` 播放器 + 弹幕 |

## 本地验证命令（Yingxia CLI）

```powershell
# 验证全部 6 个纯 JS 源在 iPhone / iPad / Apple TV (QuickJS) 上的完整链路
yingxia check .\rule-sources\yingxia\api.json --device iphone --site jianpian --site hdmoli --site nuomi --site xfdmnext --site girigirilove --site 7sefun --allow-unsafe local
```
