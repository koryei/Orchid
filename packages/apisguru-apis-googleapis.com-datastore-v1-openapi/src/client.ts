/**
 * Zero-dependency TypeScript SDK for the Cloud Datastore API
 * (`apisguru-apis-googleapis.com-datastore-v1-openapi`).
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
  { method: "GET", path: "/v1/projects/{projectId}/indexes", operationId: "datastore.projects.indexes.list" },
  { method: "POST", path: "/v1/projects/{projectId}/indexes", operationId: "datastore.projects.indexes.create" },
  { method: "DELETE", path: "/v1/projects/{projectId}/indexes/{indexId}", operationId: "datastore.projects.indexes.delete" },
  { method: "GET", path: "/v1/projects/{projectId}/indexes/{indexId}", operationId: "datastore.projects.indexes.get" },
  { method: "POST", path: "/v1/projects/{projectId}:allocateIds", operationId: "datastore.projects.allocateIds" },
  { method: "POST", path: "/v1/projects/{projectId}:beginTransaction", operationId: "datastore.projects.beginTransaction" },
  { method: "POST", path: "/v1/projects/{projectId}:commit", operationId: "datastore.projects.commit" },
  { method: "POST", path: "/v1/projects/{projectId}:export", operationId: "datastore.projects.export" },
  { method: "POST", path: "/v1/projects/{projectId}:import", operationId: "datastore.projects.import" },
  { method: "POST", path: "/v1/projects/{projectId}:lookup", operationId: "datastore.projects.lookup" },
  { method: "POST", path: "/v1/projects/{projectId}:reserveIds", operationId: "datastore.projects.reserveIds" },
  { method: "POST", path: "/v1/projects/{projectId}:rollback", operationId: "datastore.projects.rollback" },
  { method: "POST", path: "/v1/projects/{projectId}:runAggregationQuery", operationId: "datastore.projects.runAggregationQuery" },
  { method: "POST", path: "/v1/projects/{projectId}:runQuery", operationId: "datastore.projects.runQuery" },
  { method: "DELETE", path: "/v1/{name}", operationId: "datastore.projects.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "datastore.projects.operations.get" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "datastore.projects.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "datastore.projects.operations.cancel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Common Google API query parameters accepted by every operation. */
export interface GoogleCommonParams {
  /** `$.xgafv` — V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — indent the response. */
  prettyPrint?: boolean;
  /** `quotaUser` — quota identifier for the caller. */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol. */
  uploadType?: string;
}

/** List pagination parameters shared by the collection operations. */
export interface ListParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** A (kind, ID/name) pair used to construct a key path. */
export interface PathElement {
  id?: string;
  kind?: string;
  name?: string;
}

/** Partition dimensions of a key. */
export interface PartitionId {
  databaseId?: string;
  namespaceId?: string;
  projectId?: string;
}

/** Unique identifier for an entity. */
export interface Key {
  partitionId?: PartitionId;
  path?: PathElement[];
}

/** Any supported Datastore value with metadata. */
export interface Value {
  arrayValue?: { values?: Value[] };
  blobValue?: string;
  booleanValue?: boolean;
  doubleValue?: number;
  entityValue?: Entity;
  excludeFromIndexes?: boolean;
  geoPointValue?: { latitude?: number; longitude?: number };
  integerValue?: string;
  keyValue?: Key;
  meaning?: number;
  nullValue?: "NULL_VALUE";
  stringValue?: string;
  timestampValue?: string;
}

/** A Datastore entity. */
export interface Entity {
  key?: Key;
  properties?: Record<string, Value>;
}

/** A mutation to apply to an entity. */
export interface Mutation {
  baseVersion?: string;
  delete?: Key;
  insert?: Entity;
  update?: Entity;
  updateTime?: string;
  upsert?: Entity;
}

/** Read options shared by read requests. */
export interface ReadOptions {
  newTransaction?: TransactionOptions;
  readConsistency?: "READ_CONSISTENCY_UNSPECIFIED" | "STRONG" | "EVENTUAL";
  readTime?: string;
  transaction?: string;
}

/** Options for beginning a transaction. */
export interface TransactionOptions {
  readOnly?: { readTime?: string };
  readWrite?: { previousTransaction?: string };
}

/** Composite index definition. */
export interface IndexDefinition {
  ancestor?: "ANCESTOR_MODE_UNSPECIFIED" | "NONE" | "ALL_ANCESTORS";
  indexId?: string;
  kind?: string;
  projectId?: string;
  properties?: { direction?: "DIRECTION_UNSPECIFIED" | "ASCENDING" | "DESCENDING"; name?: string }[];
  state?: "STATE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "ERROR";
}

/** Long-running operation resource. */
export interface Operation {
  done?: boolean;
  error?: { code?: number; message?: string; details?: JsonObject[] };
  metadata?: JsonObject;
  name?: string;
  response?: JsonObject;
}

/** Response of `indexes.list`. */
export interface ListIndexesResponse {
  indexes?: IndexDefinition[];
  nextPageToken?: string;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  nextPageToken?: string;
  operations?: Operation[];
}

/** Response of `allocateIds`. */
export interface AllocateIdsResponse {
  keys?: Key[];
}

/** Response of `beginTransaction`. */
export interface BeginTransactionResponse {
  transaction?: string;
}

/** Response of `commit`. */
export interface CommitResponse {
  commitTime?: string;
  indexUpdates?: number;
  mutationResults?: JsonObject[];
}

/** Response of `lookup`. */
export interface LookupResponse {
  deferred?: Key[];
  found?: JsonObject[];
  missing?: JsonObject[];
  readTime?: string;
  transaction?: string;
}

/** Request body of `allocateIds`. */
export interface AllocateIdsRequest {
  databaseId?: string;
  keys?: Key[];
}

/** Request body of `beginTransaction`. */
export interface BeginTransactionRequest {
  databaseId?: string;
  transactionOptions?: TransactionOptions;
}

/** Request body of `commit`. */
export interface CommitRequest {
  databaseId?: string;
  mode?: "MODE_UNSPECIFIED" | "TRANSACTIONAL" | "NON_TRANSACTIONAL";
  mutations?: Mutation[];
  singleUseTransaction?: TransactionOptions;
  transaction?: string;
}

/** Request body of `export`. */
export interface ExportRequest {
  entityFilter?: { kinds?: string[]; namespaceIds?: string[] };
  labels?: Record<string, string>;
  outputUrlPrefix?: string;
}

/** Request body of `import`. */
export interface ImportRequest {
  entityFilter?: { kinds?: string[]; namespaceIds?: string[] };
  inputUrl?: string;
  labels?: Record<string, string>;
}

/** Request body of `lookup`. */
export interface LookupRequest {
  databaseId?: string;
  keys?: Key[];
  readOptions?: ReadOptions;
}

/** Request body of `reserveIds`. */
export interface ReserveIdsRequest {
  databaseId?: string;
  keys?: Key[];
}

/** Request body of `rollback`. */
export interface RollbackRequest {
  databaseId?: string;
  transaction?: string;
}

/** Request body of `runQuery` / `runAggregationQuery`. */
export interface RunQueryRequest {
  databaseId?: string;
  gqlQuery?: JsonObject;
  partitionId?: PartitionId;
  query?: JsonObject;
  readOptions?: ReadOptions;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `Authorization` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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
  /** Override of the common Google query parameters for this call. */
  common?: GoogleCommonParams;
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

const DEFAULT_BASE_URL = "https://datastore.googleapis.com";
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

function commonQuery(params: GoogleCommonParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.dollarXgafv,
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
 * Typed client for the Cloud Datastore API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const batch = await client.runQuery("my-project", { query: { kind: [{ name: "Task" }] } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = pathTemplate.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return value
        .split("/")
        .map((segment) => encodeURIComponent(segment))
        .join("/");
    });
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

  // --- Indexes -------------------------------------------------------------

  /** `GET /v1/projects/{projectId}/indexes` — lists indexes matching the filters. */
  listIndexes(projectId: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListIndexesResponse> {
    return this.call("GET", "/v1/projects/{projectId}/indexes", { projectId }, { ...params }, undefined, options);
  }

  /** `POST /v1/projects/{projectId}/indexes` — creates a composite index. */
  createIndex(projectId: string, body: IndexDefinition, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1/projects/{projectId}/indexes", { projectId }, {}, body, options);
  }

  /** `DELETE /v1/projects/{projectId}/indexes/{indexId}` — deletes an index. */
  deleteIndex(projectId: string, indexId: string, options: RequestOptions = {}): Promise<Operation> {
    return this.call("DELETE", "/v1/projects/{projectId}/indexes/{indexId}", { projectId, indexId }, {}, undefined, options);
  }

  /** `GET /v1/projects/{projectId}/indexes/{indexId}` — gets one index. */
  getIndex(projectId: string, indexId: string, options: RequestOptions = {}): Promise<IndexDefinition> {
    return this.call("GET", "/v1/projects/{projectId}/indexes/{indexId}", { projectId, indexId }, {}, undefined, options);
  }

  // --- Project-scoped data operations ---------------------------------------

  /** `POST /v1/projects/{projectId}:allocateIds` — allocates IDs for incomplete keys. */
  allocateIds(projectId: string, body: AllocateIdsRequest, options: RequestOptions = {}): Promise<AllocateIdsResponse> {
    return this.call("POST", "/v1/projects/{projectId}:allocateIds", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:beginTransaction` — begins a transaction. */
  beginTransaction(
    projectId: string,
    body: BeginTransactionRequest,
    options: RequestOptions = {}
  ): Promise<BeginTransactionResponse> {
    return this.call("POST", "/v1/projects/{projectId}:beginTransaction", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:commit` — commits a transaction. */
  commit(projectId: string, body: CommitRequest, options: RequestOptions = {}): Promise<CommitResponse> {
    return this.call("POST", "/v1/projects/{projectId}:commit", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:export` — exports entities to another storage system. */
  exportEntities(projectId: string, body: ExportRequest, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1/projects/{projectId}:export", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:import` — imports entities into Datastore. */
  importEntities(projectId: string, body: ImportRequest, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1/projects/{projectId}:import", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:lookup` — looks up entities by key. */
  lookup(projectId: string, body: LookupRequest, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.call("POST", "/v1/projects/{projectId}:lookup", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:reserveIds` — reserves key IDs from auto-allocation. */
  reserveIds(projectId: string, body: ReserveIdsRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/projects/{projectId}:reserveIds", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:rollback` — rolls back a transaction. */
  rollback(projectId: string, body: RollbackRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/projects/{projectId}:rollback", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:runAggregationQuery` — runs an aggregation query. */
  runAggregationQuery(projectId: string, body: RunQueryRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/projects/{projectId}:runAggregationQuery", { projectId }, {}, body, options);
  }

  /** `POST /v1/projects/{projectId}:runQuery` — runs a query for entities. */
  runQuery(projectId: string, body: RunQueryRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/projects/{projectId}:runQuery", { projectId }, {}, body, options);
  }

  // --- Long-running operations ---------------------------------------------

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/v1/{name}", { name }, {}, undefined, options);
  }

  /** `GET /v1/{name}` — gets the latest state of a long-running operation. */
  getOperation(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.call("GET", "/v1/{name}", { name }, {}, undefined, options);
  }

  /** `GET /v1/{name}/operations` — lists operations matching a filter. */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.call("GET", "/v1/{name}/operations", { name }, { ...params }, undefined, options);
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:cancel", { name }, {}, undefined, options);
  }

  // --- Transport -----------------------------------------------------------

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const merged: Record<string, QueryValue> = { ...commonQuery(options.common), ...query };
    if (this.apiKey !== undefined && merged.key === undefined) {
      merged.key = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, pathParams, merged);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
