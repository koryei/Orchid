/**
 * Zero-dependency TypeScript SDK for the Google Service Directory API v1beta1
 * (`apisguru-apis-googleapis.com-servicedirectory-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "servicedirectory.projects.locations.list" },
  { method: "POST", path: "/v1beta1/{name}:resolve", operationId: "servicedirectory.projects.locations.namespaces.services.resolve" },
  { method: "GET", path: "/v1beta1/{parent}/endpoints", operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.list" },
  { method: "POST", path: "/v1beta1/{parent}/endpoints", operationId: "servicedirectory.projects.locations.namespaces.services.endpoints.create" },
  { method: "GET", path: "/v1beta1/{parent}/namespaces", operationId: "servicedirectory.projects.locations.namespaces.list" },
  { method: "POST", path: "/v1beta1/{parent}/namespaces", operationId: "servicedirectory.projects.locations.namespaces.create" },
  { method: "GET", path: "/v1beta1/{parent}/services", operationId: "servicedirectory.projects.locations.namespaces.services.list" },
  { method: "POST", path: "/v1beta1/{parent}/services", operationId: "servicedirectory.projects.locations.namespaces.services.create" },
  { method: "POST", path: "/v1beta1/{resource}:getIamPolicy", operationId: "servicedirectory.projects.locations.namespaces.workloads.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "servicedirectory.projects.locations.namespaces.workloads.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "servicedirectory.projects.locations.namespaces.workloads.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** An individual endpoint that provides a service. */
export interface Endpoint {
  readonly name?: string;
  readonly address?: string;
  readonly port?: number;
  readonly network?: string;
  readonly metadata?: Record<string, string>;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** A container for services. */
export interface Namespace {
  readonly name?: string;
  readonly labels?: Record<string, string>;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** An individual service. A service contains a name and optional metadata. */
export interface Service {
  readonly name?: string;
  readonly metadata?: Record<string, string>;
  readonly endpoints?: readonly Endpoint[];
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** Response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response message for RegistrationService.ListEndpoints. */
export interface ListEndpointsResponse {
  readonly endpoints?: readonly Endpoint[];
  readonly nextPageToken?: string;
}

/** Response message for RegistrationService.ListNamespaces. */
export interface ListNamespacesResponse {
  readonly namespaces?: readonly Namespace[];
  readonly nextPageToken?: string;
}

/** Response message for RegistrationService.ListServices. */
export interface ListServicesResponse {
  readonly services?: readonly Service[];
  readonly nextPageToken?: string;
}

/** Request message for LookupService.ResolveService. */
export interface ResolveServiceRequest {
  readonly endpointFilter?: string;
  readonly maxEndpoints?: number;
}

/** Response message for LookupService.ResolveService. */
export interface ResolveServiceResponse {
  readonly service?: Service;
}

/** Represents a textual expression in the Common Expression Language syntax. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  readonly requestedPolicyVersion?: number;
}

/** Request message for GetIamPolicy. */
export interface GetIamPolicyRequest {
  readonly options?: GetPolicyOptions;
}

/** Request message for SetIamPolicy. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
}

/** Request message for TestIamPermissions. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for TestIamPermissions. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Google-wide optional query parameters accepted by every operation. */
export interface CommonParams {
  /** Data format for the response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Defaults to the client-level key when omitted. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket, up to 40 characters. */
  quotaUser?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent as an `Authorization` header. */
  bearerToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters of `DELETE /v1beta1/{name}`. */
export interface DeleteEndpointParams extends CommonParams {
  /** Required. The name of the endpoint to delete. */
  name: string;
}

/** Parameters of `GET /v1beta1/{name}`. */
export interface GetEndpointParams extends CommonParams {
  /** Required. The name of the endpoint to get. */
  name: string;
}

/** Parameters of `PATCH /v1beta1/{name}`. */
export interface UpdateEndpointParams extends CommonParams {
  /** Immutable. The resource name of the endpoint. */
  name: string;
  /** Required. List of fields to be updated in this request. */
  updateMask?: string;
  /** The endpoint payload to apply. */
  body?: Endpoint;
}

/** Parameters of `GET /v1beta1/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  /** Required. The resource that owns the locations collection. */
  name: string;
  /** A filter to narrow down results to a preferred subset. */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** A page token received from a previous ListLocations call. */
  pageToken?: string;
}

/** Parameters of `POST /v1beta1/{name}:resolve`. */
export interface ResolveServiceParams extends CommonParams {
  /** Required. The name of the service to resolve. */
  name: string;
  /** The resolve request payload. */
  body?: ResolveServiceRequest;
}

/** Parameters of `GET /v1beta1/{parent}/endpoints`. */
export interface ListEndpointsParams extends CommonParams {
  /** Required. The resource name of the service whose endpoints you'd like to list. */
  parent: string;
  /** Optional. The filter to list results by. */
  filter?: string;
  /** Optional. The order to list results by. */
  orderBy?: string;
  /** Optional. The maximum number of items to return. */
  pageSize?: number;
  /** Optional. The next_page_token value returned from a previous List request. */
  pageToken?: string;
}

/** Parameters of `POST /v1beta1/{parent}/endpoints`. */
export interface CreateEndpointParams extends CommonParams {
  /** Required. The resource name of the service that this endpoint provides. */
  parent: string;
  /** Required. The Resource ID of the endpoint. */
  endpointId?: string;
  /** The endpoint payload to create. */
  body?: Endpoint;
}

/** Parameters of `GET /v1beta1/{parent}/namespaces`. */
export interface ListNamespacesParams extends CommonParams {
  /** Required. The resource name of the project and location whose namespaces you'd like to list. */
  parent: string;
  /** Optional. The filter to list results by. */
  filter?: string;
  /** Optional. The order to list results by. */
  orderBy?: string;
  /** Optional. The maximum number of items to return. */
  pageSize?: number;
  /** Optional. The next_page_token value returned from a previous List request. */
  pageToken?: string;
}

/** Parameters of `POST /v1beta1/{parent}/namespaces`. */
export interface CreateNamespaceParams extends CommonParams {
  /** Required. The resource name of the project and location the namespace will be created in. */
  parent: string;
  /** Required. The Resource ID of the namespace. */
  namespaceId?: string;
  /** The namespace payload to create. */
  body?: Namespace;
}

/** Parameters of `GET /v1beta1/{parent}/services`. */
export interface ListServicesParams extends CommonParams {
  /** Required. The resource name of the namespace whose services you'd like to list. */
  parent: string;
  /** Optional. The filter to list results by. */
  filter?: string;
  /** Optional. The order to list results by. */
  orderBy?: string;
  /** Optional. The maximum number of items to return. */
  pageSize?: number;
  /** Optional. The next_page_token value returned from a previous List request. */
  pageToken?: string;
}

/** Parameters of `POST /v1beta1/{parent}/services`. */
export interface CreateServiceParams extends CommonParams {
  /** Required. The resource name of the namespace this service will belong to. */
  parent: string;
  /** Required. The Resource ID of the service. */
  serviceId?: string;
  /** The service payload to create. */
  body?: Service;
}

/** Parameters of `POST /v1beta1/{resource}:getIamPolicy`. */
export interface GetIamPolicyParams extends CommonParams {
  /** REQUIRED: The resource for which the policy is being requested. */
  resource: string;
  /** The IAM policy request payload. */
  body?: GetIamPolicyRequest;
}

/** Parameters of `POST /v1beta1/{resource}:setIamPolicy`. */
export interface SetIamPolicyParams extends CommonParams {
  /** REQUIRED: The resource for which the policy is being specified. */
  resource: string;
  /** The IAM policy request payload. */
  body?: SetIamPolicyRequest;
}

/** Parameters of `POST /v1beta1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsParams extends CommonParams {
  /** REQUIRED: The resource for which the policy detail is being requested. */
  resource: string;
  /** The IAM permissions request payload. */
  body?: TestIamPermissionsRequest;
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

const DEFAULT_BASE_URL = "https://servicedirectory.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/** Encode a resource name path parameter while keeping its `/` separators. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Expand `{placeholder}` tokens of an OpenAPI path template. */
function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

/** Map the common Google query parameters onto their wire names. */
function commonQuery(params: CommonParams, defaultKey?: string): Record<string, QueryValue> {
  const key = params.key ?? defaultKey;
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/** Typed client for the Google Service Directory API v1beta1. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `DELETE /v1beta1/{name}` - deletes an endpoint. */
  deleteEndpoint(params: DeleteEndpointParams, options: RequestOptions = {}): Promise<Empty> {
    const path = expandPath("/v1beta1/{name}", { name: params.name });
    return this.request<Empty>("DELETE", path, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `GET /v1beta1/{name}` - gets an endpoint. */
  getEndpoint(params: GetEndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    const path = expandPath("/v1beta1/{name}", { name: params.name });
    return this.request<Endpoint>("GET", path, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` - updates an endpoint. */
  updateEndpoint(params: UpdateEndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    const path = expandPath("/v1beta1/{name}", { name: params.name });
    const query = { ...commonQuery(params, this.apiKey), updateMask: params.updateMask };
    return this.request<Endpoint>("PATCH", path, query, params.body, options);
  }

  /** `GET /v1beta1/{name}/locations` - lists supported locations for this service. */
  listLocations(params: ListLocationsParams, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    const path = expandPath("/v1beta1/{name}/locations", { name: params.name });
    const query = {
      ...commonQuery(params, this.apiKey),
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListLocationsResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{name}:resolve` - returns a service and its associated endpoints. */
  resolveService(params: ResolveServiceParams, options: RequestOptions = {}): Promise<ResolveServiceResponse> {
    const path = expandPath("/v1beta1/{name}:resolve", { name: params.name });
    return this.request<ResolveServiceResponse>(
      "POST",
      path,
      commonQuery(params, this.apiKey),
      params.body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/endpoints` - lists all endpoints. */
  listEndpoints(params: ListEndpointsParams, options: RequestOptions = {}): Promise<ListEndpointsResponse> {
    const path = expandPath("/v1beta1/{parent}/endpoints", { parent: params.parent });
    const query = {
      ...commonQuery(params, this.apiKey),
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListEndpointsResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}/endpoints` - creates an endpoint. */
  createEndpoint(params: CreateEndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    const path = expandPath("/v1beta1/{parent}/endpoints", { parent: params.parent });
    const query = { ...commonQuery(params, this.apiKey), endpointId: params.endpointId };
    return this.request<Endpoint>("POST", path, query, params.body, options);
  }

  /** `GET /v1beta1/{parent}/namespaces` - lists all namespaces. */
  listNamespaces(params: ListNamespacesParams, options: RequestOptions = {}): Promise<ListNamespacesResponse> {
    const path = expandPath("/v1beta1/{parent}/namespaces", { parent: params.parent });
    const query = {
      ...commonQuery(params, this.apiKey),
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListNamespacesResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}/namespaces` - creates a namespace. */
  createNamespace(params: CreateNamespaceParams, options: RequestOptions = {}): Promise<Namespace> {
    const path = expandPath("/v1beta1/{parent}/namespaces", { parent: params.parent });
    const query = { ...commonQuery(params, this.apiKey), namespaceId: params.namespaceId };
    return this.request<Namespace>("POST", path, query, params.body, options);
  }

  /** `GET /v1beta1/{parent}/services` - lists all services belonging to a namespace. */
  listServices(params: ListServicesParams, options: RequestOptions = {}): Promise<ListServicesResponse> {
    const path = expandPath("/v1beta1/{parent}/services", { parent: params.parent });
    const query = {
      ...commonQuery(params, this.apiKey),
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListServicesResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}/services` - creates a service. */
  createService(params: CreateServiceParams, options: RequestOptions = {}): Promise<Service> {
    const path = expandPath("/v1beta1/{parent}/services", { parent: params.parent });
    const query = { ...commonQuery(params, this.apiKey), serviceId: params.serviceId };
    return this.request<Service>("POST", path, query, params.body, options);
  }

  /** `POST /v1beta1/{resource}:getIamPolicy` - gets the IAM policy for a resource. */
  getIamPolicy(params: GetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const path = expandPath("/v1beta1/{resource}:getIamPolicy", { resource: params.resource });
    return this.request<Policy>("POST", path, commonQuery(params, this.apiKey), params.body, options);
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - sets the IAM policy for a resource. */
  setIamPolicy(params: SetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const path = expandPath("/v1beta1/{resource}:setIamPolicy", { resource: params.resource });
    return this.request<Policy>("POST", path, commonQuery(params, this.apiKey), params.body, options);
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - tests IAM permissions for a resource. */
  testIamPermissions(
    params: TestIamPermissionsParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    const path = expandPath("/v1beta1/{resource}:testIamPermissions", { resource: params.resource });
    return this.request<TestIamPermissionsResponse>(
      "POST",
      path,
      commonQuery(params, this.apiKey),
      params.body,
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
    const url = this.buildUrl(path, query);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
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
