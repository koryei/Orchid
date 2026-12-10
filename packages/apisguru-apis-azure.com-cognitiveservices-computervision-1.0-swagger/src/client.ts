/**
 * Zero-dependency TypeScript SDK for the Azure Computer Vision API 1.0
 * (`apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document's `paths` object. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/analyze", operationId: "AnalyzeImage" },
  { method: "POST", path: "/describe", operationId: "DescribeImage" },
  { method: "POST", path: "/generateThumbnail", operationId: "GenerateThumbnail" },
  { method: "GET", path: "/models", operationId: "ListModels" },
  { method: "POST", path: "/models/{model}/analyze", operationId: "AnalyzeImageByDomain" },
  { method: "POST", path: "/ocr", operationId: "RecognizePrintedText" },
  { method: "POST", path: "/recognizeText", operationId: "RecognizeText" },
  { method: "POST", path: "/tag", operationId: "TagImage" },
  { method: "GET", path: "/textOperations/{operationId}", operationId: "GetTextOperationResult" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Visual feature selectors accepted by `POST /analyze`. */
export type VisualFeature = "ImageType" | "Faces" | "Adult" | "Categories" | "Color" | "Tags" | "Description";

/** Domain detail selectors accepted by `POST /analyze`. */
export type DetailsFeature = "Celebrities" | "Landmarks";

/** Output languages supported by the service. */
export type ServiceLanguage = "en" | "es" | "ja" | "pt" | "zh";

/** OCR languages supported by the service. */
export type OcrLanguage =
  | "unk"
  | "zh-Hans"
  | "zh-Hant"
  | "cs"
  | "da"
  | "nl"
  | "en"
  | "fi"
  | "fr"
  | "de"
  | "el"
  | "hu"
  | "it"
  | "ja"
  | "ko"
  | "nb"
  | "pl"
  | "pt"
  | "ru"
  | "es"
  | "sv"
  | "tr"
  | "ar"
  | "ro"
  | "sr-Cyrl"
  | "sr-Latn"
  | "sk";

/** Rectangle around a detected face. */
export interface FaceRectangle {
  readonly top?: number;
  readonly left?: number;
  readonly width?: number;
  readonly height?: number;
}

/** Image dimensions and format. */
export interface ImageMetadata {
  readonly width?: number;
  readonly height?: number;
  readonly format?: string;
}

/** Adult/racy classification scores. */
export interface AdultInfo {
  readonly isAdultContent?: boolean;
  readonly isRacyContent?: boolean;
  readonly adultScore?: number;
  readonly racyScore?: number;
}

/** Dominant colour information. */
export interface ColorInfo {
  readonly dominantColorForeground?: string;
  readonly dominantColorBackground?: string;
  readonly dominantColors?: readonly string[];
  readonly accentColor?: string;
  readonly isBWImg?: boolean;
}

/** A named tag with a confidence score. */
export interface ImageTag {
  readonly name?: string;
  readonly confidence?: number;
}

/** A short natural-language caption. */
export interface ImageCaption {
  readonly text?: string;
  readonly confidence?: number;
}

/** Description block with captions and content tags. */
export interface ImageDescriptionDetails {
  readonly tags?: readonly string[];
  readonly captions?: readonly ImageCaption[];
  readonly requestId?: string;
  readonly metadata?: ImageMetadata;
}

/** A detected face with estimated age and gender. */
export interface FaceDescription {
  readonly age?: number;
  readonly gender?: string;
  readonly faceRectangle?: FaceRectangle;
}

/** Clip-art / line-drawing classification. */
export interface ImageTypeInfo {
  readonly clipArtType?: number;
  readonly lineDrawingType?: number;
}

/** A recognised celebrity. */
export interface CelebritiesModel {
  readonly name?: string;
  readonly confidence?: number;
  readonly faceRectangle?: FaceRectangle;
}

/** Category detail block. */
export interface CategoryDetail {
  readonly celebrities?: readonly CelebritiesModel[];
}

/** A recognised image category. */
export interface Category {
  readonly name?: string;
  readonly score?: number;
  readonly detail?: CategoryDetail;
}

/** Result of `POST /analyze`. */
export interface ImageAnalysis {
  readonly categories?: readonly Category[];
  readonly adult?: AdultInfo;
  readonly tags?: readonly ImageTag[];
  readonly description?: ImageDescriptionDetails;
  readonly requestId?: string;
  readonly metadata?: ImageMetadata;
  readonly faces?: readonly FaceDescription[];
  readonly color?: ColorInfo;
  readonly imageType?: ImageTypeInfo;
}

/** Result of `POST /describe`. */
export interface ImageDescription {
  readonly description?: ImageDescriptionDetails;
  readonly metadata?: ImageMetadata;
  readonly requestId?: string;
}

/** Result of `POST /tag`. */
export interface TagResult {
  readonly tags?: readonly ImageTag[];
  readonly requestId?: string;
  readonly metadata?: ImageMetadata;
}

/** Model descriptor returned by `GET /models`. */
export interface ModelDescription {
  readonly name?: string;
  readonly categories?: readonly string[];
}

/** Result of `GET /models`. */
export interface ListModelsResult {
  readonly models?: readonly ModelDescription[];
}

/** Result of `POST /models/{model}/analyze`. */
export interface DomainModelResults {
  readonly result?: Record<string, unknown>;
  readonly requestId?: string;
  readonly metadata?: ImageMetadata;
}

/** A recognised word inside an OCR line. */
export interface OcrWord {
  readonly boundingBox?: string;
  readonly text?: string;
}

/** A recognised OCR line. */
export interface OcrLine {
  readonly boundingBox?: string;
  readonly words?: readonly OcrWord[];
}

/** A recognised OCR region. */
export interface OcrRegion {
  readonly boundingBox?: string;
  readonly lines?: readonly OcrLine[];
}

/** Result of `POST /ocr`. */
export interface OcrResult {
  readonly language?: string;
  readonly textAngle?: number;
  readonly orientation?: string;
  readonly regions?: readonly OcrRegion[];
}

/** A line of recognised text from the text-recognition API. */
export interface RecognitionLine {
  readonly boundingBox?: readonly number[];
  readonly text?: string;
  readonly words?: readonly OcrWord[];
}

/** Recognition payload embedded in a text operation result. */
export interface RecognitionResult {
  readonly lines?: readonly RecognitionLine[];
}

/** Operation status values. */
export type TextOperationStatus = "Not Started" | "Running" | "Failed" | "Succeeded";

/** Result of `GET /textOperations/{operationId}`. */
export interface TextOperationResult {
  readonly status?: TextOperationStatus;
  readonly recognitionResult?: RecognitionResult;
}

/** Error payload returned by the service. */
export interface ComputerVisionError {
  readonly code?: string;
  readonly message?: string;
  readonly requestId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://westus.api.cognitive.microsoft.com/vision/v1.0`. */
  baseUrl?: string;
  /** Subscription key sent in the `Ocp-Apim-Subscription-Key` header. */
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

/** Image payload: either a public URL or raw binary content. */
export interface ImageSource {
  /** Publicly reachable URL of an image (JSON request body). */
  url?: string;
  /** Raw image bytes sent as `application/octet-stream`. */
  image?: BodyInit;
  /** Content type used when `image` is provided (default `application/octet-stream`). */
  contentType?: string;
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

/** Result of the asynchronous `POST /recognizeText` operation. */
export interface TextOperationAccepted {
  readonly operationLocation: string | null;
}

const DEFAULT_BASE_URL = "https://westus.api.cognitive.microsoft.com/vision/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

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

function joinList(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the Azure Computer Vision API 1.0.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VISION_KEY });
 * const models = await client.listModels();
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

  /** `POST /analyze` — extract a rich set of visual features from an image URL or stream. */
  async analyzeImage(
    params: ImageSource & {
      visualFeatures?: VisualFeature | readonly VisualFeature[];
      details?: DetailsFeature | readonly DetailsFeature[];
      language?: ServiceLanguage;
    },
    options: RequestOptions = {}
  ): Promise<ImageAnalysis> {
    return this.json<ImageAnalysis>(
      "POST",
      "/analyze",
      {
        visualFeatures: joinList(params.visualFeatures),
        details: joinList(params.details),
        language: params.language,
      },
      params,
      options
    );
  }

  /** `POST /describe` — describe an image in complete English sentences. */
  async describeImage(
    params: ImageSource & { maxCandidates?: string; language?: ServiceLanguage },
    options: RequestOptions = {}
  ): Promise<ImageDescription> {
    return this.json<ImageDescription>(
      "POST",
      "/describe",
      { maxCandidates: params.maxCandidates, language: params.language },
      params,
      options
    );
  }

  /** `POST /generateThumbnail` — render a smart-cropped thumbnail as binary data. */
  async generateThumbnail(
    params: ImageSource & { width: number; height: number; smartCropping?: boolean },
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    const response = await this.send(
      "POST",
      "/generateThumbnail",
      { width: params.width, height: params.height, smartCropping: params.smartCropping },
      params,
      options
    );
    return response.arrayBuffer();
  }

  /** `GET /models` — list the supported domain-specific models. */
  async listModels(options: RequestOptions = {}): Promise<ListModelsResult> {
    return this.json<ListModelsResult>("GET", "/models", {}, undefined, options);
  }

  /** `POST /models/{model}/analyze` — recognise content with a domain-specific model. */
  async analyzeImageByDomain(
    params: ImageSource & { model: string; language?: ServiceLanguage },
    options: RequestOptions = {}
  ): Promise<DomainModelResults> {
    const path = `/models/${encodeURIComponent(params.model)}/analyze`;
    return this.json<DomainModelResults>("POST", path, { language: params.language }, params, options);
  }

  /** `POST /ocr` — detect and extract printed text from an image. */
  async recognizePrintedText(
    params: ImageSource & {
      detectOrientation: boolean;
      language?: OcrLanguage;
    },
    options: RequestOptions = {}
  ): Promise<OcrResult> {
    return this.json<OcrResult>(
      "POST",
      "/ocr",
      { detectOrientation: params.detectOrientation, language: params.language },
      params,
      options
    );
  }

  /** `POST /recognizeText` — start an asynchronous text-recognition operation. */
  async recognizeText(
    params: ImageSource & { detectHandwriting?: boolean },
    options: RequestOptions = {}
  ): Promise<TextOperationAccepted> {
    const response = await this.send(
      "POST",
      "/recognizeText",
      { detectHandwriting: params.detectHandwriting },
      params,
      options
    );
    return { operationLocation: response.headers.get("Operation-Location") };
  }

  /** `POST /tag` — list words relevant to the content of an image. */
  async tagImage(
    params: ImageSource & { language?: ServiceLanguage },
    options: RequestOptions = {}
  ): Promise<TagResult> {
    return this.json<TagResult>("POST", "/tag", { language: params.language }, params, options);
  }

  /** `GET /textOperations/{operationId}` — poll a text-recognition operation. */
  async getTextOperationResult(
    params: { operationId: string },
    options: RequestOptions = {}
  ): Promise<TextOperationResult> {
    const path = `/textOperations/${encodeURIComponent(params.operationId)}`;
    return this.json<TextOperationResult>("GET", path, {}, undefined, options);
  }

  private json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: ImageSource | undefined,
    options: RequestOptions
  ): Promise<T> {
    return this.send(method, path, query, body, options).then(async (response) => {
      const text = await response.text();
      return parseJson(text, response.ok) as T;
    });
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: ImageSource | undefined,
    options: RequestOptions
  ): Promise<Response> {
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body?.image !== undefined) {
          headers.set("Content-Type", body.contentType ?? "application/octet-stream");
          init.body = body.image;
        } else if (body?.url !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify({ url: body.url });
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseJson(text, false);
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
