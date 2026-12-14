# CatPawOpen / ReelFlow2 专用订阅（`rule-sources/catpaw/`）

> **本配置为 CatPawOpen 协议 / [ReelFlow2](https://github.com/CatVodTVOfficial/CatPawOpen) 专用纯 Node.js 18 CommonJS 订阅包**，零外部运行时依赖、零原生插件（`.node`）、零 `child_process`、零 WebAssembly，完整兼容 iOS `nodejs-mobile --jitless`、macOS、Windows 与 Linux。

---

## 订阅地址

- **GitHub Raw（首选推荐，ReelFlow2 内置 GitHub API 兜底）**：  
  `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/catpaw/index.js.md5`
- **国内直连镜像（`ghfast.top`，免代理直连全部 4 个文件）**：  
  `https://ghfast.top/https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/catpaw/index.js.md5`

> **注意：严禁使用 `cdn.jsdelivr.net` 导入 `.md5` 订阅地址**。jsDelivr 全局策略会以 **HTTP 403 Forbidden** 拦截所有 `.md5` 后缀文件，导致客户端校验与拉取失败；请使用上述 GitHub Raw 或 `ghfast.top` 镜像（实测对 `index.js`、`index.js.md5`、`index.config.js`、`index.config.js.md5` 全部返回 HTTP 200）。

同目录提供完整校验与默认配置资产：
- `index.js` / `index.js.md5`：单文件独立 CommonJS 服务端包与 MD5 校验文件
- `index.config.js` / `index.config.js.md5`：零凭据默认运行时配置与 MD5 校验文件

---

## 片源清单（12 个内容片源 + 1 个配置中枢）

全部内容片源统一采用 **`片源名｜分类`** 命名规范，并在支持的影视/动漫/短剧片源上自动挂载弹幕接口（`https://danmu.hcxdm26.dpdns.org/danmu2026x`）。

| 序号 | 名称 | Key | API 路径 | 定位与特性 | 二级筛选 |
|---|---|---|---|---|---|
| 1 | **玩偶哥哥4K｜影视** | `wogg` | `/spider/wogg/3` | 4K 原盘/高码夸克与 UC 网盘主力，支持自有分享 41017 兼容与无 Cookie 友好提示 + 弹幕 | 站点原生筛选 |
| 2 | **花卷4K｜影视** | `huajuan` | `/spider/huajuan/3` | 4K 夸克网盘容灾互补源（HTTPS 直连，复用共享网盘引擎）+ 弹幕 | 站点原生筛选 |
| 3 | **两个BT｜影视** | `bttwoo` | `/spider/bttwoo/3` | 1080P 无广告字节 CDN 直连 + 弹幕 | 类型 / 地区 / 年份 / 画质 / 排序 |
| 4 | **HDmoli茉莉｜影视** | `hdmoli` | `/spider/hdmoli/3` | 无广告欧美/日韩/院线影视 + 弹幕 | 类型或地区 / 年份 / 排序 |
| 5 | **红牛影视｜直连** | `hongniu` | `/spider/hongniu/3` | 全库高码无切片广告直连（过滤低质分类）+ 弹幕 | 类型 / 地区（电影）/ 年份 |
| 6 | **糯米影视｜直连** | `nuomi` | `/spider/nuomi/3` | 电影/连续剧/综艺/动漫直连补充 + 弹幕 | 无 |
| 7 | **热播APP｜直连** | `rebo` | `/spider/rebo/3` | 热门剧集/短剧/动漫多线路直连补充（优先直出线路）+ 弹幕 | 站点原生筛选 |
| 8 | **红果短剧｜短剧** | `hongguo` | `/spider/hongguo/3` | 全年龄热门短剧直连片库 + 分类/筛选/搜索/全集播放 + 弹幕 | 分类 / 筛选 |
| 9 | **稀饭动漫Next｜动漫** | `xfdmnext` | `/spider/xfdmnext/3` | 1080P MP4 番剧主力，多线路自动重试 + 弹幕 | 排序 / 状态 / 年份 / 地区 / 类型 |
| 10 | **GiriGiriLove｜动漫** | `girigirilove` | `/spider/girigirilove/3` | 自建无广告 HLS 日漫/剧场版主力 + 弹幕 | 类型 / 季度 / 年份 / 排序 |
| 11 | **七色番｜动漫** | `7sefun` | `/spider/7sefun/3` | 优先 B 线 1080P 直出 MP4 + A 线兜底 + 弹幕 | 类型 / 地区 / 年份 / 排序 |
| 12 | **拾音听书｜听书** | `shiyin` | `/spider/shiyin/3` | 聚合全网热门多人有声剧/广播剧全本，直出 M4A 音轨 | 无（内置 10 大分区与热门榜） |
| 13 | **⚙配置·中枢** | `baseset` | `/spider/baseset/3` | 内置配置中枢与 ReelFlow2 兼容凭据路由（夸克/UC Cookie 本地读写 `catvod.json`） | 无 |

---

## 网盘凭据与配置中枢（零密钥安全规范）

- 仓库内的 `index.config.js` **严禁写入**个人夸克或 UC Cookie / Token，所有凭据字段默认保持为空字符串。
- 在 ReelFlow2 / CatPawOpen 中导入后，可通过以下任一方式在客户端本地配置夸克与 UC 网盘凭据（自动原子写入运行目录的 `catvod.json`）：
  1. ReelFlow2 内置网盘账号共享登录态（自动调用 `/website/api/credential/quark/cookie`、`/website/api/quark/cookie`、`/website/api/credential/uc/cookie`、`/website/api/credential/uc/token`）。
  2. 在浏览器或应用内打开配置中枢页面 `GET /website` 或 `GET /config-center`，粘贴并保存夸克/UC Cookie。
- 未配置网盘 Cookie 时，`玩偶哥哥4K｜影视` 与 `花卷4K｜影视` 仍可正常浏览首页、分类、搜索与详情剧集，点击播放时返回明确的配置提示而不会崩溃。

---

## 目录结构与本地构建

```text
rule-sources/catpaw/
├── index.js                # 单文件独立 CommonJS 产物（零外部依赖，兼容 Node 18 --jitless）
├── index.js.md5            # index.js 的 MD5 摘要
├── index.config.js         # 默认运行时配置（零个人凭据）
├── index.config.js.md5     # index.config.js 的 MD5 摘要
├── build.mjs               # 纯 Node 零依赖打包与异步转换脚本（禁止提交 node_modules）
├── src/
│   ├── index.js            # 站点总装与 start()/stop() 入口
│   ├── server.js           # CatPawOpen HTTP 服务端（支持 globalThis.catServerFactory）
│   ├── sites_existing.js   # 复用 rule-sources/yingxia/sites/ 的 8 个纯异步片源封装
│   ├── config_center.js    # ⚙配置·中枢 与 ReelFlow2 /website/* 凭据路由
│   ├── runtime/            # 纯 JS Node 18 运行时（http/html/local/异步转换器）
│   ├── pan/                # 纯 Node 18 异步夸克 & UC 网盘解析器
│   └── sites/              # CatPawOpen 独立片源（_pan_cms.js / wogg.js / huajuan.js / rebo.js / hongguo.js）
└── README.md
```

### 重新构建与校验

仅需 Node.js 18+ 与 Python 3.10+（均无需安装任何第三方依赖）：

```bash
# 重新编译 8 个映匣片源并打包生成 index.js + index.config.js + 对应 .md5
node rule-sources/catpaw/build.mjs

# 执行全仓库结构、MD5 与安全规范校验
python3 scripts/validate_all.py
```
