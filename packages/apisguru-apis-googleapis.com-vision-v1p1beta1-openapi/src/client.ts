/**
 * Zero-dependency TypeScript SDK for the Google Cloud Vision API (v1p1beta1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1p1beta1/files:annotate", operationId: "vision.files.annotate" },
  { method: "POST", path: "/v1p1beta1/files:asyncBatchAnnotate", operationId: "vision.files.asyncBatchAnnotate" },
  { method: "POST", path: "/v1p1beta1/images:annotate", operationId: "vision.images.annotate" },
  {
    method: "POST",
    path: "/v1p1beta1/images:asyncBatchAnnotate",
    operationId: "vision.images.asyncBatchAnnotate",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/files:annotate",
    operationId: "vision.projects.locations.files.annotate",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/files:asyncBatchAnnotate",
    operationId: "vision.projects.locations.files.asyncBatchAnnotate",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/images:annotate",
    operationId: "vision.projects.locations.images.annotate",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/images:asyncBatchAnnotate",
    operationId: "vision.projects.locations.images.asyncBatchAnnotate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for open-ended API payload members. */
export type JsonObject = Record<string, unknown>;

/** Any JSON-serialisable request body. */
export type VisionRequestBody = object;

/** Legacy error format selector (`$.xgafv` query parameter). */
export type Xgafv = "1" | "2";

/** Response data format (`alt` query parameter). */
export type AltFormat = "json" | "media" | "proto";

/** Query parameters shared by every operation of the API. */
export interface CommonQuery {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link VisionClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Sent as `X-Goog-Api-Key` when no OAuth token is configured. */
  apiKey?: string;
  /** Sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal, forwarded to the in-flight request. */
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

/** A vertex represents a 2D point in the image. */
export interface Vertex {
  x?: number;
  y?: number;
}

/** A normalized vertex, coordinates relative to the original image. */
export interface NormalizedVertex {
  x?: number;
  y?: number;
}

/** A bounding polygon for a detected image annotation. */
export interface BoundingPoly {
  vertices?: Vertex[];
  normalizedVertices?: NormalizedVertex[];
}

/** The type of detection to perform and how many results to return. */
export interface Feature {
  type?:
    | "TYPE_UNSPECIFIED"
    | "FACE_DETECTION"
    | "LANDMARK_DETECTION"
    | "LOGO_DETECTION"
    | "LABEL_DETECTION"
    | "TEXT_DETECTION"
    | "DOCUMENT_TEXT_DETECTION"
    | "SAFE_SEARCH_DETECTION"
    | "IMAGE_PROPERTIES"
    | "CROP_HINTS"
    | "WEB_DETECTION"
    | "PRODUCT_SEARCH"
    | "OBJECT_LOCALIZATION";
  maxResults?: number;
  model?: string;
}

/** External image source (Cloud Storage or public HTTP URL). */
export interface ImageSource {
  gcsImageUri?: string;
  imageUri?: string;
}

/** Client image to annotate. */
export interface Image {
  content?: string;
  source?: ImageSource;
}

/** Google Cloud Storage input location. */
export interface GcsSource {
  uri?: string;
}

/** Google Cloud Storage output location. */
export interface GcsDestination {
  uri?: string;
}

/** The desired input location and metadata. */
export interface InputConfig {
  content?: string;
  gcsSource?: GcsSource;
  mimeType?: string;
}

/** The desired output location and metadata. */
export interface OutputConfig {
  batchSize?: number;
  gcsDestination?: GcsDestination;
}

/** Additional context that may accompany the image(s). */
export interface ImageContext {
  languageHints?: string[];
  cropHintsParams?: { aspectRatios?: number[] };
  textDetectionParams?: {
    advancedOcrOptions?: string[];
    enableTextDetectionConfidenceScore?: boolean;
  };
  webDetectionParams?: { includeGeoResults?: boolean };
  productSearchParams?: {
    boundingPoly?: BoundingPoly;
    filter?: string;
    productCategories?: string[];
    productSet?: string;
  };
  latLongRect?: JsonObject;
}

/** Request for annotating one image. */
export interface AnnotateImageRequest {
  image?: Image;
  features?: Feature[];
  imageContext?: ImageContext;
}

/** Request for annotating one file. */
export interface AnnotateFileRequest {
  inputConfig?: InputConfig;
  features?: Feature[];
  imageContext?: ImageContext;
  pages?: number[];
}

/** Offline file annotation request. */
export interface AsyncAnnotateFileRequest {
  inputConfig?: InputConfig;
  features?: Feature[];
  imageContext?: ImageContext;
  outputConfig?: OutputConfig;
}

/** Metadata labels attached to a batch request. */
export type Labels = Record<string, string>;

/** Batch of image annotation requests. */
export interface BatchAnnotateImagesRequest {
  requests?: AnnotateImageRequest[];
  parent?: string;
  labels?: Labels;
}

/** Batch of file annotation requests. */
export interface BatchAnnotateFilesRequest {
  requests?: AnnotateFileRequest[];
  parent?: string;
  labels?: Labels;
}

/** Batch of asynchronous image annotation requests. */
export interface AsyncBatchAnnotateImagesRequest {
  requests?: AnnotateImageRequest[];
  outputConfig?: OutputConfig;
  parent?: string;
  labels?: Labels;
}

/** Batch of asynchronous file annotation requests. */
export interface AsyncBatchAnnotateFilesRequest {
  requests?: AsyncAnnotateFileRequest[];
  parent?: string;
  labels?: Labels;
}

/** Response of a single image annotation. */
export interface AnnotateImageResponse {
  error?: Status;
  labelAnnotations?: EntityAnnotation[];
  faceAnnotations?: JsonObject[];
  textAnnotations?: EntityAnnotation[];
  localizedObjectAnnotations?: JsonObject[];
  safeSearchAnnotation?: JsonObject;
  imagePropertiesAnnotation?: JsonObject;
  cropHintsAnnotation?: JsonObject;
  fullTextAnnotation?: JsonObject;
  webDetection?: JsonObject;
  productSearchResults?: JsonObject;
  context?: JsonObject;
}

/** Response of a single file annotation. */
export interface AnnotateFileResponse {
  error?: Status;
  inputConfig?: InputConfig;
  responses?: AnnotateImageResponse[];
  totalPages?: number;
}

/** Response to a batch image annotation request. */
export interface BatchAnnotateImagesResponse {
  responses?: AnnotateImageResponse[];
}

/** Response to a batch file annotation request. */
export interface BatchAnnotateFilesResponse {
  responses?: AnnotateFileResponse[];
}

/** A long-running operation returned by asynchronous endpoints. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** The `Status` type defines a logical error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** Set of detected entity features. */
export interface EntityAnnotation {
  mid?: string;
  locale?: string;
  description?: string;
  score?: number;
  confidence?: number;
  topicality?: number;
  boundingPoly?: BoundingPoly;
  locations?: JsonObject[];
  properties?: JsonObject[];
}

const DEFAULT_BASE_URL = "https://vision.googleapis.com";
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

function encodePath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function commonQuery(query: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": query.xgafv,
    access_token: query.accessToken,
    alt: query.alt,
    callback: query.callback,
    fields: query.fields,
    key: query.key,
    oauth_token: query.oauthToken,
    prettyPrint: query.prettyPrint,
    quotaUser: query.quotaUser,
    upload_protocol: query.uploadProtocol,
    uploadType: query.uploadType,
  };
}

/**
 * Typed client for the Google Cloud Vision API.
 *
 * @example
 * const client = new VisionClient({ apiKey: process.env.VISION_KEY });
 * const result = await client.annotateImages({ requests: [{ image, features }] });
 */
export class VisionClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.accessToken !== undefined) {
      headers["Authorization"] = `Bearer ${options.accessToken}`;
    } else if (options.apiKey !== undefined) {
      headers["X-Goog-Api-Key"] = options.apiKey;
    }
    this.headers = headers;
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

  /** `POST /v1p1beta1/files:annotate` — annotate a batch of files. */
  annotateFiles(
    body: BatchAnnotateFilesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateFilesResponse> {
    return this.request<BatchAnnotateFilesResponse>("POST", "/v1p1beta1/files:annotate", {
      query,
      body,
      options,
    });
  }

  /** `POST /v1p1beta1/files:asyncBatchAnnotate` — annotate files asynchronously. */
  asyncBatchAnnotateFiles(
    body: AsyncBatchAnnotateFilesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1p1beta1/files:asyncBatchAnnotate", { query, body, options });
  }

  /** `POST /v1p1beta1/images:annotate` — annotate a batch of images. */
  annotateImages(
    body: BatchAnnotateImagesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateImagesResponse> {
    return this.request<BatchAnnotateImagesResponse>("POST", "/v1p1beta1/images:annotate", {
      query,
      body,
      options,
    });
  }

  /** `POST /v1p1beta1/images:asyncBatchAnnotate` — annotate images asynchronously. */
  asyncBatchAnnotateImages(
    body: AsyncBatchAnnotateImagesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1p1beta1/images:asyncBatchAnnotate", { query, body, options });
  }

  /** `POST /v1p1beta1/{parent}/files:annotate` — annotate files in a project location. */
  annotateProjectFiles(
    parent: string,
    body: BatchAnnotateFilesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateFilesResponse> {
    return this.request<BatchAnnotateFilesResponse>("POST", "/v1p1beta1/{parent}/files:annotate", {
      pathParams: { parent },
      query,
      body,
      options,
    });
  }

  /** `POST /v1p1beta1/{parent}/files:asyncBatchAnnotate` — asynchronous project file annotation. */
  asyncBatchAnnotateProjectFiles(
    parent: string,
    body: AsyncBatchAnnotateFilesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1p1beta1/{parent}/files:asyncBatchAnnotate", {
      pathParams: { parent },
      query,
      body,
      options,
    });
  }

  /** `POST /v1p1beta1/{parent}/images:annotate` — annotate images in a project location. */
  annotateProjectImages(
    parent: string,
    body: BatchAnnotateImagesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateImagesResponse> {
    return this.request<BatchAnnotateImagesResponse>("POST", "/v1p1beta1/{parent}/images:annotate", {
      pathParams: { parent },
      query,
      body,
      options,
    });
  }

  /** `POST /v1p1beta1/{parent}/images:asyncBatchAnnotate` — asynchronous project image annotation. */
  asyncBatchAnnotateProjectImages(
    parent: string,
    body: AsyncBatchAnnotateImagesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1p1beta1/{parent}/images:asyncBatchAnnotate", {
      pathParams: { parent },
      query,
      body,
      options,
    });
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    call: {
      pathParams?: Record<string, string>;
      query: CommonQuery;
      body: VisionRequestBody;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = encodePath(pathTemplate, call.pathParams ?? {});
    const url = this.buildUrl(path, commonQuery(call.query));
    const payload = JSON.stringify(call.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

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
        call.options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new VisionClient(options)`. */
export function createClient(options: ClientOptions = {}): VisionClient {
  return new VisionClient(options);
}
