/**
 * Zero-dependency TypeScript SDK for the Google Cloud Document AI API
 * (`apisguru-apis-googleapis.com-documentai-v1beta2-openapi`).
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
  { method: "GET", path: "/v1beta2/{name}", operationId: "documentai.projects.operations.get" },
  {
    method: "POST",
    path: "/v1beta2/{parent}/documents:batchProcess",
    operationId: "documentai.projects.locations.documents.batchProcess",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/documents:process",
    operationId: "documentai.projects.locations.documents.process",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Query parameters shared by every method of the API, mirroring the
 * `$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`, `oauth_token`,
 * `prettyPrint`, `quotaUser`, `uploadType` and `upload_protocol` parameters.
 */
export interface GoogleQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Per-call options. */
export interface RequestOptions {
  query?: GoogleQueryParams;
  signal?: AbortSignal;
}

/** Constructor options for {@link DocumentAiClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** A vertex of a bounding polygon in image coordinates. */
export interface Vertex {
  x?: number;
  y?: number;
}

/** A vertex of a bounding polygon in normalized `[0, 1]` coordinates. */
export interface NormalizedVertex {
  x?: number;
  y?: number;
}

/** A bounding polygon for a detected image annotation. */
export interface BoundingPoly {
  vertices?: Vertex[];
  normalizedVertices?: NormalizedVertex[];
}

/** A text segment referencing a slice of `Document.text`. */
export interface TextSegment {
  startIndex?: string;
  endIndex?: string;
}

/** Text reference indexing into `Document.text`. */
export interface TextAnchor {
  content?: string;
  textSegments?: TextSegment[];
}

/** Visual element describing a layout unit on a page. */
export interface PageLayout {
  textAnchor?: TextAnchor;
  confidence?: number;
  boundingPoly?: BoundingPoly;
  orientation?: string;
}

/** Physical dimension of a page. */
export interface PageDimension {
  width?: number;
  height?: number;
  unit?: string;
}

/** A page in a Document. */
export interface DocumentPage {
  pageNumber?: number;
  dimension?: PageDimension;
  image?: { content?: string; mimeType?: string; width?: number; height?: number };
  layout?: PageLayout;
  detectedLanguages?: { languageCode?: string; confidence?: number }[];
  blocks?: PageLayout[];
  paragraphs?: PageLayout[];
  lines?: PageLayout[];
  tokens?: PageLayout[];
}

/** An entity detected in the document text. */
export interface DocumentEntity {
  type?: string;
  mentionText?: string;
  id?: string;
  confidence?: number;
  redacted?: boolean;
  normalizedValue?: Record<string, unknown>;
  textAnchor?: TextAnchor;
  pageAnchor?: { pageRefs?: { page?: string; layoutType?: string; confidence?: number }[] };
  properties?: DocumentEntity[];
}

/** A label attached to segments within a Document. */
export interface DocumentLabel {
  name?: string;
  confidence?: number;
  automlModel?: string;
}

/** The `Status` type describing an error outcome. */
export interface GoogleRpcStatus {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** Canonical document resource returned by `documents:process`. */
export interface Document {
  content?: string;
  mimeType?: string;
  text?: string;
  uri?: string;
  pages?: DocumentPage[];
  entities?: DocumentEntity[];
  labels?: DocumentLabel[];
  error?: GoogleRpcStatus;
}

/** Result of a long-running operation returned by the API. */
export interface GoogleLongrunningOperation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: GoogleRpcStatus;
  response?: Record<string, unknown>;
}

/** The desired input location and metadata. */
export interface InputConfig {
  gcsSource?: { uri?: string };
  contents?: string;
  mimeType?: string;
}

/** The desired output location and metadata. */
export interface OutputConfig {
  gcsDestination?: { uri?: string };
  pagesPerShard?: number;
}

/** Parameters controlling OCR behaviour. */
export interface OcrParams {
  languageHints?: string[];
}

/** Parameters controlling form extraction behaviour. */
export interface FormExtractionParams {
  enabled?: boolean;
  modelVersion?: string;
  keyValuePairHints?: { key?: string; valueTypes?: string[] }[];
}

/** Parameters controlling entity extraction behaviour. */
export interface EntityExtractionParams {
  enabled?: boolean;
  modelVersion?: string;
}

/** A hint for a table bounding box on the page for table parsing. */
export interface TableBoundHint {
  pageNumber?: number;
  boundingBox?: BoundingPoly;
}

/** Parameters controlling table extraction behaviour. */
export interface TableExtractionParams {
  enabled?: boolean;
  modelVersion?: string;
  headerHints?: string[];
  tableBoundHints?: TableBoundHint[];
}

/** Parameters controlling AutoML model prediction behaviour. */
export interface AutoMlParams {
  model?: string;
}

/** Request to process one document (also used for each batch entry). */
export interface ProcessDocumentRequest {
  parent?: string;
  documentType?: string;
  inputConfig?: InputConfig;
  outputConfig?: OutputConfig;
  ocrParams?: OcrParams;
  formExtractionParams?: FormExtractionParams;
  entityExtractionParams?: EntityExtractionParams;
  tableExtractionParams?: TableExtractionParams;
  automlParams?: AutoMlParams;
}

/** Request to batch process documents as an asynchronous operation. */
export interface BatchProcessDocumentsRequest {
  requests?: ProcessDocumentRequest[];
}

const DEFAULT_BASE_URL = "https://documentai.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Percent-encode a resource name while preserving its `/` separators. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Replace every `{param}` placeholder of a path template. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_.-]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

/**
 * Typed client for the Google Cloud Document AI API (v1beta2).
 *
 * @example
 * const client = new DocumentAiClient({ accessToken: token });
 * const operation = await client.processDocument("projects/p/locations/l", { ... });
 */
export class DocumentAiClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template and its path parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query?: GoogleQueryParams
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const filled = fillPath(template, pathParams);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${filled}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: GoogleQueryParams = { ...query };
    if (merged.key === undefined && this.apiKey !== undefined) {
      merged.key = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /v1beta2/{name}` — gets the latest state of a long-running operation.
   */
  getOperation(
    name: string,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "GET",
      "/v1beta2/{name}",
      { name },
      undefined,
      options
    );
  }

  /**
   * `POST /v1beta2/{parent}/documents:batchProcess` — long-running operation
   * that batch processes many documents, writing output to Cloud Storage.
   */
  batchProcessDocuments(
    parent: string,
    body: BatchProcessDocumentsRequest = {},
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "POST",
      "/v1beta2/{parent}/documents:batchProcess",
      { parent },
      body,
      options
    );
  }

  /** `POST /v1beta2/{parent}/documents:process` — processes a single document. */
  processDocument(
    parent: string,
    body: ProcessDocumentRequest = {},
    options: RequestOptions = {}
  ): Promise<Document> {
    return this.request<Document>(
      "POST",
      "/v1beta2/{parent}/documents:process",
      { parent },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (!HTTP_METHODS.has(method)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const url = this.buildUrl(template, pathParams, options.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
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

/** Convenience factory mirroring `new DocumentAiClient(options)`. */
export function createClient(options: ClientOptions = {}): DocumentAiClient {
  return new DocumentAiClient(options);
}
