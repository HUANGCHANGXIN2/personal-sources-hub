#!/usr/bin/env python3
"""
[INPUT]: 读取仓库内 app-sources/、rule-sources/、README.md 与各级 CLAUDE.md
[OUTPUT]: 校验 AltStore 源、规则源、GEB 分形文档同构性、链接规范与密钥卫生，支持 --online 与 --inspect-ipa 探活
[POS]: scripts/ 唯一入口校验器，承担全仓离线与在线硬门禁
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import os
import plistlib
import re
import shutil
import struct
import subprocess
import sys
import urllib.request
import zlib

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
failures = 0

IDJ_ID_RE = re.compile(r"^[a-z0-9]+(\.[a-z0-9-]+){2,}$")
IDJ_DOMAIN_RE = re.compile(r"^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$")
IDJ_FORBIDDEN_RE = re.compile(r"\b(?:eval|Function|require|fetch|XMLHttpRequest|WebSocket)\s*\(|^\s*import\s+", re.M)
MD5_HEX_RE = re.compile(r"^[0-9a-f]{32}$")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
JSDELIVR_MD5_RE = re.compile(r"(?:https?://)?cdn\.jsdelivr\.net/[^\s`'\")>]*\.md5\b", re.I)
GEB_PROTOCOL_MARKER = "[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md"
HTTP_UA = {"User-Agent": "PersonalSourcesHub-Validator/1.0"}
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


def _head_probe(url, timeout=15):
    req = urllib.request.Request(url, method="HEAD", headers=HTTP_UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        cl = resp.headers.get("Content-Length")
        return resp.status, (int(cl) if cl and cl.isdigit() else None)


def _inspect_remote_ipa_plist(url, timeout=20):
    req = urllib.request.Request(url, headers={**HTTP_UA, "Range": "bytes=0-0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        final_url = resp.geturl()
        cr = resp.headers.get("Content-Range", "")
        total = int(cr.split("/")[-1]) if "/" in cr else int(resp.headers.get("Content-Length", "0"))

    def fetch_range(start, end):
        r = urllib.request.Request(final_url, headers={**HTTP_UA, "Range": f"bytes={start}-{end}"})
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.read()

    tail = fetch_range(total - min(65557, total), total - 1)
    eocd = tail.rfind(b"PK\x05\x06")
    if eocd < 0:
        raise RuntimeError("ZIP EOCD not found")
    cd_size, cd_off = struct.unpack_from("<II", tail, eocd + 12)
    cd = fetch_range(cd_off, cd_off + cd_size - 1)

    pos = 0
    while pos < len(cd) and cd[pos:pos + 4] == b"PK\x01\x02":
        comp_method = struct.unpack_from("<H", cd, pos + 10)[0]
        comp_size = struct.unpack_from("<I", cd, pos + 20)[0]
        nlen, elen, clen = struct.unpack_from("<HHH", cd, pos + 28)
        local_off = struct.unpack_from("<I", cd, pos + 42)[0]
        name = cd[pos + 46:pos + 46 + nlen].decode("utf-8", "replace")
        pos += 46 + nlen + elen + clen
        if name.startswith("Payload/") and name.count("/") == 2 and name.endswith("/Info.plist"):
            hdr = fetch_range(local_off, local_off + 30 + nlen + 256 + comp_size)
            ln, le = struct.unpack_from("<HH", hdr, 26)
            data = hdr[30 + ln + le:30 + ln + le + comp_size]
            raw = zlib.decompress(data, -15) if comp_method == 8 else data
            return total, plistlib.loads(raw)
    raise RuntimeError("Payload/*.app/Info.plist not found")


def verify_altstore(online=False, inspect_ipa=False):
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
        bid = str(app.get("bundleIdentifier", "")).strip()
        name = str(app.get("name", "")).strip()
        check(bool(bid), f"App missing bundleIdentifier: {name}")
        check(bid not in bundle_ids, f"Duplicate bundleIdentifier in source.json: {bid}")
        bundle_ids.add(bid)

        for req_field in ("name", "developerName", "subtitle", "localizedDescription", "iconURL"):
            check(bool(str(app.get(req_field, "")).strip()), f"App {bid} missing required field: {req_field}")

        icon_url = str(app.get("iconURL", ""))
        check(icon_url.startswith("https://"), f"App {bid} iconURL must use HTTPS: {icon_url}")

        perms = app.get("appPermissions")
        check(
            isinstance(perms, dict)
            and isinstance(perms.get("entitlements"), list)
            and isinstance(perms.get("privacy"), dict),
            f"App {bid} appPermissions must declare entitlements list and privacy dict",
        )

        versions = app.get("versions", [])
        check(isinstance(versions, list) and len(versions) > 0, f"App {bid} has no versions")
        seen_ver_keys = set()
        for v in versions:
            ver = str(v.get("version", "")).strip()
            bver = str(v.get("buildVersion", "")).strip()
            date = str(v.get("date", "")).strip()
            min_os = str(v.get("minOSVersion", "")).strip()
            url = str(v.get("downloadURL", ""))
            check(bool(ver), f"App {bid} version entry missing version")
            check(bool(bver), f"App {bid} v{ver} missing buildVersion")
            check(bool(ISO_DATE_RE.match(date)), f"App {bid} v{ver} date must be YYYY-MM-DD: {date}")
            check(bool(min_os), f"App {bid} v{ver} missing minOSVersion")
            vkey = (ver, bver)
            check(vkey not in seen_ver_keys, f"App {bid} duplicate version/buildVersion: {ver} ({bver})")
            seen_ver_keys.add(vkey)
            check(url.startswith("https://"), f"App {bid} v{ver} downloadURL must use HTTPS: {url}")
            check(isinstance(v.get("size"), int) and v["size"] > 0, f"App {bid} v{ver} invalid size")

    featured = data.get("featuredApps", [])
    seen_featured = set()
    for entry in featured:
        check(entry in bundle_ids, f"featuredApps entry not found in apps: {entry}")
        check(entry not in seen_featured, f"Duplicate featuredApps entry: {entry}")
        seen_featured.add(entry)

    # Verify upstreams.json covers every app in source.json without orphans
    upstreams_path = os.path.join(REPO_ROOT, "app-sources", "altstore", "upstreams.json")
    check(os.path.isfile(upstreams_path), "Missing app-sources/altstore/upstreams.json")
    if os.path.isfile(upstreams_path):
        with open(upstreams_path, "r", encoding="utf-8") as uf:
            up_map = json.load(uf).get("upstreams", {})
        check(isinstance(up_map, dict), "upstreams.json must contain an 'upstreams' object")
        if isinstance(up_map, dict):
            missing_up = sorted(bundle_ids - set(up_map.keys()))
            orphan_up = sorted(set(up_map.keys()) - bundle_ids)
            check(len(missing_up) == 0, f"upstreams.json missing entries for apps: {missing_up}")
            check(len(orphan_up) == 0, f"upstreams.json has orphaned entries not in source.json: {orphan_up}")
            for ubid, ucfg in up_map.items():
                utype = (ucfg or {}).get("type")
                check(utype in ("github_releases", "altstore_feed"), f"upstreams.json invalid type for {ubid}: {utype}")
                if utype == "github_releases":
                    check("/" in str(ucfg.get("repo", "")), f"upstreams.json invalid repo for {ubid}")
                elif utype == "altstore_feed":
                    check(str(ucfg.get("url", "")).startswith("https://"), f"upstreams.json invalid HTTPS url for {ubid}")

    # Verify README app counts stay in sync with source.json
    root_readme = os.path.join(REPO_ROOT, "README.md")
    if os.path.isfile(root_readme):
        with open(root_readme, "r", encoding="utf-8") as rf:
            m = re.search(r"当前收录\s+(\d+)\s+款应用", rf.read())
        check(
            m is not None and int(m.group(1)) == len(apps),
            f"DOC: README.md app count ({m.group(1) if m else 'missing'}) != source.json ({len(apps)})",
        )

    app_readme = os.path.join(REPO_ROOT, "app-sources", "README.md")
    if os.path.isfile(app_readme):
        with open(app_readme, "r", encoding="utf-8") as af:
            m = re.search(r"当前收录应用（(\d+)\s*款）", af.read())
        check(
            m is not None and int(m.group(1)) == len(apps),
            f"DOC: app-sources/README.md app count ({m.group(1) if m else 'missing'}) != source.json ({len(apps)})",
        )

    if online or inspect_ipa:
        print(f"Probing live URLs for {len(apps)} apps (online={online}, inspect_ipa={inspect_ipa})...")

        def probe_app(app):
            bid = app["bundleIdentifier"]
            v0 = app["versions"][0]
            errs = []
            try:
                st, _ = _head_probe(app["iconURL"])
                if st != 200:
                    errs.append(f"ONLINE: {bid} iconURL returned HTTP {st}")
            except Exception as ex:
                errs.append(f"ONLINE: {bid} iconURL probe failed: {ex}")

            try:
                st, cl = _head_probe(v0["downloadURL"], timeout=20)
                if st != 200:
                    errs.append(f"ONLINE: {bid} v{v0['version']} downloadURL returned HTTP {st}")
                elif cl is not None and cl != v0["size"]:
                    errs.append(
                        f"ONLINE: {bid} v{v0['version']} size mismatch: source.json={v0['size']} vs Content-Length={cl}"
                    )
            except Exception as ex:
                errs.append(f"ONLINE: {bid} v{v0['version']} downloadURL probe failed: {ex}")

            if inspect_ipa:
                try:
                    total, pl = _inspect_remote_ipa_plist(v0["downloadURL"])
                    if total != v0["size"]:
                        errs.append(f"IPA: {bid} size mismatch ({v0['size']} != {total})")
                    if pl.get("CFBundleIdentifier") != bid:
                        errs.append(f"IPA: {bid} bundleIdentifier mismatch ({pl.get('CFBundleIdentifier')})")
                    if str(pl.get("CFBundleShortVersionString", "")) != str(v0["version"]):
                        errs.append(
                            f"IPA: {bid} version mismatch (source={v0['version']} vs Info.plist={pl.get('CFBundleShortVersionString')})"
                        )
                    if str(pl.get("CFBundleVersion", "")) != str(v0["buildVersion"]):
                        errs.append(
                            f"IPA: {bid} buildVersion mismatch (source={v0['buildVersion']} vs Info.plist={pl.get('CFBundleVersion')})"
                        )
                    if str(pl.get("MinimumOSVersion", "")) != str(v0["minOSVersion"]):
                        errs.append(
                            f"IPA: {bid} minOSVersion mismatch (source={v0['minOSVersion']} vs Info.plist={pl.get('MinimumOSVersion')})"
                        )
                except Exception as ex:
                    errs.append(f"IPA: {bid} remote Info.plist inspect failed: {ex}")
            return bid, errs

        with ThreadPoolExecutor(max_workers=6) as pool:
            for fut in as_completed([pool.submit(probe_app, a) for a in apps]):
                _, app_errs = fut.result()
                for msg in app_errs:
                    check(False, msg)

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
    src_dir = os.path.join(base_dir, "src")
    build_script = os.path.join(base_dir, "build.mjs")
    bad_req_data_re = re.compile(r"\bdata\s*:\s*JSON\.stringify\s*\(")
    greedy_img_src_re = re.compile(
        r"<img\[\^>\]\+\(\?:[^)]*\bdata-(?:original|src)\b[^)]*\|\s*src\)"
    )

    if os.path.isfile(build_script):
        node_bin = shutil.which("node")
        if node_bin:
            proc = subprocess.run(
                [node_bin, build_script, "--check"],
                capture_output=True,
                text=True,
                timeout=20,
            )
            check(
                proc.returncode == 0,
                f"yingxia/build.mjs --check failed (sites/ out of sync with src/): {(proc.stderr or proc.stdout).strip()}",
            )

    def lint_yingxia_js(file_path, enforce_line_limit):
        rel = os.path.relpath(file_path, REPO_ROOT)
        with open(file_path, "r", encoding="utf-8") as sf:
            js_src = sf.read()
        is_generated = js_src.startswith("// AUTO-GENERATED by rule-sources/yingxia/build.mjs")
        check(
            not bad_req_data_re.search(js_src),
            f"{rel}: use 'body: JSON.stringify(...)' instead of 'data: JSON.stringify(...)' "
            "(Yingxia prelude.js URL-encodes opts.data unless postType='json')",
        )
        check(
            not greedy_img_src_re.search(js_src),
            f"{rel}: greedy <img[^>]+(?:data-original|...|src)= skips data-original and matches "
            "lazy placeholder src; match data-original, data-src, src in separate checks",
        )
        if enforce_line_limit and not is_generated:
            line_count = js_src.count("\n") + (0 if js_src.endswith("\n") else 1)
            check(
                line_count <= 800,
                f"{rel}: handwritten source is {line_count} lines (> 800); modularize under yingxia/src/ and build via build.mjs",
            )

    if os.path.isdir(sites_dir):
        for fn in sorted(os.listdir(sites_dir)):
            if not fn.endswith(".js") or fn.startswith("_"):
                continue
            full_raw = os.path.join(sites_dir, fn)
            full = os.path.normcase(os.path.normpath(full_raw))
            check(full in referenced_js, f"Orphaned unused script in sites/: {fn}")
            lint_yingxia_js(full_raw, enforce_line_limit=True)

    if os.path.isdir(src_dir):
        for root, _, files in os.walk(src_dir):
            for fn in sorted(files):
                if fn.endswith(".js"):
                    lint_yingxia_js(os.path.join(root, fn), enforce_line_limit=True)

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
                    "wogg", "huajuan", "bttwoo", "hdmoli", "hongniu", "nuomi",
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


def verify_geb():
    print("--- Verifying GEB Documentation Isomorphism (CLAUDE.md) ---")
    l1_path = os.path.join(REPO_ROOT, "CLAUDE.md")
    check(os.path.isfile(l1_path), "GEB: Missing root L1 CLAUDE.md")

    l2_count = 0
    for root, dirs, files in os.walk(REPO_ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "__pycache__")]
        if root == REPO_ROOT or "CLAUDE.md" not in files:
            continue
        l2_count += 1
        rel_doc = os.path.relpath(os.path.join(root, "CLAUDE.md"), REPO_ROOT)
        with open(os.path.join(root, "CLAUDE.md"), "r", encoding="utf-8") as f:
            content = f.read()

        check(GEB_PROTOCOL_MARKER in content, f"GEB: {rel_doc} missing protocol marker")

        parent_m = re.search(r"^parent:\s*(\S+)", content, re.M)
        check(parent_m is not None, f"GEB: {rel_doc} missing parent link")
        if parent_m:
            parent_target = os.path.normpath(os.path.join(root, parent_m.group(1)))
            check(os.path.isfile(parent_target), f"GEB: {rel_doc} broken parent link: {parent_m.group(1)}")

        # Parse indented member lines under `members:`
        members = set()
        in_members = False
        for line in content.splitlines():
            if line.strip() == "members:":
                in_members = True
                continue
            if in_members:
                if line.startswith("  ") and ":" in line:
                    entry = line.strip().split(":", 1)[0].strip()
                    members.add(entry)
                elif line.strip():
                    in_members = False

        check(len(members) > 0, f"GEB: {rel_doc} has empty members list")
        for m in sorted(members):
            target = os.path.join(root, m.rstrip("/"))
            if m.endswith("/"):
                check(os.path.isdir(target), f"GEB: {rel_doc} ghost directory member: {m}")
            else:
                check(os.path.isfile(target), f"GEB: {rel_doc} ghost file member: {m}")

        actual_children = set()
        for fn in files:
            if fn in ("CLAUDE.md", ".DS_Store") or fn.endswith((".local.txt", ".local.json")):
                continue
            actual_children.add(fn)
        for d in dirs:
            actual_children.add(f"{d}/")

        missing = sorted(actual_children - members)
        check(len(missing) == 0, f"GEB: {rel_doc} missing direct member(s): {missing}")

    # Verify every Python script under scripts/ carries L3 protocol marker
    scripts_dir = os.path.join(REPO_ROOT, "scripts")
    for fn in sorted(os.listdir(scripts_dir)):
        if not fn.endswith(".py"):
            continue
        sp = os.path.join(scripts_dir, fn)
        with open(sp, "r", encoding="utf-8") as sf:
            check(GEB_PROTOCOL_MARKER in sf.read(1024), f"GEB: scripts/{fn} missing L3 header marker")

    print(f"GEB isomorphism OK: L1 + {l2_count} L2 maps verified.")


def main():
    parser = argparse.ArgumentParser(description="Validate Personal Sources Hub repository.")
    parser.add_argument("--online", action="store_true", help="Probe live HTTP 200 and Content-Length for AltStore URLs")
    parser.add_argument("--inspect-ipa", action="store_true", help="Inspect remote IPA Info.plist via HTTP Range")
    args = parser.parse_args()

    verify_altstore(online=args.online, inspect_ipa=args.inspect_ipa)
    verify_yingxia()
    verify_iduanju()
    verify_catpaw()
    verify_markdown_links()
    verify_geb()
    verify_secret_hygiene()

    if failures > 0:
        print(f"\nVALIDATION FAILED with {failures} error(s).", file=sys.stderr)
        sys.exit(1)
    print("\nALL REPOSITORY CHECKS PASSED.")


if __name__ == "__main__":
    main()
