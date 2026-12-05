import { sevenSeFun } from "./sites/7sefun";
import { girigirilove } from "./sites/girigirilove";
import { ikun, maoyan } from "./sites/maccms";
import { mxdm } from "./sites/mxdm";
import { nuomi } from "./sites/nuomi";
import { xfdmnext } from "./sites/xfdmnext";
import type { SiteContext, SiteProvider } from "./types";
import { parseExtParam } from "./utils";

const PROVIDERS: Record<string, SiteProvider> = {
  xfdmnext,
  "7sefun": sevenSeFun,
  mxdm,
  girigirilove,
  nuomi,
  maoyan,
  ikun,
};

const DEFAULT_DANMAKU_PROXY = "https://danmu.hcxdm26.dpdns.org/danmu2026x";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(
  data: unknown,
  status = 200,
  cacheControl = "public, max-age=120",
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      ...CORS_HEADERS,
    },
  });
}

async function readQueryParams(request: Request, url: URL): Promise<URLSearchParams> {
  const params = new URLSearchParams(url.searchParams);
  if (request.method === "POST") {
    const ct = (request.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("application/x-www-form-urlencoded")) {
      const bodyText = await request.text();
      const form = new URLSearchParams(bodyText);
      for (const [k, v] of form.entries()) {
        if (!params.has(k)) params.set(k, v);
      }
    }
  }
  return params;
}

async function dispatchT4(
  provider: SiteProvider,
  params: URLSearchParams,
  ctx: SiteContext,
): Promise<{ payload: unknown; cacheable: boolean; action: string }> {
  const playId = params.get("play");
  if (playId !== null && playId !== "") {
    const flag = params.get("flag") || "";
    const payload = await provider.play(flag, playId, ctx);
    return { payload, cacheable: false, action: "play" };
  }

  const ids = params.get("ids");
  if (ids !== null && ids !== "") {
    const firstId = ids.split(",")[0].trim();
    const payload = await provider.detail(firstId, ctx);
    return { payload, cacheable: true, action: "detail" };
  }

  const wd = params.get("wd");
  if (wd !== null && wd !== "") {
    const pg = parseInt(params.get("pg") || "1", 10) || 1;
    const payload = await provider.search(wd, pg, ctx);
    return { payload, cacheable: true, action: "search" };
  }

  const tid = params.get("t");
  if (tid !== null && tid !== "") {
    const pg = parseInt(params.get("pg") || "1", 10) || 1;
    const extend = parseExtParam(params.get("ext") || params.get("f"));
    const payload = await provider.category(tid, pg, extend, ctx);
    return { payload, cacheable: true, action: "category" };
  }

  const payload = await provider.home(ctx);
  return { payload, cacheable: true, action: "home" };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/" || path === "/health") {
      return jsonResponse(
        {
          ok: true,
          service: "tvbox-t4-api",
          sites: Object.entries(PROVIDERS).map(([slug, p]) => ({
            key: p.key,
            name: p.name,
            type: 4,
            api: `${url.origin}/t4/${slug}`,
          })),
        },
        200,
        "public, max-age=300",
      );
    }

    const m = /^\/t4\/([A-Za-z0-9_-]+)$/.exec(path);
    if (!m) {
      return jsonResponse({ error: "Not Found", path }, 404, "no-store");
    }

    const slug = m[1].toLowerCase();
    const provider = PROVIDERS[slug];
    if (!provider) {
      return jsonResponse(
        { error: "Unknown site", site: slug, available: Object.keys(PROVIDERS) },
        404,
        "no-store",
      );
    }

    const params = await readQueryParams(request, url);
    const isPlay = Boolean(params.get("play"));
    const cacheKey = new Request(url.toString(), { method: "GET" });
    const cache = caches.default;

    if (request.method === "GET" && !isPlay) {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    }

    const started = Date.now();
    const siteCtx: SiteContext = {
      danmakuProxy: env.DANMAKU_PROXY || DEFAULT_DANMAKU_PROXY,
    };

    try {
      const { payload, cacheable, action } = await dispatchT4(provider, params, siteCtx);
      const response = jsonResponse(
        payload,
        200,
        cacheable ? "public, max-age=120" : "no-store",
      );
      if (request.method === "GET" && cacheable) {
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
      }
      console.log(
        JSON.stringify({
          event: "t4_ok",
          site: slug,
          action,
          ms: Date.now() - started,
        }),
      );
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        JSON.stringify({
          event: "t4_error",
          site: slug,
          path,
          ms: Date.now() - started,
          error: message,
        }),
      );
      return jsonResponse(
        { code: 500, msg: message, list: [] },
        502,
        "no-store",
      );
    }
  },
} satisfies ExportedHandler<Env>;
