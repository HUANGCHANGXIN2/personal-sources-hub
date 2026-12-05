#!/usr/bin/env python3
"""Unified validator for Personal Sources Hub (AltStore App Source + TVBox JAR Config + Security Checks)."""
import base64
import hashlib
import json
import os
import re
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
failures = 0


def check(cond, msg):
    global failures
    if not cond:
        print(f"FAIL: {msg}", file=sys.stderr)
        failures += 1


def verify_altstore():
    print("--- Verifying App Source: app-sources/altstore/source.json ---")
    p = os.path.join(REPO_ROOT, "app-sources", "altstore", "source.json")
    check(os.path.isfile(p), "Missing app-sources/altstore/source.json")
    if not os.path.isfile(p):
        return
    with open(p, "r", encoding="utf-8") as f:
        data = json.load(f)

    for key in ("name", "identifier", "apps"):
        check(bool(data.get(key)), f"source.json missing required field: {key}")

    apps = data.get("apps", [])
    check(isinstance(apps, list) and len(apps) > 0, "source.json apps must be non-empty list")

    bundle_ids = set()
    for app in apps:
        bid = app.get("bundleIdentifier", "")
        check(bool(bid), f"App missing bundleIdentifier: {app.get('name')}")
        bundle_ids.add(bid)
        versions = app.get("versions", [])
        check(isinstance(versions, list) and len(versions) > 0, f"App {bid} has no versions")
        for v in versions:
            url = v.get("downloadURL", "")
            check(url.startswith("https://"), f"App {bid} v{v.get('version')} downloadURL must use HTTPS: {url}")
            check(isinstance(v.get("size"), int) and v["size"] > 0, f"App {bid} v{v.get('version')} invalid size")

    for featured in data.get("featuredApps", []):
        check(featured in bundle_ids, f"featuredApps entry not found in apps: {featured}")

    print(f"AltStore source OK: {len(apps)} apps verified.")


def _verify_tvbox_sites(base_dir, label, sites, allow_csp):
    check(isinstance(sites, list) and len(sites) > 0, f"{label} sites must be non-empty")
    for site in sites:
        api = str(site.get("api", ""))
        if not allow_csp:
            check(not api.startswith("csp_"), f"{label} must not contain JAR spider site: {site.get('key')} ({api})")
        if site.get("type") == 4:
            check(api.startswith("https://"), f"{label} T4 site {site.get('key')} api must use HTTPS: {api}")
        if api.startswith("./"):
            target = os.path.normpath(os.path.join(base_dir, api))
            check(os.path.isfile(target), f"{label} site {site.get('key')} api file missing: {api}")
        ext = site.get("ext")
        if isinstance(ext, dict):
            for k, v in ext.items():
                if isinstance(v, str) and v.startswith("./"):
                    target = os.path.normpath(os.path.join(base_dir, v))
                    check(os.path.isfile(target), f"{label} site {site.get('key')} ext.{k} file missing: {v}")


IDJ_ID_RE = re.compile(r"^[a-z0-9]+(\.[a-z0-9-]+){2,}$")
IDJ_DOMAIN_RE = re.compile(r"^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$")


def _verify_idj_plugins(base_dir, label, plugins):
    check(isinstance(plugins, list) and len(plugins) > 0, f"{label} plugins must be non-empty list")
    seen_ids = set()
    for entry in plugins:
        pid = str(entry.get("id", ""))
        mrel = str(entry.get("manifest", ""))
        check(bool(IDJ_ID_RE.match(pid)), f"{label} plugin invalid id: {pid}")
        check(pid not in seen_ids, f"{label} duplicate plugin id: {pid}")
        seen_ids.add(pid)
        check(
            mrel.startswith("./") or mrel.startswith("https://"),
            f"{label} plugin {pid} manifest must be relative ./ path or https:// URL: {mrel}",
        )
        if mrel.startswith("https://"):
            check(
                mrel.endswith(".json") or mrel.endswith(".idjplugin"),
                f"{label} plugin {pid} remote manifest must end with .json or .idjplugin: {mrel}",
            )
            continue
        mpath = os.path.normpath(os.path.join(base_dir, mrel))
        check(os.path.isfile(mpath), f"{label} plugin {pid} manifest missing: {mrel}")
        if not os.path.isfile(mpath):
            continue
        with open(mpath, "r", encoding="utf-8") as mf:
            manifest = json.load(mf)
        check(manifest.get("schema") == 1, f"{mrel}: schema must be 1")
        check(manifest.get("id") == pid, f"{mrel}: id mismatch ({manifest.get('id')} != {pid})")
        name = str(manifest.get("name", "")).strip()
        check(bool(name) and len(name) <= 40, f"{mrel}: invalid name")
        check(bool(manifest.get("author", {}).get("name", "").strip()), f"{mrel}: missing author.name")
        entry_file = str(manifest.get("entry", ""))
        check(
            entry_file.endswith(".js") and "/" not in entry_file and "\\" not in entry_file,
            f"{mrel}: invalid entry filename: {entry_file}",
        )
        epath = os.path.join(os.path.dirname(mpath), entry_file)
        check(os.path.isfile(epath), f"{mrel}: entry script missing: {entry_file}")
        perms = manifest.get("permissions", {})
        http_domains = perms.get("http", [])
        check(isinstance(http_domains, list) and len(http_domains) > 0, f"{mrel}: permissions.http must be non-empty")
        for d in list(http_domains) + list(perms.get("media") or []):
            check(bool(IDJ_DOMAIN_RE.match(str(d).lower())), f"{mrel}: invalid domain rule: {d}")
        caps = manifest.get("capabilities", [])
        for req_cap in ("detail", "play"):
            check(req_cap in caps, f"{mrel}: missing required capability {req_cap}")
        if os.path.isfile(epath):
            with open(epath, "rb") as ef:
                raw_bytes = ef.read()
            actual_hash = "sha256-" + base64.b64encode(hashlib.sha256(raw_bytes).digest()).decode("ascii")
            expected_hash = (manifest.get("integrity") or {}).get("files", {}).get(entry_file)
            check(
                expected_hash == actual_hash,
                f"{mrel}: integrity mismatch for {entry_file} (expected {expected_hash}, got {actual_hash})",
            )
            src = raw_bytes.decode("utf-8")
            check(
                src.count("export default") == 1,
                f"{epath}: must contain exactly one 'export default' for iDuanJu desktop wrapper",
            )


def verify_tvbox():
    print("--- Verifying Rule Source: rule-sources/tvbox (Universal TVBox + iDuanJu idj1) ---")
    base_dir = os.path.join(REPO_ROOT, "rule-sources", "tvbox")

    jar_cfg_path = os.path.join(base_dir, "tvbox-jar.json")
    check(os.path.isfile(jar_cfg_path), "Missing rule-sources/tvbox/tvbox-jar.json")
    plugin_count = 0
    if os.path.isfile(jar_cfg_path):
        with open(jar_cfg_path, "r", encoding="utf-8") as f:
            jar_cfg = json.load(f)
        spider = jar_cfg.get("spider", "")
        check(";md5;" in spider, "tvbox-jar.json spider must include ;md5;<hash>")
        if ";md5;" in spider:
            rel_jar, expected_md5 = spider.split(";md5;", 1)
            jar_path = os.path.normpath(os.path.join(base_dir, rel_jar))
            check(os.path.isfile(jar_path), f"Spider JAR not found: {rel_jar}")
            if os.path.isfile(jar_path):
                with open(jar_path, "rb") as jf:
                    actual_md5 = hashlib.md5(jf.read()).hexdigest()
                check(
                    actual_md5 == expected_md5.lower(),
                    f"Spider JAR MD5 mismatch: expected {expected_md5}, got {actual_md5}",
                )
        _verify_tvbox_sites(base_dir, "tvbox-jar.json", jar_cfg.get("sites", []), allow_csp=True)
        plugins = jar_cfg.get("plugins", [])
        _verify_idj_plugins(base_dir, "tvbox-jar.json", plugins)
        plugin_count = len(plugins)

    cd_path = os.path.join(base_dir, "tvfan", "Cloud-drive.txt")
    check(os.path.isfile(cd_path), "Missing tvfan/Cloud-drive.txt template")
    if os.path.isfile(cd_path):
        with open(cd_path, "r", encoding="utf-8") as f:
            non_comment = [
                line.strip()
                for line in f
                if line.strip() and not line.strip().startswith("#")
            ]
        check(
            len(non_comment) == 0,
            f"SECURITY: tvfan/Cloud-drive.txt must remain a comment-only template (found {len(non_comment)} active lines)",
        )

    rules_dir = os.path.join(base_dir, "rules")
    js_files = [fn for fn in os.listdir(rules_dir) if fn.endswith(".js")] if os.path.isdir(rules_dir) else []
    print(f"TVBox config OK: tvbox-jar.json (JS + JAR MD5 verified + {plugin_count} idj1 plugins verified), {len(js_files)} JS scripts.")


def verify_secret_hygiene():
    print("--- Verifying Security & Secret Hygiene ---")
    secret_patterns = [
        (re.compile(r"ghp_[A-Za-z0-9]{36}"), "GitHub Personal Access Token"),
        (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "GitHub Fine-Grained PAT"),
        (re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"), "Private Key"),
    ]
    scan_targets = [
        os.path.join(REPO_ROOT, "app-sources", "altstore", "source.json"),
        os.path.join(REPO_ROOT, "rule-sources", "tvbox", "tvbox-jar.json"),
        os.path.join(REPO_ROOT, "rule-sources", "tvbox", "tvfan", "Cloud-drive.txt"),
    ]
    idj_root = os.path.join(REPO_ROOT, "rule-sources", "tvbox", "idj-plugins")
    if os.path.isdir(idj_root):
        for root, _, files in os.walk(idj_root):
            for fn in files:
                scan_targets.append(os.path.join(root, fn))
    for path in scan_targets:
        if not os.path.isfile(path):
            continue
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
        for pat, label in secret_patterns:
            check(not pat.search(content), f"SECURITY: Possible {label} detected in {os.path.relpath(path, REPO_ROOT)}")
    print("Secret hygiene scan OK.")


def main():
    verify_altstore()
    verify_tvbox()
    verify_secret_hygiene()

    if failures > 0:
        print(f"\nVALIDATION FAILED with {failures} error(s).", file=sys.stderr)
        sys.exit(1)
    print("\nALL REPOSITORY CHECKS PASSED.")


if __name__ == "__main__":
    main()
