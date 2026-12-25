# 映匣（Yingxia）专用订阅（`rule-sources/yingxia/`）

> **本配置为 [映匣（Yingxia / `jo32/tvbox-silicon`）](https://github.com/jo32/tvbox-silicon) 专用订阅**，兼容 macOS / iOS / iPadOS / tvOS 全端（Node + QuickJS + 本地 JAR）。

---

## 订阅地址

- **GitHub Raw（首选，零 CDN 缓存延迟）**：  
  `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`
- **国内直连镜像（`ghfast.top`，实时同步无缓存）**：  
  `https://ghfast.top/https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`
- **jsDelivr CDN（备用，不带 `@main`；注意 CDN 刷新存在延迟）**：  
  `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub/rule-sources/yingxia/api.json`

---

## 片源清单（共 11 个）

全部片源统一采用 **`片源名｜分类`** 命名规范；一级分类已按地区拆分的 Tab 不在二级重复放「地区」筛选；有声听书源在映匣内会自动调用内置音频播放器（支持后台播放、锁屏控制与断点续听）。

| 序号 | 名称 | Key | 引擎 | 定位与画质特性 | 二级筛选 |
|---|---|---|---|---|---|
| 1 | **玩偶哥哥4K｜影视** | `wogg` | JS (`./sites/wogg.js`) | 4K 原盘/高码网盘主力，多镜像故障转移，夸克/UC/百度多网盘直连（原生 `ENV` 授权复用网盘账号）+ 弹幕 | 剧情 / 地区 / 年份 / 排序 |
| 2 | **花卷4K｜影视** | `huajuan` | JS (`./sites/huajuan.js`) | 4K 夸克/UC/百度多网盘切线互补源（原生 `ENV` 授权复用网盘账号，兼容伪装 `.iso/.mp3` 大视频与原画/转码回退）+ 弹幕 | 剧情 / 地区 / 年份 / 排序 |
| 3 | **两个BT｜影视** | `bttwoo` | JS (`./sites/bttwoo.js`) | 实测 ~1.75Mbps 1080P 无广告字节 CDN 直连 + 弹幕 | 类型 / 地区 / 年份 / 画质 / 排序 |
| 4 | **HDmoli茉莉｜影视** | `hdmoli` | JS (`./sites/hdmoli.js`) | 无广告欧美/日韩/院线精品影视 + 弹幕 | 类型或地区 / 年份 / 排序 |
| 5 | **红牛影视｜直连** | `hongniu` | JS (`./sites/hongniu.js`) | 12 万全库兜底、实测 ~1.4Mbps 高码无切片广告直连（过滤低质分类）+ 弹幕 | 类型 / 地区（仅电影）/ 年份 |
| 6 | **糯米影视｜直连** | `nuomi` | JS (`./sites/nuomi.js`) | 电影/连续剧/综艺/动漫直连补充 + 弹幕 | 无（上游无筛选接口） |
| 7 | **热播APP｜直连** | `rebo` | JAR (`csp_AppTTGuard` · Lite JS) | 热门剧集/短剧/动漫多线路直连补充（优先选 `lz`/`ff` 线路） | 站点原生筛选 |
| 8 | **稀饭动漫Next｜动漫** | `xfdmnext` | JS (`./sites/xfdmnext.js`) | 1080P MP4 番剧主力，直连官方签发 + 多线路自动重试 + 弹幕 | 排序 / 状态 / 年份 / 地区 / 类型 |
| 9 | **GiriGiriLove｜动漫** | `girigirilove` | JS (`./sites/girigirilove.js`) | 自建无广告 HLS 日漫/剧场版主力 + 弹幕 | 类型 / 季度 / 年份 / 排序 |
| 10 | **七色番｜动漫** | `7sefun` | JS (`./sites/7sefun.js`) | 优先 B 线 1080P 直出 MP4 + A 线播放器兜底 + 弹幕 | 类型 / 地区（国漫/美番已去重）/ 年份 / 排序 |
| 11 | **拾音听书｜听书** | `shiyin` | JS (`./sites/shiyin.js`) | 聚合全网热门多人有声剧/广播剧全本（含《青山》头陀渊/蹦蹦有声、《剑来》声娱文化/大斌、《诡秘之主》等），精准排序去噪 + 直出 M4A 音轨 | 无（内置 10 大分区与热门提取榜） |

---

## 直播源清单（共 4 条，已实测流可播性修复）

| 序号 | 名称 | 内容覆盖与特点 |
|---|---|---|
| 1 | **央卫电影IPv4｜直播** | 334 路（`live.zbds.top/tv/iptv4.m3u`，每数小时自动更新），IPv4 直连主力，覆盖央视/CCTV4K/21 卫视/64 电影轮播/20 纪录/地方台 |
| 2 | **央卫高清IPv6｜直播** | 82 路（`live.fanmingming.cn/tv/m3u/ipv6.m3u`），全套 CCTV-1~17 + 4K + 卫视（推荐 5G / IPv6 Wi-Fi 环境） |
| 3 | **虎牙一起看｜直播** | 1,000+ 热门影视/综艺轮播频道（已移除导致 403 的失效 `hosts` 映射） |
| 4 | **斗鱼一起看｜直播** | 900+ 热门影视/动漫/游戏轮播频道（已移除导致 403 的失效 `hosts` 映射） |

> 已移除失效的 `sub.ottiptv.cc=cmcc.vvvv.ee` 强制 `hosts` 覆盖（该 IP 返回 HTTP 403），并替换掉 0/8 可播的旧 `综合央卫视` 与停更于 2026-08 的 `Guovin/iptv-api`。保留阿里/360 DoH。

---

## 目录结构

```text
rule-sources/yingxia/
├── api.json               # 映匣专用订阅主入口（相对路径自包含）
├── jar/
│   └── fan.txt            # 自托管 Spider JAR（供 rebo 使用）
├── tvfan/
│   └── Cloud-drive.txt    # 网盘配置空模板（严禁提交真实 Cookie）
├── sites/
│   ├── _common.js         # 共享公共工具模块（弹幕、清洗、URL/JSON/player_aaaa 解析）
│   ├── wogg.js            # 玩偶哥哥4K｜影视（多镜像 + ENV 网盘直连）
│   ├── huajuan.js         # 花卷4K｜影视（ENV 夸克网盘直连）
│   ├── bttwoo.js          # 两个BT｜影视
│   ├── hdmoli.js          # HDmoli茉莉｜影视
│   ├── hongniu.js         # 红牛影视｜直连
│   ├── nuomi.js           # 糯米影视｜直连
│   ├── xfdmnext.js        # 稀饭动漫Next｜动漫
│   ├── girigirilove.js    # GiriGiriLove｜动漫
│   ├── 7sefun.js          # 七色番｜动漫
│   └── shiyin.js          # 拾音听书｜听书
└── README.md
```

---

## 使用提示

1. **如何让 `玩偶哥哥4K｜影视` 排在最前面**：  
   玩偶哥哥已由 JAR 版（`csp_WoGGGuard`，映匣运行时报「尚未支持的 android 功能」）换为 JS 版，与其它 JS 源同引擎排序；如需固定首位，在映匣片源页**长按「玩偶哥哥4K｜影视」→ 置顶（Pin）**即可。
2. **网盘账号复用**：  
   在映匣「片源 → 网盘」中登录夸克、UC 或百度网盘后，`玩偶哥哥4K｜影视`（JS 版）经原生 `ENV` 授权自动复用登录态，无需修改仓库内的 `tvfan/Cloud-drive.txt`。
3. **验证与维护**：
   - 结构与安全校验：`python3 scripts/validate_all.py`
   - 映匣全链路检测：`yingxia check rule-sources/yingxia/api.json --device iphone`
