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
import { cleanText, dmOf, dmSuffix, fetchJson, MOBILE_UA } from "../utils";

const HOST = "https://next.xifanacg.com";
const REST = "https://api.xifanacg.com/rest/v1";
const KEY = "sb_publishable_OBIVAWACIX6lPXrO98_z24_HcsmalkA";

const CLASSES: VodClass[] = [
  { type_id: "all", type_name: "全部" },
  { type_id: "tv", type_name: "TV番剧" },
  { type_id: "movie", type_name: "剧场版" },
  { type_id: "ova", type_name: "OVA" },
  { type_id: "oad", type_name: "OAD" },
  { type_id: "web", type_name: "WEB" },
  { type_id: "other", type_name: "其他" },
];

const TAGS = [
  "冒险", "原创", "后宫", "喜剧", "奇幻", "小说改", "少女向", "少年向",
  "恋爱", "悬疑", "战斗", "推理", "日常", "机战", "校园", "游戏改",
  "漫画改", "百合", "科幻", "穿越", "美食", "职场", "运动", "青年向", "音乐",
];
const YEARS = Array.from({ length: 20 }, (_, i) => String(2026 - i));

function browseFilters(): FilterDef[] {
  return [
    {
      key: "tag",
      name: "题材",
      value: [{ n: "全部", v: "" }, ...TAGS.map((t) => ({ n: t, v: t }))],
    },
    {
      key: "year",
      name: "年份",
      value: [
        { n: "全部", v: "" },
        ...YEARS.map((y) => ({ n: y, v: y })),
        { n: "更早", v: "older" },
      ],
    },
    {
      key: "finished",
      name: "状态",
      value: [
        { n: "全部", v: "" },
        { n: "连载", v: "0" },
        { n: "完结", v: "1" },
      ],
    },
    {
      key: "sort",
      name: "排序",
      value: [
        { n: "默认", v: "" },
        { n: "评分最高", v: "bangumi_score" },
        { n: "发行日期", v: "release_date" },
        { n: "最热", v: "view_count" },
        { n: "最新入库", v: "created_at" },
      ],
    },
  ];
}

interface AnimeRow {
  id: number | string;
  title?: string;
  cover_url?: string;
  release_year?: number | string;
  remarks?: string;
  current_episodes?: number;
  total_episodes?: number;
  is_finished?: boolean;
  bangumi_score?: number;
  description?: string;
}

interface DetailRpc {
  anime?: AnimeRow;
  sources?: Array<{
    id: number | string;
    name?: string;
    episodes?: Array<{
      id: number | string;
      episode_number?: number;
      title?: string;
    }>;
  }>;
}

interface PlaybackRpc {
  ok?: boolean;
  url?: string;
  master_playlist?: string;
  candidates?: Array<{ source_id?: number; url?: string }>;
}

function apiHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    "User-Agent": MOBILE_UA,
    Referer: `${HOST}/`,
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    ...extra,
  };
}

function toVod(x: AnimeRow): VodItem {
  const epInfo =
    x.remarks ||
    (x.is_finished && x.total_episodes
      ? `全${x.total_episodes}集`
      : x.current_episodes
        ? `更新至${x.current_episodes}集`
        : "");
  const score = x.bangumi_score ? `评分 ${x.bangumi_score}` : "";
  return {
    vod_id: String(x.id),
    vod_name: cleanText(x.title),
    vod_pic: String(x.cover_url || "").replace("/r/1200/", "/r/400/"),
    vod_year: x.release_year ? String(x.release_year) : "",
    vod_remarks: [cleanText(epInfo), score].filter(Boolean).join(" · "),
  };
}

async function rpc<T>(name: string, body: Record<string, unknown>): Promise<T | null> {
  return fetchJson<T>(`${REST}/rpc/${name}`, {
    method: "POST",
    headers: apiHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
}

async function queryCategory(
  tid: string,
  pg: number,
  extend: Record<string, string>,
): Promise<CategoryResponse> {
  const page = Math.max(1, pg || 1);
  const pageSize = 24;
  const q: string[] = [
    "select=id,title,cover_url,release_year,remarks,current_episodes,total_episodes,is_finished,bangumi_score",
    "is_published=eq.true",
    `limit=${pageSize}`,
    `offset=${(page - 1) * pageSize}`,
  ];
  if (tid && tid !== "all") q.push(`format=eq.${encodeURIComponent(tid)}`);
  if (extend.tag) {
    const safeTag = extend.tag.replace(/["\\]/g, "");
    q.push(`meta_tags=cs.${encodeURIComponent(`{"${safeTag}"}`)}`);
  }
  if (extend.year === "older") q.push("release_year=lt.2007");
  else if (extend.year) q.push(`release_year=eq.${encodeURIComponent(extend.year)}`);
  if (extend.finished === "1") q.push("is_finished=eq.true");
  else if (extend.finished === "0") q.push("is_finished=eq.false");

  const sortMap: Record<string, string> = {
    bangumi_score: "bangumi_score.desc.nullslast,id.desc",
    release_date: "release_date.desc.nullslast,id.desc",
    view_count: "view_count.desc.nullslast,id.desc",
    created_at: "created_at.desc.nullslast,id.desc",
  };
  q.push(
    `order=${sortMap[extend.sort] || "last_episode_available_at.desc.nullslast,updated_at.desc"}`,
  );

  const rows = await fetchJson<AnimeRow[]>(`${REST}/animes?${q.join("&")}`, {
    headers: apiHeaders(),
  });
  const list = Array.isArray(rows) ? rows.map(toVod).filter((v) => v.vod_id && v.vod_name) : [];
  return {
    page,
    pagecount: page + (list.length >= pageSize ? 1 : 0),
    limit: pageSize,
    total: (page - 1) * pageSize + list.length,
    list,
  };
}

export const xfdmnext: SiteProvider = {
  key: "xfdmnext",
  name: "动漫｜稀饭动漫Next",

  async home(): Promise<HomeResponse> {
    const filters: Record<string, FilterDef[]> = {};
    const bf = browseFilters();
    for (const c of CLASSES) filters[c.type_id] = bf;
    let list: VodItem[] = [];
    try {
      const r = await queryCategory("all", 1, {});
      list = r.list;
    } catch {
      list = [];
    }
    return { class: CLASSES, filters, list };
  },

  async category(tid, pg, extend): Promise<CategoryResponse> {
    return queryCategory(tid, pg, extend);
  },

  async search(wd, pg): Promise<SearchResponse> {
    const page = Math.max(1, pg || 1);
    const d = await rpc<AnimeRow[]>("search_animes", {
      search_term: wd,
      page_number: page,
      items_per_page: 24,
    });
    const list = Array.isArray(d) ? d.map(toVod) : [];
    return { page, pagecount: page + (list.length >= 24 ? 1 : 0), list };
  },

  async detail(id): Promise<DetailResponse> {
    const d = (await rpc<DetailRpc>("get_anime_detail", { p_id: parseInt(id, 10) })) || {};
    const a = d.anime || { id };
    const names: string[] = [];
    const roads: string[] = [];
    for (const s of d.sources || []) {
      const eps: string[] = [];
      for (const ep of s.episodes || []) {
        const label =
          ep.episode_number != null ? `第${ep.episode_number}集` : cleanText(ep.title || "正片");
        eps.push(
          `${label}$${a.id}:${ep.id}:${s.id}${dmSuffix(a.title, a.release_year, ep.episode_number || eps.length + 1)}`,
        );
      }
      if (!eps.length) continue;
      names.push(cleanText(s.name) || `线路${names.length + 1}`);
      roads.push(eps.join("#"));
    }
    return {
      list: [
        {
          vod_id: String(a.id || id),
          vod_name: cleanText(a.title),
          vod_pic: a.cover_url || "",
          vod_year: a.release_year ? String(a.release_year) : "",
          vod_remarks: cleanText(a.remarks),
          vod_content: cleanText(a.description),
          vod_play_from: names.join("$$$"),
          vod_play_url: roads.join("$$$"),
        },
      ],
    };
  },

  async play(_flag, id, ctx: SiteContext): Promise<PlayResponse> {
    const dm = dmOf(id, ctx.danmakuProxy);
    const parts = dm.id.split(":");
    if (parts.length === 3) {
      const [animeId, episodeId, sourceId] = parts.map((x) => parseInt(x, 10));
      const payload: Record<string, unknown> = { action: "fallback", episode_id: episodeId };
      if (sourceId) payload.source_id = sourceId;
      const d = await fetchJson<PlaybackRpc>(
        "https://api.xifanacg.com/functions/v1/issue-web-playback",
        {
          method: "POST",
          headers: apiHeaders({ Origin: HOST, "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        },
      );
      if (d?.ok) {
        const cand =
          (d.candidates || []).find((c) => c.source_id === sourceId) || (d.candidates || [])[0];
        const url = cand?.url || d.master_playlist || d.url || "";
        if (/^https?:\/\//i.test(url)) {
          return {
            parse: 0,
            url,
            danmaku: dm.danmaku,
            header: { "User-Agent": MOBILE_UA, Referer: `${HOST}/` },
          };
        }
      }
      return { parse: 1, url: `${HOST}/anime/${animeId}/play/${episodeId}`, danmaku: dm.danmaku };
    }
    return { parse: 1, url: dm.id, danmaku: dm.danmaku };
  },
};
