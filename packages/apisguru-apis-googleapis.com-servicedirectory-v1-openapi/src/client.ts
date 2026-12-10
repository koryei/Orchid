/**
 * Zero-dependency TypeScript SDK for the Google Service Directory API
 * (`apisguru-apis-googleapis.com-servicedirectory-v1-openapi`).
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
    path: "/v1/{name}",
    operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "servicedirectory.projects.locations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:resolve",
    operationId: "servicedirectory.projects.locations.namespaces.services.resolve",
  },
  {
    method: "GET",
    path: "/v1/{parent}/endpoints",
    operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/endpoints",
    operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/namespaces",
    operationId: "servicedirectory.projects.locations.namespaces.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/namespaces",
    operationId: "servicedirectory.projects.locations.namespaces.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/services",
    operationId: "servicedirectory.projects.locations.namespaces.services.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/services",
    operationId: "servicedirectory.projects.locations.namespaces.services.create",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "servicedirectory.projects.locations.namespaces.services.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "servicedirectory.projects.locations.namespaces.services.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "servicedirectory.projects.locations.namespaces.services.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message, returned by delete operations. */
export type Empty = Record<string, never>;

/** Represents a textual expression in the Common Expression Language syntax. */
export interface Expr {
  title?: string;
  description?: string;
  expression?: string;
  location?: string;
}

/** Associates `members`, or principals, with a `role`. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** An individual endpoint that provides a service. */
export interface Endpoint {
  name?: string;
  address?: string;
  port?: number;
  annotations?: Record<string, string>;
  network?: string;
  uid?: string;
}

/** A container for services. */
export interface Namespace {
  name?: string;
  labels?: Record<string, string>;
  uid?: string;
}

/** An individual service. */
export interface Service {
  name?: string;
  annotations?: Record<string, string>;
  endpoints?: Endpoint[];
  uid?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, unknown>;
}

/** Response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response message for RegistrationService.ListEndpoints. */
export interface ListEndpointsResponse {
  endpoints?: Endpoint[];
  nextPageToken?: string;
}

/** Response message for RegistrationService.ListNamespaces. */
export interface ListNamespacesResponse {
  namespaces?: Namespace[];
  nextPageToken?: string;
}

/** Response message for RegistrationService.ListServices. */
export interface ListServicesResponse {
  services?: Service[];
  nextPageToken?: string;
}

/** Request message for LookupService.ResolveService. */
export interface ResolveServiceRequest {
  endpointFilter?: string;
  maxEndpoints?: number;
}

/** Response message for LookupService.ResolveService. */
export interface ResolveServiceResponse {
  service?: Service;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request message for `GetIamPolicy` method. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Google common query parameters accepted by every operation. */
export interface GoogleCommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Filtering/pagination parameters shared by the list operations. */
export interface ListParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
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

const DEFAULT_BASE_URL = "https://servicedirectory.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function commonQuery(params: GoogleCommonParams): Record<string, QueryValue> {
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

function listQuery(params: ListParams): Record<string, QueryValue> {
  return {
    filter: params.filter,
    orderBy: params.orderBy,
    pageSize: params.pageSize,
    pageToken: params.pageToken,
  };
}

/**
 * Expand `{placeholder}` segments of an OpenAPI path template.
 * Each placeholder value is split on "/" and every segment is percent-encoded,
 * which blocks CRLF injection and path traversal.
 */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (/[\r\n\\]/.test(value) || value.split("/").includes("..")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the Google Service Directory API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const { services } = await client.listServices("projects/p/locations/l/namespaces/n");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes an endpoint. */
  deleteEndpoint(
    name: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", fillPath("/v1/{name}", { name }), commonQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` — gets an endpoint. */
  getEndpoint(
    name: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request<Endpoint>("GET", fillPath("/v1/{name}", { name }), commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates an endpoint. */
  updateEndpoint(
    name: string,
    endpoint: Endpoint,
    updateMask?: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    const query = { ...commonQuery(params), updateMask };
    return this.request<Endpoint>("PATCH", fillPath("/v1/{name}", { name }), query, endpoint, options);
  }

  /** `GET /v1/{name}/locations` — lists the supported locations for this service. */
  listLocations(
    name: string,
    params: ListParams = {},
    common: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    const query = { ...commonQuery(common), ...listQuery(params) };
    return this.request<ListLocationsResponse>(
      "GET",
      fillPath("/v1/{name}/locations", { name }),
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:resolve` — returns a service and its associated endpoints. */
  resolveService(
    name: string,
    body: ResolveServiceRequest = {},
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<ResolveServiceResponse> {
    return this.request<ResolveServiceResponse>(
      "POST",
      fillPath("/v1/{name}:resolve", { name }),
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/endpoints` — lists all endpoints of a service. */
  listEndpoints(
    parent: string,
    params: ListParams = {},
    common: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<ListEndpointsResponse> {
    const query = { ...commonQuery(common), ...listQuery(params) };
    return this.request<ListEndpointsResponse>(
      "GET",
      fillPath("/v1/{parent}/endpoints", { parent }),
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/endpoints` — creates an endpoint. */
  createEndpoint(
    parent: string,
    endpoint: Endpoint,
    endpointId?: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    const query = { ...commonQuery(params), endpointId };
    return this.request<Endpoint>(
      "POST",
      fillPath("/v1/{parent}/endpoints", { parent }),
      query,
      endpoint,
      options
    );
  }

  /** `GET /v1/{parent}/namespaces` — lists all namespaces. */
  listNamespaces(
    parent: string,
    params: ListParams = {},
    common: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<ListNamespacesResponse> {
    const query = { ...commonQuery(common), ...listQuery(params) };
    return this.request<ListNamespacesResponse>(
      "GET",
      fillPath("/v1/{parent}/namespaces", { parent }),
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/namespaces` — creates a namespace. */
  createNamespace(
    parent: string,
    namespace: Namespace,
    namespaceId?: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Namespace> {
    const query = { ...commonQuery(params), namespaceId };
    return this.request<Namespace>(
      "POST",
      fillPath("/v1/{parent}/namespaces", { parent }),
      query,
      namespace,
      options
    );
  }

  /** `GET /v1/{parent}/services` — lists all services belonging to a namespace. */
  listServices(
    parent: string,
    params: ListParams = {},
    common: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    const query = { ...commonQuery(common), ...listQuery(params) };
    return this.request<ListServicesResponse>(
      "GET",
      fillPath("/v1/{parent}/services", { parent }),
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/services` — creates a service. */
  createService(
    parent: string,
    service: Service,
    serviceId?: string,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Service> {
    const query = { ...commonQuery(params), serviceId };
    return this.request<Service>(
      "POST",
      fillPath("/v1/{parent}/services", { parent }),
      query,
      service,
      options
    );
  }

  /** `POST /v1/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      fillPath("/v1/{resource}:getIamPolicy", { resource }),
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the IAM policy for a resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      fillPath("/v1/{resource}:setIamPolicy", { resource }),
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — tests IAM permissions for a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      fillPath("/v1/{resource}:testIamPermissions", { resource }),
      commonQuery(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const effectiveQuery: Record<string, QueryValue> = {
      ...query,
      key: query.key ?? this.apiKey,
      access_token: query.access_token ?? (query.oauth_token ? undefined : this.accessToken),
    };
    const url = this.buildUrl(path, effectiveQuery);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
