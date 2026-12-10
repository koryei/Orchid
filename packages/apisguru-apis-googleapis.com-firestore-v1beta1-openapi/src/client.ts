/**
 * Zero-dependency TypeScript SDK for the Cloud Firestore API (v1beta1)
 * (`apisguru-apis-googleapis.com-firestore-v1beta1-openapi`).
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
  { method: "POST", path: "/v1beta1/{database}/documents:batchGet", operationId: "firestore.projects.databases.documents.batchGet" },
  { method: "POST", path: "/v1beta1/{database}/documents:batchWrite", operationId: "firestore.projects.databases.documents.batchWrite" },
  { method: "POST", path: "/v1beta1/{database}/documents:beginTransaction", operationId: "firestore.projects.databases.documents.beginTransaction" },
  { method: "POST", path: "/v1beta1/{database}/documents:commit", operationId: "firestore.projects.databases.documents.commit" },
  { method: "POST", path: "/v1beta1/{database}/documents:listen", operationId: "firestore.projects.databases.documents.listen" },
  { method: "POST", path: "/v1beta1/{database}/documents:rollback", operationId: "firestore.projects.databases.documents.rollback" },
  { method: "POST", path: "/v1beta1/{database}/documents:write", operationId: "firestore.projects.databases.documents.write" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "firestore.projects.databases.indexes.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "firestore.projects.databases.indexes.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "firestore.projects.databases.documents.patch" },
  { method: "POST", path: "/v1beta1/{name}:exportDocuments", operationId: "firestore.projects.databases.exportDocuments" },
  { method: "POST", path: "/v1beta1/{name}:importDocuments", operationId: "firestore.projects.databases.importDocuments" },
  { method: "GET", path: "/v1beta1/{parent}/indexes", operationId: "firestore.projects.databases.indexes.list" },
  { method: "POST", path: "/v1beta1/{parent}/indexes", operationId: "firestore.projects.databases.indexes.create" },
  { method: "GET", path: "/v1beta1/{parent}/{collectionId}", operationId: "firestore.projects.databases.documents.listDocuments" },
  { method: "POST", path: "/v1beta1/{parent}/{collectionId}", operationId: "firestore.projects.databases.documents.createDocument" },
  { method: "POST", path: "/v1beta1/{parent}:listCollectionIds", operationId: "firestore.projects.databases.documents.listCollectionIds" },
  { method: "POST", path: "/v1beta1/{parent}:partitionQuery", operationId: "firestore.projects.databases.documents.partitionQuery" },
  { method: "POST", path: "/v1beta1/{parent}:runAggregationQuery", operationId: "firestore.projects.databases.documents.runAggregationQuery" },
  { method: "POST", path: "/v1beta1/{parent}:runQuery", operationId: "firestore.projects.databases.documents.runQuery" },
];

/** HTTP methods used by the API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters that may repeat (OpenAPI `explode: true` arrays). */
export type QueryList = readonly string[];

/** Arbitrary JSON object accepted or returned by Firestore. */
export type JsonObject = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every operation of the API. */
export interface CommonParams {
  /** V1 error format (`$.xgafv`), `1` or `2`. */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: `json`, `media` or `proto`. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user, an arbitrary string of at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** Preconditions accepted by conditional document and index operations. */
export interface PreconditionParams extends CommonParams {
  /** When set, the target must exist (`true`) or must not exist (`false`). */
  currentDocumentExists?: boolean;
  /** When set, the target must exist and have been last updated at this time. */
  currentDocumentUpdateTime?: string;
}

/** Parameters accepted by index read operations. */
export interface IndexReadParams extends CommonParams {
  /** Field paths to include in the returned document mask. */
  maskFieldPaths?: readonly string[];
  /** Reads the version of the document at the given time. */
  readTime?: string;
  /** Reads the document in a transaction. */
  transaction?: string;
}

/** Parameters accepted by the index list operation. */
export interface ListIndexesParams extends CommonParams {
  /** Index filter expression. */
  filter?: string;
  /** Standard List page size. */
  pageSize?: number;
  /** Standard List page token. */
  pageToken?: string;
}

/** Parameters accepted by the document list operation. */
export interface ListDocumentsParams extends CommonParams {
  /** Field paths to include in the returned document mask. */
  maskFieldPaths?: readonly string[];
  /** Ordering of the documents to return, e.g. `priority desc, __name__ desc`. */
  orderBy?: string;
  /** Maximum number of documents to return in a single response. */
  pageSize?: number;
  /** Page token from a previous `ListDocuments` response. */
  pageToken?: string;
  /** Time at which the documents should be read. */
  readTime?: string;
  /** Whether documents that only have sub-documents should be shown. */
  showMissing?: boolean;
  /** Reads as part of an already active transaction. */
  transaction?: string;
}

/** Parameters accepted by the document create operation. */
export interface CreateDocumentParams extends CommonParams {
  /** Client-assigned document ID (the service assigns one when omitted). */
  documentId?: string;
  /** Field paths to include in the returned document mask. */
  maskFieldPaths?: readonly string[];
}

/** Parameters accepted by the document patch operation. */
export interface PatchDocumentParams extends PreconditionParams {
  /** Field paths to include in the returned document mask. */
  maskFieldPaths?: readonly string[];
  /** Field paths to update in the document. */
  updateMaskFieldPaths?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://firestore.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MULTI_SEGMENT_PARAMS = new Set<string>(["database", "name", "parent"]);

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

function encodePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  const segments = value.split("/");
  const encoded = segments.map((segment) => {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Invalid path segment for ${name}: ${JSON.stringify(segment)}`);
    }
    return encodeURIComponent(segment);
  });
  return MULTI_SEGMENT_PARAMS.has(name) ? encoded.join("/") : encoded.join("%2F");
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
 * Typed client for the Cloud Firestore API (v1beta1).
 *
 * @example
 * const client = new OrchidClient();
 * const docs = await client.listDocuments("projects/p/databases/d/documents", "chatrooms");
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue | QueryList>): URL {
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
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1beta1/{database}/documents:batchGet` — gets multiple documents. */
  batchGetDocuments(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:batchGet", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:batchWrite` — applies a batch of writes. */
  batchWriteDocuments(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:batchWrite", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:beginTransaction` — starts a transaction. */
  beginTransaction(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:beginTransaction", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:commit` — commits a transaction. */
  commit(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:commit", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:listen` — listens to changes. */
  listen(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:listen", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:rollback` — rolls back a transaction. */
  rollback(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:rollback", { database }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{database}/documents:write` — streams batches of writes. */
  write(database: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{database}/documents:write", { database }, commonQuery(params), body, options);
  }

  /** `DELETE /v1beta1/{name}` — deletes an index. */
  deleteIndex(name: string, params: PreconditionParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1beta1/{name}",
      { name },
      {
        ...commonQuery(params),
        "currentDocument.exists": params.currentDocumentExists,
        "currentDocument.updateTime": params.currentDocumentUpdateTime,
      },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}` — gets an index. */
  getIndex(name: string, params: IndexReadParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{name}",
      { name },
      {
        ...commonQuery(params),
        "mask.fieldPaths": params.maskFieldPaths,
        readTime: params.readTime,
        transaction: params.transaction,
      },
      undefined,
      options
    );
  }

  /** `PATCH /v1beta1/{name}` — updates or inserts a document. */
  patchDocument(name: string, body?: JsonObject, params: PatchDocumentParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "PATCH",
      "/v1beta1/{name}",
      { name },
      {
        ...commonQuery(params),
        "currentDocument.exists": params.currentDocumentExists,
        "currentDocument.updateTime": params.currentDocumentUpdateTime,
        "mask.fieldPaths": params.maskFieldPaths,
        "updateMask.fieldPaths": params.updateMaskFieldPaths,
      },
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:exportDocuments` — exports documents to another storage system. */
  exportDocuments(name: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{name}:exportDocuments", { name }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{name}:importDocuments` — imports documents into Firestore. */
  importDocuments(name: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{name}:importDocuments", { name }, commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{parent}/indexes` — lists the indexes matching the filters. */
  listIndexes(parent: string, params: ListIndexesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/indexes",
      { parent },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/indexes` — creates an index. */
  createIndex(parent: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}/indexes", { parent }, commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{parent}/{collectionId}` — lists documents. */
  listDocuments(parent: string, collectionId: string, params: ListDocumentsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/{collectionId}",
      { parent, collectionId },
      {
        ...commonQuery(params),
        "mask.fieldPaths": params.maskFieldPaths,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readTime: params.readTime,
        showMissing: params.showMissing,
        transaction: params.transaction,
      },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/{collectionId}` — creates a document. */
  createDocument(
    parent: string,
    collectionId: string,
    body?: JsonObject,
    params: CreateDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/{collectionId}",
      { parent, collectionId },
      { ...commonQuery(params), documentId: params.documentId, "mask.fieldPaths": params.maskFieldPaths },
      body,
      options
    );
  }

  /** `POST /v1beta1/{parent}:listCollectionIds` — lists collection IDs under a document. */
  listCollectionIds(parent: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}:listCollectionIds", { parent }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{parent}:partitionQuery` — partitions a query into parallel cursors. */
  partitionQuery(parent: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}:partitionQuery", { parent }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{parent}:runAggregationQuery` — runs an aggregation query. */
  runAggregationQuery(parent: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}:runAggregationQuery", { parent }, commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{parent}:runQuery` — runs a query. */
  runQuery(parent: string, body?: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}:runQuery", { parent }, commonQuery(params), body, options);
  }

  private async request(
    method: HttpMethod,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue | QueryList>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<JsonObject> {
    const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(name, value);
    });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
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
    throw new Error(`Request failed: ${method} ${template}`);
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
