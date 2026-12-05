export const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB guard against unbounded upstream responses

export function cleanText(s: string | undefined | null): string {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export function absUrl(u: string | undefined | null, base: string): string {
  const raw = String(u ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return "https:" + raw;
  try {
    return new URL(raw, base).href;
  } catch {
    return raw;
  }
}

export function epNum(label: string | undefined | null, idx: number): number {
  const s = String(label ?? "");
  const m =
    s.match(/第\s*(\d{1,4})\s*[集话話期回]/) ||
    s.match(/(?:^|[^a-z])e[p]?\s*(\d{1,4})/i) ||
    s.match(/^\D{0,4}?(\d{1,4})(?![\dpk])\D{0,4}$/i);
  return m ? parseInt(m[1], 10) : idx + 1;
}

export function dmSuffix(
  title: string | undefined,
  year: string | number | undefined,
  ep: number | string | undefined,
): string {
  return `@@dm@@${encodeURIComponent(title || "")}|${year || ""}|${ep || 1}`;
}

export function dmOf(
  id: string,
  danmakuProxy: string,
): { id: string; danmaku: string } {
  const s = String(id ?? "");
  const i = s.indexOf("@@dm@@");
  if (i < 0) return { id: s, danmaku: "" };
  const p = s.slice(i + 6).split("|");
  const base = danmakuProxy.replace(/\/+$/, "");
  return {
    id: s.slice(0, i),
    danmaku: `${base}/dm?title=${p[0] || ""}&year=${p[1] || ""}&ep=${p[2] || "1"}`,
  };
}

export function dmRoad(
  road: string,
  title: string | undefined,
  year: string | number | undefined,
): string {
  return road
    .split("#")
    .filter(Boolean)
    .map((e, i) => e + dmSuffix(title, year, epNum(e.split("$")[0], i)))
    .join("#");
}

export function mediaOf(html: string): string {
  const h = String(html || "")
    .replace(/\\\//g, "/")
    .replace(/\\u0026/g, "&");
  const m = h.match(
    /https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i,
  );
  return m ? m[0] : "";
}

async function readBoundedText(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > MAX_BODY_BYTES) {
        const remain = MAX_BODY_BYTES - total;
        if (remain > 0) chunks.push(value.subarray(0, remain));
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

export async function fetchText(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<{ status: number; ok: boolean; text: string }> {
  const { timeoutMs = 15000, headers, ...rest } = init;
  const h = new Headers(headers);
  if (!h.has("User-Agent")) h.set("User-Agent", MOBILE_UA);
  const res = await fetch(url, {
    ...rest,
    headers: h,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await readBoundedText(res);
  return { status: res.status, ok: res.ok, text };
}

export async function fetchJson<T = unknown>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T | null> {
  const r = await fetchText(url, init);
  if (!r.text) return null;
  try {
    return JSON.parse(r.text) as T;
  } catch {
    return null;
  }
}

export function decodeBase64Utf8(input: string): string {
  const norm = input.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  const padded = norm + "=".repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8").decode(bytes);
}

export function parseExtParam(raw: string | null): Record<string, string> {
  if (!raw) return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};
  const candidates: string[] = [];
  if (trimmed.startsWith("{")) {
    candidates.push(trimmed);
  } else {
    try {
      candidates.push(decodeBase64Utf8(trimmed));
    } catch {
      // ignore invalid base64
    }
    try {
      const dec = decodeURIComponent(trimmed);
      if (dec.startsWith("{")) candidates.push(dec);
      else candidates.push(decodeBase64Utf8(dec));
    } catch {
      // ignore
    }
  }
  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (v !== undefined && v !== null && String(v) !== "") {
            out[k] = String(v);
          }
        }
        return out;
      }
    } catch {
      // try next candidate
    }
  }
  return {};
}
