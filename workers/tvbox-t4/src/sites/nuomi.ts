import * as cheerio from "cheerio";
import type {
  CategoryResponse,
  DetailResponse,
  HomeResponse,
  PlayResponse,
  SearchResponse,
  SiteContext,
  SiteProvider,
  VodClass,
  VodItem,
} from "../types";
import { absUrl, cleanText, dmOf, dmRoad, fetchText, mediaOf, MOBILE_UA } from "../utils";

const HOST = "https://v.nmvod.cn";

const CLASSES: VodClass[] = [
  { type_id: "1", type_name: "电影" },
  { type_id: "2", type_name: "连续剧" },
  { type_id: "4", type_name: "综艺" },
  { type_id: "3", type_name: "动漫" },
  { type_id: "67", type_name: "伦理" },
];

async function getHtml(url: string, referer?: string): Promise<string> {
  const r = await fetchText(url, {
    headers: { "User-Agent": MOBILE_UA, Referer: referer || `${HOST}/` },
  });
  return r.text;
}

async function postHtml(url: string, body: string): Promise<string> {
  const r = await fetchText(url, {
    method: "POST",
    headers: {
      "User-Agent": MOBILE_UA,
      Referer: `${HOST}/`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  return r.text;
}

function parseCards(html: string): VodItem[] {
  const $ = cheerio.load(html);
  const list: VodItem[] = [];
  const seen = new Set<string>();
  $("ul.stui-vodlist li").each((_, el) => {
    const item = $(el);
    const thumb = item.find("a.stui-vodlist__thumb").first();
    const h4a = item.find("h4 a").first();
    const link = absUrl(thumb.attr("href") || h4a.attr("href"), `${HOST}/`);
    const name = cleanText(h4a.attr("title") || h4a.text() || thumb.attr("title"));
    if (!link || !name || !link.includes("/edu-") || seen.has(link)) return;
    seen.add(link);
    const img = item.find("img").first();
    const pic = absUrl(
      thumb.attr("data-original") || img.attr("data-original") || img.attr("src"),
      `${HOST}/`,
    );
    list.push({
      vod_id: link,
      vod_name: name,
      vod_pic: pic,
      vod_remarks: cleanText(item.find(".pic-text").first().text()),
    });
  });
  return list;
}

function parseSearchCards(html: string): VodItem[] {
  const $ = cheerio.load(html);
  const list: VodItem[] = [];
  const seen = new Set<string>();
  $("ul.stui-vodlist__media li").each((_, el) => {
    const item = $(el);
    const h3a = item.find("h3.title a").first();
    const thumb = item.find("a.stui-vodlist__thumb").first();
    const link = absUrl(h3a.attr("href") || thumb.attr("href"), `${HOST}/`);
    const name = cleanText(h3a.text() || h3a.attr("title"));
    if (!link || !name || !link.includes("/edu-") || seen.has(link)) return;
    seen.add(link);
    const img = item.find("img").first();
    const pic = absUrl(
      thumb.attr("data-original") || img.attr("data-original") || img.attr("src"),
      `${HOST}/`,
    );
    list.push({
      vod_id: link,
      vod_name: name,
      vod_pic: pic,
      vod_remarks: cleanText(item.find(".pic-text").first().text()),
    });
  });
  return list;
}

export const nuomi: SiteProvider = {
  key: "nuomi",
  name: "影视｜糯米",

  async home(): Promise<HomeResponse> {
    let list: VodItem[] = [];
    try {
      list = parseCards(await getHtml(`${HOST}/list/1.html`));
    } catch {
      list = [];
    }
    return { class: CLASSES, list };
  },

  async category(tid, pg): Promise<CategoryResponse> {
    const page = Math.max(1, pg || 1);
    const cat = tid || "1";
    const url = page <= 1 ? `${HOST}/list/${cat}.html` : `${HOST}/list/${cat}_${page}.html`;
    const list = parseCards(await getHtml(url));
    return {
      page,
      pagecount: page + (list.length ? 1 : 0),
      limit: list.length,
      total: list.length,
      list,
    };
  },

  async search(wd): Promise<SearchResponse> {
    const html = await postHtml(`${HOST}/search.php`, `searchword=${encodeURIComponent(wd)}`);
    const list = parseSearchCards(html);
    return { list: list.length ? list : parseCards(html) };
  },

  async detail(id): Promise<DetailResponse> {
    const url = absUrl(id, `${HOST}/`);
    const html = await getHtml(url);
    const $ = cheerio.load(html);
    const title = cleanText($("h1").first().text() || $("title").first().text().split("-")[0]);
    const img = $(".stui-content__thumb img").first().length
      ? $(".stui-content__thumb img").first()
      : $("img.lazyload").first();
    const pic = absUrl(img.attr("data-original") || img.attr("src"), url);
    const content = cleanText(
      $(".detail-content").first().text() || $(".stui-content__desc").first().text(),
    ).slice(0, 300);
    const year = (html.match(/(?:年份|年代)[：:]\s*(?:<[^>]+>\s*)*(\d{4})/) || [])[1] || "";

    const tabs: string[] = [];
    const roads: string[] = [];
    $("ul.stui-content__playlist").each((idx, ul) => {
      const eps: string[] = [];
      $(ul)
        .find("li a")
        .each((_, a) => {
          const epName = cleanText($(a).text());
          const epUrl = absUrl($(a).attr("href"), url);
          if (epName && epUrl && epUrl.includes("/gov-")) {
            eps.push(`${epName}$${epUrl}`);
          }
        });
      if (eps.length) {
        tabs.push(`线路${idx + 1}`);
        roads.push(eps.join("#"));
      }
    });

    return {
      list: [
        {
          vod_id: url,
          vod_name: title,
          vod_pic: pic,
          vod_year: year,
          vod_remarks: "",
          vod_content: content,
          vod_play_from: tabs.join("$$$"),
          vod_play_url: roads.map((r) => dmRoad(r, title, year)).join("$$$"),
        },
      ],
    };
  },

  async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
    const dm = dmOf(id, ctx.danmakuProxy);
    const url = absUrl(dm.id, `${HOST}/`);
    const html = await getHtml(url);
    const direct = mediaOf(html);
    if (direct) {
      return {
        parse: 0,
        url: direct,
        danmaku: dm.danmaku,
        header: { "User-Agent": MOBILE_UA, Referer: url },
      };
    }
    const $ = cheerio.load(html);
    const ifr = $("iframe").first().attr("src");
    if (ifr) {
      const ifrUrl = absUrl(ifr, url);
      try {
        const m2 = mediaOf(await getHtml(ifrUrl, url));
        if (m2) {
          return {
            parse: 0,
            url: m2,
            danmaku: dm.danmaku,
            header: { "User-Agent": MOBILE_UA, Referer: ifrUrl },
          };
        }
      } catch {
        // fall through to parse: 1
      }
      return { parse: 1, url: ifrUrl, danmaku: dm.danmaku };
    }
    return { parse: 1, url, danmaku: dm.danmaku };
  },
};
