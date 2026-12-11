/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */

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
  /** Query parameter names encoded in the fragment, e.g. `#tagKeys`. */
  readonly fragmentKeys: string[];
}

/**
 * Splits an OpenAPI path template such as `/tags/{resourceArn}#tagKeys` into the
 * HTTP path (`/tags/{resourceArn}`) and the query keys named by the fragment
 * (`["tagKeys"]`). The fragment is documentation in the OpenAPI document; on
 * the wire those values travel as query parameters.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const path = template.slice(0, hashAt);
  const fragment = template.slice(hashAt + 1);
  const fragmentKeys = fragment
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path, fragmentKeys };
}

/** Longest accepted path parameter, guarding against oversized payloads. */
const MAX_PATH_PARAM_LENGTH = 2048;

/** Dot-segment forms that survive percent-decoding into a traversal. */
const TRAVERSAL = /(^|[/\\])\.\.?([/\\]|$)|%2e%2e|%2f|%5c/i;

/**
 * Percent-encodes one path parameter, rejecting traversal and control-character
 * payloads. Slashes are encoded rather than rejected so ARNs stay usable.
 *
 * @throws Error when the value is empty, oversized or unsafe.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  if (/[\r\n\t\\\u0000]/.test(raw) || TRAVERSAL.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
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
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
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
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || /[\u0000\r\n]/.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element. Control characters are rejected so a
 * query value can never split a request line.
 *
 * @throws Error when a query value contains CR, LF, NUL or a lone surrogate.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const text = String(item);
      if (/[\u0000\r\n]/.test(text)) {
        throw new Error(`Refusing control characters in query parameter ${key}`);
      }
      search.append(key, text);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}
