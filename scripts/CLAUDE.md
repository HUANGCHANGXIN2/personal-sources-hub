module: scripts/
level: L2
parent: ../CLAUDE.md
members:
  validate_all.py: 全仓统一校验器，核对 AltStore 源、upstreams 映射、三端规则源、MD5/SHA256、GEB 同构与密钥卫生，支持 `--online` 探活与 `--inspect-ipa` 远程 Range 解析
  check_altstore_updates.py: AltStore 上游版本巡检与写入工具，并发拉取 GitHub Releases Atom 与官方 Feed，支持 `--markdown` / `--json` / `--apply`（含 `--dry-run`）并通过 Range 解析同步 `source.json` 与 `app-sources/README.md`
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
