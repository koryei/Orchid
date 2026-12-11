/**
 * Origin-locked URL construction for the MediaLive SDK.
 *
 * Every request URL is derived from the configured base origin, so a hostile
 * path or path parameter can never redirect a request to a foreign host.
 */
import { assertSafeQuery, isPollutingKey } from "./security";

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the template fragment. */
  readonly fragmentKeys: string[];
}

/** Pre-encoded traversal, separator or NUL escapes smuggled inside a value. */
const SMUGGLED_ESCAPE = /%(?:2e|2f|5c|00)/i;

/** Control characters that URL parsers silently strip or reinterpret. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Splits a path template such as `/prod/tags/{resource-arn}#tagKeys` into the
 * HTTP path (`/prod/tags/{resource-arn}`) and the query keys named by the
 * fragment (`["tagKeys"]`). The fragment documents which values travel as
 * query parameters for that operation.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const fragmentKeys = template
    .slice(hashAt + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path: template.slice(0, hashAt), fragmentKeys };
}

/**
 * Percent-encodes one path parameter, rejecting traversal, smuggled escapes,
 * control characters and oversized payloads. Slashes are encoded rather than
 * rejected so ARNs and IDs stay usable.
 *
 * The error message never echoes the rejected value so hostile input cannot
 * leak credentials into logs.
 *
 * @throws Error when the value is empty or unsafe.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > 2048) {
    throw new Error("Unsafe path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || CONTROL_CHARS.test(raw) || SMUGGLED_ESCAPE.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  if (/(^|[/\\])\.\.?([/\\]|$)/.test(raw) || raw.includes("..")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = isPollutingKey(key) ? undefined : params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or control-character-obfuscated paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (CONTROL_CHARS.test(relative) || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (relative.startsWith("//") || relative.includes("://")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol || url.host !== base.host) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element; prototype-polluting keys are dropped
 * and control-character or oversized values are refused.
 *
 * @throws SecurityError when a query name or value is unsafe.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  let count = 0;
  for (const [key, value] of Object.entries(params)) {
    if (isPollutingKey(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const text = String(item);
      assertSafeQuery(key, text);
      search.append(key, text);
      count += 1;
    }
  }
  if (count === 0) {
    return path;
  }
  const qs = search.toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}
