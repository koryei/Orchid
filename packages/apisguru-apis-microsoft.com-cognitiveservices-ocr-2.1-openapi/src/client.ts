/**
 * Zero-dependency TypeScript SDK for the Computer Vision OCR API v2.1
 * (`apisguru-apis-microsoft.com-cognitiveservices-ocr-2.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in `paths` of the OpenAPI document. */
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

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Text recognition mode accepted by the `Recognize Text` operations. */
export type TextRecognitionMode = "Handwritten" | "Printed";

/** Status code shared by the read and text operation results. */
export type OperationStatus = "NotStarted" | "Running" | "Failed" | "Succeeded";

/** Quadrangle bounding box as eight coordinates. */
export type BoundingBox = readonly number[];

/** A single recognized word. */
export interface Word {
  readonly boundingBox: BoundingBox;
  readonly text: string;
  readonly confidence?: "High" | "Low" | null;
}

/** A single recognized text line. */
export interface Line {
  readonly boundingBox?: BoundingBox;
  readonly text?: string;
  readonly words?: readonly Word[];
}

/** One recognized text region (a page of a document or image). */
export interface TextRecognitionResult {
  readonly lines: readonly Line[];
  readonly clockwiseOrientation?: number;
  readonly height?: number;
  readonly page?: number;
  readonly unit?: "pixel" | "inch" | null;
  readonly width?: number;
}

/** Result of a `Read` operation. */
export interface ReadOperationResult {
  readonly status: OperationStatus;
  readonly recognitionResults?: readonly TextRecognitionResult[];
}

/** Result of a `Recognize Text` operation. */
export interface TextOperationResult {
  readonly status: OperationStatus;
  readonly recognitionResult?: TextRecognitionResult;
}

/** Details about an API request error. */
export interface ComputerVisionError {
  readonly code: string;
  readonly message: string;
  readonly requestId?: string;
}

/** A JSON document with a URL pointing to the image to analyze. */
export interface ImageUrl {
  readonly url: string;
}

/** Accepted response of the asynchronous read/text submission operations. */
export interface OperationAccepted {
  readonly operationLocation?: string;
}

/** Constructor options for {@link ComputerVisionOcrClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `Ocp-Apim-Subscription-Key` sent on every request. */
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

const DEFAULT_BASE_URL = "https://westcentralus.api.cognitive.microsoft.com/vision/v2.1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Computer Vision OCR API.
 *
 * @example
 * const client = new ComputerVisionOcrClient({ apiKey: "subscription-key" });
 * await client.batchReadFile({ url: "https://example.com/invoice.png" });
 */
export class ComputerVisionOcrClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /read/core/asyncBatchAnalyze` — submit an image URL for text-heavy OCR. */
  async batchReadFile(image: ImageUrl, options: RequestOptions = {}): Promise<OperationAccepted> {
    return this.request<OperationAccepted>(
      "POST",
      "/read/core/asyncBatchAnalyze",
      {},
      undefined,
      options,
      { json: image }
    );
  }

  /** `POST /read/core/asyncBatchAnalyze` with an image stream body. */
  async batchReadFileInStream(
    image: Blob | ArrayBuffer | Uint8Array,
    options: RequestOptions = {}
  ): Promise<OperationAccepted> {
    return this.request<OperationAccepted>(
      "POST",
      "/read/core/asyncBatchAnalyze",
      {},
      undefined,
      options,
      { binary: image }
    );
  }

  /** `GET /read/operations/{operationId}` — poll the result of a read operation. */
  async getReadOperationResult(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<ReadOperationResult> {
    return this.request<ReadOperationResult>(
      "GET",
      "/read/operations/{operationId}",
      { operationId },
      undefined,
      options
    );
  }

  /** `POST /recognizeText` — submit an image URL for text recognition. */
  async recognizeText(
    image: ImageUrl,
    mode: TextRecognitionMode,
    options: RequestOptions = {}
  ): Promise<OperationAccepted> {
    return this.request<OperationAccepted>(
      "POST",
      "/recognizeText",
      {},
      { mode },
      options,
      { json: image }
    );
  }

  /** `POST /recognizeText` with an image stream body. */
  async recognizeTextInStream(
    image: Blob | ArrayBuffer | Uint8Array,
    mode: TextRecognitionMode,
    options: RequestOptions = {}
  ): Promise<OperationAccepted> {
    return this.request<OperationAccepted>(
      "POST",
      "/recognizeText",
      {},
      { mode },
      options,
      { binary: image }
    );
  }

  /** `GET /textOperations/{operationId}` — poll the result of a text operation. */
  async getTextOperationResult(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<TextOperationResult> {
    return this.request<TextOperationResult>(
      "GET",
      "/textOperations/{operationId}",
      { operationId },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: { json: unknown } | { binary: Blob | ArrayBuffer | Uint8Array }
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let payload: BodyInit | undefined;
        if (body && "json" in body) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body.json);
        } else if (body && "binary" in body) {
          headers.set("Content-Type", "application/octet-stream");
          payload = body.binary instanceof Uint8Array ? new Uint8Array(body.binary) : body.binary;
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
          if (parsed === undefined) {
            const location = response.headers.get("Operation-Location");
            return (location === null ? {} : { operationLocation: location }) as T;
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

/** Convenience factory mirroring `new ComputerVisionOcrClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputerVisionOcrClient {
  return new ComputerVisionOcrClient(options);
}
