import * as cheerio from "cheerio";
import type {
  CategoryResponse,
  DetailResponse,
  FilterDef,
  HomeResponse,
  PlayResponse,
  SearchResponse,
  SiteContext,
  SiteProvider,
  VodClass,
  VodItem,
} from "../types";
import {
  absUrl,
  cleanText,
  decodeBase64Utf8,
  dmOf,
  dmRoad,
  fetchText,
  mediaOf,
  MOBILE_UA,
} from "../utils";

const HOST = "https://www.7sefun.top";

const CLASSES: VodClass[] = [
  { type_id: "1", type_name: "TV番剧" },
  { type_id: "2", type_name: "剧场电影" },
  { type_id: "5", type_name: "国漫" },
  { type_id: "6", type_name: "美番" },
  { type_id: "4", type_name: "特摄剧" },
  { type_id: "7", type_name: "动态漫画" },
];

const FILTERS: FilterDef[] = [
  {
    key: "class",
    name: "类型",
    value: [
      { n: "全部", v: "" },
      { n: "热血", v: "热血" },
      { n: "战斗", v: "战斗" },
      { n: "搞笑", v: "搞笑" },
      { n: "日常", v: "日常" },
      { n: "奇幻", v: "奇幻" },
      { n: "科幻", v: "科幻" },
      { n: "异世界", v: "异世界" },
      { n: "穿越", v: "穿越" },
      { n: "后宫", v: "后宫" },
      { n: "百合", v: "百合" },
    ],
  },
  {
    key: "area",
    name: "地区",
    value: [
      { n: "全部", v: "" },
      { n: "日本", v: "日本" },
      { n: "中国", v: "中国" },
      { n: "美国", v: "美国" },
      { n: "韩国", v: "韩国" },
    ],
  },
  {
    key: "year",
    name: "年份",
    value: [
      { n: "全部", v: "" },
      { n: "2026", v: "2026" },
      { n: "2025", v: "2025" },
      { n: "2024", v: "2024" },
      { n: "2023", v: "2023" },
      { n: "2022", v: "2022" },
      { n: "2021", v: "2021" },
      { n: "2020", v: "2020" },
    ],
  },
  {
    key: "by",
    name: "排序",
    value: [
      { n: "时间", v: "time" },
      { n: "人气", v: "hits" },
    ],
  },
];

async function getHtml(url: string, referer?: string): Promise<string> {
  const r = await fetchText(url, {
    headers: { "User-Agent": MOBILE_UA, Referer: referer || `${HOST}/` },
  });
  return r.text;
}

function picOf($el: cheerio.Cheerio<any>): string {
  const img = $el.find("img").first();
  const p = img.attr("data-src") || img.attr("data-original") || img.attr("src") || "";
  return p && !p.includes("loading.gif") ? absUrl(p, `${HOST}/`) : "";
}

function parseCards(html: string): VodItem[] {
  const $ = cheerio.load(html);
  const list: VodItem[] = [];
  $(".module-search-item").each((_, el) => {
    const item = $(el);
    const a = item.find("h3 a").first();
    const name = cleanText(a.text());
    const link = absUrl(a.attr("href"), `${HOST}/`);
    if (!name || !link) return;
    list.push({
      vod_id: link,
      vod_name: name,
      vod_pic: picOf(item),
      vod_remarks: cleanText(item.find(".video-serial").first().text()),
    });
  });
  if (!list.length) {
    $(".module-item").each((_, el) => {
      const item = $(el);
      const a = item.find(".module-item-pic a").first();
      const name = cleanText(a.attr("title") || item.find("img").first().attr("alt"));
      const link = absUrl(a.attr("href"), `${HOST}/`);
      if (!name || !link) return;
      list.push({
        vod_id: link,
        vod_name: name,
        vod_pic: picOf(item),
        vod_remarks: cleanText(item.find(".module-item-caption").first().text()),
      });
    });
  }
  return list;
}

function decodePlayer(u: string): string {
  const tries = [u];
  try { tries.push(decodeURIComponent(u)); } catch { /* ignore */ }
  try { tries.push(decodeURIComponent(decodeBase64Utf8(u))); } catch { /* ignore */ }
  try { tries.push(decodeBase64Utf8(decodeURIComponent(u))); } catch { /* ignore */ }
  for (const t of tries) {
    if (/^https?:\/\//i.test(t)) return t;
  }
  return u;
}

function playerAaaa(html: string): { url?: string; encrypt?: number } | null {
  const i = html.indexOf("player_aaaa");
  if (i < 0) return null;
  const j = html.indexOf("{", i);
  if (j < 0) return null;
  let depth = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === "{") depth++;
    else if (html[k] === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(j, k + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function showUrl(tid: string, page: number, ext: Record<string, string>): string {
  const seg = [tid, "", "", "", "", "", "", "", "", "", "", ""];
  if (ext.area) seg[1] = encodeURIComponent(ext.area);
  if (ext.by) seg[2] = ext.by;
  if (ext.class) seg[3] = encodeURIComponent(ext.class);
  if (ext.year) seg[11] = ext.year;
  seg[8] = page > 1 ? String(page) : "";
  return `${HOST}/vodshow/${seg.join("-")}.html`;
}

async function roadIsDirect(epUrl: string): Promise<boolean> {
  try {
    const html = await getHtml(epUrl);
    const pa = playerAaaa(html);
    if (!pa?.url) return false;
    return /\.(m3u8|mp4)(\?|$)/i.test(decodePlayer(pa.url));
  } catch {
    return false;
  }
}

export const sevenSeFun: SiteProvider = {
  key: "7sefun",
  name: "动漫｜七色番",

  async home(): Promise<HomeResponse> {
    const filters: Record<string, FilterDef[]> = {};
    for (const c of CLASSES) filters[c.type_id] = FILTERS;
    let list: VodItem[] = [];
    try {
      list = parseCards(await getHtml(showUrl("1", 1, {})));
    } catch {
      list = [];
    }
    return { class: CLASSES, filters, list };
  },

  async category(tid, pg, extend): Promise<CategoryResponse> {
    const page = Math.max(1, pg || 1);
    const list = parseCards(await getHtml(showUrl(tid || "1", page, extend)));
    return {
      page,
      pagecount: page + (list.length ? 1 : 0),
      limit: list.length,
      total: list.length,
      list,
    };
  },

  async search(wd): Promise<SearchResponse> {
    const html = await getHtml(`${HOST}/vodsearch/-------------.html?wd=${encodeURIComponent(wd)}`);
    return { list: parseCards(html) };
  },

  async detail(id): Promise<DetailResponse> {
    const url = absUrl(id, `${HOST}/`);
    const html = await getHtml(url);
    const $ = cheerio.load(html);
    const name = cleanText($("h1").first().text());
    const tabs = $(".module-tab-item")
      .map((_, el) => cleanText($(el).text()).replace(/\d+$/, "").trim())
      .get();

    const roads: string[] = [];
    $(".module-tab-content .module-blocklist").each((_, block) => {
      const eps: string[] = [];
      $(block)
        .find(".sort-item a")
        .each((__, a) => {
          const epName = cleanText($(a).text());
          const epUrl = absUrl($(a).attr("href"), url);
          if (epName && /^https?:\/\//i.test(epUrl)) eps.push(`${epName}$${epUrl}`);
        });
      if (eps.length) roads.push(eps.join("#"));
    });

    const named = roads.map((r, i) => ({
      name: tabs[i] || `线路${i + 1}`,
      eps: r,
      direct: false,
    }));
    if (named.length > 1) {
      const checks = await Promise.all(
        named.map((rd) => {
          const first = rd.eps.split("#")[0]?.split("$")[1] || "";
          return first ? roadIsDirect(first) : Promise.resolve(false);
        }),
      );
      named.forEach((rd, idx) => {
        rd.direct = checks[idx];
      });
      named.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
    }

    const ym =
      html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) ||
      html.match(/vod_year["']?\s*[:=]\s*["']?(\d{4})/);
    const year = ym ? ym[1] : "";

    return {
      list: [
        {
          vod_id: url,
          vod_name: name,
          vod_pic: picOf($.root()),
          vod_year: year,
          vod_remarks: cleanText($(".video-serial").first().text()),
          vod_content: cleanText(
            $(".video-info-content").first().text() || $(".video-info-item").first().text(),
          ),
          vod_play_from: named.map((r) => r.name).join("$$$"),
          vod_play_url: named.map((r) => dmRoad(r.eps, name, year)).join("$$$"),
        },
      ],
    };
  },

  async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
    const dm = dmOf(id, ctx.danmakuProxy);
    const url = absUrl(dm.id, `${HOST}/`);
    if (/\.(m3u8|mp4)(\?|$)/i.test(url)) {
      return {
        parse: 0,
        url,
        danmaku: dm.danmaku,
        header: { "User-Agent": MOBILE_UA, Referer: `${HOST}/` },
      };
    }
    const html = await getHtml(url);
    const pa = playerAaaa(html);
    if (pa?.url) {
      const u = decodePlayer(pa.url);
      if (/^https?:\/\//i.test(u)) {
        if (/\.(m3u8|mp4)(\?|$)/i.test(u)) {
          return {
            parse: 0,
            url: u,
            danmaku: dm.danmaku,
            header: { "User-Agent": MOBILE_UA, Referer: url },
          };
        }
        try {
          const m2 = mediaOf(await getHtml(u, url));
          if (m2) {
            return {
              parse: 0,
              url: m2,
              danmaku: dm.danmaku,
              header: { "User-Agent": MOBILE_UA, Referer: u },
            };
          }
        } catch {
          // fall through to parse: 1
        }
        return { parse: 1, url: u, danmaku: dm.danmaku };
      }
    }
    const m = mediaOf(html);
    if (m) {
      return {
        parse: 0,
        url: m,
        danmaku: dm.danmaku,
        header: { "User-Agent": MOBILE_UA, Referer: url },
      };
    }
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
