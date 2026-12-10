/**
 * Zero-dependency TypeScript SDK for the Google API Gateway API v1beta
 * (`apisguru-apis-googleapis.com-apigateway-v1beta-openapi`).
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
  {
    method: "DELETE",
    path: "/v1beta/{name}",
    operationId: "apigateway.projects.locations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "apigateway.projects.locations.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "apigateway.projects.locations.gateways.patch",
  },
  {
    method: "GET",
    path: "/v1beta/{name}/locations",
    operationId: "apigateway.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1beta/{name}/operations",
    operationId: "apigateway.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:cancel",
    operationId: "apigateway.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/apis",
    operationId: "apigateway.projects.locations.apis.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/apis",
    operationId: "apigateway.projects.locations.apis.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/configs",
    operationId: "apigateway.projects.locations.apis.configs.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/configs",
    operationId: "apigateway.projects.locations.apis.configs.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/gateways",
    operationId: "apigateway.projects.locations.gateways.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/gateways",
    operationId: "apigateway.projects.locations.gateways.create",
  },
  {
    method: "GET",
    path: "/v1beta/{resource}:getIamPolicy",
    operationId: "apigateway.projects.locations.gateways.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:setIamPolicy",
    operationId: "apigateway.projects.locations.gateways.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:testIamPermissions",
    operationId: "apigateway.projects.locations.gateways.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object shape used for request/response payloads. */
export type JsonObject = Record<string, unknown>;

/** A Google long-running operation. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: JsonObject;
  response?: JsonObject;
}

/** `google.rpc.Status` error envelope. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** An API Gateway managed API resource. */
export interface Api {
  name?: string;
  displayName?: string;
  managedService?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** An API Gateway API configuration resource. */
export interface ApiConfig {
  name?: string;
  displayName?: string;
  gatewayServiceAccount?: string;
  serviceConfigId?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** An API Gateway gateway resource. */
export interface Gateway {
  name?: string;
  apiConfig?: string;
  displayName?: string;
  defaultHostname?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** A Google Cloud location resource. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response of `GET /v1beta/{name}/locations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta/{parent}/apis`. */
export interface ListApisResponse {
  apis?: Api[];
  nextPageToken?: string;
  unreachableLocations?: string[];
}

/** Response of `GET /v1beta/{parent}/configs`. */
export interface ListApiConfigsResponse {
  apiConfigs?: ApiConfig[];
  nextPageToken?: string;
  unreachableLocations?: string[];
}

/** Response of `GET /v1beta/{parent}/gateways`. */
export interface ListGatewaysResponse {
  gateways?: Gateway[];
  nextPageToken?: string;
  unreachableLocations?: string[];
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  etag?: string;
  bindings?: JsonObject[];
  auditConfigs?: JsonObject[];
}

/** Response of `POST /v1beta/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Generic empty response body. */
export type Empty = JsonObject;

/** Shared pagination query parameters. */
export interface PageParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://apigateway.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  /** Extra query parameters (`alt`, `key`, `fields`, `$.xgafv`, ...). */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://apigateway.googleapis.com";

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  let out = template;
  let start = out.indexOf("{");
  while (start >= 0) {
    const end = out.indexOf("}", start);
    if (end < 0) {
      break;
    }
    const key = out.slice(start + 1, end);
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    out = `${out.slice(0, start)}${encodePathValue(value)}${out.slice(end + 1)}`;
    start = out.indexOf("{");
  }
  return out;
}

interface RequestConfig {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Typed client for the Google API Gateway API v1beta.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const gateways = await client.listGateways("projects/p/locations/global");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(template, pathParams);
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta/{name}` — deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.send<Empty>("DELETE", "/v1beta/{name}", this.config(options, { name }));
  }

  /** `GET /v1beta/{name}` — gets the latest state of a long-running operation. */
  getOperation(
    name: string,
    params: { view?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "GET",
      "/v1beta/{name}",
      this.config(options, { name }, { view: params.view })
    );
  }

  /** `PATCH /v1beta/{name}` — updates the parameters of a single Gateway. */
  patchGateway(
    name: string,
    body?: Gateway,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "PATCH",
      "/v1beta/{name}",
      this.config(options, { name }, { updateMask: params.updateMask }, body)
    );
  }

  /** `GET /v1beta/{name}/locations` — lists supported locations. */
  listLocations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.send<ListLocationsResponse>(
      "GET",
      "/v1beta/{name}/locations",
      this.config(options, { name }, {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      })
    );
  }

  /** `GET /v1beta/{name}/operations` — lists operations matching a filter. */
  listOperations(
    name: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.send<ListOperationsResponse>(
      "GET",
      "/v1beta/{name}/operations",
      this.config(options, { name }, {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      })
    );
  }

  /** `POST /v1beta/{name}:cancel` — starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>("POST", "/v1beta/{name}:cancel", this.config(options, { name }, {}, body));
  }

  /** `GET /v1beta/{parent}/apis` — lists Apis in a given project and location. */
  listApis(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListApisResponse> {
    return this.send<ListApisResponse>(
      "GET",
      "/v1beta/{parent}/apis",
      this.config(options, { parent }, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      })
    );
  }

  /** `POST /v1beta/{parent}/apis` — creates a new Api. */
  createApi(
    parent: string,
    body?: Api,
    params: { apiId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1beta/{parent}/apis",
      this.config(options, { parent }, { apiId: params.apiId }, body)
    );
  }

  /** `GET /v1beta/{parent}/configs` — lists ApiConfigs in a given project and location. */
  listApiConfigs(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListApiConfigsResponse> {
    return this.send<ListApiConfigsResponse>(
      "GET",
      "/v1beta/{parent}/configs",
      this.config(options, { parent }, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      })
    );
  }

  /** `POST /v1beta/{parent}/configs` — creates a new ApiConfig. */
  createApiConfig(
    parent: string,
    body?: ApiConfig,
    params: { apiConfigId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1beta/{parent}/configs",
      this.config(options, { parent }, { apiConfigId: params.apiConfigId }, body)
    );
  }

  /** `GET /v1beta/{parent}/gateways` — lists Gateways in a given project and location. */
  listGateways(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGatewaysResponse> {
    return this.send<ListGatewaysResponse>(
      "GET",
      "/v1beta/{parent}/gateways",
      this.config(options, { parent }, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      })
    );
  }

  /** `POST /v1beta/{parent}/gateways` — creates a new Gateway. */
  createGateway(
    parent: string,
    body?: Gateway,
    params: { gatewayId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1beta/{parent}/gateways",
      this.config(options, { parent }, { gatewayId: params.gatewayId }, body)
    );
  }

  /** `GET /v1beta/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>(
      "GET",
      "/v1beta/{resource}:getIamPolicy",
      this.config(options, { resource }, { "options.requestedPolicyVersion": params.requestedPolicyVersion })
    );
  }

  /** `POST /v1beta/{resource}:setIamPolicy` — sets the IAM policy on a resource. */
  setIamPolicy(
    resource: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>(
      "POST",
      "/v1beta/{resource}:setIamPolicy",
      this.config(options, { resource }, {}, body)
    );
  }

  /** `POST /v1beta/{resource}:testIamPermissions` — returns caller permissions on a resource. */
  testIamPermissions(
    resource: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>(
      "POST",
      "/v1beta/{resource}:testIamPermissions",
      this.config(options, { resource }, {}, body)
    );
  }

  private config(
    options: RequestOptions,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): RequestConfig {
    return {
      pathParams,
      query: { ...query, ...options.query },
      body,
      signal: options.signal,
    };
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  private async send<T>(method: string, template: string, config: RequestConfig): Promise<T> {
    const url = this.buildUrl(template, config.pathParams ?? {}, config.query ?? {});
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
    const outer = config.signal;
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      outer?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(payload !== undefined),
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (outer?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        outer?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
