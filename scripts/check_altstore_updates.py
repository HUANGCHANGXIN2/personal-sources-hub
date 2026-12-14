#!/usr/bin/env python3
"""
[INPUT]: 读取 app-sources/altstore/source.json 与 upstreams.json；复用 scripts/validate_all.py 的 HTTP Range IPA 解析能力
[OUTPUT]: 并发巡检全部收录应用的上游最新版本，输出文本/Markdown/JSON 差异报告，支持 --apply 自动写入 source.json 与 app-sources/README.md
[POS]: scripts/ 上游版本巡检与写入工具，与 validate_all.py 共享远程 IPA 解析逻辑
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from validate_all import HTTP_UA, REPO_ROOT, _inspect_remote_ipa_plist

ATOM_NS = {"a": "http://www.w3.org/2005/Atom"}


def _fetch_text(url, timeout=20):
    req = urllib.request.Request(url, headers=HTTP_UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "replace")


def _parse_ver_tuple(ver):
    parts = re.findall(r"\d+", str(ver or ""))
    return tuple(int(p) for p in parts) if parts else (0,)


def _extract_github_release_summary(repo, tag):
    try:
        page = _fetch_text(f"https://github.com/{repo}/releases/tag/{urllib.parse.quote(tag, safe='')}")
        m = re.search(r'<div[^>]*class="[^"]*markdown-body[^"]*"[^>]*>(.*?)</div>', page, re.S)
        if not m:
            return ""
        text = re.sub(r"<[^>]+>", " ", m.group(1))
        text = html.unescape(re.sub(r"\s+", " ", text)).strip()
        return text[:180].rstrip(" ,;，；") + ("…" if len(text) > 180 else "")
    except Exception:
        return ""


def _extract_feed_zh_summary(desc):
    if not desc:
        return ""
    # Take the first block (before blank line) which holds Chinese bullets in Yingxia feed
    first_block = desc.strip().split("\n\n", 1)[0]
    items = [re.sub(r"^[•\-\*]\s*", "", line.strip()) for line in first_block.splitlines() if line.strip()]
    return "、".join(items)[:180]


def _check_github_upstream(cfg):
    repo = cfg["repo"]
    asset_re = re.compile(cfg.get("assetPattern", r"\.ipa$"), re.I)
    exclude_pat = cfg.get("excludePattern")
    exclude_re = re.compile(exclude_pat, re.I) if exclude_pat else None

    xml_text = _fetch_text(f"https://github.com/{repo}/releases.atom")
    root = ET.fromstring(xml_text)
    entries = root.findall("a:entry", ATOM_NS)

    for entry in entries[:8]:
        link_el = entry.find("a:link", ATOM_NS)
        href = link_el.attrib.get("href", "") if link_el is not None else ""
        raw_tag = href.rstrip("/").split("/")[-1]
        if not raw_tag:
            continue
        updated = (entry.findtext("a:updated", "", ATOM_NS) or "")[:10]
        assets_html = _fetch_text(f"https://github.com/{repo}/releases/expanded_assets/{raw_tag}")
        links = re.findall(r'href="(/[^"]+/releases/download/[^"]+)"', assets_html)
        for rel_path in links:
            filename = rel_path.rsplit("/", 1)[-1]
            if not asset_re.search(filename):
                continue
            if exclude_re and exclude_re.search(filename):
                continue
            return {
                "tag": urllib.parse.unquote(raw_tag),
                "rawTag": raw_tag,
                "repo": repo,
                "date": updated,
                "downloadURL": f"https://github.com{rel_path}",
            }
    return None


def _check_altstore_feed(cfg, bundle_id):
    raw = _fetch_text(cfg["url"])
    feed = json.loads(raw)
    for app in feed.get("apps", []):
        if app.get("bundleIdentifier") == bundle_id and app.get("versions"):
            v0 = app["versions"][0]
            return {
                "tag": str(v0.get("version", "")),
                "date": str(v0.get("date", ""))[:10],
                "downloadURL": str(v0.get("downloadURL", "")),
                "version": str(v0.get("version", "")),
                "buildVersion": str(v0.get("buildVersion", "")),
                "size": v0.get("size"),
                "minOSVersion": str(v0.get("minOSVersion", "")),
                "localizedDescription": str(v0.get("localizedDescription", "")),
            }
    return None


def inspect_app_update(app, upstream_cfg, inspect_draft=True):
    bid = app["bundleIdentifier"]
    name = app["name"]
    cur = app["versions"][0]
    cur_url = cur["downloadURL"]
    result = {
        "name": name,
        "bundleIdentifier": bid,
        "currentVersion": cur["version"],
        "currentBuild": cur["buildVersion"],
        "currentURL": cur_url,
        "status": "UP_TO_DATE",
        "upstreamTag": None,
        "upstreamDate": None,
        "upstreamURL": None,
        "warnings": [],
        "draft": None,
        "addedPrivacy": {},
    }

    if len(app["versions"]) >= 2:
        prev = app["versions"][1]
        if _parse_ver_tuple(cur["version"]) < _parse_ver_tuple(prev["version"]):
            result["warnings"].append(
                f"包内版本号倒挂: versions[0]={cur['version']} (b{cur['buildVersion']}) < versions[1]={prev['version']}"
            )

    try:
        utype = upstream_cfg["type"]
        if utype == "github_releases":
            up = _check_github_upstream(upstream_cfg)
        elif utype == "altstore_feed":
            up = _check_altstore_feed(upstream_cfg, bid)
        else:
            raise ValueError(f"Unsupported upstream type: {utype}")

        if not up:
            result["status"] = "NO_IPA_FOUND"
            return result

        result["upstreamTag"] = up["tag"]
        result["upstreamDate"] = up["date"]
        result["upstreamURL"] = up["downloadURL"]

        if urllib.parse.unquote(up["downloadURL"]) != urllib.parse.unquote(cur_url):
            result["status"] = "UPDATE_AVAILABLE"
            if inspect_draft:
                total, pl = _inspect_remote_ipa_plist(up["downloadURL"])
                new_ver = str(pl.get("CFBundleShortVersionString", up.get("version", "")))
                new_build = str(pl.get("CFBundleVersion", up.get("buildVersion", "")))
                min_os = str(pl.get("MinimumOSVersion", up.get("minOSVersion", "")))
                pl_bid = str(pl.get("CFBundleIdentifier", ""))
                if pl_bid and pl_bid != bid:
                    result["warnings"].append(f"IPA Bundle ID 变更: {bid} -> {pl_bid}")

                inverted = _parse_ver_tuple(new_ver) < _parse_ver_tuple(cur["version"])
                if inverted:
                    result["warnings"].append(f"上游新包 Info.plist 版本倒挂: {new_ver} < {cur['version']}")

                new_privacy = {
                    k: v for k, v in sorted(pl.items())
                    if k.startswith("NS") and k.endswith("UsageDescription")
                }
                cur_privacy = (app.get("appPermissions") or {}).get("privacy") or {}
                added_perms = {k: new_privacy[k] for k in sorted(set(new_privacy) - set(cur_privacy))}
                if added_perms:
                    result["addedPrivacy"] = added_perms
                    result["warnings"].append(f"IPA 新增系统权限: {', '.join(added_perms.keys())}")

                if utype == "altstore_feed":
                    summary = _extract_feed_zh_summary(up.get("localizedDescription", ""))
                else:
                    summary = _extract_github_release_summary(up["repo"], up["tag"])
                min_major = min_os.split(".")[0] if min_os else "?"
                prefix = (
                    f"{up['tag']}（上游打包误将包内版本号标为 {new_ver} build {new_build}）："
                    if inverted else f"{new_ver}："
                )
                body = f"{summary}。" if summary else "详见官方发布说明。"
                desc = f"{prefix}{body}包内版本为 {new_ver} build {new_build}，最低 iOS {min_major}。"

                result["draft"] = {
                    "version": new_ver,
                    "buildVersion": new_build,
                    "date": up["date"],
                    "localizedDescription": desc,
                    "downloadURL": up["downloadURL"],
                    "size": total,
                    "minOSVersion": min_os,
                }
    except Exception as ex:
        result["status"] = "ERROR"
        result["warnings"].append(str(ex))

    return result


def apply_updates(source_path, readme_path, source, results, dry_run=False):
    updates_by_bid = {
        r["bundleIdentifier"]: r
        for r in results
        if r["status"] == "UPDATE_AVAILABLE" and r.get("draft")
    }
    if not updates_by_bid:
        return []

    applied = []
    for app in source.get("apps", []):
        bid = app["bundleIdentifier"]
        if bid not in updates_by_bid:
            continue
        r = updates_by_bid[bid]
        draft = r["draft"]
        # Guard against duplicate (version, buildVersion)
        existing_keys = {(v.get("version"), v.get("buildVersion")) for v in app.get("versions", [])}
        if (draft["version"], draft["buildVersion"]) in existing_keys:
            continue
        app["versions"].insert(0, draft)
        if r.get("addedPrivacy"):
            privacy = app.setdefault("appPermissions", {}).setdefault("privacy", {})
            privacy.update(r["addedPrivacy"])
            app["appPermissions"]["privacy"] = dict(sorted(privacy.items()))
        applied.append((bid, r["name"], r["upstreamTag"], draft["version"], draft["buildVersion"]))

    if not applied or dry_run:
        return applied

    with open(source_path, "w", encoding="utf-8", newline="\n") as sf:
        json.dump(source, sf, ensure_ascii=False, indent=2)
        sf.write("\n")

    if readme_path and os.path.isfile(readme_path):
        with open(readme_path, "r", encoding="utf-8") as rf:
            readme_text = rf.read()
        for bid, _name, tag, ver, build in applied:
            clean_tag = re.sub(r"^v", "", str(tag or ver))
            if clean_tag != ver and _parse_ver_tuple(ver) < _parse_ver_tuple(clean_tag):
                ver_cell = f"`{clean_tag}`（包内 `{ver}` build {build}）"
            else:
                ver_cell = f"`{ver}` (build {build})"
            # Update the 4th table cell (最新版本) on the row matching `bid`
            row_re = re.compile(
                rf"^(\|\s*[^|]+\|\s*`{re.escape(bid)}`\s*\|\s*[^|]+\|\s*)([^|]+?)(\s*\|.*)$",
                re.M,
            )
            readme_text = row_re.sub(rf"\g<1>{ver_cell}\g<3>", readme_text, count=1)
        readme_text = re.sub(
            r"当前收录应用（\d+\s*款）",
            f"当前收录应用（{len(source.get('apps', []))} 款）",
            readme_text,
            count=1,
        )
        with open(readme_path, "w", encoding="utf-8", newline="\n") as rf:
            rf.write(readme_text)

    return applied


def render_markdown(results):
    lines = [
        "## AltStore Upstream Update Report",
        "",
        "| 应用 | 当前版本 | 上游最新 | 状态 | 备注 |",
        "|---|---|---|---|---|",
    ]
    for r in results:
        cur = f"`{r['currentVersion']}` (b{r['currentBuild']})"
        up = f"`{r['upstreamTag']}` ({r['upstreamDate']})" if r["upstreamTag"] else "-"
        note = "; ".join(r["warnings"]) if r["warnings"] else "-"
        lines.append(f"| {r['name']} | {cur} | {up} | **{r['status']}** | {note} |")

    drafts = [r for r in results if r.get("draft")]
    if drafts:
        lines.append("")
        lines.append("### 待合入版本草稿（已通过 HTTP Range 校验 Info.plist）")
        for r in drafts:
            lines.append(f"\n#### {r['name']} (`{r['bundleIdentifier']}`)")
            lines.append("```json")
            lines.append(json.dumps(r["draft"], ensure_ascii=False, indent=2))
            lines.append("```")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description="Check and optionally apply upstream updates for AltStore apps.")
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON output")
    parser.add_argument("--markdown", action="store_true", help="Print Markdown summary table")
    parser.add_argument("--no-inspect", action="store_true", help="Skip remote IPA Info.plist inspection on updates")
    parser.add_argument("--apply", action="store_true", help="Apply verified updates to source.json and app-sources/README.md")
    parser.add_argument("--dry-run", action="store_true", help="Preview --apply changes without writing files")
    parser.add_argument("--source", default=os.path.join(REPO_ROOT, "app-sources", "altstore", "source.json"))
    parser.add_argument("--readme", default=os.path.join(REPO_ROOT, "app-sources", "README.md"))
    parser.add_argument("--fail-on-updates", action="store_true", help="Exit 2 when updates are available")
    args = parser.parse_args()

    if args.apply and args.no_inspect:
        parser.error("--apply requires remote IPA Info.plist inspection (cannot combine with --no-inspect)")

    upstreams_path = os.path.join(REPO_ROOT, "app-sources", "altstore", "upstreams.json")
    with open(args.source, "r", encoding="utf-8") as sf:
        source = json.load(sf)
    with open(upstreams_path, "r", encoding="utf-8") as uf:
        upstreams = json.load(uf).get("upstreams", {})

    apps = source.get("apps", [])
    ordered = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {}
        for idx, app in enumerate(apps):
            bid = app["bundleIdentifier"]
            if bid not in upstreams:
                ordered[idx] = {
                    "name": app["name"],
                    "bundleIdentifier": bid,
                    "currentVersion": app["versions"][0]["version"],
                    "currentBuild": app["versions"][0]["buildVersion"],
                    "currentURL": app["versions"][0]["downloadURL"],
                    "status": "NO_UPSTREAM_CONFIG",
                    "upstreamTag": None,
                    "upstreamDate": None,
                    "upstreamURL": None,
                    "warnings": ["Missing entry in upstreams.json"],
                    "draft": None,
                    "addedPrivacy": {},
                }
                continue
            futs[pool.submit(inspect_app_update, app, upstreams[bid], not args.no_inspect)] = idx
        for fut in as_completed(futs):
            ordered[futs[fut]] = fut.result()

    results = [ordered[i] for i in range(len(apps))]

    applied = []
    if args.apply:
        applied = apply_updates(args.source, args.readme, source, results, dry_run=args.dry_run)

    if args.json:
        print(json.dumps({"results": results, "applied": applied, "dryRun": args.dry_run}, ensure_ascii=False, indent=2))
    elif args.markdown:
        print(render_markdown(results))
    else:
        for r in results:
            tag_info = f"{r['upstreamTag']} ({r['upstreamDate']})" if r["upstreamTag"] else "-"
            warn = f" | WARN: {'; '.join(r['warnings'])}" if r["warnings"] else ""
            print(
                f"[{r['status']:16s}] {r['name']} ({r['bundleIdentifier']}): "
                f"cur={r['currentVersion']} (b{r['currentBuild']}) | upstream={tag_info}{warn}"
            )
            if r.get("draft"):
                print("  Draft JSON:", json.dumps(r["draft"], ensure_ascii=False))
        if args.apply:
            mode = "DRY-RUN" if args.dry_run else "APPLIED"
            if applied:
                for bid, name, tag, ver, build in applied:
                    print(f"[{mode}] {name} ({bid}) -> {ver} (build {build}, tag {tag})")
            else:
                print(f"[{mode}] No updates to apply.")

    has_error = any(r["status"] in ("ERROR", "NO_UPSTREAM_CONFIG") for r in results)
    has_update = any(r["status"] == "UPDATE_AVAILABLE" for r in results)
    if has_error:
        sys.exit(1)
    if args.fail_on_updates and has_update and not (args.apply and not args.dry_run):
        sys.exit(2)


if __name__ == "__main__":
    main()
