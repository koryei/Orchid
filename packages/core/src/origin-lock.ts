/**
 * Origin-locked URL construction shared by every generated SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host, and
 * every path segment is checked for traversal in its raw, percent-encoded and
 * double-encoded forms before it is sent. Query values are always handed to
 * `URLSearchParams`, which percent-encodes CR, LF and every other reserved
 * character so a value can never split the request line.
 */

/** Query value types accepted by {@link appendQueryParams}. */
export type HttpQueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQueryParams}. */
export type HttpQueryParams = Record<string, HttpQueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment, e.g. `#Format`. */
  readonly fragmentKeys: string[];
}

/**
 * Splits an OpenAPI path template such as `/consolidatedReport#Format` into the
 * HTTP path (`/consolidatedReport`) and the query keys named by the fragment
 * (`["Format"]`). The fragment is documentation in the OpenAPI document; on
 * the wire those values travel as query parameters.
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

function displayable(text: string): string {
  return text.replace(/[^\x20-\x7e]/g, "?");
}

function decodeOnce(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * Returns true when `text` contains a dot segment, a backslash or a control
 * character, either literally or after percent-decoding (twice, so
 * double-encoded payloads are caught too).
 */
export function isUnsafePathSegment(text: string): boolean {
  let current = text;
  for (let round = 0; round < 3; round += 1) {
    if (/[\u0000-\u001f\u007f\\]/.test(current)) {
      return true;
    }
    if (/(^|[/\\])\.\.?([/\\]|$)/.test(current)) {
      return true;
    }
    const decoded = decodeOnce(current);
    if (decoded === current) {
      return false;
    }
    current = decoded;
  }
  return false;
}

/**
 * Percent-encodes one path parameter, rejecting traversal and control-character
 * payloads. Slashes are encoded rather than rejected so ARNs stay usable.
 *
 * @throws Error when the value is empty or hostile.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (isUnsafePathSegment(raw)) {
    throw new Error(`Unsafe path parameter: ${displayable(raw)}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPathTemplate(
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
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal-bearing paths that would escape the base
 * origin.
 *
 * Only the path portion is inspected for traversal: query values are already
 * percent-encoded by {@link appendQueryParams}, so a CRLF there is inert data
 * rather than a request-line split.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveOriginLocked(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const queryAt = relative.indexOf("?");
  const pathOnly = queryAt < 0 ? relative : relative.slice(0, queryAt);
  if (isUnsafePathSegment(pathOnly) || /[\u0000-\u001f\u007f]/.test(relative)) {
    throw new Error("Refusing to send a request with a traversal-bearing path");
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
 * values are appended once per element.
 */
export function appendQueryParams(path: string, params: HttpQueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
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
