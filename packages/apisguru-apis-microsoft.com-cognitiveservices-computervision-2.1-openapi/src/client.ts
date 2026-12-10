/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Computer Vision
 * API v2.1.
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `Blob`,
 * `AbortController`.
 */
import type { ImageStream } from "./body";
import { toBodyInit } from "./body";
import type {
  AreaOfInterestResult,
  BinaryResult,
  DetectResult,
  DomainModelResults,
  ImageAnalysis,
  ImageDescription,
  ImageDetails,
  ImageUrl,
  ListModelsResult,
  OcrLanguage,
  OcrResult,
  ServiceLanguage,
  TagResult,
  VisualFeature,
} from "./types";

export type { ImageStream };

/** Default service origin for the Computer Vision resource. */
export const DEFAULT_BASE_URL = "https://westcentralus.api.cognitive.microsoft.com/vision/v2.1";

/** Subscription key header expected by the service. */
export const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ComputerVisionClient}. */
export interface ComputerVisionClientConfig {
  /** API origin including the `/vision/v2.1` base path. */
  baseUrl?: string;
  /** Cognitive Services subscription key. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Optional query selectors shared by the analyze operations. */
export interface AnalyzeOptions extends RequestOptions {
  /** Visual feature types to return. */
  visualFeatures?: readonly VisualFeature[];
  /** Domain-specific details to return. */
  details?: readonly ImageDetails[];
  /** Desired output language. */
  language?: ServiceLanguage;
  /** Domain models to turn off when generating the description. */
  descriptionExclude?: readonly ImageDetails[];
}

/** Options for the describe operations. */
export interface DescribeOptions extends RequestOptions {
  /** Maximum number of candidate descriptions (default 1). */
  maxCandidates?: number;
  /** Desired output language. */
  language?: ServiceLanguage;
  /** Domain models to turn off when generating the description. */
  descriptionExclude?: readonly ImageDetails[];
}

/** Options for the thumbnail operations. */
export interface ThumbnailOptions extends RequestOptions {
  /** Thumbnail width in pixels (1-1024). */
  width: number;
  /** Thumbnail height in pixels (1-1024). */
  height: number;
  /** Enable smart cropping (default false). */
  smartCropping?: boolean;
}

/** Options for the OCR operations. */
export interface OcrOptions extends RequestOptions {
  /** Whether to detect and correct text orientation. */
  detectOrientation: boolean;
  /** BCP-47 language code of the text (default `unk`). */
  language?: OcrLanguage;
}

/** Options for the domain-model analyze operations. */
export interface DomainOptions extends RequestOptions {
  /** Domain model name, e.g. `celebrities` or `landmarks`. */
  model: string;
  /** Desired output language. */
  language?: ServiceLanguage;
}

/** Options for the tag operations. */
export interface TagOptions extends RequestOptions {
  /** Desired output language. */
  language?: ServiceLanguage;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_ANALYZE: EndpointSpec = { method: "POST", path: "/analyze", operationId: "AnalyzeImage" };
const EP_AREA_OF_INTEREST: EndpointSpec = {
  method: "POST",
  path: "/areaOfInterest",
  operationId: "GetAreaOfInterest",
};
const EP_DESCRIBE: EndpointSpec = { method: "POST", path: "/describe", operationId: "DescribeImage" };
const EP_DETECT: EndpointSpec = { method: "POST", path: "/detect", operationId: "DetectObjects" };
const EP_THUMBNAIL: EndpointSpec = {
  method: "POST",
  path: "/generateThumbnail",
  operationId: "GenerateThumbnail",
};
const EP_MODELS: EndpointSpec = { method: "GET", path: "/models", operationId: "ListModels" };
const EP_DOMAIN: EndpointSpec = {
  method: "POST",
  path: "/models/{model}/analyze",
  operationId: "AnalyzeImageByDomain",
};
const EP_OCR: EndpointSpec = { method: "POST", path: "/ocr", operationId: "RecognizePrintedText" };
const EP_TAG: EndpointSpec = { method: "POST", path: "/tag", operationId: "TagImage" };

const EP_ANALYZE_STREAM: EndpointSpec = {
  method: "POST",
  path: "/analyze?overload=stream",
  operationId: "AnalyzeImageInStream",
};
const EP_AREA_OF_INTEREST_STREAM: EndpointSpec = {
  method: "POST",
  path: "/areaOfInterest?overload=stream",
  operationId: "GetAreaOfInterestInStream",
};
const EP_DESCRIBE_STREAM: EndpointSpec = {
  method: "POST",
  path: "/describe?overload=stream",
  operationId: "DescribeImageInStream",
};
const EP_DETECT_STREAM: EndpointSpec = {
  method: "POST",
  path: "/detect?overload=stream",
  operationId: "DetectObjectsInStream",
};
const EP_THUMBNAIL_STREAM: EndpointSpec = {
  method: "POST",
  path: "/generateThumbnail?overload=stream",
  operationId: "GenerateThumbnailInStream",
};
const EP_DOMAIN_STREAM: EndpointSpec = {
  method: "POST",
  path: "/models/{model}/analyze?overload=stream",
  operationId: "AnalyzeImageByDomainInStream",
};
const EP_OCR_STREAM: EndpointSpec = {
  method: "POST",
  path: "/ocr?overload=stream",
  operationId: "RecognizePrintedTextInStream",
};
const EP_TAG_STREAM: EndpointSpec = {
  method: "POST",
  path: "/tag?overload=stream",
  operationId: "TagImageInStream",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_ANALYZE,
  EP_AREA_OF_INTEREST,
  EP_DESCRIBE,
  EP_DETECT,
  EP_THUMBNAIL,
  EP_MODELS,
  EP_DOMAIN,
  EP_OCR,
  EP_TAG,
  EP_ANALYZE_STREAM,
  EP_AREA_OF_INTEREST_STREAM,
  EP_DESCRIBE_STREAM,
  EP_DETECT_STREAM,
  EP_THUMBNAIL_STREAM,
  EP_DOMAIN_STREAM,
  EP_OCR_STREAM,
  EP_TAG_STREAM,
];

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return `HTTP ${status}`;
}

function analyzeQuery(options: AnalyzeOptions): Record<string, string> {
  const query: Record<string, string> = {};
  if (options.visualFeatures) query.visualFeatures = options.visualFeatures.join(",");
  if (options.details) query.details = options.details.join(",");
  if (options.language) query.language = options.language;
  if (options.descriptionExclude) query.descriptionExclude = options.descriptionExclude.join(",");
  return query;
}

function describeQuery(options: DescribeOptions): Record<string, string> {
  const query: Record<string, string> = {};
  if (options.maxCandidates !== undefined) query.maxCandidates = String(options.maxCandidates);
  if (options.language) query.language = options.language;
  if (options.descriptionExclude) query.descriptionExclude = options.descriptionExclude.join(",");
  return query;
}

function thumbnailQuery(options: ThumbnailOptions): Record<string, string> {
  const query: Record<string, string> = {
    width: String(options.width),
    height: String(options.height),
  };
  if (options.smartCropping !== undefined) query.smartCropping = String(options.smartCropping);
  return query;
}

function ocrQuery(options: OcrOptions): Record<string, string> {
  const query: Record<string, string> = { detectOrientation: String(options.detectOrientation) };
  if (options.language) query.language = options.language;
  return query;
}

function languageQuery(options: TagOptions): Record<string, string> {
  return options.language ? { language: options.language } : {};
}

function parseJson<T>(text: string, status: number): T {
  if (text.length === 0) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(`Malformed JSON response (${status})`, status, text);
  }
}

/** Client for the Computer Vision API v2.1. */
export class ComputerVisionClient {
  readonly baseUrl: string;
  private readonly config: ComputerVisionClientConfig;

  constructor(config: ComputerVisionClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  /** Build the absolute request URL for an endpoint, guarding against SSRF. */
  buildUrl(
    endpoint: EndpointSpec,
    pathParams: Record<string, string> = {},
    query: Record<string, string> = {},
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const [pathPart = "", literalQuery] = endpoint.path.split("?");
    const resolved = pathPart.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (literalQuery) {
      for (const pair of literalQuery.split("&")) {
        const [key, value] = pair.split("=");
        if (key) url.searchParams.append(key, value ?? "");
      }
    }
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.append(key, value);
    }
    return url.toString();
  }

  private async send(
    endpoint: EndpointSpec,
    init: {
      body?: BodyInit;
      contentType?: string;
      pathParams?: Record<string, string>;
      query?: Record<string, string>;
      options?: RequestOptions;
    } = {},
  ): Promise<Response> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 100;
    const timeoutMs = init.options?.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(endpoint, init.pathParams, init.query);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.config.apiKey) headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.config.apiKey));
      if (init.contentType) headers.set("Content-Type", init.contentType);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      init.options?.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: init.body,
          signal: controller.signal,
        });
        if (response.ok) return response;
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * 2 ** attempt;
          await sleep(delay);
          continue;
        }
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          parsed = text;
        }
        throw new ApiError(errorMessage(parsed, response.status), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= maxRetries) throw error;
        await sleep(baseDelayMs * 2 ** attempt);
      } finally {
        clearTimeout(timer);
        init.options?.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  private async requestJson<T>(
    endpoint: EndpointSpec,
    init: {
      body?: ImageUrl;
      pathParams?: Record<string, string>;
      query?: Record<string, string>;
      options?: RequestOptions;
    } = {},
  ): Promise<T> {
    const response = await this.send(endpoint, {
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      contentType: init.body === undefined ? undefined : "application/json",
      options: init.options,
      pathParams: init.pathParams,
      query: init.query,
    });
    return parseJson<T>(await response.text(), response.status);
  }

  private async streamJson<T>(
    endpoint: EndpointSpec,
    image: ImageStream,
    query: Record<string, string>,
    options: RequestOptions,
    pathParams: Record<string, string> = {},
  ): Promise<T> {
    const response = await this.send(endpoint, {
      body: toBodyInit(image),
      contentType: "application/octet-stream",
      options,
      pathParams,
      query,
    });
    return parseJson<T>(await response.text(), response.status);
  }

  private async requestBinary(
    endpoint: EndpointSpec,
    init: {
      body: BodyInit;
      pathParams?: Record<string, string>;
      query?: Record<string, string>;
      options?: RequestOptions;
    },
  ): Promise<BinaryResult> {
    const response = await this.send(endpoint, {
      body: init.body,
      contentType: "application/octet-stream",
      options: init.options,
      pathParams: init.pathParams,
      query: init.query,
    });
    const buffer = await response.arrayBuffer();
    return {
      contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      bytes: new Uint8Array(buffer),
    };
  }

  /** Extract a rich set of visual features from an image URL. */
  analyzeImage(image: ImageUrl, options: AnalyzeOptions = {}): Promise<ImageAnalysis> {
    return this.requestJson<ImageAnalysis>(EP_ANALYZE, {
      body: image,
      options,
      query: analyzeQuery(options),
    });
  }

  /** Return a bounding box around the most important area of an image. */
  getAreaOfInterest(image: ImageUrl, options: RequestOptions = {}): Promise<AreaOfInterestResult> {
    return this.requestJson<AreaOfInterestResult>(EP_AREA_OF_INTEREST, { body: image, options });
  }

  /** Generate a human readable description of an image. */
  describeImage(image: ImageUrl, options: DescribeOptions = {}): Promise<ImageDescription> {
    return this.requestJson<ImageDescription>(EP_DESCRIBE, {
      body: image,
      options,
      query: describeQuery(options),
    });
  }

  /** Perform object detection on an image. */
  detectObjects(image: ImageUrl, options: RequestOptions = {}): Promise<DetectResult> {
    return this.requestJson<DetectResult>(EP_DETECT, { body: image, options });
  }

  /** Generate a thumbnail image with the requested width and height. */
  generateThumbnail(image: ImageUrl, options: ThumbnailOptions): Promise<BinaryResult> {
    return this.requestBinary(EP_THUMBNAIL, {
      body: JSON.stringify(image),
      options,
      query: thumbnailQuery(options),
    });
  }

  /** List the domain-specific models supported by the service. */
  listModels(options: RequestOptions = {}): Promise<ListModelsResult> {
    return this.requestJson<ListModelsResult>(EP_MODELS, { options });
  }

  /** Recognize content within an image using a domain-specific model. */
  analyzeImageByDomain(image: ImageUrl, options: DomainOptions): Promise<DomainModelResults> {
    return this.requestJson<DomainModelResults>(EP_DOMAIN, {
      body: image,
      options,
      pathParams: { model: options.model },
      query: options.language ? { language: options.language } : {},
    });
  }

  /** Detect text in an image and extract it into a character stream. */
  recognizePrintedText(image: ImageUrl, options: OcrOptions): Promise<OcrResult> {
    return this.requestJson<OcrResult>(EP_OCR, {
      body: image,
      options,
      query: ocrQuery(options),
    });
  }

  /** Generate a list of words, or tags, relevant to the supplied image. */
  tagImage(image: ImageUrl, options: TagOptions = {}): Promise<TagResult> {
    return this.requestJson<TagResult>(EP_TAG, {
      body: image,
      options,
      query: languageQuery(options),
    });
  }

  /** Extract visual features from an uploaded image stream. */
  analyzeImageInStream(image: ImageStream, options: AnalyzeOptions = {}): Promise<ImageAnalysis> {
    return this.streamJson<ImageAnalysis>(EP_ANALYZE_STREAM, image, analyzeQuery(options), options);
  }

  /** Return a bounding box around the most important area of an uploaded image stream. */
  getAreaOfInterestInStream(image: ImageStream, options: RequestOptions = {}): Promise<AreaOfInterestResult> {
    return this.streamJson<AreaOfInterestResult>(EP_AREA_OF_INTEREST_STREAM, image, {}, options);
  }

  /** Generate a description of an uploaded image stream. */
  describeImageInStream(image: ImageStream, options: DescribeOptions = {}): Promise<ImageDescription> {
    return this.streamJson<ImageDescription>(EP_DESCRIBE_STREAM, image, describeQuery(options), options);
  }

  /** Perform object detection on an uploaded image stream. */
  detectObjectsInStream(image: ImageStream, options: RequestOptions = {}): Promise<DetectResult> {
    return this.streamJson<DetectResult>(EP_DETECT_STREAM, image, {}, options);
  }

  /** Generate a thumbnail from an uploaded image stream. */
  generateThumbnailInStream(image: ImageStream, options: ThumbnailOptions): Promise<BinaryResult> {
    return this.requestBinary(EP_THUMBNAIL_STREAM, {
      body: toBodyInit(image),
      options,
      query: thumbnailQuery(options),
    });
  }

  /** Recognize domain-specific content in an uploaded image stream. */
  analyzeImageByDomainInStream(image: ImageStream, options: DomainOptions): Promise<DomainModelResults> {
    return this.streamJson<DomainModelResults>(
      EP_DOMAIN_STREAM,
      image,
      options.language ? { language: options.language } : {},
      options,
      { model: options.model },
    );
  }

  /** Recognize printed text in an uploaded image stream. */
  recognizePrintedTextInStream(image: ImageStream, options: OcrOptions): Promise<OcrResult> {
    return this.streamJson<OcrResult>(EP_OCR_STREAM, image, ocrQuery(options), options);
  }

  /** Tag an uploaded image stream. */
  tagImageInStream(image: ImageStream, options: TagOptions = {}): Promise<TagResult> {
    return this.streamJson<TagResult>(EP_TAG_STREAM, image, languageQuery(options), options);
  }
}

/** Create a {@link ComputerVisionClient}. */
export function createClient(config: ComputerVisionClientConfig = {}): ComputerVisionClient {
  return new ComputerVisionClient(config);
}
