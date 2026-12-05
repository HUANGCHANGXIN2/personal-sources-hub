# 映匣（Yingxia）专用订阅（`rule-sources/yingxia/`）

> **本配置为 [映匣（Yingxia / `jo32/tvbox-silicon`）](https://github.com/jo32/tvbox-silicon) 专用订阅**，兼容 macOS / iOS / iPadOS / tvOS 全端（Node + QuickJS + 本地 JAR）。

---

## 订阅地址

- **jsDelivr CDN（推荐，国内访问更稳）**：  
  `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/yingxia/api.json`
- **GitHub Raw（无 CDN 缓存延迟）**：  
  `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/yingxia/api.json`

---

## 片源清单（共 11 个）

全部片源统一采用 **`片源名｜分类`** 命名规范；一级分类已按地区拆分的 Tab 不在二级重复放「地区」筛选；有声听书源在映匣内会自动调用内置音频播放器（支持后台播放、锁屏控制与断点续听）。

| 序号 | 名称 | Key | 引擎 | 定位与画质特性 | 二级筛选 |
|---|---|---|---|---|---|
| 1 | **玩偶哥哥4K｜影视** | `wogg` | JAR (`csp_WoGGGuard`) | 4K 原盘/高码网盘主力，自动复用映匣内已登录的夸克/UC 网盘账号 | 站点原生筛选 |
| 2 | **两个BT｜影视** | `bttwoo` | JS (`./sites/bttwoo.js`) | 实测 ~1.75Mbps 1080P 无广告字节 CDN 直连 + 弹幕 | 类型 / 地区 / 年份 / 画质 / 排序 |
| 3 | **HDmoli茉莉｜影视** | `hdmoli` | JS (`./sites/hdmoli.js`) | 无广告欧美/日韩/院线精品影视 + 弹幕 | 类型或地区 / 年份 / 排序 |
| 4 | **红牛影视｜直连** | `hongniu` | JS (`./sites/hongniu.js`) | 12 万全库兜底、实测 ~1.4Mbps 高码无切片广告直连（过滤低质分类）+ 弹幕 | 类型 / 地区（仅电影）/ 年份 |
| 5 | **糯米影视｜直连** | `nuomi` | JS (`./sites/nuomi.js`) | 电影/连续剧/综艺/动漫直连补充 + 弹幕 | 无（上游无筛选接口） |
| 6 | **热播APP｜直连** | `rebo` | JAR (`csp_AppTTGuard` · Lite JS) | 热门剧集/短剧/动漫多线路直连补充（优先选 `lz`/`ff` 线路） | 站点原生筛选 |
| 7 | **稀饭动漫Next｜动漫** | `xfdmnext` | JS (`./sites/xfdmnext.js`) | 1080P MP4 番剧主力，直连签发 + 自建 Worker T4 限流兜底 + 弹幕 | 排序 / 状态 / 年份 / 地区 / 类型 |
| 8 | **GiriGiriLove｜动漫** | `girigirilove` | JS (`./sites/girigirilove.js`) | 自建无广告 HLS 日漫/剧场版主力 + 弹幕 | 类型 / 季度 / 年份 / 排序 |
| 9 | **七色番｜动漫** | `7sefun` | JS (`./sites/7sefun.js`) | 优先 B 线 1080P 直出 MP4 + A 线播放器兜底 + 弹幕 | 类型 / 地区（国漫/美番已去重）/ 年份 / 排序 |
| 10 | **喜马拉雅｜听书** | `ximalaya` | JS (`./sites/ximalaya.js`) | 直连喜马拉雅官方免费全库（十万级有声书 / 评书 / 相声 / 广播剧），1 秒直出官方 CDN M4A 音频 | 题材（有声书 Tab）/ 排序（最热 / 最新 / 综合） |
| 11 | **堇夏有声｜听书** | `tingjinxia` | JS (`./sites/tingjinxia.js`) | 备用听书站，覆盖武侠/悬疑/言情/评书/相声/戏曲/助眠 10 大品类 | 排序（默认 / 人气 / 时间） |

---

## 直播源清单（共 4 条，已去重优化）

| 序号 | 名称 | 内容覆盖与特点 |
|---|---|---|
| 1 | **综合央卫视｜直播** | 188 频道，覆盖央视 / 卫视 / 咪视界 / 睛彩 / 轮播，IPv4 直连主力 |
| 2 | **全国IPTV｜直播** | 473 频道（`Guovin/iptv-api` IPv4，走 jsDelivr CDN），补齐全国各省市地方台与央卫视备线 |
| 3 | **虎牙一起看｜直播** | 1,000+ 热门影视/综艺轮播频道 |
| 4 | **斗鱼一起看｜直播** | 900+ 热门影视/动漫/游戏轮播频道 |

> 已剔除实测仅含 3 条测试视频的空壳源 `YY轮播`，并用覆盖更全、连通率更高的 `全国IPTV` 替换高重合低连通的旧 `IPTV精选`。同时内置 `hosts` 映射与阿里/360 DoH。

---

## 目录结构

```text
rule-sources/yingxia/
├── api.json               # 映匣专用订阅主入口（相对路径自包含）
├── jar/
│   └── fan.txt            # 自托管 Spider JAR（供 wogg / rebo 使用）
├── tvfan/
│   └── Cloud-drive.txt    # 网盘配置空模板（严禁提交真实 Cookie）
├── sites/
│   ├── _common.js         # 共享公共工具模块（弹幕、清洗、URL/JSON/player_aaaa 解析）
│   ├── bttwoo.js          # 两个BT｜影视
│   ├── hdmoli.js          # HDmoli茉莉｜影视
│   ├── hongniu.js         # 红牛影视｜直连
│   ├── nuomi.js           # 糯米影视｜直连
│   ├── xfdmnext.js        # 稀饭动漫Next｜动漫
│   ├── girigirilove.js    # GiriGiriLove｜动漫
│   ├── 7sefun.js          # 七色番｜动漫
│   ├── ximalaya.js        # 喜马拉雅｜听书
│   └── tingjinxia.js      # 堇夏有声｜听书
└── README.md
```

---

## 使用提示

1. **如何让 `玩偶哥哥4K｜影视` 排在最前面**：  
   映匣默认排序会按引擎优先级排列（`JavaScript / Lite JS` 排在 `JAR 插件` 之前），因此尽管 `api.json` 里玩偶哥哥在第 1 位，默认显示仍会落在末尾。只需在映匣片源页**长按「玩偶哥哥4K｜影视」→ 置顶（Pin）**，或开启**自定义排序**将其拖到首位，即可永久生效。
2. **网盘账号复用**：  
   在映匣「片源 → 网盘」中登录夸克或 UC 网盘后，`玩偶哥哥4K｜影视` 会自动复用登录态，无需修改仓库内的 `tvfan/Cloud-drive.txt`。
3. **验证与维护**：
   - 结构与安全校验：`python3 scripts/validate_all.py`
   - 映匣全链路检测：`yingxia check rule-sources/yingxia/api.json --device iphone`
