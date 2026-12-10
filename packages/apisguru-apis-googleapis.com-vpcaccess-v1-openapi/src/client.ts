/**
 * Zero-dependency TypeScript SDK for the Google Serverless VPC Access API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-vpcaccess-v1-openapi.json`.
 */
import type {
  Connector,
  ListConnectorsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  Operation,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The Google API "system parameters" shared by every v1 method. */
export interface CommonQuery {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string available for quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Configuration for {@link VpcAccessClient}. */
export interface VpcAccessClientOptions {
  /** API root, defaults to `https://vpcaccess.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Options for listing connectors under a parent location. */
export interface ListConnectorsOptions extends CommonQuery {
  /** Maximum number of connectors to return per call. */
  pageSize?: number;
  /** Continuation token. */
  pageToken?: string;
}

/** Options for creating a connector. */
export interface CreateConnectorOptions extends CommonQuery {
  /** Required. The ID to use for this connector. */
  connectorId?: string;
}

/** Options for updating a connector. */
export interface UpdateConnectorOptions extends CommonQuery {
  /** The fields to update; when absent or empty all modifiable fields are updated. */
  updateMask?: string;
}

/** Options for listing locations. */
export interface ListLocationsOptions extends CommonQuery {
  /** A filter to narrow down results to a preferred subset. */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** A page token from a previous `ListLocations` response. */
  pageToken?: string;
}

/** Options for listing long-running operations. */
export interface ListOperationsOptions extends CommonQuery {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VpcAccessApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VpcAccessApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://vpcaccess.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Google resource names are slash-joined
 * hierarchies, so each segment is validated and percent-encoded separately.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\\%]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof VpcAccessApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Serverless VPC Access API v1. */
export class VpcAccessClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: VpcAccessClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VpcAccessApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    headers.set("Accept", "application/json");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VpcAccessApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- connectors ---------------------------------------------------------

  /** `GET /v1/{parent}/connectors` - Lists Serverless VPC Access connectors. */
  listConnectors(parent: string, options: ListConnectorsOptions = {}): Promise<ListConnectorsResponse> {
    return this.request<ListConnectorsResponse>("GET", "/v1/{parent}/connectors", {
      pathParams: { parent },
      query: { pageSize: options.pageSize, pageToken: options.pageToken, ...commonQuery(options) },
    });
  }

  /** `POST /v1/{parent}/connectors` - Creates a connector, returns an operation. */
  createConnector(
    parent: string,
    body: Connector,
    options: CreateConnectorOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/connectors", {
      pathParams: { parent },
      query: { connectorId: options.connectorId, ...commonQuery(options) },
      body,
    });
  }

  /** `PATCH /v1/{name}` - Updates a connector, returns an operation. */
  updateConnector(name: string, body: Connector, options: UpdateConnectorOptions = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { updateMask: options.updateMask, ...commonQuery(options) },
      body,
    });
  }

  /** `DELETE /v1/{name}` - Deletes a connector, returns an operation. */
  deleteConnector(name: string, options: CommonQuery = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(options),
    });
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, options: CommonQuery = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(options),
    });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, options: ListOperationsOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...commonQuery(options),
      },
    });
  }

  // ---- locations ----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, options: ListLocationsOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...commonQuery(options),
      },
    });
  }
}

const COMMON_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const;

/** Projects the Google system parameters out of an options object. */
function commonQuery(
  options: CommonQuery
): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  for (const key of COMMON_KEYS) {
    const value = options[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/{parent}/connectors", operationId: "vpcaccess.projects.locations.connectors.list" },
  { method: "POST", path: "/v1/{parent}/connectors", operationId: "vpcaccess.projects.locations.connectors.create" },
  { method: "PATCH", path: "/v1/{name}", operationId: "vpcaccess.projects.locations.connectors.patch" },
  { method: "DELETE", path: "/v1/{name}", operationId: "vpcaccess.projects.locations.connectors.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "vpcaccess.projects.locations.operations.get" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "vpcaccess.projects.locations.operations.list" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "vpcaccess.projects.locations.list" },
];
