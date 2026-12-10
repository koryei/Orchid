/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from the configured base origin, so a hostile
 * path can never redirect a request to a foreign host (SSRF guard).
 */

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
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
export type QueryValue = string | number | boolean | ReadonlyArray<string | number> | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped; arrays are emitted as repeated keys.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    const items: ReadonlyArray<string | number | boolean> = Array.isArray(value)
      ? value
      : [value as string | number | boolean];
    for (const item of items) {
      const text = String(item);
      if (text === "") {
        continue;
      }
      entries.push([key, text]);
    }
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

/**
 * Substitutes `{name}` placeholders in `template` with URL-encoded values.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}
