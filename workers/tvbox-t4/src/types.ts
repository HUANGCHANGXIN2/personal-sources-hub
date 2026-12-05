export interface VodClass {
  type_id: string;
  type_name: string;
}

export interface FilterValue {
  n: string;
  v: string;
}

export interface FilterDef {
  key: string;
  name: string;
  value: FilterValue[];
}

export interface VodItem {
  vod_id: string;
  vod_name: string;
  vod_pic: string;
  vod_remarks?: string;
  vod_year?: string;
  vod_area?: string;
  vod_content?: string;
  vod_play_from?: string;
  vod_play_url?: string;
}

export interface HomeResponse {
  class: VodClass[];
  filters?: Record<string, FilterDef[]>;
  list?: VodItem[];
}

export interface CategoryResponse {
  page: number;
  pagecount: number;
  limit: number;
  total: number;
  list: VodItem[];
}

export interface SearchResponse {
  page?: number;
  pagecount?: number;
  list: VodItem[];
}

export interface DetailResponse {
  list: VodItem[];
}

export interface PlayResponse {
  parse: number;
  jx?: number;
  url: string;
  header?: Record<string, string>;
  danmaku?: string;
}

export interface SiteContext {
  danmakuProxy: string;
}

export interface SiteProvider {
  key: string;
  name: string;
  home(ctx: SiteContext): Promise<HomeResponse>;
  category(
    tid: string,
    pg: number,
    extend: Record<string, string>,
    ctx: SiteContext,
  ): Promise<CategoryResponse>;
  search(wd: string, pg: number, ctx: SiteContext): Promise<SearchResponse>;
  detail(id: string, ctx: SiteContext): Promise<DetailResponse>;
  play(flag: string, id: string, ctx: SiteContext): Promise<PlayResponse>;
}
