/**
 * Zero-dependency TypeScript SDK for the Network Management API
 * (`apisguru-apis-googleapis.com-networkmanagement-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "networkmanagement.projects.locations.global.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "networkmanagement.projects.locations.global.operations.get" },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.patch",
  },
  { method: "GET", path: "/v1/{name}/locations", operationId: "networkmanagement.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "networkmanagement.projects.locations.global.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "networkmanagement.projects.locations.global.operations.cancel" },
  { method: "POST", path: "/v1/{name}:rerun", operationId: "networkmanagement.projects.locations.global.connectivityTests.rerun" },
  {
    method: "GET",
    path: "/v1/{parent}/connectivityTests",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/connectivityTests",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.create",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "networkmanagement.projects.locations.global.connectivityTests.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON document returned by the Google APIs. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation returned by mutating endpoints. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Logical error model shared by Google APIs. */
export interface Status extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A Connectivity Test for a network reachability analysis. */
export interface ConnectivityTest extends JsonObject {
  name?: string;
  description?: string;
  protocol?: string;
  relatedProjects?: string[];
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** An Identity and Access Management policy. */
export interface Policy extends JsonObject {
  version?: number;
  etag?: string;
  bindings?: JsonObject[];
  auditConfigs?: JsonObject[];
}

/** A Google Cloud location resource. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
}

/** Request body for `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

/** Response body for `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** Request body for `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

/** Response body for `GET /v1/{parent}/connectivityTests`. */
export interface ListConnectivityTestsResponse extends JsonObject {
  resources?: ConnectivityTest[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response body for `GET /v1/{name}/operations`. */
export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response body for `GET /v1/{name}/locations`. */
export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

/** Shared query parameters supported by every Google API operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/**
 * Encode a resource name for use inside a URL path while preserving the
 * `/` separators that Google API resource names rely on.
 */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        return segment.replace(/\./g, "%2E");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function commonQuery(params: CommonParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params?.dollarXgafv,
    access_token: params?.accessToken,
    alt: params?.alt,
    callback: params?.callback,
    fields: params?.fields,
    key: params?.key ?? apiKey,
    oauth_token: params?.oauthToken,
    prettyPrint: params?.prettyPrint,
    quotaUser: params?.quotaUser,
    upload_protocol: params?.uploadProtocol,
    uploadType: params?.uploadType,
  };
}

/**
 * Typed client for the Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const tests = await client.listConnectivityTests("projects/p1/locations/global");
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, expanding `{placeholders}`. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    let expanded = path;
    for (const [key, value] of Object.entries(pathParams)) {
      expanded = expanded.split(`{${key}}`).join(encodePathValue(value));
    }
    if (expanded.includes("{") || expanded.includes("}")) {
      throw new Error(`Missing path parameter for ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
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

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  async deleteOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `GET /v1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { name }, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates the configuration of an existing `ConnectivityTest`. */
  async patchConnectivityTest(
    name: string,
    body: ConnectivityTest,
    params: CommonParams & { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1/{name}",
      { name },
      { ...commonQuery(params, this.apiKey), updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — lists the supported locations for this service. */
  async listLocations(
    name: string,
    params: CommonParams & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      { ...commonQuery(params, this.apiKey), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — lists operations matching the request filter. */
  async listOperations(
    name: string,
    params: CommonParams & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      { ...commonQuery(params, this.apiKey), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:cancel",
      { name },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{name}:rerun` — reruns an existing `ConnectivityTest`. */
  async rerunConnectivityTest(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:rerun",
      { name },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/connectivityTests` — lists all Connectivity Tests owned by a project. */
  async listConnectivityTests(
    parent: string,
    params: CommonParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListConnectivityTestsResponse> {
    return this.request<ListConnectivityTestsResponse>(
      "GET",
      "/v1/{parent}/connectivityTests",
      { parent },
      {
        ...commonQuery(params, this.apiKey),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/connectivityTests` — creates a new Connectivity Test. */
  async createConnectivityTest(
    parent: string,
    body: ConnectivityTest,
    params: CommonParams & { testId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/connectivityTests",
      { parent },
      { ...commonQuery(params, this.apiKey), testId: params.testId },
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — gets the access control policy for a resource. */
  async getIamPolicy(
    resource: string,
    params: CommonParams & { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      { ...commonQuery(params, this.apiKey), "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the access control policy on a resource. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns permissions the caller has on a resource. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
