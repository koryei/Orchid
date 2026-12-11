/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */
import { SecurityError, assertSafeBaseUrl } from "./guard";

/** Sequences that would let a value escape its path segment. */
const TRAVERSAL = /(?:\.\.|\/|\\|%2e|%2f|%5c)/i;

/** Characters that would split a header or a query line. */
const LINE_BREAK = /[\u0000-\u001f\u007f]/;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws SecurityError when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || LINE_BREAK.test(relative)) {
    throw new SecurityError("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new SecurityError("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator or traversal sequence.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === "..") {
      throw new SecurityError(`Invalid path parameter: ${name}`);
    }
    if (TRAVERSAL.test(raw)) {
      throw new SecurityError(`Path traversal rejected in parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; values containing control characters or
 * traversal sequences are rejected rather than encoded silently.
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
    const text = String(value);
    if (LINE_BREAK.test(key) || LINE_BREAK.test(text)) {
      throw new SecurityError(`Control character rejected in query parameter: ${key}`);
    }
    if (TRAVERSAL.test(text)) {
      throw new SecurityError(`Path traversal rejected in query parameter: ${key}`);
    }
    entries.push([key, text]);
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
