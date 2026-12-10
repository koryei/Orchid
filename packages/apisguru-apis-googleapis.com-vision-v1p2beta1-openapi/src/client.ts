/**
 * Zero-dependency TypeScript SDK for the Google Cloud Vision API
 * (`apisguru-apis-googleapis.com-vision-v1p2beta1-openapi`).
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
  { method: "POST", path: "/v1p2beta1/files:annotate", operationId: "vision.files.annotate" },
  { method: "POST", path: "/v1p2beta1/files:asyncBatchAnnotate", operationId: "vision.files.asyncBatchAnnotate" },
  { method: "POST", path: "/v1p2beta1/images:annotate", operationId: "vision.images.annotate" },
  {
    method: "POST",
    path: "/v1p2beta1/images:asyncBatchAnnotate",
    operationId: "vision.images.asyncBatchAnnotate",
  },
  {
    method: "POST",
    path: "/v1p2beta1/{parent}/files:annotate",
    operationId: "vision.projects.locations.files.annotate",
  },
  {
    method: "POST",
    path: "/v1p2beta1/{parent}/files:asyncBatchAnnotate",
    operationId: "vision.projects.locations.files.asyncBatchAnnotate",
  },
  {
    method: "POST",
    path: "/v1p2beta1/{parent}/images:annotate",
    operationId: "vision.projects.locations.images.annotate",
  },
  {
    method: "POST",
    path: "/v1p2beta1/{parent}/images:asyncBatchAnnotate",
    operationId: "vision.projects.locations.images.asyncBatchAnnotate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Vertex of a bounding polygon, in image coordinates. */
export interface Vertex {
  readonly x?: number;
  readonly y?: number;
}

/** A bounding polygon for a detected image annotation. */
export interface BoundingPoly {
  readonly normalizedVertices?: readonly Vertex[];
  readonly vertices?: readonly Vertex[];
}

/** Feature types supported by the annotation requests. */
export type FeatureType =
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

/** One requested detection feature with its result cap. */
export interface Feature {
  readonly maxResults?: number;
  readonly model?: string;
  readonly type?: FeatureType;
}

/** Google Cloud Storage input location. */
export interface GcsSource {
  readonly uri?: string;
}

/** Google Cloud Storage output location. */
export interface GcsDestination {
  readonly uri?: string;
}

/** Desired input location and metadata. */
export interface InputConfig {
  readonly content?: string;
  readonly gcsSource?: GcsSource;
  readonly mimeType?: string;
}

/** Desired output location and metadata. */
export interface OutputConfig {
  readonly batchSize?: number;
  readonly gcsDestination?: GcsDestination;
}

/** External image source (Cloud Storage URI or public HTTP URL). */
export interface ImageSource {
  readonly gcsImageUri?: string;
  readonly imageUri?: string;
}

/** Client image to annotate. */
export interface Image {
  readonly content?: string;
  readonly source?: ImageSource;
}

/** Crop-hint specific parameters. */
export interface CropHintsParams {
  readonly aspectRatios?: readonly number[];
}

/** Text detection tuning parameters. */
export interface TextDetectionParams {
  readonly advancedOcrOptions?: readonly string[];
  readonly enableTextDetectionConfidenceScore?: boolean;
}

/** Web detection tuning parameters. */
export interface WebDetectionParams {
  readonly includeGeoResults?: boolean;
}

/** Context and feature-specific parameters for a request. */
export interface ImageContext {
  readonly cropHintsParams?: CropHintsParams;
  readonly languageHints?: readonly string[];
  readonly textDetectionParams?: TextDetectionParams;
  readonly webDetectionParams?: WebDetectionParams;
}

/** Request for annotating one user-provided image. */
export interface AnnotateImageRequest {
  readonly features?: readonly Feature[];
  readonly image?: Image;
  readonly imageContext?: ImageContext;
}

/** Request for annotating one file (PDF / TIFF / GIF). */
export interface AnnotateFileRequest {
  readonly features?: readonly Feature[];
  readonly imageContext?: ImageContext;
  readonly inputConfig?: InputConfig;
  readonly pages?: readonly number[];
}

/** Offline (async) file annotation request. */
export interface AsyncAnnotateFileRequest {
  readonly features?: readonly Feature[];
  readonly imageContext?: ImageContext;
  readonly inputConfig?: InputConfig;
  readonly outputConfig?: OutputConfig;
}

/** Batch of image annotation requests. */
export interface BatchAnnotateImagesRequest {
  readonly labels?: Readonly<Record<string, string>>;
  readonly parent?: string;
  readonly requests?: readonly AnnotateImageRequest[];
}

/** Batch of file annotation requests. */
export interface BatchAnnotateFilesRequest {
  readonly labels?: Readonly<Record<string, string>>;
  readonly parent?: string;
  readonly requests?: readonly AnnotateFileRequest[];
}

/** Batch of async file annotation requests. */
export interface AsyncBatchAnnotateFilesRequest {
  readonly labels?: Readonly<Record<string, string>>;
  readonly parent?: string;
  readonly requests?: readonly AsyncAnnotateFileRequest[];
}

/** Batch of async image annotation requests. */
export interface AsyncBatchAnnotateImagesRequest {
  readonly labels?: Readonly<Record<string, string>>;
  readonly outputConfig?: OutputConfig;
  readonly parent?: string;
  readonly requests?: readonly AnnotateImageRequest[];
}

/** RPC status message attached to responses and long-running operations. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Readonly<Record<string, unknown>>[];
  readonly message?: string;
}

/** Long-running operation returned by the async endpoints. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly name?: string;
  readonly response?: Readonly<Record<string, unknown>>;
}

/** A detected symbol inside a word. */
export interface SymbolNode {
  readonly boundingBox?: BoundingPoly;
  readonly confidence?: number;
  readonly text?: string;
}

/** A word representation. */
export interface WordNode {
  readonly boundingBox?: BoundingPoly;
  readonly confidence?: number;
  readonly symbols?: readonly SymbolNode[];
}

/** Structural unit of text grouping words. */
export interface ParagraphNode {
  readonly boundingBox?: BoundingPoly;
  readonly confidence?: number;
  readonly words?: readonly WordNode[];
}

/** Logical element on the page. */
export interface BlockNode {
  readonly blockType?: string;
  readonly boundingBox?: BoundingPoly;
  readonly confidence?: number;
  readonly paragraphs?: readonly ParagraphNode[];
}

/** Detected page from OCR. */
export interface PageNode {
  readonly blocks?: readonly BlockNode[];
  readonly confidence?: number;
  readonly height?: number;
  readonly width?: number;
}

/** Structured OCR text annotation. */
export interface TextAnnotation {
  readonly pages?: readonly PageNode[];
  readonly text?: string;
}

/** Set of detected entity features. */
export interface EntityAnnotation {
  readonly boundingPoly?: BoundingPoly;
  readonly confidence?: number;
  readonly description?: string;
  readonly locale?: string;
  readonly mid?: string;
  readonly score?: number;
  readonly topicality?: number;
}

/** Response to one image annotation request. */
export interface AnnotateImageResponse {
  readonly error?: Status;
  readonly fullTextAnnotation?: TextAnnotation;
  readonly labelAnnotations?: readonly EntityAnnotation[];
  readonly landmarkAnnotations?: readonly EntityAnnotation[];
  readonly logoAnnotations?: readonly EntityAnnotation[];
  readonly textAnnotations?: readonly EntityAnnotation[];
}

/** Response to one file annotation request. */
export interface AnnotateFileResponse {
  readonly error?: Status;
  readonly inputConfig?: InputConfig;
  readonly responses?: readonly AnnotateImageResponse[];
  readonly totalPages?: number;
}

/** The response for a single offline file annotation request. */
export interface AsyncAnnotateFileResponse {
  readonly outputConfig?: OutputConfig;
}

/** Response to a batch image annotation request. */
export interface BatchAnnotateImagesResponse {
  readonly responses?: readonly AnnotateImageResponse[];
}

/** Response to a batch file annotation request. */
export interface BatchAnnotateFilesResponse {
  readonly responses?: readonly AnnotateFileResponse[];
}

/** Response to an async batch file annotation request. */
export interface AsyncBatchAnnotateFilesResponse {
  readonly responses?: readonly AsyncAnnotateFileResponse[];
}

/** Response to an async batch image annotation request. */
export interface AsyncBatchAnnotateImagesResponse {
  readonly outputConfig?: OutputConfig;
}

/** Common Google API query parameters defined for every operation. */
export interface GlobalParams {
  readonly xgafv?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly upload_protocol?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  readonly global?: GlobalParams;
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

function fillPath(template: string, vars: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const raw = vars[name];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const segments = raw.split("/").filter((segment) => segment.length > 0);
    if (segments.length === 0) {
      throw new Error(`Empty path parameter: ${name}`);
    }
    return segments
      .map((segment) => {
        if (segment === "." || segment === "..") {
          throw new Error("Path traversal segment rejected");
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

function globalQuery(global: GlobalParams | undefined): Record<string, QueryValue> {
  if (!global) {
    return {};
  }
  return {
    "$.xgafv": global.xgafv,
    access_token: global.access_token,
    alt: global.alt,
    callback: global.callback,
    fields: global.fields,
    key: global.key,
    oauth_token: global.oauth_token,
    prettyPrint: global.prettyPrint,
    quotaUser: global.quotaUser,
    uploadType: global.uploadType,
    upload_protocol: global.upload_protocol,
  };
}

/**
 * Typed client for the Google Cloud Vision API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const res = await client.annotateImages({ requests: [{ features: [{ type: "LABEL_DETECTION" }] }] });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `POST /v1p2beta1/files:annotate` — annotate a batch of files. */
  annotateFiles(
    body: BatchAnnotateFilesRequest = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateFilesResponse> {
    return this.request("POST", "/v1p2beta1/files:annotate", body, options);
  }

  /** `POST /v1p2beta1/files:asyncBatchAnnotate` — async batch file annotation. */
  asyncBatchAnnotateFiles(
    body: AsyncBatchAnnotateFilesRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1p2beta1/files:asyncBatchAnnotate", body, options);
  }

  /** `POST /v1p2beta1/images:annotate` — annotate a batch of images. */
  annotateImages(
    body: BatchAnnotateImagesRequest = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateImagesResponse> {
    return this.request("POST", "/v1p2beta1/images:annotate", body, options);
  }

  /** `POST /v1p2beta1/images:asyncBatchAnnotate` — async batch image annotation. */
  asyncBatchAnnotateImages(
    body: AsyncBatchAnnotateImagesRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1p2beta1/images:asyncBatchAnnotate", body, options);
  }

  /** `POST /v1p2beta1/{parent}/files:annotate` — annotate files for a project location. */
  annotateProjectFiles(
    parent: string,
    body: BatchAnnotateFilesRequest = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateFilesResponse> {
    return this.request("POST", fillPath("/v1p2beta1/{parent}/files:annotate", { parent }), body, options);
  }

  /** `POST /v1p2beta1/{parent}/files:asyncBatchAnnotate` — async file annotation for a project location. */
  asyncBatchAnnotateProjectFiles(
    parent: string,
    body: AsyncBatchAnnotateFilesRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request(
      "POST",
      fillPath("/v1p2beta1/{parent}/files:asyncBatchAnnotate", { parent }),
      body,
      options
    );
  }

  /** `POST /v1p2beta1/{parent}/images:annotate` — annotate images for a project location. */
  annotateProjectImages(
    parent: string,
    body: BatchAnnotateImagesRequest = {},
    options: RequestOptions = {}
  ): Promise<BatchAnnotateImagesResponse> {
    return this.request("POST", fillPath("/v1p2beta1/{parent}/images:annotate", { parent }), body, options);
  }

  /** `POST /v1p2beta1/{parent}/images:asyncBatchAnnotate` — async image annotation for a project location. */
  asyncBatchAnnotateProjectImages(
    parent: string,
    body: AsyncBatchAnnotateImagesRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request(
      "POST",
      fillPath("/v1p2beta1/{parent}/images:asyncBatchAnnotate", { parent }),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = { key: this.apiKey, ...globalQuery(options.global) };
    const url = this.buildUrl(path, query);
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

/** Path templates exposed by the SDK, useful for routing and documentation. */
export const SDK_PATHS: readonly string[] = SDK_ENDPOINTS.map((endpoint) => endpoint.path);
