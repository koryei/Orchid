/**
 * Origin-locked URL construction for the Route 53 SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */
import { assertSafeKey } from "./security";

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
  /** Query parameter names encoded in the fragment, e.g. `#destination`. */
  readonly fragmentKeys: string[];
}

/** Control characters that would let a value break out of a path or header. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** A dot segment, in raw or percent-encoded form. */
const DOT_SEGMENT = /(^|[/\\])(?:\.|%2e){1,2}([/\\]|%2f|%5c|$)/i;

/** Percent-encoded separators hidden inside a single path segment. */
const ENCODED_SEPARATOR = /%2f|%5c/i;

/**
 * Fully decodes percent escapes (up to three rounds) so double-encoded
 * traversal payloads such as `%252e%252e%252f` are visible.
 */
export function decodeFully(value: string): string {
  let out = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(out);
    } catch {
      return out;
    }
    if (next === out) {
      return out;
    }
    out = next;
  }
  return out;
}

/**
 * Splits an OpenAPI path template such as `/tags/{ResourceArn}#tagKeys` into
 * the HTTP path (`/tags/{ResourceArn}`) and the query keys named by the
 * fragment (`["tagKeys"]`). The fragment is documentation in the OpenAPI
 * document; on the wire those values travel as query parameters.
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
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads. Slashes are encoded rather than rejected so
 * ARNs and hosted zone names stay usable.
 *
 * @throws Error when the value is empty, is a dot segment, hides an encoded
 * separator, starts with a separator, or contains control characters.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const decoded = decodeFully(raw);
  if (
    CONTROL.test(raw) ||
    CONTROL.test(decoded) ||
    DOT_SEGMENT.test(decoded) ||
    ENCODED_SEPARATOR.test(decoded) ||
    decoded.includes("\\") ||
    decoded.startsWith("/")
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
 * @throws Error when the base is not http(s) or the resolved URL is not on
 * the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    CONTROL.test(relative) ||
    /^\/[^/]*@/.test(relative)
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol || !url.pathname.startsWith("/")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 *
 * @throws Error when a key is unsafe or a value contains control characters.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const text = String(item);
      if (CONTROL.test(text)) {
        throw new Error(`Unsafe query value for ${key}`);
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
