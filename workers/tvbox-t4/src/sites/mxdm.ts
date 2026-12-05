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
import { absUrl, cleanText, dmOf, dmRoad, fetchText, mediaOf, MOBILE_UA } from "../utils";

const HOST = "https://www.880nnn.com";

const CLASSES: VodClass[] = [
  { type_id: "riman", type_name: "日本动漫" },
  { type_id: "guoman", type_name: "国产动漫" },
  { type_id: "oman", type_name: "欧美动漫" },
  { type_id: "dmfilm", type_name: "动漫电影" },
];

const MX_FILTERS: FilterDef[] = [
  {
    key: "type",
    name: "类型",
    value: [
      { n: "全部", v: "" },
      { n: "国产动漫", v: "国产" },
      { n: "日韩动漫", v: "日韩" },
      { n: "欧美动漫", v: "欧美" },
      { n: "动漫电影", v: "电影" },
      { n: "剧场版", v: "剧场" },
      { n: "OVA", v: "OVA" },
    ],
  },
  {
    key: "area",
    name: "地区",
    value: [
      { n: "全部", v: "" },
      { n: "日本", v: "日本" },
      { n: "中国大陆", v: "中国大陆" },
      { n: "美国", v: "美国" },
      { n: "韩国", v: "韩国" },
      { n: "英国", v: "英国" },
      { n: "法国", v: "法国" },
    ],
  },
  {
    key: "year",
    name: "时间",
    value: [
      { n: "全部", v: "" },
      ...["2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018", "2017", "2016", "2015"].map(
        (y) => ({ n: y, v: y }),
      ),
      { n: "更早", v: "earlier" },
    ],
  },
];

async function getHtml(url: string, referer?: string): Promise<string> {
  const r = await fetchText(url, {
    headers: { "User-Agent": MOBILE_UA, Referer: referer || `${HOST}/` },
  });
  return r.text;
}

function parseCards(html: string): VodItem[] {
  const $ = cheerio.load(html);
  const list: VodItem[] = [];
  $(".search li").each((_, el) => {
    const item = $(el);
    const a = item.find("h3 a").first();
    const name = cleanText(a.text());
    const link = absUrl(a.attr("href"), `${HOST}/`);
    if (!name || !link) return;
    const m = cleanText(item.text()).match(/状态：\s*([^\s]+)/);
    const img = item.find("img.lazy").first().length ? item.find("img.lazy").first() : item.find("img").first();
    list.push({
      vod_id: link,
      vod_name: name,
      vod_pic: absUrl(img.attr("data-original") || img.attr("src"), `${HOST}/`),
      vod_remarks: m ? m[1] : "",
    });
  });
  if (!list.length) {
    $(".main li").each((_, el) => {
      const item = $(el);
      const a = item.find("a").first();
      const name = cleanText(a.attr("title") || item.find(".txt a").first().text());
      const link = absUrl(a.attr("href"), `${HOST}/`);
      if (!name || !link || !link.includes("/detail/")) return;
      const img = item.find("img.lazy").first().length ? item.find("img.lazy").first() : item.find("img").first();
      list.push({
        vod_id: link,
        vod_name: name,
        vod_pic: absUrl(img.attr("data-original") || img.attr("src"), `${HOST}/`),
        vod_remarks: cleanText(item.find(".date").first().text()),
      });
    });
  }
  return list;
}

function metaOf(html: string): { year: string; area: string; type: string } {
  const pick = (kw: string) => {
    const m = html.match(new RegExp(`${kw}：</span>([^<]+)`));
    return m ? m[1].trim() : "";
  };
  return { year: pick("年份"), area: pick("地区"), type: pick("类型") };
}

function passMX(meta: { year: string; area: string; type: string }, extend: Record<string, string>): boolean {
  if (extend.type && !meta.type.includes(extend.type)) return false;
  if (extend.area) {
    const a = extend.area;
    const ok = a === "中国大陆" ? /中国|大陆|国产/.test(meta.area) : meta.area.includes(a);
    if (!ok) return false;
  }
  if (extend.year) {
    const y = parseInt(meta.year, 10);
    if (extend.year === "earlier" ? !(y < 2015) : String(y) !== extend.year) return false;
  }
  return true;
}

export const mxdm: SiteProvider = {
  key: "MXdm",
  name: "动漫｜MX动漫",

  async home(): Promise<HomeResponse> {
    const filters: Record<string, FilterDef[]> = {};
    for (const c of CLASSES) filters[c.type_id] = MX_FILTERS;
    let list: VodItem[] = [];
    try {
      list = parseCards(await getHtml(`${HOST}/type/riman/`));
    } catch {
      list = [];
    }
    return { class: CLASSES, filters, list };
  },

  async category(tid, pg, extend): Promise<CategoryResponse> {
    const page = Math.max(1, pg || 1);
    const cat = tid || "riman";
    const filtering = Boolean(extend.type || extend.area || extend.year);
    const url = page <= 1 ? `${HOST}/type/${cat}/` : `${HOST}/type/${cat}/${page}/`;
    const items = parseCards(await getHtml(url));
    if (!filtering) {
      return {
        page,
        pagecount: page + (items.length ? 1 : 0),
        limit: items.length,
        total: items.length,
        list: items,
      };
    }
    // Check up to 16 items concurrently so we stay well within Workers subrequest quota
    const subset = items.slice(0, 16);
    const metas = await Promise.all(
      subset.map(async (it) => {
        try {
          return { it, meta: metaOf(await getHtml(absUrl(it.vod_id, `${HOST}/`))) };
        } catch {
          return { it, meta: { year: "", area: "", type: "" } };
        }
      }),
    );
    const out = metas.filter(({ meta }) => passMX(meta, extend)).map(({ it }) => it);
    return { page, pagecount: page + 1, limit: 24, total: out.length, list: out };
  },

  async search(wd): Promise<SearchResponse> {
    const html = await getHtml(`${HOST}/search/?wd=${encodeURIComponent(wd)}`);
    return { list: parseCards(html) };
  },

  async detail(id): Promise<DetailResponse> {
    const url = absUrl(id, `${HOST}/`);
    const html = await getHtml(url);
    const $ = cheerio.load(html);
    const tabs = $(".playlist .tabs a")
      .map((_, el) => cleanText($(el).text()))
      .get()
      .filter(Boolean);
    const roads: string[] = [];
    $(".playlist .row ul").each((_, ul) => {
      const eps: string[] = [];
      $(ul)
        .find("li a")
        .each((__, a) => {
          const epName = cleanText($(a).text());
          const epUrl = absUrl($(a).attr("href"), url);
          if (epName && /^https?:\/\//i.test(epUrl)) eps.push(`${epName}$${epUrl}`);
        });
      if (eps.length) roads.push(eps.join("#"));
    });
    const title = cleanText($("h2").first().text() || $("title").first().text().split("-")[0]);
    const year = metaOf(html).year;
    const img = $(".detail img").first().length ? $(".detail img").first() : $("img.lazy").first();
    return {
      list: [
        {
          vod_id: url,
          vod_name: title,
          vod_year: year,
          vod_pic: absUrl(img.attr("data-original") || img.attr("src"), url),
          vod_remarks: "",
          vod_content: cleanText($(".detail").first().text()).slice(0, 300),
          vod_play_from: roads.map((_, i) => tabs[i] || `线路${i + 1}`).join("$$$"),
          vod_play_url: roads.map((r) => dmRoad(r, title, year)).join("$$$"),
        },
      ],
    };
  },

  async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
    const dm = dmOf(id, ctx.danmakuProxy);
    const url = absUrl(dm.id, `${HOST}/`);
    const html = await getHtml(url);
    const m = mediaOf(html);
    if (m) {
      return {
        parse: 0,
        url: m,
        danmaku: dm.danmaku,
        header: { "User-Agent": MOBILE_UA, Referer: url },
      };
    }
    const $ = cheerio.load(html);
    const ifr = $("iframe").first().attr("src");
    if (ifr) {
      const iu = absUrl(ifr, url);
      try {
        const m2 = mediaOf(await getHtml(iu, url));
        if (m2) {
          return {
            parse: 0,
            url: m2,
            danmaku: dm.danmaku,
            header: { "User-Agent": MOBILE_UA, Referer: iu },
          };
        }
      } catch {
        // fall through to parse: 1
      }
      return { parse: 1, url: iu, danmaku: dm.danmaku };
    }
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
