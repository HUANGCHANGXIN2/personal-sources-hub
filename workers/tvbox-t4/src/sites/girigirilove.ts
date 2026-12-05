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
import { cleanText, dmOf, dmRoad, fetchJson, MOBILE_UA } from "../utils";

const API = "https://m3u8.girigirilove.com/api.php/Vod";
const REFERER = "https://ani.girigirilove.com/";
const PAGE_SIZE = 24;

const CLASSES: VodClass[] = [
  { type_id: "all", type_name: "全部" },
  { type_id: "2", type_name: "日漫" },
  { type_id: "21", type_name: "剧场版" },
  { type_id: "3", type_name: "美漫" },
  { type_id: "20", type_name: "真人" },
  { type_id: "24", type_name: "副音轨" },
  { type_id: "26", type_name: "舞台LIVE" },
];

const GENRES = [
  "奇幻", "剧情", "校园", "冒险", "日常", "热血", "科幻",
  "异世界", "悬疑", "恐怖", "运动", "音乐", "魔法",
];
const SEASONS = ["一月", "四月", "七月", "十月"];
const YEARS = Array.from({ length: 12 }, (_, i) => String(2026 - i));

interface GiriRow {
  vod_id: number | string;
  vod_name?: string;
  vod_pic?: string;
  vod_remarks?: string;
  vod_year?: string;
  vod_area?: string;
  vod_blurb?: string;
  vod_content?: string;
  vod_play_from?: string;
  vod_play_url?: string;
}

interface GiriListResp {
  info?: {
    total?: number | string;
    rows?: GiriRow[];
  };
}

interface GiriDetailResp {
  info?: GiriRow;
}

function listUrl(params: Record<string, string | number>): string {
  const q = Object.entries(params)
    .filter(([, v]) => v !== "" && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `${API}/get_list?${q}`;
}

function toVod(row: GiriRow): VodItem {
  return {
    vod_id: String(row.vod_id),
    vod_name: cleanText(row.vod_name),
    vod_pic: row.vod_pic || "",
    vod_remarks: cleanText(row.vod_remarks),
    vod_year: row.vod_year || "",
    vod_area: row.vod_area || "",
  };
}

async function queryList(
  tid: string,
  pg: number,
  extend: Record<string, string>,
): Promise<CategoryResponse> {
  const page = Math.max(1, pg || 1);
  const params: Record<string, string | number> = {
    vod_name: "",
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
  if (tid && tid !== "all") params.type_id = tid;
  if (extend.genre) params.vod_class = extend.genre;
  if (extend.season) params.vod_area = extend.season;
  if (extend.year) params.vod_year = extend.year;
  const d = await fetchJson<GiriListResp>(listUrl(params), {
    headers: { "User-Agent": MOBILE_UA, Referer: REFERER },
  });
  const rows = d?.info?.rows || [];
  const total = parseInt(String(d?.info?.total ?? rows.length), 10) || rows.length;
  return {
    page,
    pagecount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    limit: PAGE_SIZE,
    total,
    list: rows.map(toVod),
  };
}

export const girigirilove: SiteProvider = {
  key: "girigirilove",
  name: "动漫｜giriGiriLove",

  async home(): Promise<HomeResponse> {
    const filters: Record<string, FilterDef[]> = {};
    const f: FilterDef[] = [
      { key: "genre", name: "类型", value: [{ n: "全部", v: "" }, ...GENRES.map((g) => ({ n: g, v: g }))] },
      { key: "season", name: "季度", value: [{ n: "全部", v: "" }, ...SEASONS.map((s) => ({ n: s, v: s }))] },
      { key: "year", name: "时间", value: [{ n: "全部", v: "" }, ...YEARS.map((y) => ({ n: y, v: y }))] },
    ];
    for (const c of CLASSES) filters[c.type_id] = f;
    let list: VodItem[] = [];
    try {
      list = (await queryList("all", 1, {})).list;
    } catch {
      list = [];
    }
    return { class: CLASSES, filters, list };
  },

  async category(tid, pg, extend): Promise<CategoryResponse> {
    return queryList(tid, pg, extend);
  },

  async search(wd, pg): Promise<SearchResponse> {
    const page = Math.max(1, pg || 1);
    const d = await fetchJson<GiriListResp>(
      listUrl({ vod_name: wd || "", offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE }),
      { headers: { "User-Agent": MOBILE_UA, Referer: REFERER } },
    );
    const rows = d?.info?.rows || [];
    const total = parseInt(String(d?.info?.total ?? rows.length), 10) || rows.length;
    return { page, pagecount: Math.max(1, Math.ceil(total / PAGE_SIZE)), list: rows.map(toVod) };
  },

  async detail(id): Promise<DetailResponse> {
    const d = await fetchJson<GiriDetailResp>(
      `${API}/get_detail?vod_id=${encodeURIComponent(id)}`,
      { headers: { "User-Agent": MOBILE_UA, Referer: REFERER } },
    );
    const info = d?.info || { vod_id: id };
    const from = String(info.vod_play_from || "").split("$$$");
    const urls = String(info.vod_play_url || "").split("$$$");
    const title = cleanText(info.vod_name);
    const year = info.vod_year || "";
    return {
      list: [
        {
          vod_id: String(info.vod_id || id),
          vod_name: title,
          vod_pic: info.vod_pic || "",
          vod_remarks: cleanText(info.vod_remarks),
          vod_year: year,
          vod_area: info.vod_area || "",
          vod_content: cleanText(String(info.vod_blurb || info.vod_content || "").replace(/<[^>]+>/g, "")).slice(0, 500),
          vod_play_from: from.join("$$$"),
          vod_play_url: urls.map((u) => dmRoad(u, title, year)).join("$$$"),
        },
      ],
    };
  },

  async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
    const dm = dmOf(id, ctx.danmakuProxy);
    const url = dm.id;
    if (/\.(mp4|m3u8)(\?|$)/i.test(url)) {
      return {
        parse: 0,
        url,
        danmaku: dm.danmaku,
        header: { "User-Agent": MOBILE_UA, Referer: REFERER },
      };
    }
    return {
      parse: 1,
      url: `https://pl.girigirilove.com/addons/aplyer/atom.php?key=0&url=${encodeURIComponent(url)}`,
      danmaku: dm.danmaku,
    };
  },
};
