/**
 * Zero-dependency TypeScript SDK for the Custom Vision Prediction API v3.0
 * (`apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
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
  { method: "POST", path: "/{projectId}/classify/iterations/{publishedName}/image", operationId: "ClassifyImage" },
  {
    method: "POST",
    path: "/{projectId}/classify/iterations/{publishedName}/image/nostore",
    operationId: "ClassifyImageWithNoStore",
  },
  { method: "POST", path: "/{projectId}/classify/iterations/{publishedName}/url", operationId: "ClassifyImageUrl" },
  {
    method: "POST",
    path: "/{projectId}/classify/iterations/{publishedName}/url/nostore",
    operationId: "ClassifyImageUrlWithNoStore",
  },
  { method: "POST", path: "/{projectId}/detect/iterations/{publishedName}/image", operationId: "DetectImage" },
  {
    method: "POST",
    path: "/{projectId}/detect/iterations/{publishedName}/image/nostore",
    operationId: "DetectImageWithNoStore",
  },
  { method: "POST", path: "/{projectId}/detect/iterations/{publishedName}/url", operationId: "DetectImageUrl" },
  {
    method: "POST",
    path: "/{projectId}/detect/iterations/{publishedName}/url/nostore",
    operationId: "DetectImageUrlWithNoStore",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A region of an image. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** One tag prediction. */
export interface Prediction {
  readonly boundingBox?: BoundingBox;
  readonly probability?: number;
  readonly tagId?: string;
  readonly tagName?: string | null;
}

/** Result of an image prediction request. */
export interface ImagePrediction {
  readonly created?: string;
  readonly id?: string;
  readonly iteration?: string;
  readonly predictions?: readonly Prediction[];
  readonly project?: string;
}

/** Error envelope returned by the service. */
export interface CustomVisionErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** Image url payload accepted by the `url` operations. */
export interface ImageUrl {
  readonly url: string;
}

/** Binary or textual image payload accepted by the `image` operations. */
export type ImageData = Blob | ArrayBuffer | ArrayBufferView | string;

/** Shared parameters accepted by every operation. */
export interface PredictionParams {
  /** Optional name of the application using the endpoint. */
  readonly application?: string;
}

/** Constructor options for {@link CustomVisionPredictionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent in the `Prediction-Key` header. */
  predictionKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.0/prediction";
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

function toBlobPart(data: Blob | ArrayBuffer | ArrayBufferView): BlobPart {
  if (data instanceof ArrayBuffer) {
    return data;
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice();
  }
  return data;
}

function resolvePath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function isImageUrlBody(value: string | ImageUrl): ImageUrl {
  return typeof value === "string" ? { url: value } : value;
}

/**
 * Typed client for the Custom Vision Prediction API v3.0.
 *
 * @example
 * const client = new CustomVisionPredictionClient({ predictionKey: "..." });
 * const result = await client.classifyImageUrl(projectId, "MyModel1", "https://example.test/cat.jpg");
 */
export class CustomVisionPredictionClient {
  readonly baseUrl: string;
  private readonly predictionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.predictionKey = options.predictionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `POST /{projectId}/classify/iterations/{publishedName}/image` */
  classifyImage(
    projectId: string,
    publishedName: string,
    imageData: ImageData,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendImage(
      "/{projectId}/classify/iterations/{publishedName}/image",
      projectId,
      publishedName,
      imageData,
      params,
      options
    );
  }

  /** `POST /{projectId}/classify/iterations/{publishedName}/image/nostore` */
  classifyImageWithNoStore(
    projectId: string,
    publishedName: string,
    imageData: ImageData,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendImage(
      "/{projectId}/classify/iterations/{publishedName}/image/nostore",
      projectId,
      publishedName,
      imageData,
      params,
      options
    );
  }

  /** `POST /{projectId}/classify/iterations/{publishedName}/url` */
  classifyImageUrl(
    projectId: string,
    publishedName: string,
    imageUrl: string | ImageUrl,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendUrl(
      "/{projectId}/classify/iterations/{publishedName}/url",
      projectId,
      publishedName,
      imageUrl,
      params,
      options
    );
  }

  /** `POST /{projectId}/classify/iterations/{publishedName}/url/nostore` */
  classifyImageUrlWithNoStore(
    projectId: string,
    publishedName: string,
    imageUrl: string | ImageUrl,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendUrl(
      "/{projectId}/classify/iterations/{publishedName}/url/nostore",
      projectId,
      publishedName,
      imageUrl,
      params,
      options
    );
  }

  /** `POST /{projectId}/detect/iterations/{publishedName}/image` */
  detectImage(
    projectId: string,
    publishedName: string,
    imageData: ImageData,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendImage(
      "/{projectId}/detect/iterations/{publishedName}/image",
      projectId,
      publishedName,
      imageData,
      params,
      options
    );
  }

  /** `POST /{projectId}/detect/iterations/{publishedName}/image/nostore` */
  detectImageWithNoStore(
    projectId: string,
    publishedName: string,
    imageData: ImageData,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendImage(
      "/{projectId}/detect/iterations/{publishedName}/image/nostore",
      projectId,
      publishedName,
      imageData,
      params,
      options
    );
  }

  /** `POST /{projectId}/detect/iterations/{publishedName}/url` */
  detectImageUrl(
    projectId: string,
    publishedName: string,
    imageUrl: string | ImageUrl,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendUrl(
      "/{projectId}/detect/iterations/{publishedName}/url",
      projectId,
      publishedName,
      imageUrl,
      params,
      options
    );
  }

  /** `POST /{projectId}/detect/iterations/{publishedName}/url/nostore` */
  detectImageUrlWithNoStore(
    projectId: string,
    publishedName: string,
    imageUrl: string | ImageUrl,
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.sendUrl(
      "/{projectId}/detect/iterations/{publishedName}/url/nostore",
      projectId,
      publishedName,
      imageUrl,
      params,
      options
    );
  }

  private async sendImage(
    template: string,
    projectId: string,
    publishedName: string,
    imageData: ImageData,
    params: PredictionParams,
    options: RequestOptions
  ): Promise<ImagePrediction> {
    const form = new FormData();
    if (typeof imageData === "string") {
      form.append("imageData", imageData);
    } else {
      form.append("imageData", new Blob([toBlobPart(imageData)]), "image");
    }
    return this.request<ImagePrediction>(template, { projectId, publishedName }, params, form, options);
  }

  private async sendUrl(
    template: string,
    projectId: string,
    publishedName: string,
    imageUrl: string | ImageUrl,
    params: PredictionParams,
    options: RequestOptions
  ): Promise<ImagePrediction> {
    const body = isImageUrlBody(imageUrl);
    if (body.url.length === 0) {
      throw new Error("Image url must not be empty");
    }
    return this.request<ImagePrediction>(template, { projectId, publishedName }, params, body, options);
  }

  private async request<T>(
    template: string,
    pathValues: Record<string, string>,
    params: PredictionParams,
    body: FormData | ImageUrl,
    options: RequestOptions
  ): Promise<T> {
    const path = resolvePath(template, pathValues);
    const url = this.buildUrl(path, { application: params.application });
    const isForm = body instanceof FormData;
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
        if (this.predictionKey !== undefined) {
          headers.set("Prediction-Key", sanitizeHeaderValue(this.predictionKey));
        }
        headers.set("Accept", "application/json");
        if (!isForm) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: isForm ? body : JSON.stringify(body),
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
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 5_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CustomVisionPredictionClient(options)`. */
export function createClient(options: ClientOptions = {}): CustomVisionPredictionClient {
  return new CustomVisionPredictionClient(options);
}
