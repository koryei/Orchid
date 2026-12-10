/**
 * Zero-dependency TypeScript SDK for the Cloud IDS API
 * (`apisguru-apis-googleapis.com-ids-v1-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "ids.projects.locations.operations.get" },
  { method: "DELETE", path: "/v1/{name}", operationId: "ids.projects.locations.operations.delete" },
  { method: "PATCH", path: "/v1/{name}", operationId: "ids.projects.locations.endpoints.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "ids.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "ids.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "ids.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/endpoints", operationId: "ids.projects.locations.endpoints.list" },
  { method: "POST", path: "/v1/{parent}/endpoints", operationId: "ids.projects.locations.endpoints.create" },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "ids.projects.locations.endpoints.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "ids.projects.locations.endpoints.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "ids.projects.locations.endpoints.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** The `Status` error model returned inside operations and IAM calls. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Generic empty message used by delete/cancel. */
export type Empty = Record<string, unknown>;

/** A single IDS endpoint definition. */
export interface Endpoint {
  name?: string;
  description?: string;
  network?: string;
  severity?: string;
  threatExceptions?: readonly string[];
  trafficLogs?: boolean;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  endpointForwardingRule?: string;
  endpointIp?: string;
  state?: string;
}

/** A Google Cloud location resource. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/endpoints`. */
export interface ListEndpointsResponse {
  endpoints?: readonly Endpoint[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Common Expression Language condition attached to a binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding {
  role?: string;
  members?: readonly string[];
  condition?: Expr;
}

/** A single audit log configuration entry. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: readonly string[];
}

/** Audit configuration for one service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: readonly AuditLogConfig[];
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  bindings?: readonly Binding[];
  auditConfigs?: readonly AuditConfig[];
  etag?: string;
}

/** Request body of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: readonly string[];
}

/** Response of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: readonly string[];
}

/** Request body of `POST /v1/{name}:cancel`. */
export type CancelOperationRequest = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://ids.googleapis.com`. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Path parameters of the `{name}` operations. */
export interface NameParams extends CommonParams {
  name: string;
}

/** Path parameters of the `{parent}` and `{resource}` operations. */
export interface ResourceParams extends CommonParams {
  resource: string;
}

/** Parameters of `DELETE /v1/{name}`. */
export interface DeleteOperationParams extends NameParams {
  requestId?: string;
}

/** Parameters of `GET /v1/{name}`. */
export type GetOperationParams = NameParams;

/** Parameters of `PATCH /v1/{name}`. */
export interface PatchEndpointParams extends NameParams {
  requestId?: string;
  updateMask?: string;
  body?: Endpoint;
}

/** Parameters of `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends NameParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends NameParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{name}:cancel`. */
export interface CancelOperationParams extends NameParams {
  body?: CancelOperationRequest;
}

/** Parameters of `GET /v1/{parent}/endpoints`. */
export interface ListEndpointsParams extends CommonParams {
  parent: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/endpoints`. */
export interface CreateEndpointParams extends CommonParams {
  parent: string;
  endpointId?: string;
  requestId?: string;
  body?: Endpoint;
}

/** Parameters of `GET /v1/{resource}:getIamPolicy`. */
export interface GetIamPolicyParams extends ResourceParams {
  "options.requestedPolicyVersion"?: number;
}

/** Parameters of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyParams extends ResourceParams {
  body: SetIamPolicyRequest;
}

/** Parameters of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsParams extends ResourceParams {
  body: TestIamPermissionsRequest;
}

const DEFAULT_BASE_URL = "https://ids.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitize(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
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

/** Encode a Google resource name, preserving `/` separators but rejecting traversal. */
function encodePathValue(value: string): string {
  sanitize(value, "path parameter");
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Substitute `{placeholder}` tokens in an OpenAPI path template. */
function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Typed client for the Cloud IDS API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: token });
 * const locations = await client.listLocations({ name: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const params: Record<string, QueryValue> = { ...query };
    if (params.key === undefined && this.apiKey !== undefined) {
      params.key = this.apiKey;
    }
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` - deletes a long-running operation. */
  async deleteOperation(params: DeleteOperationParams, options: RequestOptions = {}): Promise<Empty> {
    const { name, requestId, ...common } = params;
    return this.request<Empty>(
      "DELETE",
      fillPath("/v1/{name}", { name }),
      { ...common, requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` - gets the latest state of a long-running operation. */
  async getOperation(params: GetOperationParams, options: RequestOptions = {}): Promise<Operation> {
    const { name, ...common } = params;
    return this.request<Operation>("GET", fillPath("/v1/{name}", { name }), common, undefined, options);
  }

  /** `PATCH /v1/{name}` - updates the parameters of a single endpoint. */
  async patchEndpoint(params: PatchEndpointParams, options: RequestOptions = {}): Promise<Operation> {
    const { name, requestId, updateMask, body, ...common } = params;
    return this.request<Operation>(
      "PATCH",
      fillPath("/v1/{name}", { name }),
      { ...common, requestId, updateMask },
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` - lists supported locations. */
  async listLocations(
    params: ListLocationsParams,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    const { name, filter, pageSize, pageToken, ...common } = params;
    return this.request<ListLocationsResponse>(
      "GET",
      fillPath("/v1/{name}/locations", { name }),
      { ...common, filter, pageSize, pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` - lists operations matching a filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const { name, filter, pageSize, pageToken, ...common } = params;
    return this.request<ListOperationsResponse>(
      "GET",
      fillPath("/v1/{name}/operations", { name }),
      { ...common, filter, pageSize, pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` - starts asynchronous cancellation of an operation. */
  async cancelOperation(params: CancelOperationParams, options: RequestOptions = {}): Promise<Empty> {
    const { name, body, ...common } = params;
    return this.request<Empty>(
      "POST",
      fillPath("/v1/{name}:cancel", { name }),
      common,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/endpoints` - lists endpoints in a project and location. */
  async listEndpoints(
    params: ListEndpointsParams,
    options: RequestOptions = {}
  ): Promise<ListEndpointsResponse> {
    const { parent, filter, orderBy, pageSize, pageToken, ...common } = params;
    return this.request<ListEndpointsResponse>(
      "GET",
      fillPath("/v1/{parent}/endpoints", { parent }),
      { ...common, filter, orderBy, pageSize, pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/endpoints` - creates a new endpoint. */
  async createEndpoint(params: CreateEndpointParams, options: RequestOptions = {}): Promise<Operation> {
    const { parent, endpointId, requestId, body, ...common } = params;
    return this.request<Operation>(
      "POST",
      fillPath("/v1/{parent}/endpoints", { parent }),
      { ...common, endpointId, requestId },
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` - gets the IAM policy of a resource. */
  async getIamPolicy(params: GetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const { resource, "options.requestedPolicyVersion": version, ...common } = params;
    return this.request<Policy>(
      "GET",
      fillPath("/v1/{resource}:getIamPolicy", { resource }),
      { ...common, "options.requestedPolicyVersion": version },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` - replaces the IAM policy of a resource. */
  async setIamPolicy(params: SetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const { resource, body, ...common } = params;
    return this.request<Policy>(
      "POST",
      fillPath("/v1/{resource}:setIamPolicy", { resource }),
      common,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` - returns the caller's permissions. */
  async testIamPermissions(
    params: TestIamPermissionsParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    const { resource, body, ...common } = params;
    return this.request<TestIamPermissionsResponse>(
      "POST",
      fillPath("/v1/{resource}:testIamPermissions", { resource }),
      common,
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
          headers.set(key, sanitize(value, "header value"));
        }
        headers.set("Accept", "application/json");
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.bearerToken, "bearer token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
