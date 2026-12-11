/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard), and no
 * query parameter can smuggle a prototype-polluting key or a CRLF sequence.
 */
import {
  FOREIGN_ORIGIN_MESSAGE,
  assertNoControlChars,
  assertQueryKey,
  assertSafePath,
} from "./security";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal paths that would escape the base origin.
 *
 * @throws Error when the path is unsafe or the resolved URL is off-origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  assertSafePath(path);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN_MESSAGE);
  }
  if (url.username !== "" || url.password !== "" || url.host !== base.host) {
    throw new Error(FOREIGN_ORIGIN_MESSAGE);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped; forbidden names and CRLF-bearing values are refused.
 *
 * @throws Error when a parameter name or value is hostile.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    assertQueryKey(key);
    if (value === undefined || value === "") {
      continue;
    }
    const text = String(value);
    assertNoControlChars(text, `query parameter "${key}"`);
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
