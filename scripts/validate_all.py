#!/usr/bin/env python3
"""Unified validator for Personal Sources Hub (AltStore App Source + Yingxia Rule Source + Security Checks)."""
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


def verify_yingxia():
    print("--- Verifying Rule Source: rule-sources/yingxia/api.json (Yingxia Dedicated) ---")
    base_dir = os.path.join(REPO_ROOT, "rule-sources", "yingxia")
    cfg_path = os.path.join(base_dir, "api.json")
    check(os.path.isfile(cfg_path), "Missing rule-sources/yingxia/api.json")
    if not os.path.isfile(cfg_path):
        return

    with open(cfg_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    # Verify top-level spider JAR + MD5
    spider = str(cfg.get("spider", "")).strip()
    check(";md5;" in spider, "api.json spider must include ;md5;<hash>")
    if ";md5;" in spider:
        jar_ref, expected_md5 = spider.split(";md5;", 1)
        if jar_ref.startswith("./"):
            jar_path = os.path.normpath(os.path.join(base_dir, jar_ref))
            check(os.path.isfile(jar_path), f"Spider JAR not found: {jar_ref}")
            if os.path.isfile(jar_path):
                with open(jar_path, "rb") as jf:
                    actual_md5 = hashlib.md5(jf.read()).hexdigest()
                check(
                    actual_md5 == expected_md5.lower(),
                    f"Spider JAR MD5 mismatch: expected {expected_md5}, got {actual_md5}",
                )

    # Verify sites
    sites = cfg.get("sites", [])
    check(isinstance(sites, list) and len(sites) > 0, "api.json sites must be non-empty")
    seen_keys = set()
    referenced_js = set()
    for site in sites:
        key = str(site.get("key", "")).strip()
        name = str(site.get("name", "")).strip()
        api = str(site.get("api", "")).strip()
        check(bool(key), f"Site missing key: {name}")
        check(key not in seen_keys, f"Duplicate site key: {key}")
        seen_keys.add(key)
        check("｜" in name, f"Site {key} name should follow '片源名｜分类' convention: {name}")
        check(bool(api), f"Site {key} missing api")
        if api.startswith("./"):
            target = os.path.normpath(os.path.join(base_dir, api))
            check(os.path.isfile(target), f"Site {key} api file missing: {api}")
            referenced_js.add(os.path.normcase(target))
        ext = site.get("ext")
        if isinstance(ext, dict):
            for k, v in ext.items():
                if isinstance(v, str) and (v.startswith("./") or v.startswith("tvfan/")):
                    target = os.path.normpath(os.path.join(base_dir, v))
                    check(os.path.isfile(target), f"Site {key} ext.{k} file missing: {v}")

    # Check for orphaned unused JS files in sites/ (shared modules start with '_')
    sites_dir = os.path.join(base_dir, "sites")
    if os.path.isdir(sites_dir):
        for fn in sorted(os.listdir(sites_dir)):
            if not fn.endswith(".js") or fn.startswith("_"):
                continue
            full = os.path.normcase(os.path.normpath(os.path.join(sites_dir, fn)))
            check(full in referenced_js, f"Orphaned unused script in sites/: {fn}")

    # Verify Cloud-drive.txt stays comment-only template
    cd_path = os.path.join(base_dir, "tvfan", "Cloud-drive.txt")
    check(os.path.isfile(cd_path), "Missing rule-sources/yingxia/tvfan/Cloud-drive.txt template")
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

    # Verify lives
    lives = cfg.get("lives", [])
    for live in lives:
        url = str(live.get("url", ""))
        check(url.startswith(("http://", "https://")), f"Live source invalid URL: {live.get('name')} -> {url}")

    print(
        f"Yingxia config OK: {len(sites)} sites ({len(referenced_js)} JS + {len(sites) - len(referenced_js)} JAR), "
        f"{len(lives)} lives, JAR MD5 verified."
    )


def verify_secret_hygiene():
    print("--- Verifying Security & Secret Hygiene ---")
    secret_patterns = [
        (re.compile(r"ghp_[A-Za-z0-9]{36}"), "GitHub Personal Access Token"),
        (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "GitHub Fine-Grained PAT"),
        (re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"), "Private Key"),
    ]
    scan_dirs = [
        os.path.join(REPO_ROOT, "app-sources"),
        os.path.join(REPO_ROOT, "rule-sources", "yingxia"),
    ]
    for root_dir in scan_dirs:
        if not os.path.isdir(root_dir):
            continue
        for root, _, files in os.walk(root_dir):
            for fn in files:
                if fn.endswith((".jar", ".txt")) and os.path.basename(root) == "jar":
                    continue
                path = os.path.join(root, fn)
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                for pat, label in secret_patterns:
                    check(
                        not pat.search(content),
                        f"SECURITY: Possible {label} detected in {os.path.relpath(path, REPO_ROOT)}",
                    )
    print("Secret hygiene scan OK.")


def main():
    verify_altstore()
    verify_yingxia()
    verify_secret_hygiene()

    if failures > 0:
        print(f"\nVALIDATION FAILED with {failures} error(s).", file=sys.stderr)
        sys.exit(1)
    print("\nALL REPOSITORY CHECKS PASSED.")


if __name__ == "__main__":
    main()
