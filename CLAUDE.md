project: Personal Sources Hub - 个人 AltStore 软件源与多客户端影视规则源聚合仓库
stack: AltStore JSON + TVBox JS/JAR + iDuanJu idj1 (QuickJS) + Node.js 18 CommonJS + Python 3.10+
directory:
  app-sources/: AltStore / SideStore 软件源索引（1 个子目录：altstore/）
  rule-sources/: 按客户端隔离的规则源集合（3 个子目录：yingxia/、iduanju/、catpaw/）
  scripts/: 仓库离线校验、在线探活与远程 IPA 元数据检查脚本
config:
  .github/workflows/validate.yml: GitHub Actions 离线门禁（PR/Push）与每日定时在线探活/上游巡检工作流
  README.md: 全仓导入地址总表与目录导航
  SECURITY.md: 使用边界、凭据红线与发布前安全清单
  .gitignore: 忽略本地私有覆盖文件与运行时产物
