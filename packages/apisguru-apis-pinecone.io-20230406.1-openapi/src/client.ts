/**
 * Zero-dependency TypeScript SDK for the Pinecone vector database API
 * (OpenAPI 20230406.1). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type VectorData = number[];
export type VectorMetadata = Record<string, unknown>;
export type VectorFilter = Record<string, unknown>;

export interface SparseVectorData {
  indices: number[];
  values: number[];
}

export interface Collection {
  name: string;
  size: number;
  status: string;
}

export interface CollectionDefinition {
  name: string;
  source: string;
}

export interface IndexConfiguration {
  pod_type?: string;
  replicas?: number;
}

export interface IndexMetadataConfig {
  indexed?: string[];
}

export interface IndexDatabase {
  dimension?: number;
  metric?: string;
  name?: string;
  pod_type?: string;
  pods?: number;
  replicas?: number;
  shards?: number;
}

export interface IndexStatus {
  host?: string;
  port?: number;
  ready?: boolean;
  state?: string;
}

export interface Index {
  database?: IndexDatabase;
  status?: IndexStatus;
}

export interface IndexDefinition {
  name: string;
  dimension: number;
  metadata_config?: IndexMetadataConfig;
  metric?: string;
  pod_type?: string;
  pods?: number;
  replicas?: number;
  source_collection?: string;
}

export interface QueryMatch {
  id: string;
  metadata?: VectorMetadata;
  score?: number;
  sparseValues?: SparseVectorData;
  values?: VectorData;
}

export interface QueryRequest {
  topK: number;
  filter?: VectorFilter;
  id?: string;
  includeMetadata?: boolean;
  includeValues?: boolean;
  namespace?: string;
  sparseVector?: SparseVectorData;
  vector?: VectorData;
}

export interface QueryResponse {
  matches?: QueryMatch[];
  namespace?: string;
}

export interface FetchRequest {
  ids: string[];
  namespace?: string;
}

export interface FetchResponse {
  namespace?: string;
  vectors?: Record<string, VectorMetadata>;
}

export interface UpsertVector {
  id?: string;
  metadata?: VectorMetadata;
  sparseValues?: SparseVectorData;
  values?: VectorData;
}

export interface UpsertRequest {
  vectors: UpsertVector[];
  namespace?: string;
}

export interface UpsertResponse {
  upsertedCount?: number;
}

export interface UpdateRequest {
  id: string;
  namespace?: string;
  setMetadata?: VectorMetadata;
  sparseValues?: SparseVectorData;
  values?: VectorData;
}

export interface DeleteRequest {
  deleteAll?: boolean;
  filter?: VectorFilter;
  ids?: string[];
  namespace?: string;
}

export interface DescribeIndexStatsRequest {
  filter?: VectorFilter;
}

export interface IndexNamespaceStats {
  vectorCount?: number;
}

export interface DescribeIndexStatsResponse {
  dimension?: number;
  indexFullness?: number;
  namespaces?: Record<string, IndexNamespaceStats>;
  totalVectorCount?: number;
}

export type EmptyResponse = Record<string, never>;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/collections", operationId: "list_collections" },
  { method: "POST", path: "/collections", operationId: "create_collection" },
  { method: "DELETE", path: "/collections/{collectionName}", operationId: "delete_collection" },
  { method: "GET", path: "/collections/{collectionName}", operationId: "describe_collection" },
  { method: "GET", path: "/databases", operationId: "list_indexes" },
  { method: "POST", path: "/databases", operationId: "create_index" },
  { method: "DELETE", path: "/databases/{indexName}", operationId: "delete_index" },
  { method: "GET", path: "/databases/{indexName}", operationId: "describe_index" },
  { method: "PATCH", path: "/databases/{indexName}", operationId: "configure_index" },
  { method: "POST", path: "/describe_index_stats", operationId: "DescribeIndexStats" },
  { method: "POST", path: "/query", operationId: "Query" },
  { method: "POST", path: "/vectors/delete", operationId: "Delete" },
  { method: "POST", path: "/vectors/fetch", operationId: "Fetch" },
  { method: "POST", path: "/vectors/update", operationId: "Update" },
  { method: "POST", path: "/vectors/upsert", operationId: "Upsert" },
];

export const DEFAULT_CONTROL_PLANE_URL = "https://controller.us-east1-gcp.pinecone.io";
export const DEFAULT_DATA_PLANE_URL = "https://example-abcd1234.svc.us-east1-gcp.pinecone.io";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  controlPlaneUrl?: string;
  dataPlaneUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, params: Record<string, string>, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  let resolved = path;
  for (const [key, value] of Object.entries(params)) {
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (value.includes("/") || value.includes("\\") || value.includes("..") || /[\u0000-\u001f]/.test(value)) {
      throw new Error(`Invalid path parameter ${key}: ${value}`);
    }
    resolved = resolved.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (resolved.includes("{")) {
    throw new Error(`Unresolved path parameters in ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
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

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestSpec {
  plane: "control" | "data";
  method: string;
  path: string;
  params?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export class PineconeClient {
  private readonly apiKey: string;
  private readonly controlPlaneUrl: string;
  private readonly dataPlaneUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey ?? "";
    this.controlPlaneUrl = options.controlPlaneUrl ?? DEFAULT_CONTROL_PLANE_URL;
    this.dataPlaneUrl = options.dataPlaneUrl ?? DEFAULT_DATA_PLANE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send<T>(spec: RequestSpec): Promise<T> {
    if (!this.apiKey) {
      throw new Error("apiKey is required");
    }
    const baseUrl = spec.plane === "control" ? this.controlPlaneUrl : this.dataPlaneUrl;
    const url = buildUrl(baseUrl, spec.path, spec.params ?? {}, spec.query ?? {});
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Api-Key", sanitizeHeader(this.apiKey));
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeader(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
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
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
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
      }
    }
    throw lastError;
  }

  /** GET /collections */
  listCollections(): Promise<string[]> {
    return this.send<string[]>({ plane: "control", method: "GET", path: "/collections" });
  }

  /** POST /collections */
  createCollection(body: CollectionDefinition): Promise<void> {
    return this.send<void>({ plane: "control", method: "POST", path: "/collections", body });
  }

  /** GET /collections/{collectionName} */
  describeCollection(collectionName: string): Promise<Collection> {
    return this.send<Collection>({
      plane: "control",
      method: "GET",
      path: "/collections/{collectionName}",
      params: { collectionName },
    });
  }

  /** DELETE /collections/{collectionName} */
  deleteCollection(collectionName: string): Promise<void> {
    return this.send<void>({
      plane: "control",
      method: "DELETE",
      path: "/collections/{collectionName}",
      params: { collectionName },
    });
  }

  /** GET /databases */
  listIndexes(): Promise<string[]> {
    return this.send<string[]>({ plane: "control", method: "GET", path: "/databases" });
  }

  /** POST /databases */
  createIndex(body: IndexDefinition): Promise<void> {
    return this.send<void>({ plane: "control", method: "POST", path: "/databases", body });
  }

  /** GET /databases/{indexName} */
  describeIndex(indexName: string): Promise<Index> {
    return this.send<Index>({
      plane: "control",
      method: "GET",
      path: "/databases/{indexName}",
      params: { indexName },
    });
  }

  /** DELETE /databases/{indexName} */
  deleteIndex(indexName: string): Promise<void> {
    return this.send<void>({
      plane: "control",
      method: "DELETE",
      path: "/databases/{indexName}",
      params: { indexName },
    });
  }

  /** PATCH /databases/{indexName} */
  configureIndex(indexName: string, body: IndexConfiguration): Promise<void> {
    return this.send<void>({
      plane: "control",
      method: "PATCH",
      path: "/databases/{indexName}",
      params: { indexName },
      body,
    });
  }

  /** POST /describe_index_stats */
  describeIndexStats(body: DescribeIndexStatsRequest = {}): Promise<DescribeIndexStatsResponse> {
    return this.send<DescribeIndexStatsResponse>({
      plane: "data",
      method: "POST",
      path: "/describe_index_stats",
      body,
    });
  }

  /** POST /query */
  query(body: QueryRequest): Promise<QueryResponse> {
    return this.send<QueryResponse>({ plane: "data", method: "POST", path: "/query", body });
  }

  /** POST /vectors/fetch */
  fetchVectors(body: FetchRequest): Promise<FetchResponse> {
    return this.send<FetchResponse>({ plane: "data", method: "POST", path: "/vectors/fetch", body });
  }

  /** POST /vectors/upsert */
  upsertVectors(body: UpsertRequest): Promise<UpsertResponse> {
    return this.send<UpsertResponse>({ plane: "data", method: "POST", path: "/vectors/upsert", body });
  }

  /** POST /vectors/update */
  updateVector(body: UpdateRequest): Promise<UpdateResponse> {
    return this.send<UpdateResponse>({ plane: "data", method: "POST", path: "/vectors/update", body });
  }

  /** POST /vectors/delete */
  deleteVectors(body: DeleteRequest): Promise<DeleteResponse> {
    return this.send<DeleteResponse>({ plane: "data", method: "POST", path: "/vectors/delete", body });
  }
}

export interface UpdateResponse {
  [key: string]: unknown;
}

export interface DeleteResponse {
  [key: string]: unknown;
}

export function createClient(options: ClientOptions = {}): PineconeClient {
  return new PineconeClient(options);
}
