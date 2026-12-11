/**
 * Origin-locked URL construction for the SDK: every request URL is derived from
 * a configured base origin so a hostile path can never redirect a request to a
 * foreign host (SSRF guard).
 */
import { POLLUTION, isDangerousKey } from "./safety";

const FOREIGN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or dot-segment paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error(FOREIGN);
  }
  return url.toString();
}

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are repeated per item, and
 * prototype-walking keys are refused.
 *
 * @throws Error when a parameter key could pollute a prototype.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isDangerousKey(key)) {
      throw new Error(POLLUTION);
    }
    if (value === undefined || value === "") {
      continue;
    }
    for (const item of Array.isArray(value) ? value : [String(value)]) {
      search.append(key, item);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}
