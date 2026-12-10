/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */
import { decodeForInspection, isPollutionKey } from "./security";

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
  /** Query parameter names encoded in the fragment, e.g. `#resourceType&scanType`. */
  readonly fragmentKeys: string[];
}

/**
 * Splits an OpenAPI path template such as `/tags/{resourceArn}#tagKeys` into
 * the HTTP path (`/tags/{resourceArn}`) and the query keys named by the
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
 * ARNs stay usable.
 *
 * The value is inspected after up to three rounds of percent-decoding so
 * double-encoded payloads such as `%252e%252e%252f` cannot slip through.
 *
 * @throws Error when the value is empty, malformed, or unsafe.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  // Encoded separators would be re-decoded by an upstream proxy into a
  // traversal; no legitimate ARN, tag key or account ID contains them.
  if (/%2e|%2f|%5c|%00/i.test(raw)) {
    throw new Error(`Unsafe encoded path parameter: ${raw}`);
  }
  const decoded = decodeForInspection(raw);
  if (decoded.includes("\\") || decoded.includes("..") || /[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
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
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (/[\u0000-\u001f\u007f]/.test(relative)) {
    throw new Error("Refusing to send a request containing control characters");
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
 * values are appended once per element. Prototype-polluting keys are ignored
 * and every value is encoded by `URLSearchParams`, so CRLF cannot reach the
 * request line.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isPollutionKey(key)) {
      continue;
    }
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
