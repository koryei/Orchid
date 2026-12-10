/**
 * Zero-dependency TypeScript SDK for the Network Management API v1beta1
 * (`apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi`).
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
    path: "/v1beta1/{name}",
    operationId: "networkmanagement.projects.locations.global.operations.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "networkmanagement.projects.locations.global.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.patch",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}/locations",
    operationId: "networkmanagement.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}/operations",
    operationId: "networkmanagement.projects.locations.global.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    operationId: "networkmanagement.projects.locations.global.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:rerun",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.rerun",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/connectivityTests",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/connectivityTests",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common Google API system parameters shared by every operation. */
export interface CommonParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback (`callback`). */
  callback?: string;
  /** Partial-response field selector (`fields`). */
  fields?: string;
  /** API key (`key`). */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Pretty-print the response (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket (`quotaUser`). */
  quotaUser?: string;
  /** Upload protocol (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`uploadType`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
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

/** An empty response payload. */
export type Empty = Record<string, unknown>;

/** The `Status` error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** Response for `operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** Response for `locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** A source or destination endpoint of a connectivity test. */
export interface Endpoint {
  readonly ipAddress?: string;
  readonly port?: number;
  readonly instance?: string;
  readonly network?: string;
  readonly projectId?: string;
  readonly networkType?: string;
  readonly forwardingRule?: string;
  readonly cloudSqlInstance?: string;
  readonly gkeMasterCluster?: string;
  readonly appEngineVersion?: { readonly uri?: string };
  readonly cloudFunction?: { readonly uri?: string };
  readonly cloudRunRevision?: { readonly uri?: string };
}

/** A connectivity test for a network reachability analysis. */
export interface ConnectivityTest {
  readonly name?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly protocol?: string;
  readonly source?: Endpoint;
  readonly destination?: Endpoint;
  readonly labels?: Record<string, string>;
  readonly relatedProjects?: readonly string[];
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly reachabilityDetails?: Record<string, unknown>;
  readonly probingDetails?: Record<string, unknown>;
}

/** Response for `connectivityTests.list`. */
export interface ListConnectivityTestsResponse {
  readonly resources?: readonly ConnectivityTest[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** A Common Expression Language condition attached to a binding. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Associates members with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly Record<string, unknown>[];
}

/** An IAM policy. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
}

/** Request for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request for `operations.cancel`. */
export interface CancelOperationRequest {
  readonly [key: string]: unknown;
}

/** Request for `connectivityTests.rerun`. */
export interface RerunConnectivityTestRequest {
  readonly [key: string]: unknown;
}

const DEFAULT_BASE_URL = "https://networkmanagement.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodePathValue(key: string, value: string): string {
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Invalid path parameter "${key}": ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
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

/**
 * Typed client for the Network Management API v1beta1.
 *
 * @example
 * const client = new OrchidClient();
 * const locations = await client.listLocations({ name: "projects/demo" });
 */
export class OrchidClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `DELETE /v1beta1/{name}` - delete a long-running operation. */
  async deleteOperation(
    params: { name: string } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { name: params.name }, commonQuery(params), undefined, options);
  }

  /** `GET /v1beta1/{name}` - get the latest state of a long-running operation. */
  async getOperation(
    params: { name: string } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { name: params.name }, commonQuery(params), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` - update an existing connectivity test. */
  async patchConnectivityTest(
    params: { name: string; updateMask?: string; body?: ConnectivityTest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1beta1/{name}",
      { name: params.name },
      { updateMask: params.updateMask, ...commonQuery(params) },
      params.body,
      options
    );
  }

  /** `GET /v1beta1/{name}/locations` - list supported locations. */
  async listLocations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string } & CommonParams,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1beta1/{name}/locations",
      { name: params.name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...commonQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}/operations` - list matching operations. */
  async listOperations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string } & CommonParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      { name: params.name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...commonQuery(params) },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:cancel` - start asynchronous cancellation of an operation. */
  async cancelOperation(
    params: { name: string; body?: CancelOperationRequest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1beta1/{name}:cancel",
      { name: params.name },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1beta1/{name}:rerun` - rerun an existing connectivity test. */
  async rerunConnectivityTest(
    params: { name: string; body?: RerunConnectivityTestRequest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{name}:rerun",
      { name: params.name },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/connectivityTests` - list connectivity tests. */
  async listConnectivityTests(
    params: {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonParams,
    options: RequestOptions = {}
  ): Promise<ListConnectivityTestsResponse> {
    return this.request<ListConnectivityTestsResponse>(
      "GET",
      "/v1beta1/{parent}/connectivityTests",
      { parent: params.parent },
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...commonQuery(params),
      },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/connectivityTests` - create a connectivity test. */
  async createConnectivityTest(
    params: { parent: string; testId?: string; body?: ConnectivityTest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/connectivityTests",
      { parent: params.parent },
      { testId: params.testId, ...commonQuery(params) },
      params.body,
      options
    );
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` - read a resource IAM policy. */
  async getIamPolicy(
    params: { resource: string; requestedPolicyVersion?: number } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      "/v1beta1/{resource}:getIamPolicy",
      { resource: params.resource },
      { "options.requestedPolicyVersion": params.requestedPolicyVersion, ...commonQuery(params) },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - replace a resource IAM policy. */
  async setIamPolicy(
    params: { resource: string; body?: SetIamPolicyRequest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta1/{resource}:setIamPolicy",
      { resource: params.resource },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - check caller permissions. */
  async testIamPermissions(
    params: { resource: string; body?: TestIamPermissionsRequest } & CommonParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource: params.resource },
      commonQuery(params),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(template, pathParams);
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
