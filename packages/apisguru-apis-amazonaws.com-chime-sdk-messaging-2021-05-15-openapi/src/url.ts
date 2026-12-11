/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard) or climb
 * out of its placeholder with dot segments (path traversal guard).
 */
import { containsControlChars, decodeFully } from "./guard";

function foreignOrigin(): Error {
  return new Error("Refusing to send a request to a foreign origin");
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or control-character paths that would escape the base
 * origin.
 *
 * The path is fully decoded before the checks, so `/%2f%2fhost`, `/%5cevil`
 * and `/%252e%252e` are refused just like `//host`, `\evil` and `..`. A
 * parameter that smuggles its own separator (`//`) or a dot segment is refused
 * as well.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  let decoded: string;
  try {
    decoded = decodeFully(relative);
  } catch {
    throw foreignOrigin();
  }
  if (containsControlChars(relative)) {
    throw foreignOrigin();
  }
  const hashAt = decoded.indexOf("#");
  const withoutHash = hashAt < 0 ? decoded : decoded.slice(0, hashAt);
  const queryAt = withoutHash.indexOf("?");
  const pathname = queryAt < 0 ? withoutHash : withoutHash.slice(0, queryAt);
  if (
    pathname.startsWith("//") ||
    pathname.includes("//") ||
    decoded.includes("\\") ||
    pathname.includes("://")
  ) {
    throw foreignOrigin();
  }
  for (const segment of pathname.split("/")) {
    if (segment === ".." || segment === ".") {
      throw foreignOrigin();
    }
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw foreignOrigin();
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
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
    entries.push([key, String(value)]);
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
