/**
 * Transport primitives shared by the SDK client.
 *
 * Kept in one small module so the request loop in `./client` stays readable and
 * every helper can be tree-shaken independently.
 */
import { assertHttpOrigin, assertSafePath, sanitizeQuery } from "./sanitize";
import type { JsonObject, QueryParams } from "./types";

/** HTTP statuses worth retrying with backoff. */
export const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Body fields that are also forwarded as query parameters on the wire. */
const QUERY_FIELDS = ["maxResults", "nextToken"] as const;

function splitFragment(path: string): { readonly head: string; readonly hash: string } {
  const at = path.indexOf("#");
  return at === -1 ? { head: path, hash: "" } : { head: path.slice(0, at), hash: path.slice(at) };
}

/** Appends defined query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, query?: QueryParams): string {
  const safe = sanitizeQuery(query);
  if (safe === undefined) {
    return path;
  }
  const { head, hash } = splitFragment(path);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(safe)) {
    params.set(key, String(value));
  }
  const search = params.toString();
  if (search.length === 0) {
    return path;
  }
  return `${head}${head.includes("?") ? "&" : "?"}${search}${hash}`;
}

/** Resolves `path` against `baseUrl`, refusing anything that escapes its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertHttpOrigin(baseUrl);
  const normalized = assertSafePath(path.replace(/\\/g, "/"));
  const candidate = new URL(normalized, base);
  if (candidate.origin !== base.origin) {
    throw new Error(`refusing to request foreign origin ${candidate.origin}`);
  }
  if (candidate.username !== "" || candidate.password !== "") {
    throw new Error("refusing to request a URL with embedded credentials");
  }
  return candidate.toString();
}

/** Parses a response body, falling back to the raw text when it is not JSON. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Waits `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Backoff for `attempt`, honouring a numeric `Retry-After` header when present. */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/** Extracts the pagination fields of `body` as query parameters. */
export function queryOf(body: JsonObject): QueryParams {
  const query: QueryParams = {};
  for (const field of QUERY_FIELDS) {
    const value = body[field];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[field] = value;
    }
  }
  return query;
}
