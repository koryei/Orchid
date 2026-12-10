/**
 * Zero-dependency TypeScript SDK for the Microsoft Computer Vision OCR API
 * (`apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi`).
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
  { method: "POST", path: "/read/core/asyncBatchAnalyze", operationId: "BatchReadFile" },
  { method: "GET", path: "/read/operations/{operationId}", operationId: "GetReadOperationResult" },
  { method: "POST", path: "/recognizeText", operationId: "RecognizeText" },
  { method: "GET", path: "/textOperations/{operationId}", operationId: "GetTextOperationResult" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status code of a read/text operation. */
export type OperationStatus = "NotStarted" | "Running" | "Failed" | "Succeeded";

/** Dimension unit used by recognition results. */
export type DimensionUnit = "pixel" | "inch";

/** Qualitative confidence of a recognized word. */
export type WordConfidence = "High" | "Low";

/** Text recognition mode accepted by `POST /recognizeText`. */
export type TextRecognitionMode = "Handwritten" | "Printed";

/** Quadrangle bounding box: x/y pairs of the four rectangle corners. */
export type BoundingBox = readonly number[];

/** An object representing a recognized word. */
export interface Word {
  readonly boundingBox?: BoundingBox;
  readonly confidence?: WordConfidence | null;
  readonly text: string;
}

/** An object representing a recognized text line. */
export interface Line {
  readonly boundingBox?: BoundingBox;
  readonly text?: string;
  readonly words?: readonly Word[];
}

/** An object representing a recognized text region. */
export interface TextRecognitionResult {
  readonly clockwiseOrientation?: number;
  readonly height?: number;
  readonly lines: readonly Line[];
  readonly page?: number;
  readonly unit?: DimensionUnit | null;
  readonly width?: number;
}

/** OCR result of a read operation. */
export interface ReadOperationResult {
  readonly recognitionResults?: readonly TextRecognitionResult[];
  readonly status?: OperationStatus;
}

/** Result of a recognize-text operation. */
export interface TextOperationResult {
  readonly recognitionResult?: TextRecognitionResult;
  readonly status?: OperationStatus;
}

/** Details about an API request error. */
export interface ComputerVisionErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly requestId?: string;
}

/** A JSON document with a URL pointing to an image that is to be analyzed. */
export interface ImageUrl {
  readonly url: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Cognitive Services subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.recognizeText}. */
export interface RecognizeTextParams extends ImageUrl {
  mode: TextRecognitionMode;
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

const DEFAULT_BASE_URL = "https://westcentralus.api.cognitive.microsoft.com/vision/v2.0";
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (!OPERATION_ID_PATTERN.test(value)) {
    throw new Error(`Invalid operation id: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Microsoft Computer Vision OCR API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CV_KEY });
 * const accepted = await client.batchReadFile({ url: "https://example.test/scan.png" });
 * const result = await client.getReadOperationResult(accepted.operationId);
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /read/core/asyncBatchAnalyze` — submit an image URL for OCR.
   * Returns the `Operation-Location` header (and its trailing operation id).
   */
  async batchReadFile(body: ImageUrl, options: RequestOptions = {}): Promise<OperationAccepted> {
    return this.request<OperationAccepted>("POST", "/read/core/asyncBatchAnalyze", {}, options, body);
  }

  /** `GET /read/operations/{operationId}` — OCR result of a read operation. */
  async getReadOperationResult(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<ReadOperationResult> {
    return this.request<ReadOperationResult>(
      "GET",
      `/read/operations/${encodeSegment(operationId)}`,
      {},
      options
    );
  }

  /** `POST /recognizeText` — submit an image URL for text recognition. */
  async recognizeText(
    params: RecognizeTextParams,
    options: RequestOptions = {}
  ): Promise<OperationAccepted> {
    return this.request<OperationAccepted>(
      "POST",
      "/recognizeText",
      { mode: params.mode },
      options,
      { url: params.url }
    );
  }

  /** `GET /textOperations/{operationId}` — result of a recognize-text operation. */
  async getTextOperationResult(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<TextOperationResult> {
    return this.request<TextOperationResult>(
      "GET",
      `/textOperations/${encodeSegment(operationId)}`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
          const operationLocation = response.headers.get("Operation-Location");
          if (operationLocation !== null) {
            return {
              operationLocation,
              operationId: readOperationId(operationLocation),
              status: response.status,
              body: parsed,
            } as T;
          }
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

/** Result of an accepted asynchronous operation. */
export interface OperationAccepted {
  readonly operationLocation: string;
  readonly operationId: string;
  readonly status: number;
  readonly body: unknown;
}

/** Extract the trailing operation id from an `Operation-Location` URL. */
export function readOperationId(operationLocation: string): string {
  const trimmed = operationLocation.replace(/\/+$/, "");
  const segment = trimmed.slice(trimmed.lastIndexOf("/") + 1);
  return segment;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
