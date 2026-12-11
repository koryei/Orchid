/**
 * Zero-dependency TypeScript SDK for the Postman API 1.20.0.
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
  { method: "GET", path: "/apis", operationId: "getAllApIs" },
  { method: "POST", path: "/apis", operationId: "createApi" },
  { method: "DELETE", path: "/apis/{apiId}", operationId: "deleteAnApi" },
  { method: "GET", path: "/apis/{apiId}", operationId: "singleApi" },
  { method: "PUT", path: "/apis/{apiId}", operationId: "updateAnApi" },
  { method: "GET", path: "/apis/{apiId}/versions", operationId: "getAllApiVersions" },
  { method: "POST", path: "/apis/{apiId}/versions", operationId: "createApiVersion" },
  { method: "DELETE", path: "/apis/{apiId}/versions/{apiVersionId}", operationId: "deleteAnApiVersion" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}", operationId: "getAnApiVersion" },
  { method: "PUT", path: "/apis/{apiId}/versions/{apiVersionId}", operationId: "updateAnApiVersion" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/contracttest", operationId: "getContractTestRelations" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/documentation", operationId: "getDocumentationRelations" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/environment", operationId: "getEnvironmentRelations" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/integrationtest", operationId: "getIntegrationTestRelations" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/monitor", operationId: "getMonitorRelations" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/relations", operationId: "getLinkedRelations" },
  { method: "POST", path: "/apis/{apiId}/versions/{apiVersionId}/relations", operationId: "createRelations" },
  { method: "POST", path: "/apis/{apiId}/versions/{apiVersionId}/schemas", operationId: "createSchema" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}", operationId: "getSchema" },
  { method: "PUT", path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}", operationId: "updateSchema" },
  { method: "POST", path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}/collections", operationId: "createCollectionFromSchema" },
  { method: "GET", path: "/apis/{apiId}/versions/{apiVersionId}/testsuite", operationId: "getTestSuiteRelations" },
  { method: "PUT", path: "/apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema", operationId: "syncRelationsWithSchema" },
  { method: "GET", path: "/collections", operationId: "allCollections" },
  { method: "POST", path: "/collections", operationId: "createCollection" },
  { method: "POST", path: "/collections/fork/{collection_uid}", operationId: "createAFork" },
  { method: "POST", path: "/collections/merge", operationId: "mergeAFork" },
  { method: "DELETE", path: "/collections/{collection_uid}", operationId: "deleteCollection" },
  { method: "GET", path: "/collections/{collection_uid}", operationId: "singleCollection" },
  { method: "PUT", path: "/collections/{collection_uid}", operationId: "updateCollection" },
  { method: "GET", path: "/environments", operationId: "allEnvironments" },
  { method: "POST", path: "/environments", operationId: "createEnvironment" },
  { method: "DELETE", path: "/environments/{environment_uid}", operationId: "deleteEnvironment" },
  { method: "GET", path: "/environments/{environment_uid}", operationId: "singleEnvironment" },
  { method: "PUT", path: "/environments/{environment_uid}", operationId: "updateEnvironment" },
  { method: "POST", path: "/import/exported", operationId: "importExportedData" },
  { method: "POST", path: "/import/openapi", operationId: "importExternalApiSpecification" },
  { method: "GET", path: "/me", operationId: "apiKeyOwner" },
  { method: "GET", path: "/mocks", operationId: "allMocks" },
  { method: "POST", path: "/mocks", operationId: "createMock" },
  { method: "DELETE", path: "/mocks/{mock_uid}", operationId: "deleteMock" },
  { method: "GET", path: "/mocks/{mock_uid}", operationId: "singleMock" },
  { method: "PUT", path: "/mocks/{mock_uid}", operationId: "updateMock" },
  { method: "POST", path: "/mocks/{mock_uid}/publish", operationId: "publishMock" },
  { method: "DELETE", path: "/mocks/{mock_uid}/unpublish", operationId: "unpublishMock" },
  { method: "GET", path: "/monitors", operationId: "allMonitors" },
  { method: "POST", path: "/monitors", operationId: "createMonitor" },
  { method: "DELETE", path: "/monitors/{monitor_uid}", operationId: "deleteMonitor" },
  { method: "GET", path: "/monitors/{monitor_uid}", operationId: "singleMonitor" },
  { method: "PUT", path: "/monitors/{monitor_uid}", operationId: "updateMonitor" },
  { method: "POST", path: "/monitors/{monitor_uid}/run", operationId: "runAMonitor" },
  { method: "POST", path: "/webhooks", operationId: "createWebhook" },
  { method: "GET", path: "/workspaces", operationId: "allWorkspaces" },
  { method: "POST", path: "/workspaces", operationId: "createWorkspace" },
  { method: "DELETE", path: "/workspaces/{workspace_id}", operationId: "deleteWorkspace" },
  { method: "GET", path: "/workspaces/{workspace_id}", operationId: "singleWorkspace" },
  { method: "PUT", path: "/workspaces/{workspace_id}", operationId: "updateWorkspace" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A decoded JSON object. */
export type JsonObject = Record<string, unknown>;

/** Anything the API may return from an endpoint without a declared schema. */
export type ApiResponse = JsonObject;

/** Path parameter of `/apis/{apiId}`. */
export type ApiId = { apiId: string };

/** Path parameters of `/apis/{apiId}/versions/{apiVersionId}`. */
export type ApiVersionRef = ApiId & { apiVersionId: string };

/** Path parameters of `/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}`. */
export type SchemaRef = ApiVersionRef & { schemaId: string };

/** Path parameter of `/collections/{collection_uid}`. */
export type CollectionUid = { collection_uid: string };

/** Path parameter of `/environments/{environment_uid}`. */
export type EnvironmentUid = { environment_uid: string };

/** Path parameter of `/mocks/{mock_uid}`. */
export type MockUid = { mock_uid: string };

/** Path parameter of `/monitors/{monitor_uid}`. */
export type MonitorUid = { monitor_uid: string };

/** Path parameter of `/workspaces/{workspace_id}`. */
export type WorkspaceId = { workspace_id: string };

/** Path parameters of the `syncWithSchema` relation endpoint. */
export type EntityRef = ApiVersionRef & { entityType: string; entityId: string };

/** Optional `workspace` query parameter accepted by several create endpoints. */
export type WorkspaceQuery = { workspace?: string };

/** Filter parameters of `GET /apis`. */
export type ApiListQuery = {
  workspace?: string;
  since?: string;
  until?: string;
  createdBy?: string;
  updatedBy?: string;
  isPublic?: string;
  name?: string;
  summary?: string;
  description?: string;
  sort?: string;
  direction?: string;
};

/** A Postman account owner as returned by `GET /me`. */
export type PostmanUser = {
  id?: string;
  username?: string;
  fullName?: string;
  email?: string;
  avatar?: string;
  isPublic?: boolean;
};

/** One usage counter returned by `GET /me`. */
export type PostmanOperation = {
  name?: string;
  limit?: number;
  usage?: number;
  overage?: number;
};

/** Payload of `GET /me`. */
export type MeResponse = { user?: PostmanUser; operations?: PostmanOperation[] };

/** Bearer-token hooks, used when the API is reached with an OAuth access token. */
export interface AuthOptions {
  /** Returns the current bearer token; read before every attempt. */
  token?: () => string | undefined;
  /**
   * Obtains a fresh bearer token after a 401.
   *
   * Concurrent requests that hit a 401 at the same time share exactly one
   * invocation (single-flight), so a token is never refreshed twice.
   */
  refresh?: () => Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent as `X-Api-Key` on every request. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer-token hooks (OAuth access token and single-flight refresh). */
  auth?: AuthOptions;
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

/** Structured arguments of {@link OrchidClient.call}. */
export interface CallArgs {
  /** Values for the `{name}` segments of the path template. */
  path?: object;
  /** Query-string parameters; empty strings, null and undefined are dropped. */
  query?: object;
  /** Request payload, serialised as JSON unless `contentType` says otherwise. */
  body?: unknown;
  /** Media type of `body` (default `application/json`). */
  contentType?: string;
  /** Per-call options. */
  options?: RequestOptions;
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

const DEFAULT_BASE_URL = "https://api.getpostman.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENT = /[\\/]/;
const MAX_RETRY_DELAY_MS = 2_000;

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

/**
 * Substitute `{name}` segments of an OpenAPI path template.
 *
 * Values are percent-encoded and rejected when they could escape their path
 * segment, so a hostile id cannot traverse to another resource.
 */
export function fillPath(template: string, raw?: object): string {
  const params = (raw ?? {}) as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    if (text.length === 0) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    if (UNSAFE_SEGMENT.test(text) || text === "." || text === "..") {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(text);
  });
}

function appendQuery(url: URL, raw?: object): void {
  if (!raw) return;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
    }
  }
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
 * Parse a `Retry-After` header into a capped delay in milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delay-seconds and an HTTP-date.
 * Returns `null` when the header is absent, unparsable or already elapsed.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) return null;
  const text = value.trim();
  if (text.length === 0) return null;
  const seconds = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : (Date.parse(text) - Date.now()) / 1000;
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
}

/**
 * Typed client for the Postman API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.POSTMAN_API_KEY });
 * const me = await client.apiKeyOwner();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly auth: AuthOptions | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.auth = options.auth;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** Execute any operation of {@link SDK_ENDPOINTS} by template. */
  async call<T = ApiResponse>(method: string, template: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, args.path), args.query);
    const hasBody = args.body !== undefined;
    const contentType = args.contentType ?? "application/json";
    const payload = hasBody ? this.encodeBody(args.body, contentType) : undefined;
    const label = `${method} ${template}`;
    const external = args.options?.signal;
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (external?.aborted) {
        throw new Error(`Request aborted: ${label}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      external?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        const token = this.auth?.token?.();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", contentType);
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
        if (response.status === 401 && this.auth?.refresh && !refreshed) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt - 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (external?.aborted) {
          throw error;
        }
        const failure = timedOut ? new Error(`Request timed out after ${this.timeoutMs}ms: ${label}`) : error;
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw failure;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /**
   * Start (or join) the single in-flight token refresh.
   *
   * Every caller that observes the same expired token waits on the same
   * promise, so the refresh endpoint is hit exactly once per expiry.
   */
  private async refreshToken(): Promise<void> {
    const refresh = this.auth?.refresh;
    if (!refresh) return;
    if (this.pendingRefresh === null) {
      this.pendingRefresh = refresh().finally(() => {
        this.pendingRefresh = null;
      });
    }
    await this.pendingRefresh;
  }

  private encodeBody(body: unknown, contentType: string): BodyInit {
    if (typeof body === "string") return body;
    if (body instanceof Uint8Array) return new Blob([new Uint8Array(body).buffer]);
    if (body instanceof ArrayBuffer) return body;
    if (body instanceof Blob) return body;
    if (body instanceof FormData) return body;
    if (body instanceof URLSearchParams) return body;
    if (contentType.includes("json")) return JSON.stringify(body);
    return String(body);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return retryAfter;
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /apis` — list every API visible to the key holder. */
  getAllApIs(params: ApiListQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis", { query: params, options });
  }

  /** `POST /apis` — create an API with a default version. */
  createApi(body: JsonObject, params: WorkspaceQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/apis", { query: params, body, options });
  }

  /** `DELETE /apis/{apiId}` — delete an API. */
  deleteAnApi(params: ApiId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/apis/{apiId}", { path: params, options });
  }

  /** `GET /apis/{apiId}` — fetch a single API. */
  singleApi(params: ApiId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}", { path: params, options });
  }

  /** `PUT /apis/{apiId}` — update an API. */
  updateAnApi(params: ApiId, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/apis/{apiId}", { path: params, body, options });
  }

  /** `GET /apis/{apiId}/versions` — list API versions. */
  getAllApiVersions(params: ApiId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions", { path: params, options });
  }

  /** `POST /apis/{apiId}/versions` — create an API version. */
  createApiVersion(params: ApiId, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/apis/{apiId}/versions", { path: params, body, options });
  }

  /** `DELETE /apis/{apiId}/versions/{apiVersionId}` — delete an API version. */
  deleteAnApiVersion(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/apis/{apiId}/versions/{apiVersionId}", { path: params, options });
  }

  /** `GET /apis/{apiId}/versions/{apiVersionId}` — fetch an API version. */
  getAnApiVersion(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}", { path: params, options });
  }

  /** `PUT /apis/{apiId}/versions/{apiVersionId}` — rename an API version. */
  updateAnApiVersion(params: ApiVersionRef, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/apis/{apiId}/versions/{apiVersionId}", { path: params, body, options });
  }

  /** `GET .../contracttest` — contract test relations of a version. */
  getContractTestRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/contracttest", { path: params, options });
  }

  /** `GET .../documentation` — documentation relations of a version. */
  getDocumentationRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/documentation", { path: params, options });
  }

  /** `GET .../environment` — environment relations of a version. */
  getEnvironmentRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/environment", { path: params, options });
  }

  /** `GET .../integrationtest` — integration test relations of a version. */
  getIntegrationTestRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/integrationtest", { path: params, options });
  }

  /** `GET .../monitor` — monitor relations of a version. */
  getMonitorRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/monitor", { path: params, options });
  }

  /** `GET .../relations` — every relation linked to a version. */
  getLinkedRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/relations", { path: params, options });
  }

  /** `POST .../relations` — link existing entities to a version. */
  createRelations(params: ApiVersionRef, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/apis/{apiId}/versions/{apiVersionId}/relations", { path: params, body, options });
  }

  /** `POST .../schemas` — attach a schema to a version. */
  createSchema(params: ApiVersionRef, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/apis/{apiId}/versions/{apiVersionId}/schemas", { path: params, body, options });
  }

  /** `GET .../schemas/{schemaId}` — fetch one schema. */
  getSchema(params: SchemaRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}", { path: params, options });
  }

  /** `PUT .../schemas/{schemaId}` — update one schema. */
  updateSchema(params: SchemaRef, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}", {
      path: params,
      body,
      options,
    });
  }

  /** `POST .../schemas/{schemaId}/collections` — generate a collection from a schema. */
  createCollectionFromSchema(
    params: SchemaRef,
    body: JsonObject,
    query: WorkspaceQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.call("POST", "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}/collections", {
      path: params,
      query,
      body,
      options,
    });
  }

  /** `GET .../testsuite` — test suite relations of a version. */
  getTestSuiteRelations(params: ApiVersionRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/apis/{apiId}/versions/{apiVersionId}/testsuite", { path: params, options });
  }

  /** `PUT .../{entityType}/{entityId}/syncWithSchema` — resync a relation with the schema. */
  syncRelationsWithSchema(params: EntityRef, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema", {
      path: params,
      options,
    });
  }

  /** `GET /collections` — list every collection. */
  allCollections(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/collections", { options });
  }

  /** `POST /collections` — create a collection from a v2 body. */
  createCollection(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/collections", { body, options });
  }

  /** `POST /collections/fork/{collection_uid}` — fork a collection. */
  createAFork(
    params: CollectionUid,
    body: JsonObject,
    query: WorkspaceQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    return this.call("POST", "/collections/fork/{collection_uid}", { path: params, query, body, options });
  }

  /** `POST /collections/merge` — merge a forked collection back. */
  mergeAFork(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/collections/merge", { body, options });
  }

  /** `DELETE /collections/{collection_uid}` — delete a collection. */
  deleteCollection(params: CollectionUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/collections/{collection_uid}", { path: params, options });
  }

  /** `GET /collections/{collection_uid}` — fetch a collection. */
  singleCollection(params: CollectionUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/collections/{collection_uid}", { path: params, options });
  }

  /** `PUT /collections/{collection_uid}` — replace a collection. */
  updateCollection(params: CollectionUid, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/collections/{collection_uid}", { path: params, body, options });
  }

  /** `GET /environments` — list every environment. */
  allEnvironments(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/environments", { options });
  }

  /** `POST /environments` — create an environment. */
  createEnvironment(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/environments", { body, options });
  }

  /** `DELETE /environments/{environment_uid}` — delete an environment. */
  deleteEnvironment(params: EnvironmentUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/environments/{environment_uid}", { path: params, options });
  }

  /** `GET /environments/{environment_uid}` — fetch an environment. */
  singleEnvironment(params: EnvironmentUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/environments/{environment_uid}", { path: params, options });
  }

  /** `PUT /environments/{environment_uid}` — replace an environment. */
  updateEnvironment(params: EnvironmentUid, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/environments/{environment_uid}", { path: params, body, options });
  }

  /** `POST /import/exported` — import an exported archive. */
  importExportedData(payload: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/import/exported", { body: { payload }, options });
  }

  /** `POST /import/openapi` — import an external specification. */
  importExternalApiSpecification(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/import/openapi", { body, options });
  }

  /** `GET /me` — owner of the API key. */
  apiKeyOwner(options: RequestOptions = {}): Promise<MeResponse> {
    return this.call<MeResponse>("GET", "/me", { options });
  }

  /** `GET /mocks` — list every mock server. */
  allMocks(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/mocks", { options });
  }

  /** `POST /mocks` — create a mock server. */
  createMock(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/mocks", { body, options });
  }

  /** `DELETE /mocks/{mock_uid}` — delete a mock server. */
  deleteMock(params: MockUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/mocks/{mock_uid}", { path: params, options });
  }

  /** `GET /mocks/{mock_uid}` — fetch a mock server. */
  singleMock(params: MockUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/mocks/{mock_uid}", { path: params, options });
  }

  /** `PUT /mocks/{mock_uid}` — update a mock server. */
  updateMock(params: MockUid, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/mocks/{mock_uid}", { path: params, body, options });
  }

  /** `POST /mocks/{mock_uid}/publish` — publish a mock server. */
  publishMock(params: MockUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/mocks/{mock_uid}/publish", { path: params, options });
  }

  /** `DELETE /mocks/{mock_uid}/unpublish` — unpublish a mock server. */
  unpublishMock(params: MockUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/mocks/{mock_uid}/unpublish", { path: params, options });
  }

  /** `GET /monitors` — list every monitor. */
  allMonitors(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/monitors", { options });
  }

  /** `POST /monitors` — create a monitor. */
  createMonitor(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/monitors", { body, options });
  }

  /** `DELETE /monitors/{monitor_uid}` — delete a monitor. */
  deleteMonitor(params: MonitorUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/monitors/{monitor_uid}", { path: params, options });
  }

  /** `GET /monitors/{monitor_uid}` — fetch a monitor. */
  singleMonitor(params: MonitorUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/monitors/{monitor_uid}", { path: params, options });
  }

  /** `PUT /monitors/{monitor_uid}` — update a monitor. */
  updateMonitor(params: MonitorUid, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/monitors/{monitor_uid}", { path: params, body, options });
  }

  /** `POST /monitors/{monitor_uid}/run` — run a monitor now. */
  runAMonitor(params: MonitorUid, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/monitors/{monitor_uid}/run", { path: params, options });
  }

  /** `POST /webhooks` — create a webhook. */
  createWebhook(body: JsonObject, query: WorkspaceQuery = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/webhooks", { query, body, options });
  }

  /** `GET /workspaces` — list every workspace. */
  allWorkspaces(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/workspaces", { options });
  }

  /** `POST /workspaces` — create a workspace. */
  createWorkspace(body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("POST", "/workspaces", { body, options });
  }

  /** `DELETE /workspaces/{workspace_id}` — delete a workspace. */
  deleteWorkspace(params: WorkspaceId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("DELETE", "/workspaces/{workspace_id}", { path: params, options });
  }

  /** `GET /workspaces/{workspace_id}` — fetch a workspace. */
  singleWorkspace(params: WorkspaceId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("GET", "/workspaces/{workspace_id}", { path: params, options });
  }

  /** `PUT /workspaces/{workspace_id}` — update a workspace. */
  updateWorkspace(params: WorkspaceId, body: JsonObject, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call("PUT", "/workspaces/{workspace_id}", { path: params, body, options });
  }
}

/** Create a client with the given options. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
