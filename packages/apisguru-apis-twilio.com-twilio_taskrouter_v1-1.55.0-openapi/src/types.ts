/**
 * Shared type surface for the TaskRouter SDK and MCP server.
 */

/** One OpenAPI operation: [METHOD, path, operationId, query parameter names?]. */
export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  query?: readonly string[],
];

/** Public manifest entry exported as SDK_ENDPOINTS. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Per-request options accepted by every SDK method. */
export interface RequestOptions {
  /** Query string parameters (only names declared by the operation are sent). */
  query?: Record<string, string | number | boolean | undefined>;
  /** Form-encoded request body. */
  body?: Record<string, string | number | boolean | undefined>;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Abort signal for cancellation. */
  signal?: AbortSignal;
}

/** Normalised HTTP response returned by the client. */
export interface HttpResult<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

/** Error raised for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

/** Configuration for the TaskRouter client. */
export interface ClientConfig {
  /** Basic-auth account SID. */
  accountSid: string;
  /** Basic-auth auth token. */
  authToken: string;
  /** API origin, defaulting to the TaskRouter host. */
  baseUrl?: string;
  /** Optional fetch implementation override. */
  fetch?: typeof fetch;
}

/** Path parameters keyed by the OpenAPI placeholder name. */
export type PathParams = Record<string, string>;

/** Placeholder names inside a templated path, in order of appearance. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) names.push(name);
    match = re.exec(path);
  }
  return names;
}

/** Fill `{Placeholder}` segments, rejecting missing or unsafe values. */
export function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([^}]+)\}/g, (_full, rawName: string) => {
    const value = params[rawName];
    if (value === undefined || value === "") {
      throw new Error(`missing path parameter: ${rawName}`);
    }
    return encodeURIComponent(value);
  });
}
