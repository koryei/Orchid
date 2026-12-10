/**
 * Zero-dependency TypeScript SDK for the Vectara REST API
 * (`apisguru-apis-vectara.io-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController` and `TextDecoder`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/create-corpus", operationId: "CreateCorpus" },
  { method: "POST", path: "/v1/delete-corpus", operationId: "DeleteCorpus" },
  { method: "POST", path: "/v1/delete-doc", operationId: "Delete" },
  { method: "POST", path: "/v1/index", operationId: "Index" },
  { method: "POST", path: "/v1/list-corpora", operationId: "ListCorpora" },
  { method: "POST", path: "/v1/query", operationId: "Query" },
  { method: "POST", path: "/v1/reset-corpus", operationId: "ResetCorpus" },
  { method: "POST", path: "/v1/stream-query", operationId: "StreamQuery" },
  { method: "POST", path: "/v1/upload", operationId: "FileUpload" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by the API. */
export type JsonObject = { [key: string]: JsonValue };

/** Semantics used to interpret a query string. */
export type CorpusKeySemantics = "DEFAULT" | "QUERY" | "RESPONSE";

/** Status code returned by Vectara services. */
export type VectaraStatusCode = string;

/** Encapsulates storage quota consumed by indexed documents. */
export interface StorageQuota {
  numChars?: string;
  numMetadataChars?: string;
}

/** Status envelope returned by Vectara services. */
export interface VectaraStatus {
  code?: VectaraStatusCode;
  statusDetail?: string;
}

/** A protobuf `Any` payload embedded in a gRPC status. */
export interface ProtobufAny {
  typeUrl?: string;
  value?: string;
}

/** gRPC status returned for unexpected errors. */
export interface RpcStatus {
  code?: number;
  message?: string;
  details?: ProtobufAny[];
}

/** Additional numeric metadata that affects Vectara scoring. */
export interface AdminDimension {
  name?: string;
  description?: string;
  indexingDefault?: number;
  servingDefault?: number;
}

/** Metadata field that can be used in predicate queries. */
export interface AdminFilterAttribute {
  name?: string;
  description?: string;
  indexed?: boolean;
  type?: string;
  level?: string;
}

/** A corpus as managed by the AdminService. */
export interface AdminCorpus {
  id?: number;
  name?: string;
  description?: string;
  enabled?: boolean;
  encrypted?: boolean;
  dtProvision?: string;
  encoderId?: string;
  metadataMaxBytes?: number;
  swapQenc?: boolean;
  swapIenc?: boolean;
  textless?: boolean;
  customDimensions?: AdminDimension[];
  filterAttributes?: AdminFilterAttribute[];
}

/** Body of `POST /v1/create-corpus`. */
export interface CreateCorpusRequest {
  corpus?: AdminCorpus;
}

/** Response of `POST /v1/create-corpus`. */
export interface CreateCorpusResponse {
  corpusId?: number;
  status?: VectaraStatus;
}

/** Body of `POST /v1/delete-corpus`. */
export interface DeleteCorpusRequest {
  corpusId?: number;
  customerId?: number;
}

/** Response of `POST /v1/delete-corpus`. */
export interface DeleteCorpusResponse {
  status?: VectaraStatus;
}

/** Body of `POST /v1/reset-corpus`. */
export interface ResetCorpusRequest {
  corpusId?: number;
  customerId?: number;
}

/** Response of `POST /v1/reset-corpus`. */
export interface ResetCorpusResponse {
  status?: VectaraStatus;
}

/** Body of `POST /v1/list-corpora`. */
export interface ListCorporaRequest {
  filter?: string;
  numResults?: number;
  pageKey?: string;
}

/** Response of `POST /v1/list-corpora`. */
export interface ListCorporaResponse {
  corpus?: AdminCorpus[];
  pageKey?: string;
  status?: VectaraStatus;
}

/** The value of a custom dimension attached to indexed content. */
export interface IndexingCustomDimension {
  name?: string;
  value?: number;
}

/** A section within a structured document. */
export interface IndexingSection {
  id?: number;
  title?: string;
  text?: string;
  metadataJson?: string;
  customDims?: IndexingCustomDimension[];
  section?: IndexingSection[];
}

/** A document to index. */
export interface IndexingDocument {
  documentId?: string;
  title?: string;
  description?: string;
  metadataJson?: string;
  customDims?: IndexingCustomDimension[];
  section?: IndexingSection[];
}

/** Body of `POST /v1/index`. */
export interface IndexDocumentRequest {
  customerId?: string;
  corpusId?: string;
  document?: IndexingDocument;
}

/** Response of `POST /v1/index`. */
export interface IndexDocumentResponse {
  quotaConsumed?: StorageQuota;
  status?: VectaraStatus;
}

/** Body of `POST /v1/delete-doc`. */
export interface DeleteDocumentRequest {
  customerId?: string;
  corpusId?: string;
  documentId?: string;
}

/** Response of `POST /v1/delete-doc` (an empty protobuf message). */
export type DeleteDocumentResponse = JsonObject;

/** Weight of a custom dimension applied at query time. */
export interface ServingCustomDimension {
  name?: string;
  weight?: number;
}

/** A corpus queried by a serving request. */
export interface ServingCorpusKey {
  corpusId?: number;
  customerId?: number;
  dim?: ServingCustomDimension[];
  metadataFilter?: string;
  semantics?: CorpusKeySemantics;
}

/** Reranking configuration applied to a query. */
export interface RerankingConfig {
  rerankerId?: number;
}

/** A single query inside a batch query request. */
export interface ServingQueryRequest {
  query?: string;
  start?: number;
  numResults?: number;
  corpusKey?: ServingCorpusKey[];
  rerankingConfig?: RerankingConfig;
}

/** Body of `POST /v1/query` and `POST /v1/stream-query`. */
export interface BatchQueryRequest {
  query?: ServingQueryRequest[];
}

/** Metadata attribute attached to a result. */
export interface ServingAttribute {
  name?: string;
  value?: string;
}

/** Basic performance metrics attached to a server response. */
export interface PerformanceMetrics {
  queryEncodeMs?: number;
  retrievalMs?: number;
  rerankMs?: number;
  userdataRetrievalMs?: number;
}

/** A single matching document returned by a query. */
export interface ServingResponse {
  text?: string;
  score?: number;
  metadata?: ServingAttribute[];
  documentIndex?: number;
  corpusKey?: ServingCorpusKey;
}

/** Document metadata returned alongside query results. */
export interface ServingResponseSetDocument {
  id?: string;
  metadata?: ServingAttribute[];
}

/** Result set for one query. */
export interface ServingResponseSet {
  response?: ServingResponse[];
  document?: ServingResponseSetDocument[];
  status?: VectaraStatus[];
}

/** Response of `POST /v1/query`. */
export interface BatchQueryResponse {
  metrics?: PerformanceMetrics;
  responseSet?: ServingResponseSet[];
  status?: VectaraStatus[];
}

/** One frame of the streaming response of `POST /v1/stream-query`. */
export interface StreamQueryChunk {
  result?: ServingResponseSet;
  error?: RpcStatus;
}

/** Parameters accepted by {@link OrchidClient.uploadFile}. */
export interface UploadFileParams {
  /** Customer ID sent as the `c` query parameter. */
  customerId: number;
  /** Corpus ID sent as the `o` query parameter. */
  corpusId: number;
  /** The file to index into Vectara. */
  file: Blob;
  /** File name used as the document ID when uploading a raw file. */
  fileName?: string;
  /** JSON string of additional metadata attached to the file. */
  docMetadata?: string;
  /** When true the server returns the extracted document that was indexed. */
  extractDocument?: boolean;
}

/** Response of `POST /v1/upload`. */
export interface UploadFileResponse {
  response?: {
    quotaConsumed?: StorageQuota;
    status?: JsonObject;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `x-api-key` header. */
  apiKey?: string;
  /** OAuth access token sent as a `Bearer` authorization header. */
  accessToken?: string;
  /** Default Customer ID sent as the `customer-id` header. */
  customerId?: number;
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
  /** Customer ID overriding the client default for this call. */
  customerId?: number;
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

const DEFAULT_BASE_URL = "https://api.vectara.io";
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
    return {};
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
 * Typed client for the Vectara REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VECTARA_API_KEY, customerId: 42 });
 * const corpora = await client.listCorpora({ numResults: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly customerId: number | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.customerId = options.customerId;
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
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/create-corpus` — create a corpus. */
  async createCorpus(body: CreateCorpusRequest, options: RequestOptions = {}): Promise<CreateCorpusResponse> {
    return this.requestJson<CreateCorpusResponse>("POST", "/v1/create-corpus", {}, { json: body }, options);
  }

  /** `POST /v1/delete-corpus` — delete a corpus. */
  async deleteCorpus(body: DeleteCorpusRequest, options: RequestOptions = {}): Promise<DeleteCorpusResponse> {
    return this.requestJson<DeleteCorpusResponse>("POST", "/v1/delete-corpus", {}, { json: body }, options);
  }

  /** `POST /v1/reset-corpus` — remove all documents from a corpus. */
  async resetCorpus(body: ResetCorpusRequest, options: RequestOptions = {}): Promise<ResetCorpusResponse> {
    return this.requestJson<ResetCorpusResponse>("POST", "/v1/reset-corpus", {}, { json: body }, options);
  }

  /** `POST /v1/list-corpora` — list the corpora of a customer. */
  async listCorpora(body: ListCorporaRequest = {}, options: RequestOptions = {}): Promise<ListCorporaResponse> {
    return this.requestJson<ListCorporaResponse>("POST", "/v1/list-corpora", {}, { json: body }, options);
  }

  /** `POST /v1/index` — index a structured document. */
  async indexDocument(body: IndexDocumentRequest, options: RequestOptions = {}): Promise<IndexDocumentResponse> {
    return this.requestJson<IndexDocumentResponse>("POST", "/v1/index", {}, { json: body }, options);
  }

  /** `POST /v1/delete-doc` — delete one document from a corpus. */
  async deleteDocument(body: DeleteDocumentRequest, options: RequestOptions = {}): Promise<DeleteDocumentResponse> {
    return this.requestJson<DeleteDocumentResponse>("POST", "/v1/delete-doc", {}, { json: body }, options);
  }

  /** `POST /v1/query` — run a batch of queries. */
  async query(body: BatchQueryRequest, options: RequestOptions = {}): Promise<BatchQueryResponse> {
    return this.requestJson<BatchQueryResponse>("POST", "/v1/query", {}, { json: body }, options);
  }

  /**
   * `POST /v1/stream-query` — run a batch of queries and stream the result sets.
   *
   * Yields one parsed frame at a time so callers can render results
   * incrementally.
   */
  async *streamQuery(
    body: BatchQueryRequest,
    options: RequestOptions = {}
  ): AsyncGenerator<StreamQueryChunk, void, undefined> {
    const response = await this.send("POST", "/v1/stream-query", {}, { json: body }, options);
    const stream = response.body;
    if (!stream) {
      return;
    }
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let pending = "";
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) {
          break;
        }
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const candidate = `${pending}${line}`;
          pending = "";
          const trimmed = candidate.trim();
          if (trimmed.length === 0) {
            continue;
          }
          try {
            yield JSON.parse(trimmed) as StreamQueryChunk;
          } catch {
            pending = candidate;
          }
        }
      }
      buffer += decoder.decode();
      const tail = `${pending}${buffer}`.trim();
      if (tail.length > 0) {
        yield JSON.parse(tail) as StreamQueryChunk;
      }
    } finally {
      reader.releaseLock();
    }
  }

  /** `POST /v1/upload` — upload and index a file into a corpus. */
  async uploadFile(params: UploadFileParams, options: RequestOptions = {}): Promise<UploadFileResponse> {
    const form = new FormData();
    form.append("file", params.file, params.fileName ?? "upload.bin");
    if (params.docMetadata !== undefined) {
      form.append("doc_metadata", params.docMetadata);
    }
    const query: Record<string, QueryValue> = {
      c: params.customerId,
      o: params.corpusId,
      d: params.extractDocument === undefined ? undefined : params.extractDocument,
    };
    return this.requestJson<UploadFileResponse>("POST", "/v1/upload", query, { form }, options);
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: { json?: unknown; form?: FormData } | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: { json?: unknown; form?: FormData } | undefined,
    options: RequestOptions
  ): Promise<Response> {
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
        const customerId = options.customerId ?? this.customerId;
        if (customerId !== undefined) {
          headers.set("customer-id", String(customerId));
        }
        if (this.apiKey !== undefined) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        } else if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        let payload: BodyInit | undefined;
        if (body?.form !== undefined) {
          payload = body.form;
        } else if (body?.json !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body.json);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
