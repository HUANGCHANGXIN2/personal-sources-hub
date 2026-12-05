import type {
  CategoryResponse,
  DetailResponse,
  FilterDef,
  HomeResponse,
  PlayResponse,
  SearchResponse,
  SiteContext,
  SiteProvider,
  VodItem,
} from "../types";
import { cleanText, dmOf, dmRoad, fetchJson, MOBILE_UA } from "../utils";

export interface MacCmsGroup {
  id: string;
  name: string;
  subs: Array<[number, string]>;
}

interface MacCmsVod {
  vod_id: number | string;
  vod_name?: string;
  vod_pic?: string;
  vod_year?: string | number;
  vod_area?: string;
  vod_remarks?: string;
  vod_time?: string;
  vod_content?: string;
  vod_play_from?: string;
  vod_play_url?: string;
}

interface MacCmsResp {
  pagecount?: number | string;
  total?: number | string;
  list?: MacCmsVod[];
}

const AREAS = [
  "中国大陆", "中国香港", "中国台湾", "美国", "日本",
  "韩国", "英国", "法国", "印度", "泰国",
];
const YEARS = [
  "2026", "2025", "2024", "2023", "2022", "2021",
  "2020", "2019", "2018", "2017", "2016", "2015",
];

function isDirect(u: string): boolean {
  return /\.(m3u8|mp4)(\?|$)/i.test(u || "");
}

function isShare(u: string): boolean {
  return /\/s\/|pan\.|quark\.cn|aliyun|alipan|uc\.cn|115\.com|123pan/i.test(u || "");
}

function toVod(x: MacCmsVod): VodItem {
  const pic = String(x.vod_pic || "");
  return {
    vod_id: String(x.vod_id),
    vod_name: cleanText(x.vod_name),
    vod_pic: pic.startsWith("//") ? `https:${pic}` : pic,
    vod_year: x.vod_year ? String(x.vod_year) : "",
    vod_remarks: cleanText(x.vod_remarks),
  };
}

function passFilter(x: MacCmsVod, area: string, year: string): boolean {
  if (area && !String(x.vod_area || "").includes(area)) return false;
  if (year === "earlier" && !(parseInt(String(x.vod_year || ""), 10) < 2015)) return false;
  return true;
}

export function createMacCmsProvider(cfg: {
  key: string;
  name: string;
  apiUrl: string;
  groups: MacCmsGroup[];
}): SiteProvider {
  const { key, name, apiUrl, groups } = cfg;

  async function queryApi(params: Record<string, string | number>): Promise<MacCmsResp> {
    const qs = Object.entries(params)
      .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
      .join("&");
    const d = await fetchJson<MacCmsResp>(`${apiUrl}?${qs}`, {
      headers: { "User-Agent": MOBILE_UA },
    });
    return d || {};
  }

  return {
    key,
    name,

    async home(): Promise<HomeResponse> {
      const filters: Record<string, FilterDef[]> = {};
      for (const g of groups) {
        filters[g.id] = [
          {
            key: "sub",
            name: "类型",
            value: [
              { n: "全部", v: "" },
              ...g.subs.map((s) => ({ n: s[1], v: String(s[0]) })),
            ],
          },
          {
            key: "area",
            name: "地区",
            value: [{ n: "全部", v: "" }, ...AREAS.map((a) => ({ n: a, v: a }))],
          },
          {
            key: "year",
            name: "时间",
            value: [
              { n: "全部", v: "" },
              ...YEARS.map((y) => ({ n: y, v: y })),
              { n: "更早", v: "earlier" },
            ],
          },
        ];
      }
      let list: VodItem[] = [];
      try {
        const d = await queryApi({ ac: "detail", pg: 1 });
        list = (d.list || []).map(toVod);
      } catch {
        list = [];
      }
      return {
        class: groups.map((g) => ({ type_id: g.id, type_name: g.name })),
        filters,
        list,
      };
    },

    async category(tid, pg, extend): Promise<CategoryResponse> {
      const page = Math.max(1, pg || 1);
      const g = groups.find((x) => x.id === tid) || groups[0];
      const sub = extend.sub || "";
      const area = extend.area || "";
      const year = extend.year || "";
      const leaves = sub ? [sub] : g.subs.map((s) => String(s[0]));

      const pages = await Promise.all(
        leaves.map(async (leaf) => {
          const params: Record<string, string | number> = { ac: "detail", t: leaf, pg: page };
          if (year && year !== "earlier") params.year = year;
          try {
            return await queryApi(params);
          } catch {
            return {};
          }
        }),
      );

      let merged: MacCmsVod[] = [];
      let pagecount = 1;
      let total = 0;
      for (const d of pages) {
        pagecount = Math.max(pagecount, Number(d.pagecount || 1));
        total += Number(d.total || 0);
        if (Array.isArray(d.list)) {
          merged = merged.concat(d.list.filter((x) => passFilter(x, area, year)));
        }
      }
      const seen = new Set<string>();
      merged = merged.filter((x) => {
        const id = String(x.vod_id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      merged.sort((a, b) => String(b.vod_time || "").localeCompare(String(a.vod_time || "")));

      return {
        page,
        pagecount,
        limit: 30,
        total,
        list: merged.slice(0, 60).map(toVod),
      };
    },

    async search(wd, pg): Promise<SearchResponse> {
      const page = Math.max(1, pg || 1);
      const d = await queryApi({ ac: "detail", wd, pg: page });
      return {
        page,
        pagecount: Math.max(1, Number(d.pagecount || 1)),
        list: (d.list || []).map(toVod),
      };
    },

    async detail(id): Promise<DetailResponse> {
      const d = await queryApi({ ac: "detail", ids: id });
      const x = (d.list || [])[0] || { vod_id: id };
      const froms = String(x.vod_play_from || "").split("$$$");
      const roads = String(x.vod_play_url || "").split("$$$");
      const lines: Array<{ name: string; url: string; direct: number }> = [];

      roads.forEach((road, i) => {
        const eps = road.split("#").filter(Boolean);
        if (!eps.length) return;
        const firstUrl = eps[0].includes("$") ? eps[0].split("$")[1] : eps[0];
        lines.push({
          name: froms[i] || `线路${lines.length + 1}`,
          url: dmRoad(road, x.vod_name, x.vod_year),
          direct: isDirect(firstUrl) ? 1 : 0,
        });
      });
      lines.sort((a, b) => b.direct - a.direct);

      const pic = String(x.vod_pic || "");
      return {
        list: [
          {
            vod_id: String(x.vod_id || id),
            vod_name: cleanText(x.vod_name),
            vod_pic: pic.startsWith("//") ? `https:${pic}` : pic,
            vod_year: x.vod_year ? String(x.vod_year) : "",
            vod_remarks: cleanText(x.vod_remarks),
            vod_content: cleanText(String(x.vod_content || "").replace(/<[^>]+>/g, "")),
            vod_play_from: lines.map((l) => l.name).join("$$$"),
            vod_play_url: lines.map((l) => l.url).join("$$$"),
          },
        ],
      };
    },

    async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
      const dm = dmOf(id, ctx.danmakuProxy);
      if (isDirect(dm.id)) {
        return {
          parse: 0,
          url: dm.id,
          danmaku: dm.danmaku,
          header: { "User-Agent": MOBILE_UA },
        };
      }
      if (isShare(dm.id)) {
        return { parse: 0, url: dm.id, danmaku: dm.danmaku };
      }
      return { parse: 1, url: dm.id, danmaku: dm.danmaku };
    },
  };
}

export const maoyan = createMacCmsProvider({
  key: "maoyan",
  name: "影视｜猫眼",
  apiUrl: "https://www.maoyanzy.com/api.php/provide/vod",
  groups: [
    {
      id: "movie",
      name: "电影",
      subs: [
        [6, "动作"], [7, "喜剧"], [8, "爱情"], [9, "科幻"], [10, "恐怖"],
        [11, "剧情"], [12, "战争"], [20, "惊悚"], [22, "古装"], [24, "悬疑"],
        [25, "犯罪"], [27, "纪录"], [29, "动画"], [54, "奇幻"],
      ],
    },
    {
      id: "tv",
      name: "连续剧",
      subs: [
        [13, "国产"], [14, "香港"], [15, "韩国"], [16, "欧美"],
        [30, "台湾"], [31, "日本"], [32, "海外"], [33, "泰国"],
      ],
    },
    {
      id: "variety",
      name: "综艺",
      subs: [[34, "大陆"], [35, "港台"], [36, "日韩"], [37, "欧美"]],
    },
    {
      id: "anime",
      name: "动漫",
      subs: [[38, "国产"], [40, "日韩"], [39, "欧美"]],
    },
  ],
});

export const ikun = createMacCmsProvider({
  key: "ikun",
  name: "影视｜ikun",
  apiUrl: "https://ikunzyapi.com/api.php/provide/vod",
  groups: [
    {
      id: "movie",
      name: "电影",
      subs: [
        [6, "动作"], [7, "喜剧"], [8, "爱情"], [9, "科幻"], [10, "恐怖"],
        [11, "剧情"], [12, "战争"], [13, "惊悚"], [15, "古装"], [17, "悬疑"],
        [18, "犯罪"], [20, "纪录"], [22, "动画"],
      ],
    },
    {
      id: "tv",
      name: "连续剧",
      subs: [
        [23, "国产"], [24, "香港"], [25, "韩国"], [26, "欧美"],
        [27, "台湾"], [28, "日本"], [29, "海外"], [30, "泰国"],
      ],
    },
    {
      id: "variety",
      name: "综艺",
      subs: [[31, "大陆"], [32, "港台"], [33, "日韩"], [34, "欧美"]],
    },
    {
      id: "anime",
      name: "动漫",
      subs: [[35, "国产"], [37, "日本"], [36, "欧美"]],
    },
  ],
});
