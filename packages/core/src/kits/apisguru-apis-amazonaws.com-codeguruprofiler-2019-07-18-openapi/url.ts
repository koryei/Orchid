/**
 * URL, path, query and header helpers for the CodeGuru Profiler SDK, shared
 * through @factory/core.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * or path parameter can never redirect a request to a foreign host (SSRF
 * guard), smuggle a traversal sequence into the request target, or inject a
 * CRLF sequence into the query string or a header.
 */
import { isUnsafePathSegment } from "@factory/core/origin-lock";

/** A query value, or a list of values that repeat the same key. */
export type QueryValue = string | number | boolean | undefined | null;

/**
 * Query parameters keyed by their wire name. Any typed query interface is
 * accepted as well, so endpoint methods can forward their shape directly.
 */
export type QueryParams = Record<string, QueryValue | QueryValue[]> | object;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const RESERVED_KEYS = new Set(["__proto__", "prototype"]);

/** Rejects NUL, CR, LF, TAB and other control characters in `value`. */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing to send control characters in ${label}`);
  }
}

/**
 * Validates a header name and value, refusing CRLF and other control bytes that
 * would split the header or smuggle an extra one.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name)}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Refusing to send a CRLF sequence in header ${name}`);
  }
  if (HEADER_VALUE_CONTROL.test(value)) {
    throw new Error(`Refusing to send control characters in header ${name}`);
  }
}

/** Validates every entry of a header map. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Validates a base URL: only http(s), no embedded credentials, no control
 * characters. Trailing slashes are stripped.
 *
 * @throws Error when the URL is unparseable or unsafe.
 */
export function normalizeBaseUrl(baseUrl: string): string {
  if (CONTROL_CHARS.test(baseUrl)) {
    throw new Error("Refusing to use a base URL containing control characters");
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Refusing to use the ${parsed.protocol} base URL scheme`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Refusing to use a base URL with embedded credentials");
  }
  return baseUrl.replace(/\/+$/, "");
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or control-character paths that would escape the base
 * origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(normalizeBaseUrl(baseUrl));
  assertNoControlChars(path, "request path");
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Returns `raw` plus each successive percent-decoding round (up to 3). */
function decodeVariants(raw: string): string[] {
  const variants = [raw];
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    variants.push(next);
    current = next;
  }
  return variants;
}

/**
 * Escapes a single path parameter, rejecting traversal (including encoded
 * `%2e%2e` and double-encoded forms), separators and header-injection payloads
 * before they can reach the request target.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Refusing to send a CRLF sequence in a path parameter");
  }
  assertNoControlChars(raw, "path parameter");
  for (const candidate of decodeVariants(raw)) {
    if (isUnsafePathSegment(candidate) || candidate.includes("/")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return encodeURIComponent(raw);
}

/**
 * Expands `{Name}` placeholders in a path template using `params`.
 *
 * @throws Error when a placeholder has no matching parameter.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function appendPair(search: URLSearchParams, key: string, value: string): void {
  if (RESERVED_KEYS.has(key) || key === "constructor") {
    throw new Error(`Refusing to send reserved query parameter name: ${key}`);
  }
  assertNoControlChars(key, "query parameter name");
  assertNoControlChars(value, `query parameter ${key}`);
  search.append(key, value);
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`,
 * `null` and empty values are dropped, array values repeat the key, and keys
 * are emitted in sorted order so the request target is deterministic
 * regardless of the order the caller built the object in.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const source = params as Record<string, QueryValue | QueryValue[]>;
  const search = new URLSearchParams();
  for (const key of Object.keys(source).sort()) {
    const value = source[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null || item === "") continue;
        appendPair(search, key, String(item));
      }
      continue;
    }
    if (value === undefined || value === null || value === "") continue;
    appendPair(search, key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
