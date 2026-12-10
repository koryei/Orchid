/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Prediction
 * Endpoint v1.1 (`apisguru-apis-microsoft.com-cognitiveservices-prediction-1.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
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

/** Raw image payload accepted by the image prediction operations. */
export type ImageData = Blob | Uint8Array | ArrayBuffer;

/** One tag prediction produced for an image. */
export interface ImageTagPrediction {
  readonly Probability?: number;
  readonly Tag?: string | null;
  readonly TagId?: string;
}

/** Result of an image prediction request. */
export interface ImagePredictionResult {
  readonly Created?: string;
  readonly Id?: string;
  readonly Iteration?: string;
  readonly Predictions?: readonly ImageTagPrediction[] | null;
  readonly Project?: string;
}

/** Body of the URL prediction request. */
export interface ImageUrl {
  readonly Url?: string | null;
}

/** Optional query parameters shared by every prediction operation. */
export interface PredictionQuery {
  /** Iteration to evaluate against; the project default is used when omitted. */
  iterationId?: string;
  /** Name of the application using the endpoint. */
  application?: string;
}

/** Parameters of {@link PredictionClient.predictImage}. */
export interface ImagePredictionParams extends PredictionQuery {
  /** Project the prediction belongs to. */
  projectId: string;
  /** Image bytes to classify. */
  imageData: ImageData;
}

/** Parameters of {@link PredictionClient.predictImageUrl}. */
export interface ImageUrlPredictionParams extends PredictionQuery {
  /** Project the prediction belongs to. */
  projectId: string;
  /** Publicly reachable URL of the image to classify. */
  url: string;
}

/** Constructor options for {@link PredictionClient}. */
export interface ClientOptions {
  /** `Prediction-Key` header value issued by the Custom Vision portal. */
  apiKey?: string;
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v1.1/Prediction";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_SEGMENT = /^[A-Za-z0-9._~-]+$/;
const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (!PATH_SEGMENT.test(value) || value === "." || value === "..") {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function toBlobPart(imageData: ImageData): Blob {
  if (imageData instanceof Blob) {
    return imageData;
  }
  const bytes = imageData instanceof ArrayBuffer ? new Uint8Array(imageData) : imageData;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy]);
}

interface RequestSpec {
  method: string;
  path: string;
  pathParams: Record<string, string>;
  query?: Record<string, QueryValue>;
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

/**
 * Typed client for the Custom Vision Prediction Endpoint.
 *
 * @example
 * const client = new PredictionClient({ apiKey: "prediction-key" });
 * const result = await client.predictImageUrl({ projectId, url: "https://example.com/cat.jpg" });
 */
export class PredictionClient {
  readonly baseUrl: string;
  readonly apiKey: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey ?? "";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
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
      return encodePathParam(key, value);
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

  /** `POST /{projectId}/image` — predict an image and save the result. */
  async predictImage(
    params: ImagePredictionParams,
    options: RequestOptions = {}
  ): Promise<ImagePredictionResult> {
    return this.request<ImagePredictionResult>({
      method: "POST",
      path: "/{projectId}/image",
      pathParams: { projectId: params.projectId },
      query: this.query(params),
      form: this.imageForm(params.imageData),
      signal: options.signal,
    });
  }

  /** `POST /{projectId}/image/nostore` — predict an image without saving it. */
  async predictImageWithNoStore(
    params: ImagePredictionParams,
    options: RequestOptions = {}
  ): Promise<ImagePredictionResult> {
    return this.request<ImagePredictionResult>({
      method: "POST",
      path: "/{projectId}/image/nostore",
      pathParams: { projectId: params.projectId },
      query: this.query(params),
      form: this.imageForm(params.imageData),
      signal: options.signal,
    });
  }

  /** `POST /{projectId}/url` — predict an image URL and save the result. */
  async predictImageUrl(
    params: ImageUrlPredictionParams,
    options: RequestOptions = {}
  ): Promise<ImagePredictionResult> {
    return this.request<ImagePredictionResult>({
      method: "POST",
      path: "/{projectId}/url",
      pathParams: { projectId: params.projectId },
      query: this.query(params),
      json: { Url: params.url } satisfies ImageUrl,
      signal: options.signal,
    });
  }

  /** `POST /{projectId}/url/nostore` — predict an image URL without saving it. */
  async predictImageUrlWithNoStore(
    params: ImageUrlPredictionParams,
    options: RequestOptions = {}
  ): Promise<ImagePredictionResult> {
    return this.request<ImagePredictionResult>({
      method: "POST",
      path: "/{projectId}/url/nostore",
      pathParams: { projectId: params.projectId },
      query: this.query(params),
      json: { Url: params.url } satisfies ImageUrl,
      signal: options.signal,
    });
  }

  private query(params: PredictionQuery): Record<string, QueryValue> {
    return { iterationId: params.iterationId, application: params.application };
  }

  private imageForm(imageData: ImageData): FormData {
    const form = new FormData();
    form.append("imageData", toBlobPart(imageData), "image");
    return form;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    if (this.apiKey.length === 0) {
      throw new Error("Prediction-Key is required");
    }
    const url = this.buildUrl(spec.path, spec.pathParams, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        headers.set("Prediction-Key", sanitizeHeaderValue(this.apiKey));
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        let body: FormData | string | undefined;
        if (spec.form) {
          body = spec.form;
        } else if (spec.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(spec.json);
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new PredictionClient(options)`. */
export function createClient(options: ClientOptions = {}): PredictionClient {
  return new PredictionClient(options);
}

/** True when the value is a canonical UUID. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
