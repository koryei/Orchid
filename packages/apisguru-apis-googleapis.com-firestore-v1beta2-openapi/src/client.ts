/**
 * Zero-dependency TypeScript SDK for the Cloud Firestore Admin API (v1beta2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "DELETE",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.indexes.delete",
  },
  {
    method: "GET",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.indexes.get",
  },
  {
    method: "PATCH",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.fields.patch",
  },
  {
    method: "POST",
    path: "/v1beta2/{name}:exportDocuments",
    operationId: "firestore.projects.databases.exportDocuments",
  },
  {
    method: "POST",
    path: "/v1beta2/{name}:importDocuments",
    operationId: "firestore.projects.databases.importDocuments",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/fields",
    operationId: "firestore.projects.databases.collectionGroups.fields.list",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/indexes",
    operationId: "firestore.projects.databases.collectionGroups.indexes.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/indexes",
    operationId: "firestore.projects.databases.collectionGroups.indexes.create",
  },
];

export type Empty = Record<string, never>;

export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

export interface LongrunningOperation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

export type QueryScope = "QUERY_SCOPE_UNSPECIFIED" | "COLLECTION" | "COLLECTION_GROUP";
export type IndexState = "STATE_UNSPECIFIED" | "CREATING" | "READY" | "NEEDS_REPAIR";
export type IndexFieldOrder = "ORDER_UNSPECIFIED" | "ASCENDING" | "DESCENDING";
export type IndexFieldArrayConfig = "ARRAY_CONFIG_UNSPECIFIED" | "CONTAINS";

export interface IndexField {
  fieldPath?: string;
  order?: IndexFieldOrder;
  arrayConfig?: IndexFieldArrayConfig;
}

export interface Index {
  name?: string;
  queryScope?: QueryScope;
  fields?: IndexField[];
  state?: IndexState;
}

export interface IndexConfig {
  ancestorField?: string;
  indexes?: Index[];
  reverting?: boolean;
  usesAncestorConfig?: boolean;
}

export interface FirestoreField {
  name?: string;
  indexConfig?: IndexConfig;
}

export interface ListIndexesResponse {
  indexes?: Index[];
  nextPageToken?: string;
}

export interface ListFieldsResponse {
  fields?: FirestoreField[];
  nextPageToken?: string;
}

export interface ExportDocumentsRequest {
  collectionIds?: string[];
  outputUriPrefix?: string;
}

export interface ImportDocumentsRequest {
  collectionIds?: string[];
  inputUriPrefix?: string;
}

export interface CommonQuery {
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

export interface RequestOptions extends CommonQuery {
  signal?: AbortSignal;
}

export interface PatchFieldOptions extends RequestOptions {
  updateMask?: string;
}

export interface ListOptions extends RequestOptions {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
}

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    throw new Error("Invalid percent-encoding in path parameter");
  }
  if (
    decoded === "." ||
    decoded === ".." ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    /[\r\n]/.test(decoded)
  ) {
    throw new Error("Unsafe path parameter segment blocked");
  }
  return encodeURIComponent(decoded);
}

function encodeResourceName(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  return value.split("/").map(encodeSegment).join("/");
}

function buildUrl(
  baseUrl: string,
  path: string,
  params: Record<string, string>,
  query: Record<string, string | undefined>,
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  let resolved = path;
  for (const [key, value] of Object.entries(params)) {
    resolved = resolved.split(`{${key}}`).join(encodeResourceName(value));
  }
  if (resolved.includes("{")) {
    throw new Error("Unresolved path parameter");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function toQuery(options: CommonQuery): Record<string, string | undefined> {
  return {
    "$.xgafv": options.xgafv,
    access_token: options.accessToken,
    alt: options.alt,
    callback: options.callback,
    fields: options.fields,
    key: options.key,
    oauth_token: options.oauthToken,
    prettyPrint: options.prettyPrint === undefined ? undefined : String(options.prettyPrint),
    quotaUser: options.quotaUser,
    upload_protocol: options.uploadProtocol,
    uploadType: options.uploadType,
  };
}

export class FirestoreAdminClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    params: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, params, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (signal?.aborted) {
          throw error;
        }
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw lastError;
  }

  /** Deletes a composite index (DELETE /v1beta2/{name}). */
  async deleteIndex(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta2/{name}", { name }, toQuery(options), undefined, options.signal);
  }

  /** Gets a composite index (GET /v1beta2/{name}). */
  async getIndex(name: string, options: RequestOptions = {}): Promise<Index> {
    return this.request<Index>("GET", "/v1beta2/{name}", { name }, toQuery(options), undefined, options.signal);
  }

  /** Updates a field configuration (PATCH /v1beta2/{name}). */
  async patchField(
    name: string,
    field: FirestoreField,
    options: PatchFieldOptions = {},
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>(
      "PATCH",
      "/v1beta2/{name}",
      { name },
      { ...toQuery(options), updateMask: options.updateMask },
      field,
      options.signal,
    );
  }

  /** Exports a copy of documents to another storage system (POST /v1beta2/{name}:exportDocuments). */
  async exportDocuments(
    name: string,
    request: ExportDocumentsRequest,
    options: RequestOptions = {},
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>(
      "POST",
      "/v1beta2/{name}:exportDocuments",
      { name },
      toQuery(options),
      request,
      options.signal,
    );
  }

  /** Imports documents into Cloud Firestore (POST /v1beta2/{name}:importDocuments). */
  async importDocuments(
    name: string,
    request: ImportDocumentsRequest,
    options: RequestOptions = {},
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>(
      "POST",
      "/v1beta2/{name}:importDocuments",
      { name },
      toQuery(options),
      request,
      options.signal,
    );
  }

  /** Lists the field configuration and metadata for a database (GET /v1beta2/{parent}/fields). */
  async listFields(parent: string, options: ListOptions = {}): Promise<ListFieldsResponse> {
    return this.request<ListFieldsResponse>(
      "GET",
      "/v1beta2/{parent}/fields",
      { parent },
      { ...toQuery(options), filter: options.filter, pageSize: toNumber(options.pageSize), pageToken: options.pageToken },
      undefined,
      options.signal,
    );
  }

  /** Lists composite indexes (GET /v1beta2/{parent}/indexes). */
  async listIndexes(parent: string, options: ListOptions = {}): Promise<ListIndexesResponse> {
    return this.request<ListIndexesResponse>(
      "GET",
      "/v1beta2/{parent}/indexes",
      { parent },
      { ...toQuery(options), filter: options.filter, pageSize: toNumber(options.pageSize), pageToken: options.pageToken },
      undefined,
      options.signal,
    );
  }

  /** Creates a composite index (POST /v1beta2/{parent}/indexes). */
  async createIndex(parent: string, index: Index, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>(
      "POST",
      "/v1beta2/{parent}/indexes",
      { parent },
      toQuery(options),
      index,
      options.signal,
    );
  }
}

function toNumber(value: number | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

export function createClient(options: ClientOptions = {}): FirestoreAdminClient {
  return new FirestoreAdminClient(options);
}
