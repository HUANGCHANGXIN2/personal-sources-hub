module: yingxia/
level: L2
parent: ../CLAUDE.md
members:
  README.md: 映匣片源清单、直播源列表与订阅导入说明
  api.json: 映匣订阅主入口，声明 11 个影视/动漫/听书片源、4 条可播直播源与 Spider JAR MD5 绑定
  build.mjs: 零依赖 Node.js 18+ ESM 打包器，将 `src/sites/*.js` 与 `src/pan/` 内联编译至 `sites/*.js` 并支持 `--check`
  src/: 模块化片源与多网盘适配器源码目录（2 个子目录：pan/、sites/）
  sites/: 10 个独立 JS 片源脚本（含 `build.mjs` 编译产物 `huajuan.js`、`wogg.js`）与共享基础库 `_common.js`
  jar/: 自托管 Spider JAR 文件 `fan.txt`，供热播APP 站点调用（玩偶哥哥已换 JS 版）
  tvfan/: 网盘凭据纯注释空模板 `Cloud-drive.txt`
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
