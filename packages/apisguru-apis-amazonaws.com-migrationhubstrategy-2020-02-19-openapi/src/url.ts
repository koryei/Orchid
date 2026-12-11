/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard), and every
 * path parameter is escaped so `../`, `%2e%2e` or an encoded slash can never
 * traverse out of its segment.
 */
import { assertNoControlChars } from "./guard";

/** Escapes a single path segment, keeping only unreserved RFC 3986 characters. */
export function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/**
 * Substitutes `{name}` placeholders of an OpenAPI path template with encoded
 * parameter values.
 *
 * Values are rejected when they carry control characters or dot segments, so a
 * path parameter can never escape its own segment.
 *
 * @throws Error when a template placeholder has no supplied value, or when a
 * supplied value is hostile.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const name = rawName.trim();
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const text = assertNoControlChars(String(value), `path parameter ${name}`);
    if (text.split(/[\\/]/).some((part) => part === "." || part === "..")) {
      throw new Error(`Refusing path traversal in path parameter: ${name}`);
    }
    return encodeSegment(text);
  });
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, userinfo-bearing or dot-segment paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertNoControlChars(relative, "request path");
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const segments = relative.split(/[?#]/)[0]?.split("/") ?? [];
  for (const segment of segments) {
    const decoded = safeDecode(segment).toLowerCase();
    if (decoded === ".." || decoded === ".") {
      throw new Error("Refusing path traversal in request path");
    }
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing userinfo in request path");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped and every value is escaped by URLSearchParams.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, assertNoControlChars(String(value), `query parameter ${key}`)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
