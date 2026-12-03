#!/usr/bin/env python3
"""Unified validator for Personal Sources Hub (App Sources + Rule Sources + Security Checks)."""
import hashlib
import json
import os
import re
import subprocess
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


def verify_tvbox_yingxia():
    print("--- Verifying Rule Source: rule-sources/tvbox-yingxia ---")
    base_dir = os.path.join(REPO_ROOT, "rule-sources", "tvbox-yingxia")
    cfg_path = os.path.join(base_dir, "yingxia.json")
    check(os.path.isfile(cfg_path), "Missing rule-sources/tvbox-yingxia/yingxia.json")
    if not os.path.isfile(cfg_path):
        return

    with open(cfg_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    # Verify spider JAR + MD5
    spider = cfg.get("spider", "")
    check(";md5;" in spider, "yingxia.json spider must include ;md5;<hash>")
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

    # Verify sites relative paths
    sites = cfg.get("sites", [])
    check(isinstance(sites, list) and len(sites) > 0, "yingxia.json sites must be non-empty")
    for site in sites:
        api = site.get("api", "")
        if api.startswith("./"):
            target = os.path.normpath(os.path.join(base_dir, api))
            check(os.path.isfile(target), f"Site {site.get('key')} api file missing: {api}")
        ext = site.get("ext")
        if isinstance(ext, dict):
            for k, v in ext.items():
                if isinstance(v, str) and v.startswith("./"):
                    target = os.path.normpath(os.path.join(base_dir, v))
                    check(os.path.isfile(target), f"Site {site.get('key')} ext.{k} file missing: {v}")

    # Security check: Cloud-drive.txt must NOT contain real credentials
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
    print(f"TVBox/Yingxia OK: {len(sites)} active sites, {len(js_files)} JS rule scripts, JAR MD5 verified.")


def verify_secret_hygiene():
    print("--- Verifying Security & Secret Hygiene ---")
    secret_patterns = [
        (re.compile(r"ghp_[A-Za-z0-9]{36}"), "GitHub Personal Access Token"),
        (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "GitHub Fine-Grained PAT"),
        (re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"), "Private Key"),
    ]
    scan_targets = [
        os.path.join(REPO_ROOT, "app-sources", "altstore", "source.json"),
        os.path.join(REPO_ROOT, "rule-sources", "tvbox-yingxia", "yingxia.json"),
        os.path.join(REPO_ROOT, "rule-sources", "tvbox-yingxia", "tvfan", "Cloud-drive.txt"),
        os.path.join(REPO_ROOT, "rule-sources", "idj-venera", "subscription.json"),
        os.path.join(REPO_ROOT, "rule-sources", "idj-legado", "index.json"),
    ]
    for path in scan_targets:
        if not os.path.isfile(path):
            continue
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
        for pat, label in secret_patterns:
            check(not pat.search(content), f"SECURITY: Possible {label} detected in {os.path.relpath(path, REPO_ROOT)}")
    print("Secret hygiene scan OK.")


def run_idj_validator():
    print("--- Running Node.js iDuanJu Validator (scripts/validate_idj.mjs) ---")
    script = os.path.join(REPO_ROOT, "scripts", "validate_idj.mjs")
    res = subprocess.run(["node", script], cwd=REPO_ROOT)
    check(res.returncode == 0, "scripts/validate_idj.mjs failed")


def main():
    verify_altstore()
    verify_tvbox_yingxia()
    verify_secret_hygiene()
    run_idj_validator()

    if failures > 0:
        print(f"\nVALIDATION FAILED with {failures} error(s).", file=sys.stderr)
        sys.exit(1)
    print("\nALL REPOSITORY CHECKS PASSED.")


if __name__ == "__main__":
    main()
