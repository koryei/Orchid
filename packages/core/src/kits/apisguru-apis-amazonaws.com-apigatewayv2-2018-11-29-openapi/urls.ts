/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin, so a hostile
 * path or path parameter can never redirect a request to a foreign host.
 */
import { POLLUTING_KEYS } from "./hardened";

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Keys that would let attacker JSON reach the prototype chain. */
const POLLUTING = new Set(POLLUTING_KEYS);

/** Percent-encoded forms of `/`, `\` and `.` used to smuggle traversal. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/**
 * Encodes one path parameter value.
 *
 * Slashes are preserved (ARN-shaped identifiers such as `arn:aws:...:apis/id`
 * are legal path values) but dot segments, encoded slashes/dots, backslashes
 * and control characters are rejected so a value can never walk the URL path.
 *
 * @throws Error when the value contains an unsafe segment.
 */
export function encodePathParam(key: string, value: string): string {
  const raw = value;
  if (raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw) || ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${key}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Substitutes `{name}` placeholders in `template` with encoded values.
 *
 * Only own properties are read, so a prototype-polluting payload can never
 * supply a path parameter.
 *
 * @throws Error when a placeholder has no value, has an empty value, or a
 * value is unsafe.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = Object.hasOwn(params, key) ? params[key] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(value);
    if (text.length === 0) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    return encodePathParam(key, text);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Unsupported base URL protocol");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || relative.includes("@")) {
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
 * and empty values are dropped; array values repeat the key; prototype
 * polluting keys are dropped.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (POLLUTING.has(key) || value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, item]);
      }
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
