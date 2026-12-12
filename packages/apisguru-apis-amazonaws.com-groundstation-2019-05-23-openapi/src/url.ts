/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */
import { isPollutionKey } from "./guard";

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

const MAX_ENCODING_LAYERS = 3;
const ENCODED_SEPARATOR = /%(?:2f|5c|00)/i;
const TRAVERSAL_SEGMENT = /(^|[/\\])\.\.?([/\\]|$)/;
const UNSAFE_PATH_CHARS = /[\r\n\t\\\u0000-\u001f\u007f]/;
const UNSAFE_QUERY_CHARS = /[\u0000-\u001f\u007f]/;
const SCHEME_PREFIX = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const MAX_QUERY_VALUE_LENGTH = 8192;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Fully decodes `value` (bounded) so double- and triple-encoded traversal
 * payloads such as `%252e%252e` are still recognised.
 */
function decodeLayers(value: string): string {
  let current = value;
  for (let layer = 0; layer < MAX_ENCODING_LAYERS; layer += 1) {
    const next = decodeOnce(current);
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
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

/**
 * Percent-encodes one path parameter, rejecting traversal (raw, `%2e%2e` or
 * multiply encoded), encoded separators and control-character payloads.
 * Slashes are encoded rather than rejected so ARNs stay usable.
 *
 * @throws Error when the value is empty or unsafe. The message never repeats
 *   the rejected value, so credentials embedded in it cannot leak.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const decoded = decodeLayers(raw);
  if (
    UNSAFE_PATH_CHARS.test(raw) ||
    UNSAFE_PATH_CHARS.test(decoded) ||
    ENCODED_SEPARATOR.test(raw) ||
    TRAVERSAL_SEGMENT.test(decoded)
  ) {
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
  const values = new Map(Object.entries(params));
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values.get(key);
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
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error("Base URL must use http or https");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    SCHEME_PREFIX.test(relative.slice(1))
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Rejects a query value that would smuggle control characters (CRLF request
 * splitting, NUL) or an unbounded payload into the URL. The message never
 * repeats the rejected value.
 */
function assertSafeQueryValue(value: string): void {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query parameter value is too long");
  }
  if (UNSAFE_QUERY_CHARS.test(value)) {
    throw new Error("Query parameter value contains control characters");
  }
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 *
 * @throws Error when a parameter name would pollute an object prototype or a
 *   value carries control characters.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isPollutionKey(key)) {
      throw new Error("Forbidden query parameter name");
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        const text = String(item);
        assertSafeQueryValue(text);
        search.append(key, text);
      }
      continue;
    }
    const text = String(value);
    assertSafeQueryValue(text);
    search.append(key, text);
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
