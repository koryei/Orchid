/**
 * Zero-dependency TypeScript SDK for the Postman API 1.20.0.
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one compact line of {@link TABLE}, so the client stays
 * small while covering 100% of the OpenAPI document.
 */

import {
  assertSafePathValue,
  isForbiddenKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePayload,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * One row of the operation table: `[method, path, operationId, args]`.
 *
 * `args` is one letter per positional argument of the generated method, in
 * order: `p` path parameters, `b` body, `q` query, `t` text payload. An
 * optional {@link RequestOptions} always follows the last argument.
 */
export type EndpointRow = readonly [string, string, string, string];

/**
 * Operation table, one `METHOD /path operationId [args]` line per operation.
 *
 * The args column is optional: it defaults to `p` for templated paths and to
 * no argument otherwise.
 */
const TABLE = `GET /apis getAllApIs q
POST /apis createApi bq
DELETE /apis/{apiId} deleteAnApi
GET /apis/{apiId} singleApi
PUT /apis/{apiId} updateAnApi pb
GET /apis/{apiId}/versions getAllApiVersions
POST /apis/{apiId}/versions createApiVersion pb
DELETE /apis/{apiId}/versions/{apiVersionId} deleteAnApiVersion
GET /apis/{apiId}/versions/{apiVersionId} getAnApiVersion
PUT /apis/{apiId}/versions/{apiVersionId} updateAnApiVersion pb
GET /apis/{apiId}/versions/{apiVersionId}/contracttest getContractTestRelations
GET /apis/{apiId}/versions/{apiVersionId}/documentation getDocumentationRelations
GET /apis/{apiId}/versions/{apiVersionId}/environment getEnvironmentRelations
GET /apis/{apiId}/versions/{apiVersionId}/integrationtest getIntegrationTestRelations
GET /apis/{apiId}/versions/{apiVersionId}/monitor getMonitorRelations
GET /apis/{apiId}/versions/{apiVersionId}/relations getLinkedRelations
POST /apis/{apiId}/versions/{apiVersionId}/relations createRelations pb
POST /apis/{apiId}/versions/{apiVersionId}/schemas createSchema pb
GET /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId} getSchema
PUT /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId} updateSchema pb
POST /apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}/collections createCollectionFromSchema pbq
GET /apis/{apiId}/versions/{apiVersionId}/testsuite getTestSuiteRelations
PUT /apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema syncRelationsWithSchema
GET /collections allCollections
POST /collections createCollection b
POST /collections/fork/{collection_uid} createAFork pbq
POST /collections/merge mergeAFork b
DELETE /collections/{collection_uid} deleteCollection
GET /collections/{collection_uid} singleCollection
PUT /collections/{collection_uid} updateCollection pb
GET /environments allEnvironments
POST /environments createEnvironment b
DELETE /environments/{environment_uid} deleteEnvironment
GET /environments/{environment_uid} singleEnvironment
PUT /environments/{environment_uid} updateEnvironment pb
POST /import/exported importExportedData t
POST /import/openapi importExternalApiSpecification b
GET /me apiKeyOwner
GET /mocks allMocks
POST /mocks createMock b
DELETE /mocks/{mock_uid} deleteMock
GET /mocks/{mock_uid} singleMock
PUT /mocks/{mock_uid} updateMock pb
POST /mocks/{mock_uid}/publish publishMock
DELETE /mocks/{mock_uid}/unpublish unpublishMock
GET /monitors allMonitors
POST /monitors createMonitor b
DELETE /monitors/{monitor_uid} deleteMonitor
GET /monitors/{monitor_uid} singleMonitor
PUT /monitors/{monitor_uid} updateMonitor pb
POST /monitors/{monitor_uid}/run runAMonitor
POST /webhooks createWebhook bq
GET /workspaces allWorkspaces
POST /workspaces createWorkspace b
DELETE /workspaces/{workspace_id} deleteWorkspace
GET /workspaces/{workspace_id} singleWorkspace
PUT /workspaces/{workspace_id} updateWorkspace pb`;

const ROUTES: readonly EndpointRow[] = TABLE.split("\n").map((line) => {
  const [method = "", path = "", operationId = "", args] = line.split(" ");
  return [method, path, operationId, args ?? (path.includes("{") ? "p" : "")];
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const RETRYABLE = new Set([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;
const UNSAFE_PATH = /[\\\u0000-\u001f\u007f]/;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Substitute `{name}` segments of an OpenAPI path template.
 *
 * Values are percent-encoded and rejected when they could escape their path
 * segment, even behind several layers of percent-encoding, so a hostile id
 * cannot traverse to another resource.
 */
export function fillPath(template: string, raw?: object): string {
  const params = (raw ?? {}) as Record<string, unknown>;
  return template.replace(PLACEHOLDER, (_match: string, key: string) => {
    const value = params[key];
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    if (!text) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    assertSafePathValue(text, key);
    return encodeURIComponent(text);
  });
}

function appendQuery(url: URL, raw?: object): void {
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (isForbiddenKey(key) || value === undefined || value === null || value === "") continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const text = String(value);
    if (text.length > 2_000) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) return undefined;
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
  const text = (value ?? "").trim();
  if (!text) return null;
  const seconds = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : (Date.parse(text) - Date.now()) / 1000;
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(seconds * 1000, 2_000);
}

/** Reject prototype pollution and oversized payloads before serialising. */
function prepareBody(body: unknown, contentType: string): BodyInit {
  if (
    body instanceof Uint8Array ||
    body instanceof ArrayBuffer ||
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams
  ) {
    return body as unknown as BodyInit;
  }
  const clean = sanitizePayload(body);
  if (typeof clean === "string") return clean;
  return contentType.includes("json") ? JSON.stringify(clean) : String(clean);
}

/** Map the positional arguments of a generated method onto {@link CallArgs}. */
function argsFor(spec: string, args: readonly unknown[]): CallArgs {
  const call: CallArgs = {};
  for (let index = 0; index < spec.length; index += 1) {
    const kind = spec[index];
    const value = args[index];
    if (kind === "p") {
      call.path = value as object;
    } else if (kind === "q") {
      call.query = value as object;
    } else if (kind === "b") {
      call.body = value;
    } else {
      call.body = { payload: value };
    }
  }
  const options = args[spec.length];
  if (options) {
    call.options = options as RequestOptions;
  }
  return call;
}

/**
 * Typed client for the Postman API.
 *
 * Every operation of the document is a method generated from the operation
 * table and is also reachable through {@link OrchidClient.call}.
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

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? "https://api.getpostman.com";
    this.apiKey = o.apiKey;
    this.headers = o.headers ?? {};
    this.auth = o.auth;
    this.timeoutMs = o.timeoutMs ?? 15_000;
    this.maxRetries = o.maxRetries ?? 2;
    this.baseDelayMs = o.baseDelayMs ?? 50;
    this.fetchFn = o.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || UNSAFE_PATH.test(relative)) {
      throw new Error("Unsafe request path");
    }
    const origin = new URL(base);
    const url = new URL(base + relative);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin || url.username || url.password) {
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
    const payload = hasBody ? prepareBody(args.body, contentType) : undefined;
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
        if (token) {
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.auth?.refresh && !refreshed) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(parseRetryAfter(response.headers.get("Retry-After")) ?? this.baseDelayMs * attempt);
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
        const reason = timedOut ? new Error(`Request timed out after ${this.timeoutMs}ms: ${label}`) : error;
        const failure = reason instanceof Error ? new Error(redactSecrets(reason.message)) : reason;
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
}

/** One generated method per OpenAPI operation, declared from the table. */
export interface OrchidClient {
  getAllApIs(query?: ApiListQuery, options?: RequestOptions): Promise<ApiResponse>;
  createApi(body: JsonObject, query?: WorkspaceQuery, options?: RequestOptions): Promise<ApiResponse>;
  deleteAnApi(params: ApiId, options?: RequestOptions): Promise<ApiResponse>;
  singleApi(params: ApiId, options?: RequestOptions): Promise<ApiResponse>;
  updateAnApi(params: ApiId, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  getAllApiVersions(params: ApiId, options?: RequestOptions): Promise<ApiResponse>;
  createApiVersion(params: ApiId, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteAnApiVersion(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getAnApiVersion(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  updateAnApiVersion(params: ApiVersionRef, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  getContractTestRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getDocumentationRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getEnvironmentRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getIntegrationTestRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getMonitorRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  getLinkedRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  createRelations(params: ApiVersionRef, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  createSchema(params: ApiVersionRef, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  getSchema(params: SchemaRef, options?: RequestOptions): Promise<ApiResponse>;
  updateSchema(params: SchemaRef, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  createCollectionFromSchema(
    params: SchemaRef,
    body: JsonObject,
    query?: WorkspaceQuery,
    options?: RequestOptions
  ): Promise<ApiResponse>;
  getTestSuiteRelations(params: ApiVersionRef, options?: RequestOptions): Promise<ApiResponse>;
  syncRelationsWithSchema(params: EntityRef, options?: RequestOptions): Promise<ApiResponse>;
  allCollections(options?: RequestOptions): Promise<ApiResponse>;
  createCollection(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  createAFork(
    params: CollectionUid,
    body: JsonObject,
    query?: WorkspaceQuery,
    options?: RequestOptions
  ): Promise<ApiResponse>;
  mergeAFork(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteCollection(params: CollectionUid, options?: RequestOptions): Promise<ApiResponse>;
  singleCollection(params: CollectionUid, options?: RequestOptions): Promise<ApiResponse>;
  updateCollection(params: CollectionUid, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  allEnvironments(options?: RequestOptions): Promise<ApiResponse>;
  createEnvironment(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteEnvironment(params: EnvironmentUid, options?: RequestOptions): Promise<ApiResponse>;
  singleEnvironment(params: EnvironmentUid, options?: RequestOptions): Promise<ApiResponse>;
  updateEnvironment(params: EnvironmentUid, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  importExportedData(payload: string, options?: RequestOptions): Promise<ApiResponse>;
  importExternalApiSpecification(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  apiKeyOwner(options?: RequestOptions): Promise<MeResponse>;
  allMocks(options?: RequestOptions): Promise<ApiResponse>;
  createMock(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteMock(params: MockUid, options?: RequestOptions): Promise<ApiResponse>;
  singleMock(params: MockUid, options?: RequestOptions): Promise<ApiResponse>;
  updateMock(params: MockUid, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  publishMock(params: MockUid, options?: RequestOptions): Promise<ApiResponse>;
  unpublishMock(params: MockUid, options?: RequestOptions): Promise<ApiResponse>;
  allMonitors(options?: RequestOptions): Promise<ApiResponse>;
  createMonitor(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteMonitor(params: MonitorUid, options?: RequestOptions): Promise<ApiResponse>;
  singleMonitor(params: MonitorUid, options?: RequestOptions): Promise<ApiResponse>;
  updateMonitor(params: MonitorUid, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  runAMonitor(params: MonitorUid, options?: RequestOptions): Promise<ApiResponse>;
  createWebhook(body: JsonObject, query?: WorkspaceQuery, options?: RequestOptions): Promise<ApiResponse>;
  allWorkspaces(options?: RequestOptions): Promise<ApiResponse>;
  createWorkspace(body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
  deleteWorkspace(params: WorkspaceId, options?: RequestOptions): Promise<ApiResponse>;
  singleWorkspace(params: WorkspaceId, options?: RequestOptions): Promise<ApiResponse>;
  updateWorkspace(params: WorkspaceId, body: JsonObject, options?: RequestOptions): Promise<ApiResponse>;
}

const METHODS = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [method, path, operationId, spec] of ROUTES) {
  METHODS[operationId] = function generated(this: OrchidClient, ...args: unknown[]): Promise<ApiResponse> {
    return this.call(method, path, argsFor(spec, args));
  };
}

/** Create a client with the given options. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/**
 * Positional argument spec of an operation.
 *
 * One letter per client method argument, in order: `p` path parameters, `b`
 * body, `q` query, `t` text payload; empty for operations that take no input.
 * The optional {@link RequestOptions} always follows the last argument.
 */
export function endpointArgs(operationId: string): string {
  return ROUTES.find((row) => row[2] === operationId)?.[3] ?? "";
}
