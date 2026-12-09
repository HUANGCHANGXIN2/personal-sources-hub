#!/usr/bin/env python3
"""Unified validator for Personal Sources Hub (AltStore + Yingxia + iDuanJu idj1 + CatPawOpen + Security Checks)."""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
failures = 0

IDJ_ID_RE = re.compile(r"^[a-z0-9]+(\.[a-z0-9-]+){2,}$")
IDJ_DOMAIN_RE = re.compile(r"^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$")
IDJ_FORBIDDEN_RE = re.compile(r"\b(?:eval|Function|require|fetch|XMLHttpRequest|WebSocket)\s*\(|^\s*import\s+", re.M)
MD5_HEX_RE = re.compile(r"^[0-9a-f]{32}$")
JSDELIVR_MD5_RE = re.compile(r"(?:https?://)?cdn\.jsdelivr\.net/[^\s`'\")>]*\.md5\b", re.I)
NODE18_SAFE_BUILTINS = {
    "assert", "async_hooks", "buffer", "crypto", "dgram", "dns", "events", "fs",
    "http", "http2", "https", "net", "os", "path", "perf_hooks", "punycode",
    "querystring", "readline", "stream", "string_decoder", "timers", "tls",
    "tty", "url", "util", "zlib",
}
REQUIRE_LITERAL_RE = re.compile(r"(?<![.\w$])require\s*\(\s*(['\"])([^'\"]+)\1\s*\)")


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

    sites_dir = os.path.join(base_dir, "sites")
    if os.path.isdir(sites_dir):
        for fn in sorted(os.listdir(sites_dir)):
            if not fn.endswith(".js") or fn.startswith("_"):
                continue
            full = os.path.normcase(os.path.normpath(os.path.join(sites_dir, fn)))
            check(full in referenced_js, f"Orphaned unused script in sites/: {fn}")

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

    lives = cfg.get("lives", [])
    for live in lives:
        url = str(live.get("url", ""))
        check(url.startswith(("http://", "https://")), f"Live source invalid URL: {live.get('name')} -> {url}")

    print(
        f"Yingxia config OK: {len(sites)} sites ({len(referenced_js)} JS + {len(sites) - len(referenced_js)} JAR), "
        f"{len(lives)} lives, JAR MD5 verified."
    )


def verify_iduanju():
    print("--- Verifying Rule Source: rule-sources/iduanju/subscription.json (iDuanJu idj1) ---")
    base_dir = os.path.join(REPO_ROOT, "rule-sources", "iduanju")
    sub_path = os.path.join(base_dir, "subscription.json")
    check(os.path.isfile(sub_path), "Missing rule-sources/iduanju/subscription.json")
    if not os.path.isfile(sub_path):
        return

    with open(sub_path, "r", encoding="utf-8") as f:
        sub = json.load(f)

    plugins = sub.get("plugins", [])
    check(isinstance(plugins, list) and len(plugins) > 0, "iduanju subscription.json plugins must be non-empty")

    seen_ids = set()
    local_count = 0
    remote_count = 0
    referenced_dirs = set()
    for entry in plugins:
        pid = str(entry.get("id", "")).strip()
        mrel = str(entry.get("manifest", "")).strip()
        check(bool(IDJ_ID_RE.match(pid)), f"iduanju plugin invalid id: {pid}")
        check(pid not in seen_ids, f"iduanju duplicate plugin id: {pid}")
        seen_ids.add(pid)
        check(isinstance(entry.get("adult"), bool), f"iduanju plugin {pid} must declare boolean adult")
        check(
            mrel.startswith("./") or mrel.startswith("https://"),
            f"iduanju plugin {pid} manifest must be ./ relative or https:// URL: {mrel}",
        )
        if mrel.startswith("https://"):
            check(
                mrel.endswith((".json", ".idjplugin")),
                f"iduanju remote plugin {pid} manifest must end with .json or .idjplugin: {mrel}",
            )
            remote_count += 1
            continue

        local_count += 1
        mpath = os.path.normpath(os.path.join(base_dir, mrel))
        check(os.path.isfile(mpath), f"iduanju plugin {pid} manifest missing: {mrel}")
        if not os.path.isfile(mpath):
            continue
        referenced_dirs.add(os.path.normcase(os.path.dirname(mpath)))

        with open(mpath, "r", encoding="utf-8") as mf:
            manifest = json.load(mf)
        check(manifest.get("schema") == 1, f"{mrel}: schema must be 1")
        check(manifest.get("id") == pid, f"{mrel}: id mismatch ({manifest.get('id')} != {pid})")
        check(isinstance(manifest.get("adult"), bool), f"{mrel}: adult must be boolean")
        check(bool(str(manifest.get("minAppVersion", "")).strip()), f"{mrel}: missing minAppVersion")
        check(bool((manifest.get("author") or {}).get("name", "").strip()), f"{mrel}: missing author.name")

        entry_file = str(manifest.get("entry", ""))
        check(
            entry_file.endswith(".js") and "/" not in entry_file and "\\" not in entry_file,
            f"{mrel}: invalid entry filename: {entry_file}",
        )
        epath = os.path.join(os.path.dirname(mpath), entry_file)
        check(os.path.isfile(epath), f"{mrel}: entry script missing: {entry_file}")

        perms = manifest.get("permissions") or {}
        http_domains = perms.get("http") or []
        check(isinstance(http_domains, list) and len(http_domains) > 0, f"{mrel}: permissions.http must be non-empty")
        for d in list(http_domains) + list(perms.get("media") or []):
            check(bool(IDJ_DOMAIN_RE.match(str(d).lower())), f"{mrel}: invalid domain rule: {d}")

        caps = manifest.get("capabilities") or []
        if manifest.get("type") in ("video", "shortdrama"):
            for req_cap in ("detail", "play"):
                check(req_cap in caps, f"{mrel}: missing required capability {req_cap}")

        if os.path.isfile(epath):
            with open(epath, "rb") as ef:
                raw_bytes = ef.read()
            actual_hash = "sha256-" + base64.b64encode(hashlib.sha256(raw_bytes).digest()).decode("ascii")
            expected_hash = ((manifest.get("integrity") or {}).get("files") or {}).get(entry_file)
            check(
                expected_hash == actual_hash,
                f"{mrel}: integrity mismatch for {entry_file} (expected {expected_hash}, got {actual_hash})",
            )
            src = raw_bytes.decode("utf-8")
            check(src.count("export default") == 1, f"{epath}: must contain exactly one 'export default'")
            check(not IDJ_FORBIDDEN_RE.search(src), f"{epath}: contains forbidden idj1 API (import/require/fetch/eval)")

    plugins_dir = os.path.join(base_dir, "plugins")
    if os.path.isdir(plugins_dir):
        for name in sorted(os.listdir(plugins_dir)):
            full = os.path.normcase(os.path.normpath(os.path.join(plugins_dir, name)))
            if os.path.isdir(full):
                check(full in referenced_dirs, f"Orphaned unused iduanju plugin directory: plugins/{name}")

    print(f"iDuanJu config OK: {len(plugins)} plugins ({local_count} local idj1 sha256-verified + {remote_count} official remote).")


def verify_catpaw():
    print("--- Verifying Rule Source: rule-sources/catpaw/ (CatPawOpen / ReelFlow2) ---")
    base_dir = os.path.join(REPO_ROOT, "rule-sources", "catpaw")
    check(os.path.isdir(base_dir), "Missing rule-sources/catpaw/ directory")
    if not os.path.isdir(base_dir):
        return

    check(
        not os.path.exists(os.path.join(base_dir, "node_modules")),
        "rule-sources/catpaw/node_modules must NEVER be committed",
    )
    check(
        not os.path.exists(os.path.join(base_dir, "catvod.json")),
        "SECURITY: rule-sources/catpaw/catvod.json (runtime user credentials) must NEVER be committed",
    )

    required = ["index.js", "index.js.md5", "index.config.js", "index.config.js.md5", "build.mjs", "README.md"]
    for fn in required:
        check(os.path.isfile(os.path.join(base_dir, fn)), f"Missing rule-sources/catpaw/{fn}")

    for target_name in ("index.js", "index.config.js"):
        target_path = os.path.join(base_dir, target_name)
        md5_path = os.path.join(base_dir, f"{target_name}.md5")
        if os.path.isfile(target_path) and os.path.isfile(md5_path):
            with open(target_path, "rb") as tf:
                actual_md5 = hashlib.md5(tf.read()).hexdigest()
            with open(md5_path, "r", encoding="utf-8") as mf:
                expected_md5 = mf.read().strip().lower()
            check(bool(MD5_HEX_RE.match(expected_md5)), f"catpaw/{target_name}.md5 invalid hex digest: {expected_md5}")
            check(
                actual_md5 == expected_md5,
                f"catpaw/{target_name} MD5 mismatch: expected {expected_md5}, got {actual_md5}",
            )

    index_path = os.path.join(base_dir, "index.js")
    if os.path.isfile(index_path):
        with open(index_path, "r", encoding="utf-8") as f:
            bundle_src = f.read()

        check(len(bundle_src) > 1000, "catpaw/index.js appears unexpectedly small")
        check(
            "child_process" not in bundle_src,
            "catpaw/index.js must not reference child_process (incompatible with iOS nodejs-mobile)",
        )
        check(
            "WebAssembly" not in bundle_src,
            "catpaw/index.js must not reference WebAssembly (incompatible with iOS --jitless)",
        )

        # Verify every require('...') literal targets a safe Node.js 18 built-in only
        bad_requires = []
        for m in REQUIRE_LITERAL_RE.finditer(bundle_src):
            spec = m.group(2)
            norm = spec[5:] if spec.startswith("node:") else spec
            if norm not in NODE18_SAFE_BUILTINS:
                bad_requires.append(spec)
        check(
            len(bad_requires) == 0,
            f"catpaw/index.js contains non-builtin or forbidden require(): {sorted(set(bad_requires))}",
        )

        # Verify start() and stop() CommonJS exports
        node_bin = shutil.which("node")
        if node_bin:
            probe = (
                "const m = require(process.argv[1]);"
                "const c = require(process.argv[2]);"
                "const cfg = m.getConfig ? m.getConfig() : null;"
                "console.log(JSON.stringify({"
                "hasStart: typeof m.start === 'function',"
                "hasStop: typeof m.stop === 'function',"
                "configObj: Boolean(c && typeof c === 'object'),"
                "quarkEmpty: !((c && c.quark && c.quark.cookie) || ''),"
                "ucEmpty: !((c && c.uc && (c.uc.cookie || c.uc.token)) || ''),"
                "siteKeys: cfg && cfg.video && Array.isArray(cfg.video.sites) ? cfg.video.sites.map(s => s.key) : []"
                "}));"
            )
            config_path = os.path.join(base_dir, "index.config.js")
            proc = subprocess.run(
                [node_bin, "-e", probe, index_path, config_path],
                capture_output=True,
                text=True,
                timeout=15,
            )
            check(proc.returncode == 0, f"catpaw/index.js failed to load in Node: {proc.stderr.strip()}")
            if proc.returncode == 0:
                info = json.loads(proc.stdout.strip() or "{}")
                check(info.get("hasStart") is True, "catpaw/index.js must export start() function")
                check(info.get("hasStop") is True, "catpaw/index.js must export stop() function")
                check(info.get("configObj") is True, "catpaw/index.config.js must export a config object")
                check(info.get("quarkEmpty") is True, "SECURITY: catpaw/index.config.js must not contain Quark cookie")
                check(info.get("ucEmpty") is True, "SECURITY: catpaw/index.config.js must not contain UC cookie/token")
                site_keys = info.get("siteKeys") or []
                expected_keys = {
                    "wogg", "bttwoo", "hdmoli", "hongniu", "nuomi",
                    "rebo", "hongguo", "xfdmnext", "girigirilove",
                    "7sefun", "shiyin", "baseset",
                }
                missing_keys = sorted(expected_keys - set(site_keys))
                check(len(missing_keys) == 0, f"catpaw/index.js missing expected sites: {missing_keys}")
                print(
                    f"CatPawOpen config OK: {len(site_keys)} sites ({', '.join(site_keys)}), "
                    "start()/stop() verified, MD5s verified."
                )
        else:
            check("start" in bundle_src and "stop" in bundle_src, "catpaw/index.js missing start/stop exports")
            print("CatPawOpen config OK: MD5s and static bundle hygiene verified (node not installed).")


def verify_secret_hygiene():
    print("--- Verifying Security & Secret Hygiene ---")
    secret_patterns = [
        (re.compile(r"ghp_[A-Za-z0-9]{36}"), "GitHub Personal Access Token"),
        (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "GitHub Fine-Grained PAT"),
        (re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"), "Private Key"),
        (re.compile(r"__puus=[A-Za-z0-9%+/=._-]{16,}"), "Quark/UC Personal Session Cookie (__puus)"),
        (re.compile(r"__pus=[A-Za-z0-9%+/=._-]{16,}"), "Quark/UC Personal Session Cookie (__pus)"),
    ]
    scan_dirs = [
        os.path.join(REPO_ROOT, "app-sources"),
        os.path.join(REPO_ROOT, "rule-sources", "yingxia"),
        os.path.join(REPO_ROOT, "rule-sources", "iduanju"),
        os.path.join(REPO_ROOT, "rule-sources", "catpaw"),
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


def verify_markdown_links():
    print("--- Verifying Markdown Subscription Links ---")
    checked = 0
    for root, dirs, files in os.walk(REPO_ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules")]
        for fn in sorted(files):
            if not fn.lower().endswith(".md"):
                continue
            path = os.path.join(root, fn)
            checked += 1
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
            matches = JSDELIVR_MD5_RE.findall(content)
            check(
                len(matches) == 0,
                f"DOC: {os.path.relpath(path, REPO_ROOT)} must not reference cdn.jsdelivr.net with .md5 "
                f"(jsDelivr returns HTTP 403 for .md5): {matches}",
            )
    print(f"Markdown link hygiene OK: {checked} markdown files checked (zero cdn.jsdelivr.net .md5 URLs).")


def main():
    verify_altstore()
    verify_yingxia()
    verify_iduanju()
    verify_catpaw()
    verify_markdown_links()
    verify_secret_hygiene()

    if failures > 0:
        print(f"\nVALIDATION FAILED with {failures} error(s).", file=sys.stderr)
        sys.exit(1)
    print("\nALL REPOSITORY CHECKS PASSED.")


if __name__ == "__main__":
    main()
