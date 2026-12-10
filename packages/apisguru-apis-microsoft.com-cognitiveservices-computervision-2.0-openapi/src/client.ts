/**
 * Zero-dependency TypeScript SDK for the Microsoft Computer Vision API v2.0.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface BoundingRect {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface FaceRectangle {
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface ImageMetadata {
  format?: string;
  height: number;
  width: number;
}

export interface ImageCaption {
  confidence: number;
  text?: string;
}

export interface ImageDescriptionDetails {
  captions?: ImageCaption[];
  tags?: string[];
}

export interface ImageTag {
  confidence: number;
  hint?: string;
  name?: string;
}

export interface AdultInfo {
  adultScore: number;
  isAdultContent: boolean;
  isRacyContent: boolean;
  racyScore: number;
}

export interface ColorInfo {
  accentColor?: string;
  dominantColorBackground?: string;
  dominantColorForeground?: string;
  dominantColors?: string[];
  isBWImg: boolean;
}

export interface CategoryDetail {
  celebrities?: CelebritiesModel[];
  landmarks?: LandmarksModel[];
}

export interface Category {
  detail?: CategoryDetail;
  name?: string;
  score: number;
}

export interface CelebritiesModel {
  confidence: number;
  faceRectangle?: FaceRectangle;
  name?: string;
}

export interface LandmarksModel {
  confidence: number;
  name?: string;
}

export interface DetectedBrand {
  confidence: number;
  name?: string;
  rectangle?: BoundingRect;
}

export interface ObjectHierarchy {
  confidence: number;
  object?: string;
  parent?: ObjectHierarchy;
}

export interface DetectedObject {
  confidence: number;
  object?: string;
  parent?: ObjectHierarchy;
  rectangle?: BoundingRect;
}

export interface FaceDescription {
  age: number;
  faceRectangle?: FaceRectangle;
  gender?: "Male" | "Female";
}

export interface ImageType {
  clipArtType: number;
  lineDrawingType: number;
}

export interface ImageAnalysis {
  adult?: AdultInfo;
  brands?: DetectedBrand[];
  categories?: Category[];
  color?: ColorInfo;
  description?: ImageDescriptionDetails;
  faces?: FaceDescription[];
  imageType?: ImageType;
  metadata?: ImageMetadata;
  objects?: DetectedObject[];
  requestId?: string;
  tags?: ImageTag[];
}

export interface AreaOfInterestResult {
  areaOfInterest?: BoundingRect;
  metadata?: ImageMetadata;
  requestId?: string;
}

export interface ImageDescription {
  description?: ImageDescriptionDetails;
  metadata?: ImageMetadata;
  requestId?: string;
}

export interface DetectResult {
  metadata?: ImageMetadata;
  objects?: DetectedObject[];
  requestId?: string;
}

export interface ModelDescription {
  categories?: string[];
  name?: string;
}

export interface ListModelsResult {
  models?: ModelDescription[];
}

export interface DomainModelResults {
  metadata?: ImageMetadata;
  requestId?: string;
  result?: Record<string, unknown>;
}

export interface OcrWord {
  boundingBox?: string;
  text?: string;
}

export interface OcrLine {
  boundingBox?: string;
  words?: OcrWord[];
}

export interface OcrRegion {
  boundingBox?: string;
  lines?: OcrLine[];
}

export interface OcrResult {
  language?: string;
  orientation?: string;
  regions?: OcrRegion[];
  textAngle: number;
}

export interface TagResult {
  metadata?: ImageMetadata;
  requestId?: string;
  tags?: ImageTag[];
}

export interface ComputerVisionError {
  code?: string;
  message?: string;
  requestId?: string;
}

/** Either a publicly reachable image URL or raw image bytes. */
export type ImageInput =
  | { readonly url: string }
  | { readonly data: Uint8Array; readonly contentType?: string };

export type VisualFeature =
  | "ImageType"
  | "Faces"
  | "Adult"
  | "Categories"
  | "Color"
  | "Tags"
  | "Description"
  | "Objects"
  | "Brands";

export type Detail = "Celebrities" | "Landmarks";

export type ServiceLanguage = "en" | "es" | "ja" | "pt" | "zh";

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

export interface ClientOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface AnalyzeImageParams {
  image: ImageInput;
  visualFeatures?: VisualFeature[];
  details?: Detail[];
  language?: ServiceLanguage;
}

export interface DescribeImageParams {
  image: ImageInput;
  maxCandidates?: number;
  language?: ServiceLanguage;
}

export interface GenerateThumbnailParams {
  image: ImageInput;
  width: number;
  height: number;
  smartCropping?: boolean;
}

export interface AnalyzeImageByDomainParams {
  model: string;
  image: ImageInput;
  language?: ServiceLanguage;
}

export interface RecognizePrintedTextParams {
  image: ImageInput;
  detectOrientation: boolean;
  language?: OcrLanguage;
}

export interface TagImageParams {
  image: ImageInput;
  language?: ServiceLanguage;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/analyze", operationId: "AnalyzeImage" },
  { method: "POST", path: "/areaOfInterest", operationId: "GetAreaOfInterest" },
  { method: "POST", path: "/describe", operationId: "DescribeImage" },
  { method: "POST", path: "/detect", operationId: "DetectObjects" },
  { method: "POST", path: "/generateThumbnail", operationId: "GenerateThumbnail" },
  { method: "GET", path: "/models", operationId: "ListModels" },
  { method: "POST", path: "/models/{model}/analyze", operationId: "AnalyzeImageByDomain" },
  { method: "POST", path: "/ocr", operationId: "RecognizePrintedText" },
  { method: "POST", path: "/tag", operationId: "TagImage" },
];

const DEFAULT_BASE_URL = "https://westcentralus.api.cognitive.microsoft.com/vision/v2.0";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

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

type QueryValue = string | number | boolean | undefined;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string> | undefined,
  query: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function joinList(values: readonly string[] | undefined): string | undefined {
  if (!values || values.length === 0) return undefined;
  return values.join(",");
}

export class ComputerVisionClient {
  private readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      image?: ImageInput;
      binary?: boolean;
    }
  ): Promise<Response> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.pathParams, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.subscriptionKey) {
        headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
      }
      let body: BodyInit | undefined;
      const image = options.image;
      if (image) {
        if ("url" in image) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify({ url: image.url });
        } else {
          headers.set("Content-Type", image.contentType ?? "application/octet-stream");
          body = new Uint8Array(image.data);
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async sendJson<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      image?: ImageInput;
    }
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
    }
  }

  /** Extract a rich set of visual features from an image (POST /analyze). */
  async analyzeImage(params: AnalyzeImageParams): Promise<ImageAnalysis> {
    return this.sendJson<ImageAnalysis>("POST", "/analyze", {
      image: params.image,
      query: {
        visualFeatures: joinList(params.visualFeatures),
        details: joinList(params.details),
        language: params.language,
      },
    });
  }

  /** Return a bounding box around the most important area of an image (POST /areaOfInterest). */
  async getAreaOfInterest(image: ImageInput): Promise<AreaOfInterestResult> {
    return this.sendJson<AreaOfInterestResult>("POST", "/areaOfInterest", { image });
  }

  /** Generate a human readable description of an image (POST /describe). */
  async describeImage(params: DescribeImageParams): Promise<ImageDescription> {
    return this.sendJson<ImageDescription>("POST", "/describe", {
      image: params.image,
      query: { maxCandidates: params.maxCandidates, language: params.language },
    });
  }

  /** Perform object detection on an image (POST /detect). */
  async detectObjects(image: ImageInput): Promise<DetectResult> {
    return this.sendJson<DetectResult>("POST", "/detect", { image });
  }

  /** Generate a thumbnail image binary (POST /generateThumbnail). */
  async generateThumbnail(params: GenerateThumbnailParams): Promise<Uint8Array> {
    if (params.width < 1 || params.width > 1024) {
      throw new Error("width must be between 1 and 1024");
    }
    if (params.height < 1 || params.height > 1024) {
      throw new Error("height must be between 1 and 1024");
    }
    const response = await this.send("POST", "/generateThumbnail", {
      image: params.image,
      query: {
        width: params.width,
        height: params.height,
        smartCropping: params.smartCropping,
      },
    });
    return new Uint8Array(await response.arrayBuffer());
  }

  /** List the domain-specific models supported by the service (GET /models). */
  async listModels(): Promise<ListModelsResult> {
    return this.sendJson<ListModelsResult>("GET", "/models", {});
  }

  /** Recognize content within an image using a domain-specific model (POST /models/{model}/analyze). */
  async analyzeImageByDomain(params: AnalyzeImageByDomainParams): Promise<DomainModelResults> {
    return this.sendJson<DomainModelResults>("POST", "/models/{model}/analyze", {
      pathParams: { model: params.model },
      image: params.image,
      query: { language: params.language },
    });
  }

  /** Detect text in an image and extract it into a character stream (POST /ocr). */
  async recognizePrintedText(params: RecognizePrintedTextParams): Promise<OcrResult> {
    return this.sendJson<OcrResult>("POST", "/ocr", {
      image: params.image,
      query: {
        detectOrientation: params.detectOrientation,
        language: params.language,
      },
    });
  }

  /** Generate a list of words relevant to the content of an image (POST /tag). */
  async tagImage(params: TagImageParams): Promise<TagResult> {
    return this.sendJson<TagResult>("POST", "/tag", {
      image: params.image,
      query: { language: params.language },
    });
  }
}

export function createClient(options: ClientOptions = {}): ComputerVisionClient {
  return new ComputerVisionClient(options);
}
