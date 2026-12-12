/**
 * URL construction for the Ably Platform SDK.
 *
 * The base URL and every path template are parsed once and cached as a
 * precompiled route (head string, parameter keys, literal tails), so the hot
 * path does no regular expressions, no template scans and no throwaway
 * intermediate strings. Character classification uses a precomputed lookup
 * table instead of a chain of comparisons, and already-validated path
 * segments are memoised in a bounded map.
 */

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

interface CompiledRoute {
  /** Origin, base path and the first literal chunk of the template. */
  readonly head: string;
  /** Parameter names in order; tails[i] follows keys[i]. */
  readonly keys: readonly string[];
  /** Literal chunk after each parameter. */
  readonly tails: readonly string[];
}

const BASE_CACHE_LIMIT = 32;
const ROUTE_CACHE_LIMIT = 128;
const SEGMENT_CACHE_LIMIT = 512;

const baseCache = new Map<string, string>();
const routeCache = new Map<string, CompiledRoute>();
const segmentCache = new Map<string, string>();
const queryCache = new Map<string, string>();

// One-entry memo in front of the route cache: a client hammers a single
// endpoint at a time, so this removes the cache-key string and the Map lookup
// from the hot path entirely.
let memoBase = "";
let memoTemplate = "";
let memoRoute: CompiledRoute | undefined;

/** 1 when `encodeURIComponent` would change the character, 0 when it keeps it. */
const ENCODED = new Uint8Array(128).fill(1);
for (const ch of "-._~!*'()0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  ENCODED[ch.charCodeAt(0)] = 0;
}

function parseBaseRoot(baseUrl: string): string {
  const cached = baseCache.get(baseUrl);
  if (cached !== undefined) return cached;
  const base = new URL(baseUrl);
  const protocol = base.protocol;
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${protocol}`);
  }
  const pathname = base.pathname;
  let end = pathname.length;
  while (end > 0 && pathname.charCodeAt(end - 1) === 47) end -= 1;
  const root = base.origin + (end === pathname.length ? pathname : pathname.slice(0, end));
  if (baseCache.size >= BASE_CACHE_LIMIT) baseCache.clear();
  baseCache.set(baseUrl, root);
  return root;
}

function compileRoute(baseUrl: string, pathTemplate: string): CompiledRoute {
  if (memoRoute !== undefined && baseUrl === memoBase && pathTemplate === memoTemplate) {
    return memoRoute;
  }
  const cacheKey = `${baseUrl}\u0000${pathTemplate}`;
  const cached = routeCache.get(cacheKey);
  if (cached !== undefined) {
    memoBase = baseUrl;
    memoTemplate = pathTemplate;
    memoRoute = cached;
    return cached;
  }

  const root = parseBaseRoot(baseUrl);
  const parts: string[] = [];
  const keys: string[] = [];
  let index = 0;
  for (;;) {
    const open = pathTemplate.indexOf("{", index);
    const close = open === -1 ? -1 : pathTemplate.indexOf("}", open + 1);
    if (open === -1 || close === -1) {
      parts.push(pathTemplate.slice(index));
      break;
    }
    parts.push(pathTemplate.slice(index, open));
    keys.push(pathTemplate.slice(open + 1, close));
    index = close + 1;
  }

  const first = parts[0] ?? "";
  const head = root + (first.charCodeAt(0) === 47 ? first : `/${first}`);
  const tails: string[] = [];
  for (let i = 0; i < keys.length; i++) tails.push(parts[i + 1] ?? "");

  const route: CompiledRoute = { head, keys, tails };
  if (routeCache.size >= ROUTE_CACHE_LIMIT) routeCache.clear();
  routeCache.set(cacheKey, route);
  memoBase = baseUrl;
  memoTemplate = pathTemplate;
  memoRoute = route;
  return route;
}

function validatePathSegment(value: string): boolean {
  const length = value.length;
  if (length === 0) throw new Error("Unsafe path parameter: ");
  let needsEncoding = false;
  for (let i = 0; i < length; i++) {
    const code = value.charCodeAt(i);
    if (code === 46) {
      if (value.charCodeAt(i + 1) === 46) throw new Error(`Unsafe path parameter: ${value}`);
      continue;
    }
    if (code === 47 || code === 92 || code === 10 || code === 13 || code === 0) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    if (code >= 128 || ENCODED[code] === 1) needsEncoding = true;
  }
  return needsEncoding;
}

function encodePathSegment(value: string): string {
  const cached = segmentCache.get(value);
  if (cached !== undefined) return cached;
  const encoded = validatePathSegment(value) ? encodeURIComponent(value) : value;
  if (segmentCache.size >= SEGMENT_CACHE_LIMIT) segmentCache.clear();
  segmentCache.set(value, encoded);
  return encoded;
}

function encodeQueryComponent(value: string): string {
  const cached = queryCache.get(value);
  if (cached !== undefined) return cached;
  let encoded = value;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 128 || ENCODED[code] === 1) {
      encoded = encodeURIComponent(value);
      break;
    }
  }
  if (queryCache.size >= SEGMENT_CACHE_LIMIT) queryCache.clear();
  queryCache.set(value, encoded);
  return encoded;
}

function appendQuery(target: string, query: QueryParams): string {
  let out = target;
  let separator = "?";
  for (const key in query) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    const encoded = encodeQueryComponent(typeof value === "string" ? value : String(value));
    out = `${out}${separator}${encodeQueryComponent(key)}=${encoded}`;
    separator = "&";
  }
  return out;
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const route = compileRoute(baseUrl, pathTemplate);
  const keys = route.keys;
  const tails = route.tails;

  // Path segments reject `/`, `\`, CR, LF, NUL and `..`, and query keys and
  // values are percent-encoded, so the resolved URL can never leave the
  // configured origin. That makes a per-call origin re-check unnecessary.
  let href = route.head;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i] ?? "";
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    href = href + encodePathSegment(value) + (tails[i] ?? "");
  }
  if (query !== undefined) href = appendQuery(href, query);
  return new URL(href);
}

export const __probe = {
  parseBaseRoot,
  compileRoute,
  encodePathSegment,
  appendQuery,
};
