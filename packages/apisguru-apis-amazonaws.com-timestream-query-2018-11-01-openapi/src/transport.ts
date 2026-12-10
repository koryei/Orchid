/**
 * Transport helpers shared by the SDK: origin-locked URL construction, query
 * serialisation, OpenAPI path-template splitting and header sanitisation.
 *
 * Nothing here touches the network, so every helper is directly unit testable.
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

/** Result of splitting an AWS JSON protocol path template. */
export interface TargetTemplate {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Header name encoded in the fragment (for example `X-Amz-Target`). */
  readonly headerName: string | null;
  /** Header value encoded in the fragment (for example `Timestream_20181101.Query`). */
  readonly headerValue: string | null;
}

/**
 * Splits a path template such as
 * `/#X-Amz-Target=Timestream_20181101.Query` into the HTTP path (`/`) and the
 * header pair (`X-Amz-Target`, `Timestream_20181101.Query`).
 *
 * The fragment is documentation in the OpenAPI document; AWS JSON protocol
 * services expect the operation name in a header while the request goes to the
 * service root.
 */
export function splitTargetTemplate(template: string): TargetTemplate {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, headerName: null, headerValue: null };
  }
  const path = template.slice(0, hashAt) || "/";
  const fragment = template.slice(hashAt + 1);
  const equalsAt = fragment.indexOf("=");
  if (equalsAt < 0) {
    return { path, headerName: null, headerValue: null };
  }
  return {
    path,
    headerName: decodeURIComponent(fragment.slice(0, equalsAt)),
    headerValue: decodeURIComponent(fragment.slice(equalsAt + 1)),
  };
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
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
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

/**
 * Rejects header values containing CR or LF so callers cannot inject extra
 * header lines.
 *
 * @throws Error when the value contains a carriage return or line feed.
 */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid header value for ${name}: contains CR or LF`);
  }
  return value;
}
