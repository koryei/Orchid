/**
 * Zero-dependency TypeScript SDK for the Azure Form Recognizer API
 * (`apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger`).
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
  { method: "GET", path: "/custom/models", operationId: "GetCustomModels" },
  { method: "POST", path: "/custom/models", operationId: "TrainCustomModelAsync" },
  { method: "DELETE", path: "/custom/models/{modelId}", operationId: "DeleteCustomModel" },
  { method: "GET", path: "/custom/models/{modelId}", operationId: "GetCustomModel" },
  { method: "POST", path: "/custom/models/{modelId}/analyze", operationId: "AnalyzeWithCustomModel" },
  {
    method: "GET",
    path: "/custom/models/{modelId}/analyzeResults/{resultId}",
    operationId: "GetAnalyzeFormResult",
  },
  { method: "POST", path: "/layout/analyze", operationId: "AnalyzeLayoutAsync" },
  { method: "GET", path: "/layout/analyzeResults/{resultId}", operationId: "GetAnalyzeLayoutResult" },
  { method: "POST", path: "/prebuilt/receipt/analyze", operationId: "AnalyzeReceiptAsync" },
  {
    method: "GET",
    path: "/prebuilt/receipt/analyzeResults/{resultId}",
    operationId: "GetAnalyzeReceiptResult",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Quadrangle bounding box of eight numbers. */
export type BoundingBox = readonly number[];

/** Basic custom model information. */
export interface ModelInfo {
  readonly modelId: string;
  readonly status: "creating" | "ready" | "invalid";
  readonly createdDateTime: string;
  readonly lastUpdatedDateTime: string;
}

/** Summary of all trained custom models. */
export interface ModelsSummary {
  readonly count: number;
  readonly limit: number;
  readonly lastUpdatedDateTime: string;
}

/** Response to the list custom models operation. */
export interface Models {
  readonly modelList?: readonly ModelInfo[];
  readonly nextLink?: string;
  readonly summary?: ModelsSummary;
}

/** Keys extracted by a custom model. */
export interface KeysResult {
  readonly clusters: Record<string, readonly string[]>;
}

/** Error information reported by the service. */
export interface ErrorInformation {
  readonly code: string;
  readonly message: string;
}

/** Error envelope returned for non-successful responses. */
export interface ErrorResponse {
  readonly error: ErrorInformation;
}

/** Report for a custom model training field. */
export interface FormFieldsReport {
  readonly fieldName: string;
  readonly accuracy: number;
}

/** Report for a custom model training document. */
export interface TrainingDocumentInfo {
  readonly documentName: string;
  readonly pages: number;
  readonly errors: readonly ErrorInformation[];
  readonly status: "succeeded" | "partiallySucceeded" | "failed";
}

/** Custom model training result. */
export interface TrainResult {
  readonly trainingDocuments: readonly TrainingDocumentInfo[];
  readonly averageModelAccuracy?: number;
  readonly errors?: readonly ErrorInformation[];
  readonly fields?: readonly FormFieldsReport[];
}

/** Response to the get custom model operation. */
export interface Model {
  readonly modelInfo: ModelInfo;
  readonly keys?: KeysResult;
  readonly trainResult?: TrainResult;
}

/** Filter applied to the training source path. */
export interface TrainSourceFilter {
  readonly prefix?: string;
  readonly includeSubFolders?: boolean;
}

/** Request parameter to train a new custom model. */
export interface TrainRequest {
  readonly source: string;
  readonly sourceFilter?: TrainSourceFilter;
  readonly useLabelFile?: boolean;
}

/** Status of a queued operation. */
export type OperationStatus = "notStarted" | "running" | "succeeded" | "failed";

/** A word extracted from a page. */
export interface TextWord {
  readonly boundingBox: BoundingBox;
  readonly text: string;
  readonly confidence?: number;
}

/** A text line extracted from a page. */
export interface TextLine {
  readonly text: string;
  readonly boundingBox: BoundingBox;
  readonly words: readonly TextWord[];
  readonly language?: "en" | "es";
}

/** Text extracted from a page in the input document. */
export interface ReadResult {
  readonly page: number;
  readonly angle: number;
  readonly width: number;
  readonly height: number;
  readonly unit: "pixel" | "inch";
  readonly language?: "en" | "es";
  readonly lines?: readonly TextLine[];
}

/** Key or value of an extracted key-value pair. */
export interface KeyValueElement {
  readonly text: string;
  readonly boundingBox?: BoundingBox;
  readonly elements?: readonly string[];
}

/** Extracted key-value pair. */
export interface KeyValuePair {
  readonly key: KeyValueElement;
  readonly value: KeyValueElement;
  readonly confidence: number;
  readonly label?: string;
}

/** Cell of an extracted table. */
export interface DataTableCell {
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly text: string;
  readonly boundingBox: BoundingBox;
  readonly confidence: number;
  readonly rowSpan?: number;
  readonly columnSpan?: number;
  readonly isHeader?: boolean;
  readonly isFooter?: boolean;
  readonly elements?: readonly string[];
}

/** Extracted table contained in a page. */
export interface DataTable {
  readonly rows: number;
  readonly columns: number;
  readonly cells: readonly DataTableCell[];
}

/** Extracted information from a single page. */
export interface PageResult {
  readonly page: number;
  readonly clusterId?: number;
  readonly keyValuePairs?: readonly KeyValuePair[];
  readonly tables?: readonly DataTable[];
}

/** Recognized field value. */
export interface FieldValue {
  readonly type: string;
  readonly text?: string;
  readonly boundingBox?: BoundingBox;
  readonly confidence?: number;
  readonly page?: number;
  readonly elements?: readonly string[];
  readonly valueString?: string;
  readonly valueDate?: string;
  readonly valueTime?: string;
  readonly valuePhoneNumber?: string;
  readonly valueNumber?: number;
  readonly valueInteger?: number;
  readonly valueArray?: readonly FieldValue[];
  readonly valueObject?: Record<string, FieldValue>;
}

/** A set of extracted fields corresponding to the input document. */
export interface DocumentResult {
  readonly docType: string;
  readonly pageRange: readonly number[];
  readonly fields: Record<string, FieldValue>;
}

/** Analyze operation result payload. */
export interface AnalyzeResult {
  readonly version: string;
  readonly readResults: readonly ReadResult[];
  readonly pageResults?: readonly PageResult[];
  readonly documentResults?: readonly DocumentResult[];
  readonly errors?: readonly ErrorInformation[];
}

/** Status and result of a queued analyze operation. */
export interface AnalyzeOperationResult {
  readonly status: OperationStatus;
  readonly createdDateTime: string;
  readonly lastUpdatedDateTime: string;
  readonly analyzeResult?: AnalyzeResult;
}

/** Header envelope returned by queued operations. */
export interface QueuedOperation {
  readonly status: number;
  readonly location: string | null;
  readonly operationLocation: string | null;
}

/** Supported input content types of the analyze operations. */
export type DocumentContentType =
  | "application/json"
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "image/tiff";

/** Binary document payload accepted by the analyze operations. */
export type BinaryDocument = Uint8Array | ArrayBuffer | Blob;

/** Document payload accepted by the analyze operations. */
export type AnalyzeInput =
  | { readonly contentType: "application/json"; readonly source: string }
  | {
      readonly contentType: "application/pdf" | "image/jpeg" | "image/png" | "image/tiff";
      readonly data: BinaryDocument;
    };

/** Parameters of the list custom models operation. */
export interface ListCustomModelsParams {
  readonly op?: "full" | "summary";
}

/** Parameters of the get custom model operation. */
export interface GetCustomModelParams {
  readonly includeKeys?: boolean;
}

/** Parameters shared by the analyze operations. */
export interface AnalyzeParams {
  readonly includeTextDetails?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Cognitive Services endpoint of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  readonly apiKey?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://azure.local/formrecognizer/v2.0-preview";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toBinaryBody(data: BinaryDocument): BodyInit {
  if (data instanceof Blob) {
    return data;
  }
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer]);
}

function toAnalyzeBody(input: AnalyzeInput): { body: BodyInit; contentType: DocumentContentType } {
  if (input.contentType === "application/json") {
    return { body: JSON.stringify({ source: input.source }), contentType: "application/json" };
  }
  return { body: toBinaryBody(input.data), contentType: input.contentType };
}

/**
 * Typed client for the Azure Form Recognizer API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.FORM_RECOGNIZER_KEY });
 * const models = await client.listCustomModels();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /custom/models` — information about all custom models. */
  async listCustomModels(
    params: ListCustomModelsParams = {},
    options: RequestOptions = {}
  ): Promise<Models> {
    return this.request<Models>("GET", "/custom/models", { op: params.op }, null, undefined, options);
  }

  /** `POST /custom/models` — create and train a custom model. */
  async trainCustomModelAsync(
    request: TrainRequest,
    options: RequestOptions = {}
  ): Promise<QueuedOperation> {
    return this.requestQueued(
      "POST",
      "/custom/models",
      undefined,
      JSON.stringify(request),
      "application/json",
      options
    );
  }

  /** `DELETE /custom/models/{modelId}` — mark a model for deletion. */
  async deleteCustomModel(modelId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      fillPath("/custom/models/{modelId}", { modelId }),
      undefined,
      null,
      undefined,
      options
    );
  }

  /** `GET /custom/models/{modelId}` — detailed information about a custom model. */
  async getCustomModel(
    modelId: string,
    params: GetCustomModelParams = {},
    options: RequestOptions = {}
  ): Promise<Model> {
    return this.request<Model>(
      "GET",
      fillPath("/custom/models/{modelId}", { modelId }),
      { includeKeys: params.includeKeys },
      null,
      undefined,
      options
    );
  }

  /** `POST /custom/models/{modelId}/analyze` — analyze a document with a custom model. */
  async analyzeWithCustomModel(
    modelId: string,
    input: AnalyzeInput,
    params: AnalyzeParams = {},
    options: RequestOptions = {}
  ): Promise<QueuedOperation> {
    const { body, contentType } = toAnalyzeBody(input);
    return this.requestQueued(
      "POST",
      fillPath("/custom/models/{modelId}/analyze", { modelId }),
      { includeTextDetails: params.includeTextDetails },
      body,
      contentType,
      options
    );
  }

  /** `GET /custom/models/{modelId}/analyzeResults/{resultId}` — analyze form result. */
  async getAnalyzeFormResult(
    modelId: string,
    resultId: string,
    options: RequestOptions = {}
  ): Promise<AnalyzeOperationResult> {
    return this.request<AnalyzeOperationResult>(
      "GET",
      fillPath("/custom/models/{modelId}/analyzeResults/{resultId}", { modelId, resultId }),
      undefined,
      null,
      undefined,
      options
    );
  }

  /** `POST /layout/analyze` — extract text and layout information. */
  async analyzeLayoutAsync(
    input: AnalyzeInput,
    options: RequestOptions = {}
  ): Promise<QueuedOperation> {
    const { body, contentType } = toAnalyzeBody(input);
    return this.requestQueued("POST", "/layout/analyze", undefined, body, contentType, options);
  }

  /** `GET /layout/analyzeResults/{resultId}` — analyze layout result. */
  async getAnalyzeLayoutResult(
    resultId: string,
    options: RequestOptions = {}
  ): Promise<AnalyzeOperationResult> {
    return this.request<AnalyzeOperationResult>(
      "GET",
      fillPath("/layout/analyzeResults/{resultId}", { resultId }),
      undefined,
      null,
      undefined,
      options
    );
  }

  /** `POST /prebuilt/receipt/analyze` — extract fields from a receipt document. */
  async analyzeReceiptAsync(
    input: AnalyzeInput,
    params: AnalyzeParams = {},
    options: RequestOptions = {}
  ): Promise<QueuedOperation> {
    const { body, contentType } = toAnalyzeBody(input);
    return this.requestQueued(
      "POST",
      "/prebuilt/receipt/analyze",
      { includeTextDetails: params.includeTextDetails },
      body,
      contentType,
      options
    );
  }

  /** `GET /prebuilt/receipt/analyzeResults/{resultId}` — analyze receipt result. */
  async getAnalyzeReceiptResult(
    resultId: string,
    options: RequestOptions = {}
  ): Promise<AnalyzeOperationResult> {
    return this.request<AnalyzeOperationResult>(
      "GET",
      fillPath("/prebuilt/receipt/analyzeResults/{resultId}", { resultId }),
      undefined,
      null,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: BodyInit | null,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const { parsed } = await this.send(method, this.buildUrl(path, query), body, contentType, options);
    return parsed as T;
  }

  private async requestQueued(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: BodyInit | null,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<QueuedOperation> {
    const { response } = await this.send(
      method,
      this.buildUrl(path, query),
      body,
      contentType,
      options
    );
    return {
      status: response.status,
      location: response.headers.get("Location"),
      operationLocation: response.headers.get("Operation-Location"),
    };
  }

  private async send(
    method: string,
    url: URL,
    body: BodyInit | null,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<{ response: Response; parsed: unknown }> {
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body ?? undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { response, parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
