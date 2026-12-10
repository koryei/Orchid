/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 *
 * The hot path is allocation-free: base origins, path templates and the
 * placeholder scanner are all cached/precompiled once, and request paths that
 * are already in canonical URL form are emitted by a single string
 * concatenation instead of round-tripping through the WHATWG `URL` parser.
 */

/** Parsed base origin reused across requests. */
interface BaseOrigin {
  readonly origin: string;
  readonly protocol: string;
}

const BASE_CACHE_LIMIT = 128;
const baseCache = new Map<string, BaseOrigin>();

function baseOriginOf(baseUrl: string): BaseOrigin {
  const cached = baseCache.get(baseUrl);
  if (cached !== undefined) {
    return cached;
  }
  const parsed = new URL(baseUrl);
  const entry: BaseOrigin = { origin: parsed.origin, protocol: parsed.protocol };
  if (baseCache.size >= BASE_CACHE_LIMIT) {
    baseCache.clear();
  }
  baseCache.set(baseUrl, entry);
  return entry;
}

/**
 * Characters that the WHATWG URL serializer leaves untouched in both the path
 * and the query of a special (http/https) URL. Apostrophes, brackets, braces,
 * backticks, carets, pipes and everything non-ASCII are deliberately excluded
 * so those inputs take the exact-but-slower `URL` round trip.
 */
const SAFE_PATH_TABLE = ((): Uint8Array => {
  const table = new Uint8Array(128);
  const allowed = "-._~!$&()*+,;=:@%/?";
  for (let i = 0; i < allowed.length; i += 1) {
    table[allowed.charCodeAt(i)] = 1;
  }
  for (let code = 48; code <= 57; code += 1) {
    table[code] = 1;
  }
  for (let code = 65; code <= 90; code += 1) {
    table[code] = 1;
  }
  for (let code = 97; code <= 122; code += 1) {
    table[code] = 1;
  }
  return table;
})();

function isCanonicalRelative(relative: string): boolean {
  const length = relative.length;
  if (length > 1 && relative.charCodeAt(1) === 47) {
    return false;
  }
  for (let i = 0; i < length; i += 1) {
    const code = relative.charCodeAt(i);
    if (code >= 128 || SAFE_PATH_TABLE[code] !== 1) {
      return false;
    }
    if (code === 47 && i + 1 < length && relative.charCodeAt(i + 1) === 46) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const relative = path.startsWith("/") ? path : `/${path}`;
  const base = baseOriginOf(baseUrl);
  if (isCanonicalRelative(relative)) {
    return base.origin + relative;
  }
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query values accepted by {@link appendQuery}. */
export type QueryValue = string | number | ReadonlyArray<string | number> | undefined;

/**
 * True when `text` is non-empty and only contains characters that the
 * `application/x-www-form-urlencoded` serializer emits verbatim.
 */
function isFormSafe(text: string): boolean {
  const length = text.length;
  if (length === 0) {
    return false;
  }
  for (let i = 0; i < length; i += 1) {
    const code = text.charCodeAt(i);
    if (
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 42 ||
      code === 45 ||
      code === 46 ||
      code === 95
    ) {
      continue;
    }
    return false;
  }
  return true;
}

function encodeQuery(params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    const items: ReadonlyArray<string | number> = Array.isArray(value)
      ? value
      : [value as string | number];
    for (const item of items) {
      const text = String(item);
      if (text === "") {
        continue;
      }
      entries.push([key, text]);
    }
  }
  return new URLSearchParams(entries).toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped, arrays are emitted as repeated keys.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const keys = Object.keys(params);
  let query = "";
  let canonical = true;
  for (let i = 0; i < keys.length && canonical; i += 1) {
    const key = keys[i] as string;
    const value = params[key];
    if (value === undefined) {
      continue;
    }
    const items: ReadonlyArray<string | number> = Array.isArray(value)
      ? value
      : [value as string | number];
    for (const item of items) {
      const text = String(item);
      if (text === "") {
        continue;
      }
      if (!isFormSafe(key) || !isFormSafe(text)) {
        canonical = false;
        break;
      }
      query = query.length === 0 ? `${key}=${text}` : `${query}&${key}=${text}`;
    }
  }
  if (!canonical) {
    query = encodeQuery(params);
  }
  if (query.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${query}${tail}`;
}

interface CompiledPath {
  readonly literals: readonly string[];
  readonly names: readonly string[];
}

const PATH_CACHE_LIMIT = 256;
const pathCache = new Map<string, CompiledPath>();

function compilePath(template: string): CompiledPath {
  const literals: string[] = [];
  const names: string[] = [];
  const scanner = /\{([A-Za-z0-9_]+)\}/g;
  let last = 0;
  let match = scanner.exec(template);
  while (match !== null) {
    literals.push(template.slice(last, match.index));
    names.push(match[1] as string);
    last = match.index + match[0].length;
    match = scanner.exec(template);
  }
  literals.push(template.slice(last));
  return { literals, names };
}

/**
 * Substitutes `{name}` placeholders in `template` with URL-encoded values.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  let compiled = pathCache.get(template);
  if (compiled === undefined) {
    compiled = compilePath(template);
    if (pathCache.size >= PATH_CACHE_LIMIT) {
      pathCache.clear();
    }
    pathCache.set(template, compiled);
  }
  const { literals, names } = compiled;
  const count = names.length;
  if (count === 0) {
    return template;
  }
  let out = literals[0] as string;
  for (let i = 0; i < count; i += 1) {
    const name = names[i] as string;
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    out += encodeURIComponent(value) + (literals[i + 1] as string);
  }
  return out;
}
