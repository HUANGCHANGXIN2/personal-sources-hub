#!/usr/bin/env python3
"""Fetch, validate, deduplicate, and split aoaostar/legado sources into iDuanJu-supported files."""
import json
import os
import re
import urllib.request

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "rule-sources", "idj-legado")
CACHE_DIR = "/tmp/legado_cache"

REPO_SLUG = os.environ.get("REPO_SLUG", "HUANGCHANGXIN2/personal-sources-hub")
LEGADO_RAW_BASE = "https://raw.githubusercontent.com/aoaostar/legado/release/"
TARGET_RAW_BASE = f"https://raw.githubusercontent.com/{REPO_SLUG}/main/rule-sources/idj-legado/"
TARGET_CDN_BASE = f"https://cdn.jsdelivr.net/gh/{REPO_SLUG}@main/rule-sources/idj-legado/"

# Priority for deduplication by bookSourceUrl (higher wins when merging bookSource files).
BOOK_SOURCE_PRIORITY = {
    "71e56d4f.json": 100,  # XIU2 精品书源
    "4dc410d1.json": 90,   # 破冰书源
    "e3e5d620.json": 80,   # 关耳女频
    "2a1f129b.json": 60,   # 三舞313
    "3bb7b751.json": 50,
    "b778fe6b.json": 30,   # 全量书源
    "e29e19ee.json": 20,   # shidahuilang
}
CURATED_FILES = {"71e56d4f.json", "4dc410d1.json", "e3e5d620.json"}

# iDuanJu-compatible Qidian source using m.qidian.com SSR JSON (avoids www.qidian.com HTTP 202 buid probe & java.startBrowserAwait block)
QIDIAN_MOBILE_SOURCE = {
    "bookSourceName": "起点中文",
    "bookSourceGroup": "正版,精品",
    "bookSourceType": 0,
    "bookSourceUrl": "https://m.qidian.com",
    "bookUrlPattern": "https?://m\\.qidian\\.com/book/\\d+/?",
    "bookSourceComment": "已适配 iDuanJu：直连 m.qidian.com SSR 数据接口（免搜索阶段浏览器 Cookie 校验）；VIP 章节需在登录页登录后阅读。",
    "customOrder": -100,
    "enabled": True,
    "enabledCookieJar": True,
    "enabledExplore": True,
    "header": json.dumps({
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
    }, ensure_ascii=False),
    "loginUrl": "https://passport.yuewen.com/",
    "searchUrl": "https://m.qidian.com/soushu/{{key}}.html?pageNum={{page}}",
    "exploreUrl": json.dumps([
        {"title": "男生榜单", "url": "", "style": {"layout_flexGrow": 0, "layout_flexBasisPercent": 1}},
        {"title": "月票榜", "url": "/rank/yuepiao/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "畅销榜", "url": "/rank/hotsales/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "阅读指数榜", "url": "/rank/readindex/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "推荐榜", "url": "/rank/recom/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "收藏榜", "url": "/rank/collect/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "粉丝榜", "url": "/rank/newfans/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "女生榜单", "url": "", "style": {"layout_flexGrow": 0, "layout_flexBasisPercent": 1}},
        {"title": "女频月票", "url": "/mm/rank/yuepiao/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "女频畅销", "url": "/mm/rank/hotsales/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
        {"title": "女频推荐", "url": "/mm/rank/recom/?pageNum={{page}}", "style": {"layout_flexGrow": 0.25, "layout_flexBasisPercent": -1}},
    ], ensure_ascii=False),
    "ruleSearch": {
        "bookList": "id.vite-plugin-ssr_pageContext@text@js:var recs=((JSON.parse(result).pageContext.pageProps.pageData.bookInfo||{}).records)||[];JSON.stringify(recs.map(function(b){return{name:b.bName||'',author:b.bAuth||'',kind:[b.cat,b.state].filter(Boolean).join(','),wordCount:b.cnt||'',intro:b.desc||'',lastChapter:b.lastChapterName||'',coverUrl:'https://bookcover.yuewen.com/qdbimg/349573/'+b.bid+'/180',bookUrl:'https://m.qidian.com/book/'+b.bid+'/'}}))",
        "name": "$.name",
        "author": "$.author",
        "kind": "$.kind",
        "wordCount": "$.wordCount",
        "intro": "$.intro",
        "lastChapter": "$.lastChapter",
        "coverUrl": "$.coverUrl",
        "bookUrl": "$.bookUrl",
    },
    "ruleExplore": {
        "bookList": "id.vite-plugin-ssr_pageContext@text@js:var recs=(JSON.parse(result).pageContext.pageProps.pageData.records)||[];JSON.stringify(recs.map(function(b){return{name:b.bName||'',author:b.bAuth||'',kind:[b.cat,b.subCat].filter(Boolean).join(','),wordCount:b.cnt||'',intro:b.desc||'',lastChapter:'',coverUrl:'https://bookcover.yuewen.com/qdbimg/349573/'+b.bid+'/180',bookUrl:'https://m.qidian.com/book/'+b.bid+'/'}}))",
        "name": "$.name",
        "author": "$.author",
        "kind": "$.kind",
        "wordCount": "$.wordCount",
        "intro": "$.intro",
        "coverUrl": "$.coverUrl",
        "bookUrl": "$.bookUrl",
    },
    "ruleBookInfo": {
        "name": "//meta[@property='og:novel:book_name']/@content",
        "author": "//meta[@property='og:novel:author']/@content",
        "coverUrl": "//meta[@property='og:image']/@content",
        "intro": "//meta[@property='og:description']/@content",
        "kind": "//meta[@property='og:novel:category' or @property='og:novel:status']/@content",
        "lastChapter": "//meta[@property='og:novel:latest_chapter_name']/@content",
        "tocUrl": "@js:baseUrl.replace(/\\/?$/, '/catalog/')",
    },
    "ruleToc": {
        "chapterList": "id.vite-plugin-ssr_pageContext@text@js:var d=JSON.parse(result).pageContext.pageProps.pageData;var bid=d.bookId;var out=[];(d.vs||[]).forEach(function(v){(v.cs||[]).forEach(function(c){out.push({name:c.cN,url:'https://m.qidian.com/chapter/'+bid+'/'+c.id+'/',time:c.uT||'',vip:c.sS===0})})});JSON.stringify(out)",
        "chapterName": "$.name",
        "chapterUrl": "$.url",
        "updateTime": "$.time",
        "isVip": "$.vip",
    },
    "ruleContent": {
        "content": "id.vite-plugin-ssr_pageContext@text@js:var c=(JSON.parse(result).pageContext.pageProps.pageData.chapterInfo)||{};c.content||''",
        "imageStyle": "0",
    },
}

# Transient/stat fields safe to drop if we need to keep full text pack under 20 MB for jsDelivr.
TRANSIENT_BOOK_FIELDS = ("respondTime", "weight", "lastUpdateTime")
MAX_FILE_BYTES = 19 * 1024 * 1024


def fetch_cached(rel_path: str) -> bytes:
    os.makedirs(CACHE_DIR, exist_ok=True)
    p = os.path.join(CACHE_DIR, rel_path.replace("/", "_"))
    if not os.path.exists(p):
        req = urllib.request.Request(
            LEGADO_RAW_BASE + rel_path,
            headers={"User-Agent": "iDuanJu-Source-Builder/1.0"},
        )
        data = urllib.request.urlopen(req, timeout=60).read()
        with open(p, "wb") as f:
            f.write(data)
    with open(p, "rb") as f:
        return f.read()


def parse_index_sections(html: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {}
    parts = re.split(r'<h2[^>]*id="(id_\d+)"[^>]*>([^<]+)</h2>', html)
    for i in range(1, len(parts), 3):
        title, body = parts[i + 1].strip(), parts[i + 2]
        links = re.findall(r"legado://import/(\w+)\?src=[^\"<]*?/sources/([^\"<]+)", body)
        for kind, fn in links:
            sections.setdefault(kind, [])
            if fn not in sections[kind]:
                sections[kind].append(fn)
        sections.setdefault(f"_title_{title}", [])
    return sections


def is_supported_book_source(s: dict) -> bool:
    if not isinstance(s, dict):
        return False
    url = str(s.get("bookSourceUrl") or "").strip()
    if not url:
        return False
    btype = s.get("bookSourceType", 0)
    try:
        btype = int(btype) if btype is not None else 0
    except (ValueError, TypeError):
        return False
    if btype not in (0, 1, 2, 3, 4):
        return False
    has_main_js = bool(str(s.get("mainJs") or "").strip())
    has_search = bool(str(s.get("searchUrl") or "").strip())
    has_explore = bool(str(s.get("exploreUrl") or "").strip())
    return has_main_js or has_search or has_explore


def has_unsupported_rhino(s: dict) -> bool:
    raw = json.dumps(s, ensure_ascii=False)
    return "Packages.android." in raw or "Packages.dalvik." in raw


def clean_book_source(s: dict, strip_transient: bool = False) -> dict:
    out = dict(s)
    if out.get("bookSourceType") is None:
        out["bookSourceType"] = 0
    else:
        try:
            out["bookSourceType"] = int(out["bookSourceType"])
        except (ValueError, TypeError):
            out["bookSourceType"] = 0
    if strip_transient:
        for k in TRANSIENT_BOOK_FIELDS:
            out.pop(k, None)
    return out


def dump_compact(obj) -> bytes:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    html = fetch_cached("index.html").decode("utf-8")
    sections = parse_index_sections(html)

    report = {
        "source_repo": "https://github.com/aoaostar/legado",
        "supported_files": {},
        "skipped_categories": {
            "httpTTS": {
                "files": sections.get("httpTTS", []),
                "reason": "iDuanJu 听书使用系统 TTS 朗读，不支持 Legado 在线朗读引擎 (httpTTS)",
            },
            "theme": {
                "files": sections.get("theme", []),
                "reason": "iDuanJu 不支持 Legado 主题配置文件 (theme)",
            },
            "readConfig": {
                "files": sections.get("readConfig", []),
                "reason": "iDuanJu 不支持 Legado 排版配置压缩包 (readConfig)",
            },
        },
        "parse_errors": [],
    }

    # 1. Process bookSource
    book_by_url: dict[str, tuple[int, int, str, dict]] = {}
    raw_book_total = 0
    invalid_book_dropped = 0
    for fn in sections.get("bookSource", []):
        raw_bytes = fetch_cached(f"sources/{fn}")
        try:
            arr = json.loads(raw_bytes.decode("utf-8"))
        except Exception as e:
            report["parse_errors"].append({"kind": "bookSource", "file": fn, "error": str(e)})
            continue
        if not isinstance(arr, list):
            report["parse_errors"].append({"kind": "bookSource", "file": fn, "error": "root is not array"})
            continue

        prio = BOOK_SOURCE_PRIORITY.get(fn, 10)
        for item in arr:
            raw_book_total += 1
            if not is_supported_book_source(item):
                invalid_book_dropped += 1
                continue
            url = str(item["bookSourceUrl"]).strip()
            # Drop broken www.qidian.com entries that fail in iDuanJu (HTTP 202 buid + startBrowserAwait block)
            if "qidian.com" in url.lower():
                continue
            try:
                upd = int(item.get("lastUpdateTime") or 0)
            except (ValueError, TypeError):
                upd = 0
            prev = book_by_url.get(url)
            if prev is None or (prio, upd) > (prev[0], prev[1]):
                book_by_url[url] = (prio, upd, fn, clean_book_source(item))

    # Inject the iDuanJu-compatible m.qidian.com source into both curated and full text packs
    book_by_url[QIDIAN_MOBILE_SOURCE["bookSourceUrl"]] = (
        999,
        9999999999999,
        "71e56d4f.json",
        clean_book_source(QIDIAN_MOBILE_SOURCE),
    )

    curated_text = []
    all_text = []
    media_sources = []
    for _prio, _upd, fn, item in book_by_url.values():
        btype = item["bookSourceType"]
        if btype == 0:
            all_text.append(item)
            if fn in CURATED_FILES and not has_unsupported_rhino(item):
                curated_text.append(item)
        elif btype in (1, 2, 4):
            media_sources.append(item)

    # Sort deterministically by source name/url
    curated_text.sort(key=lambda x: (str(x.get("bookSourceName") or ""), str(x["bookSourceUrl"])))
    all_text.sort(key=lambda x: (str(x.get("bookSourceName") or ""), str(x["bookSourceUrl"])))
    media_sources.sort(key=lambda x: (x["bookSourceType"], str(x.get("bookSourceName") or "")))

    # Keep full text file under 19 MB for jsDelivr compatibility
    text_bytes = dump_compact(all_text)
    if len(text_bytes) > MAX_FILE_BYTES:
        all_text_trimmed = [clean_book_source(x, strip_transient=True) for x in all_text]
        text_bytes = dump_compact(all_text_trimmed)
        if len(text_bytes) > MAX_FILE_BYTES:
            # Further drop disabled sources if still above limit
            all_text_trimmed = [x for x in all_text_trimmed if x.get("enabled", True) is not False]
            text_bytes = dump_compact(all_text_trimmed)
        all_text = all_text_trimmed

    # 2. Process rssSource
    rss_by_url: dict[str, dict] = {}
    for fn in sections.get("rssSource", []):
        raw_bytes = fetch_cached(f"sources/{fn}")
        try:
            arr = json.loads(raw_bytes.decode("utf-8"))
        except Exception as e:
            report["parse_errors"].append({"kind": "rssSource", "file": fn, "error": str(e)})
            continue
        if isinstance(arr, dict):
            arr = [arr]
        for item in arr:
            if not isinstance(item, dict):
                continue
            url = str(item.get("sourceUrl") or "").strip()
            if url:
                rss_by_url[url] = item
    rss_list = sorted(rss_by_url.values(), key=lambda x: str(x.get("sourceName") or x["sourceUrl"]))

    # 3. Process replaceRule
    replace_by_key: dict[tuple[str, str], dict] = {}
    for fn in sections.get("replaceRule", []):
        raw_bytes = fetch_cached(f"sources/{fn}")
        try:
            arr = json.loads(raw_bytes.decode("utf-8"))
        except Exception as e:
            report["parse_errors"].append({"kind": "replaceRule", "file": fn, "error": str(e)})
            continue
        if isinstance(arr, dict):
            arr = [arr]
        for item in arr:
            if not isinstance(item, dict):
                continue
            pat = str(item.get("pattern") or "")
            if not pat:
                continue
            key = (str(item.get("name") or ""), pat)
            replace_by_key[key] = item
    replace_list = sorted(replace_by_key.values(), key=lambda x: (int(x.get("order") or 0), str(x.get("name") or "")))

    outputs = [
        ("book-sources-curated.json", curated_text, "精选文本书源（XIU2 / 破冰 / 关耳女频，type=0）"),
        ("book-sources-text.json", all_text, "全量去重清洗后的文本书源（type=0）"),
        ("book-sources-media.json", media_sources, "有声 / 漫画 / 视频书源（type=1/2/4）"),
        ("rss-sources.json", rss_list, "Legado RSS 订阅源"),
        ("replace-rules.json", replace_list, "正文净化替换规则（ReplaceRule）"),
    ]

    for fname, data, desc in outputs:
        b = dump_compact(data)
        p = os.path.join(OUT_DIR, fname)
        with open(p, "wb") as f:
            f.write(b)
        report["supported_files"][fname] = {
            "description": desc,
            "count": len(data),
            "bytes": len(b),
            "raw_url": TARGET_RAW_BASE + fname,
            "cdn_url": TARGET_CDN_BASE + fname,
        }
        print(f"{fname:28s} count={len(data):5d} size={len(b)/1024:.1f} KB")

    report["stats"] = {
        "raw_book_entries_scanned": raw_book_total,
        "invalid_book_entries_dropped": invalid_book_dropped,
        "unique_valid_book_urls": len(book_by_url),
    }

    with open(os.path.join(OUT_DIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write("\n")

    if report["parse_errors"]:
        print("Upstream parse errors (skipped):", report["parse_errors"])


if __name__ == "__main__":
    main()
