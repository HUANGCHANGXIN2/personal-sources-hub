# i短剧（iDuanJu）专用插件订阅（`rule-sources/iduanju/`）

> **本配置遵循 [i短剧 `idj1` 插件规范](https://github.com/my-name-is-alan/iDuanJu/blob/main/docs/plugins/SPEC_ZH.md)**，**移动端（iOS / Android）与 PC 桌面端（Windows / macOS）全平台通用**，全量纯净无成人源（`adult: false`）。

---

## 订阅地址

在 i短剧「插件 / 片源管理 → 订阅源」导入以下任一链接：

- **jsDelivr CDN（推荐，国内访问更稳）**：  
  `https://cdn.jsdelivr.net/gh/HUANGCHANGXIN2/personal-sources-hub@main/rule-sources/iduanju/subscription.json`
- **GitHub Raw（无 CDN 缓存延迟）**：  
  `https://raw.githubusercontent.com/HUANGCHANGXIN2/personal-sources-hub/main/rule-sources/iduanju/subscription.json`

---

## 收录插件清单（共 15 个，全年龄纯净）

### 一、自建影视 & 动漫插件（6 个，全接 `danmu.hcxdm26.dpdns.org` 原生弹幕）

| 序号 | 名称 | 类型 | ID | 特性与筛选 |
|---|---|---|---|---|
| 1 | **两个BT｜影视** | `video` | `com.personalhub.idj.bttwoo` | 1080P 无广告字节 CDN 直连 + 频道/类型/地区/年份/画质/排序筛选 + 弹幕 |
| 2 | **红牛影视｜直连** | `video` | `com.personalhub.idj.hongniu` | 12 万全库兜底、高码无切片广告直连（过滤低质分类）+ 分类/年份筛选 + 弹幕 |
| 3 | **糯米影视｜直连** | `video` | `com.personalhub.idj.nuomi` | 电影/连续剧/综艺/动漫直连 HLS 补充 + 弹幕 |
| 4 | **稀饭动漫Next｜动漫** | `video` | `com.personalhub.idj.xfdmnext` | 1080P MP4 番剧主力 + 自建 T4 限流兜底 + 地区/类型/状态/年份/排序筛选 + 弹幕 |
| 5 | **GiriGiriLove｜动漫** | `video` | `com.personalhub.idj.girigirilove` | 自建无广告 HLS 日漫/剧场版主力 + 类型/季度/年份/排序筛选 + 弹幕 |
| 6 | **七色番｜动漫** | `video` | `com.personalhub.idj.7sefun` | 优先 B 线 1080P MP4 直出 + 跨线回退 + 类型/地区/年份/排序筛选 + 弹幕 |

### 二、官方优质插件外链（9 个，随官方 `.idjplugin` 自动同步）

| 序号 | 名称 | 类型 | ID | 说明 |
|---|---|---|---|---|
| 7 | **红果短剧** | `shortdrama` | `com.iduanju.hongguo` | 官方旗舰短剧源（榜单/筛选/剧星榜/官方弹幕/扫码登录云同步） |
| 8 | **番茄小说** | `novel` | `com.iduanju.novel.fanqie` | 番茄小说官网只读源（书城/榜单/目录/正文反混淆） |
| 9 | **包子漫画** | `comic` | `com.iduanju.comic.baozimh` | 国漫 / 日漫 / 韩漫中文漫画源（多镜像自动回退） |
| 10 | **MangaDex** | `comic` | `com.iduanju.comic.mangadex` | 官方公开 API，全年龄中文与英文章节 |
| 11 | **全平台音乐目录（洛雪伴侣）** | `music` | `com.iduanju.music.catalog` | 免登录聚合网易云/QQ/酷狗/汽水目录与歌词（搭配洛雪音源） |
| 12 | **网易云音乐** | `music` | `com.iduanju.music.netease` | 官方榜单/歌单/日推/私人FM/歌词翻译/登录云歌单 |
| 13 | **QQ 音乐** | `music` | `com.iduanju.music.qq` | 搜歌/榜单/推荐歌单/歌词翻译/网页登录 |
| 14 | **汽水音乐** | `music` | `com.iduanju.music.qishui` | 官方热榜/歌单/扫码登录/云歌单/高清直连 |
| 15 | **酷狗音乐** | `music` | `com.iduanju.music.kugou` | 搜歌/官方榜单/精准歌词/网页登录 |

---

## 目录结构

```text
rule-sources/iduanju/
├── subscription.json         # i短剧全端订阅入口（6 本地 idj1 + 9 官方外链）
├── plugins/
│   ├── bttwoo/               # manifest.json + main.js（含 sha256 完整性校验）
│   ├── hongniu/
│   ├── nuomi/
│   ├── xfdmnext/
│   ├── girigirilove/
│   └── 7sefun/
└── README.md
```

---

## 校验命令

```bash
python3 scripts/validate_all.py
```

自动校验所有 `manifest.json` 规范、域名白名单、`main.js` 禁用 API 与 `sha256` 完整性哈希。
