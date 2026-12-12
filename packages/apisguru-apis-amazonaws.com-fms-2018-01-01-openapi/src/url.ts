/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path can never redirect a request to a foreign host (SSRF guard).
 */

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or control-character-smuggled paths that would escape
 * the base origin, and refusing base URLs that are not http(s).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    CONTROL_CHARACTERS.test(relative)
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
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
