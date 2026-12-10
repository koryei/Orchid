/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Prediction
 * API v2.0 (`apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi`).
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
  { method: "POST", path: "/{projectId}/image", operationId: "PredictImage" },
  { method: "POST", path: "/{projectId}/image/nostore", operationId: "PredictImageWithNoStore" },
  { method: "POST", path: "/{projectId}/url", operationId: "PredictImageUrl" },
  { method: "POST", path: "/{projectId}/url/nostore", operationId: "PredictImageUrlWithNoStore" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bounding box around a detected object. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A single tag prediction. */
export interface Prediction {
  readonly probability: number;
  readonly tagId: string;
  readonly tagName: string;
  readonly boundingBox?: BoundingBox | null;
}

/** Result returned by every prediction operation. */
export interface ImagePrediction {
  readonly id: string;
  readonly project: string;
  readonly iteration: string;
  readonly created: string;
  readonly predictions: readonly Prediction[];
}

/** Body of the URL-based prediction operations. */
export interface ImageUrl {
  readonly url?: string | null;
}

/** Raw image payload accepted by the image prediction operations. */
export type ImageDataInput = Blob | ArrayBuffer | Uint8Array;

/** Optional query parameters shared by all four operations. */
export interface PredictParams {
  /** Iteration to evaluate against; the default iteration is used when omitted. */
  iterationId?: string;
  /** Name of the application using the endpoint. */
  application?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Prediction key sent as the `Prediction-Key` header. */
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

const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.0/Prediction";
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

function toBlob(data: ImageDataInput): Blob {
  if (data instanceof Blob) {
    return data;
  }
  if (data instanceof Uint8Array) {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    return new Blob([copy]);
  }
  return new Blob([new Uint8Array(data)]);
}

function requireProjectId(projectId: string): string {
  if (typeof projectId !== "string" || projectId.length === 0) {
    throw new Error("projectId is required");
  }
  return encodeURIComponent(projectId);
}

function jsonBody(imageUrl: string | ImageUrl): string {
  const payload: ImageUrl = typeof imageUrl === "string" ? { url: imageUrl } : imageUrl;
  return JSON.stringify(payload);
}

/**
 * Typed client for the Custom Vision Prediction API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.PREDICTION_KEY });
 * const result = await client.predictImageUrl(projectId, "https://example.test/cat.jpg");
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `POST /{projectId}/image` — predict an image and store the result. */
  async predictImage(
    projectId: string,
    imageData: ImageDataInput,
    params: PredictParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send<ImagePrediction>("POST", `/${requireProjectId(projectId)}/image`, params, () => {
      const form = new FormData();
      form.append("imageData", toBlob(imageData), "image");
      return form;
    }, options);
  }

  /** `POST /{projectId}/image/nostore` — predict an image without storing it. */
  async predictImageWithNoStore(
    projectId: string,
    imageData: ImageDataInput,
    params: PredictParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send<ImagePrediction>(
      "POST",
      `/${requireProjectId(projectId)}/image/nostore`,
      params,
      () => {
        const form = new FormData();
        form.append("imageData", toBlob(imageData), "image");
        return form;
      },
      options
    );
  }

  /** `POST /{projectId}/url` — predict an image URL and store the result. */
  async predictImageUrl(
    projectId: string,
    imageUrl: string | ImageUrl,
    params: PredictParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send<ImagePrediction>(
      "POST",
      `/${requireProjectId(projectId)}/url`,
      params,
      () => jsonBody(imageUrl),
      options
    );
  }

  /** `POST /{projectId}/url/nostore` — predict an image URL without storing it. */
  async predictImageUrlWithNoStore(
    projectId: string,
    imageUrl: string | ImageUrl,
    params: PredictParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send<ImagePrediction>(
      "POST",
      `/${requireProjectId(projectId)}/url/nostore`,
      params,
      () => jsonBody(imageUrl),
      options
    );
  }

  private async send<T>(
    method: string,
    path: string,
    params: PredictParams,
    makeBody: () => BodyInit,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, {
      iterationId: params.iterationId,
      application: params.application,
    });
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
          headers.set("Prediction-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: makeBody(),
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
