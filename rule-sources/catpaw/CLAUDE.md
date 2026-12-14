module: catpaw/
level: L2
parent: ../CLAUDE.md
members:
  README.md: CatPawOpen / ReelFlow2 服务端包导入地址（GitHub Raw / ghfast.top）与构建说明
  build.mjs: 零外部依赖 ESM 打包器，将 `src/` 与 `yingxia/sites/` 异步编译并内联为单文件 CommonJS 与 MD5
  index.js: 单文件零外部依赖 Node.js 18 CommonJS 服务端产物，导出 `start()`、`stop()` 与 `getConfig()`
  index.js.md5: `index.js` 的 32 位小写 MD5 校验摘要，客户端以此作为热更新入口
  index.config.js: 零凭据默认站点与网盘配置模块
  index.config.js.md5: `index.config.js` 的 32 位小写 MD5 校验摘要
  src/: 服务端、配置中枢、网盘解析（pan/）、异步运行时（runtime/）与专属站点（sites/）源码目录
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
