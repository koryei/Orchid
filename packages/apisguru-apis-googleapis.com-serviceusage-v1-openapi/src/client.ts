/**
 * Zero-dependency TypeScript SDK for the Google Service Usage API v1
 * (`apisguru-apis-googleapis.com-serviceusage-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/operations", operationId: "serviceusage.operations.list" },
  { method: "DELETE", path: "/v1/{name}", operationId: "serviceusage.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "serviceusage.services.get" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "serviceusage.operations.cancel" },
  { method: "POST", path: "/v1/{name}:disable", operationId: "serviceusage.services.disable" },
  { method: "POST", path: "/v1/{name}:enable", operationId: "serviceusage.services.enable" },
  { method: "GET", path: "/v1/{parent}/services", operationId: "serviceusage.services.list" },
  {
    method: "POST",
    path: "/v1/{parent}/services:batchEnable",
    operationId: "serviceusage.services.batchEnable",
  },
  { method: "GET", path: "/v1/{parent}/services:batchGet", operationId: "serviceusage.services.batchGet" },
];

/** HTTP verbs used by the Service Usage API. */
export type HttpMethod = "GET" | "POST" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** A generic empty message (used by delete/cancel responses). */
export type Empty = Record<string, unknown>;

/** Whether a service is enabled for the consumer. */
export type ServiceState = "STATE_UNSPECIFIED" | "DISABLED" | "ENABLED";

/** Behaviour for checking usage when disabling a service. */
export type CheckIfServiceHasUsage = "CHECK_IF_SERVICE_HAS_USAGE_UNSPECIFIED" | "SKIP" | "CHECK";

/** Error status attached to a failed long-running operation. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by mutating Service Usage calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
  readonly error?: Status;
}

/** A page of operations. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** The configuration of an available service. */
export interface ServiceConfig {
  readonly name?: string;
  readonly title?: string;
  readonly apis?: readonly Record<string, unknown>[];
  readonly authentication?: Record<string, unknown>;
  readonly documentation?: Record<string, unknown>;
  readonly endpoints?: readonly Record<string, unknown>[];
  readonly monitoredResources?: readonly Record<string, unknown>[];
  readonly monitoring?: Record<string, unknown>;
  readonly quota?: Record<string, unknown>;
  readonly usage?: Record<string, unknown>;
}

/** A service that is available for use by the consumer. */
export interface Service {
  readonly name?: string;
  readonly parent?: string;
  readonly config?: ServiceConfig;
  readonly state?: ServiceState;
}

/** A page of services. */
export interface ListServicesResponse {
  readonly services?: readonly Service[];
  readonly nextPageToken?: string;
}

/** Response message for the `BatchGetServices` method. */
export interface BatchGetServicesResponse {
  readonly services?: readonly Service[];
}

/** Provides error messages for a service that could not be enabled. */
export interface EnableFailure {
  readonly errorMessage?: string;
  readonly serviceId?: string;
}

/** Response message for the `BatchEnableServices` method. */
export interface BatchEnableServicesResponse {
  readonly failures?: readonly EnableFailure[];
  readonly services?: readonly Service[];
}

/** Request message for the `BatchEnableServices` method. */
export interface BatchEnableServicesRequest {
  readonly serviceIds?: readonly string[];
}

/** Request message for the `EnableService` method. */
export type EnableServiceRequest = Record<string, never>;

/** Request message for the `DisableService` method. */
export interface DisableServiceRequest {
  readonly checkIfServiceHasUsage?: CheckIfServiceHasUsage;
  readonly disableDependentServices?: boolean;
}

/** Request message for `Operations.CancelOperation`. */
export type CancelOperationRequest = Record<string, never>;

/** Standard Google API query parameters shared by every operation. */
export interface GoogleRequestParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Pagination parameters accepted by list operations. */
export interface ListQuery {
  filter?: string;
  name?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link ServiceUsageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://serviceusage.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafePath(path: string): void {
  if (/[\r\n]/.test(path)) {
    throw new Error("Invalid CRLF sequence in path");
  }
  for (const segment of path.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal blocked");
    }
  }
}

function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${key}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
  }
  // Resource names are multi-segment (`projects/123/services/foo.googleapis.com`),
  // so the separator is preserved while everything else is percent-encoded.
  return encodeURIComponent(value).replace(/%2F/gi, "/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        url.searchParams.append(key, String(entry));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Map the semantic Google parameters onto their wire-level query names. */
export function toQueryParams(params: GoogleRequestParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

interface RequestConfig {
  readonly method: HttpMethod;
  readonly path: string;
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Google Service Usage API v1.
 *
 * @example
 * const client = new ServiceUsageClient();
 * const page = await client.listServices("projects/123");
 */
export class ServiceUsageClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, pathParams);
    assertSafePath(resolved);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /v1/operations` — list long-running operations matching a filter. */
  async listOperations(
    query: ListQuery = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.send<ListOperationsResponse>({
      method: "GET",
      path: "/v1/operations",
      query: {
        ...toQueryParams(params),
        filter: query.filter,
        name: query.name,
        pageSize: query.pageSize,
        pageToken: query.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>({
      method: "DELETE",
      path: "/v1/{name}",
      pathParams: { name },
      query: toQueryParams(params),
      signal: options.signal,
    });
  }

  /** `GET /v1/{name}` — get a service's configuration and enabled state. */
  async getService(
    name: string,
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Service> {
    return this.send<Service>({
      method: "GET",
      path: "/v1/{name}",
      pathParams: { name },
      query: toQueryParams(params),
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>({
      method: "POST",
      path: "/v1/{name}:cancel",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:disable` — disable a service for a project. */
  async disableService(
    name: string,
    body: DisableServiceRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{name}:disable",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:enable` — enable a service for a project. */
  async enableService(
    name: string,
    body: EnableServiceRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{name}:enable",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/services` — list services available to a project. */
  async listServices(
    parent: string,
    query: ListQuery = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    return this.send<ListServicesResponse>({
      method: "GET",
      path: "/v1/{parent}/services",
      pathParams: { parent },
      query: {
        ...toQueryParams(params),
        filter: query.filter,
        pageSize: query.pageSize,
        pageToken: query.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/services:batchEnable` — atomically enable many services. */
  async batchEnableServices(
    parent: string,
    body: BatchEnableServicesRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{parent}/services:batchEnable",
      pathParams: { parent },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/services:batchGet` — fetch many services in one call. */
  async batchGetServices(
    parent: string,
    names: readonly string[] = [],
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<BatchGetServicesResponse> {
    return this.send<BatchGetServicesResponse>({
      method: "GET",
      path: "/v1/{parent}/services:batchGet",
      pathParams: { parent },
      query: { ...toQueryParams(params), names },
      signal: options.signal,
    });
  }

  private async send<T>(config: RequestConfig): Promise<T> {
    const url = this.buildUrl(config.path, config.pathParams, config.query);
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: config.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${config.method} ${config.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${config.method} ${config.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ServiceUsageClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceUsageClient {
  return new ServiceUsageClient(options);
}
