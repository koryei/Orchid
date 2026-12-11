/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a request to a foreign host (SSRF guard), and every path
 * parameter is screened for traversal before it is encoded.
 */
import { assertSafeKeys, assertSafePathSegment } from "./guard";

/** A query value accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | ReadonlyArray<string | number> | undefined;

function entriesOf(params: object): Array<[string, unknown]> {
  return Object.entries(params) as Array<[string, unknown]>;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || /[\u0000-\u001f\u007f]/.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`,
 * `null` and empty values are dropped; array values repeat the key.
 *
 * @throws Error when `params` carries a prototype-polluting key.
 */
export function appendQuery<T extends object>(path: string, params: T): string {
  assertSafeKeys(params);
  const search = new URLSearchParams();
  for (const [key, value] of entriesOf(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value as unknown[]) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs === "") {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Substitutes `{Name}` placeholders in an OpenAPI path template with URL
 * encoded values.
 *
 * @throws Error when a placeholder has no value or the value is hostile.
 */
export function fillPath<T extends object>(template: string, params: T): string {
  const record = params as Record<string, unknown>;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_whole: string, key: string) => {
    const value = record[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${key} for ${template}`);
    }
    return encodeURIComponent(assertSafePathSegment(value));
  });
}
