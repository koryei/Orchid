/**
 * Origin-locked URL construction for the SDK.
 *
 * Amazon Forecast Query exposes a single AWS JSON 1.1 style root path: the
 * OpenAPI document encodes the operation in the `X-Amz-Target` header fragment
 * (`/#X-Amz-Target=AmazonForecastRuntime.QueryForecast`). These helpers keep
 * every request pinned to the configured service origin.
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
  /** The `X-Amz-Target` operation name encoded in the fragment, or `""`. */
  readonly target: string;
}

const TARGET_PREFIX = "X-Amz-Target=";

/**
 * Splits an OpenAPI path template such as
 * `/#X-Amz-Target=AmazonForecastRuntime.QueryForecast` into the HTTP path
 * (`/`) and the `X-Amz-Target` header value
 * (`AmazonForecastRuntime.QueryForecast`).
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template.length === 0 ? "/" : template, target: "" };
  }
  const fragment = template.slice(hashAt + 1);
  const target = fragment.startsWith(TARGET_PREFIX) ? fragment.slice(TARGET_PREFIX.length) : "";
  const path = template.slice(0, hashAt);
  return { path: path.length === 0 ? "/" : path, target };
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
 * Appends query parameters to `path`. `undefined`, `null` and empty string
 * values are dropped; array values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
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
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${qs}`;
}
