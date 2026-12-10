/**
 * Zero-dependency TypeScript SDK for the Azure Form Recognizer Client API
 * (`apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/custom/models", operationId: "GetCustomModels" },
  { method: "DELETE", path: "/custom/models/{id}", operationId: "DeleteCustomModel" },
  { method: "GET", path: "/custom/models/{id}", operationId: "GetCustomModel" },
  { method: "POST", path: "/custom/models/{id}/analyze", operationId: "AnalyzeWithCustomModel" },
  { method: "GET", path: "/custom/models/{id}/keys", operationId: "GetExtractedKeys" },
  { method: "POST", path: "/custom/train", operationId: "TrainCustomModel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error reported during an operation. */
export interface FormOperationError {
  readonly errorMessage?: string;
}

/** Canonical representation of a single extracted text token. */
export interface ExtractedToken {
  readonly boundingBox?: readonly number[];
  readonly confidence?: number;
  readonly text?: string;
}

/** Representation of a key-value pair as a list of key and value tokens. */
export interface ExtractedKeyValuePair {
  readonly key?: readonly ExtractedToken[];
  readonly value?: readonly ExtractedToken[];
}

/** Extraction information of a column in a table. */
export interface ExtractedTableColumn {
  readonly entries?: readonly (readonly ExtractedToken[])[];
  readonly header?: readonly ExtractedToken[];
}

/** Extraction information about a table contained in a page. */
export interface ExtractedTable {
  readonly columns?: readonly ExtractedTableColumn[];
  readonly id?: string;
}

/** Extraction information of a single page within a document. */
export interface ExtractedPage {
  readonly clusterId?: number;
  readonly height?: number;
  readonly keyValuePairs?: readonly ExtractedKeyValuePair[];
  readonly number?: number;
  readonly tables?: readonly ExtractedTable[];
  readonly width?: number;
}

/** Analyze API call result. */
export interface AnalyzeResult {
  readonly errors?: readonly FormOperationError[];
  readonly pages?: readonly ExtractedPage[];
  readonly status?: "success" | "partialSuccess" | "failure";
}

/** Inner error details. */
export interface InnerError {
  readonly requestId?: string;
}

/** Error information carried by a failed response. */
export interface ErrorInformation {
  readonly code?: string;
  readonly innerError?: InnerError;
  readonly message?: string;
}

/** Response entity accompanying non-successful responses. */
export interface ErrorResponse {
  readonly error?: ErrorInformation;
}

/** Result of a model status query operation. */
export interface ModelResult {
  readonly createdDateTime?: string;
  readonly lastUpdatedDateTime?: string;
  readonly modelId?: string;
  readonly status?: "created" | "ready" | "invalid";
}

/** Result of query operation to fetch multiple models. */
export interface ModelsResult {
  readonly models?: readonly ModelResult[];
}

/** Result of an operation to get the keys extracted by a model. */
export interface KeysResult {
  readonly clusters?: Readonly<Record<string, readonly string[]>>;
}

/** Filters to be applied when traversing a data source. */
export interface TrainSourceFilter {
  readonly includeSubFolders?: boolean;
  readonly prefix?: string;
}

/** Contract to initiate a train request. */
export interface TrainRequest {
  readonly source: string;
  readonly sourceFilter?: TrainSourceFilter;
}

/** Report for a single training document. */
export interface FormDocumentReport {
  readonly documentName?: string;
  readonly errors?: readonly string[];
  readonly pages?: number;
  readonly status?: "success" | "partialSuccess" | "failure";
}

/** Response of the Train API call. */
export interface TrainResult {
  readonly errors?: readonly FormOperationError[];
  readonly modelId?: string;
  readonly trainingDocuments?: readonly FormDocumentReport[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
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
  readonly signal?: AbortSignal;
}

/** Arguments for {@link OrchidClient.analyzeWithCustomModel}. */
export interface AnalyzeParams {
  /** The form document (PDF, JPEG or PNG) to analyze. */
  readonly formStream: Blob;
  /** File name reported in the multipart part (default `form.pdf`). */
  readonly fileName?: string;
  /** An optional list of known keys to extract the values for. */
  readonly keys?: readonly string[];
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

const DEFAULT_BASE_URL = "https://azure.local";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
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
 * Typed client for the Azure Form Recognizer API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.FORM_RECOGNIZER_KEY });
 * const models = await client.getCustomModels();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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

  /** `GET /custom/models` — information about all trained custom models. */
  async getCustomModels(options: RequestOptions = {}): Promise<ModelsResult> {
    return this.request<ModelsResult>("GET", "/custom/models", {}, options);
  }

  /** `GET /custom/models/{id}` — information about a single model. */
  async getCustomModel(id: string, options: RequestOptions = {}): Promise<ModelResult> {
    return this.request<ModelResult>("GET", `/custom/models/${segment(id)}`, {}, options);
  }

  /** `DELETE /custom/models/{id}` — delete model artifacts. */
  async deleteCustomModel(id: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/custom/models/${segment(id)}`, {}, options);
  }

  /** `GET /custom/models/{id}/keys` — keys extracted while training a model. */
  async getExtractedKeys(id: string, options: RequestOptions = {}): Promise<KeysResult> {
    return this.request<KeysResult>("GET", `/custom/models/${segment(id)}/keys`, {}, options);
  }

  /** `POST /custom/models/{id}/analyze` — extract key-value pairs from a document. */
  async analyzeWithCustomModel(
    id: string,
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<AnalyzeResult> {
    const form = new FormData();
    form.append("form_stream", params.formStream, params.fileName ?? "form.pdf");
    const query: Record<string, QueryValue> = {};
    if (params.keys !== undefined && params.keys.length > 0) {
      query["keys"] = params.keys.join(",");
    }
    return this.request<AnalyzeResult>(
      "POST",
      `/custom/models/${segment(id)}/analyze`,
      query,
      options,
      form
    );
  }

  /** `POST /custom/train` — create and train a custom model. */
  async trainCustomModel(body: TrainRequest, options: RequestOptions = {}): Promise<TrainResult> {
    return this.request<TrainResult>("POST", "/custom/train", {}, options, body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: FormData | TrainRequest
  ): Promise<T> {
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
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body instanceof FormData) {
          init.body = body;
        } else if (body !== undefined) {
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
