/**
 * Zero-dependency TypeScript SDK for the Cloud Video Intelligence API
 * (`apisguru-apis-googleapis.com-videointelligence-v1beta2-openapi`).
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
  {
    method: "POST",
    path: "/v1beta2/videos:annotate",
    operationId: "videointelligence.videos.annotate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Feature requested from the annotation pipeline. */
export type Feature =
  | "FEATURE_UNSPECIFIED"
  | "LABEL_DETECTION"
  | "SHOT_CHANGE_DETECTION"
  | "EXPLICIT_CONTENT_DETECTION"
  | "FACE_DETECTION"
  | "SPEECH_TRANSCRIPTION"
  | "TEXT_DETECTION"
  | "OBJECT_TRACKING"
  | "LOGO_RECOGNITION"
  | "PERSON_DETECTION";

/** A video segment expressed as start/end time offsets. */
export interface VideoSegment {
  startTimeOffset?: string;
  endTimeOffset?: string;
}

/** A vertex in the normalized image coordinate system. */
export interface NormalizedVertex {
  x?: number;
  y?: number;
}

/** Normalized bounding polygon for text. */
export interface NormalizedBoundingPoly {
  vertices?: readonly NormalizedVertex[];
}

/** Normalized bounding box. */
export interface NormalizedBoundingBox {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

/** Detected entity from video analysis. */
export interface Entity {
  entityId?: string;
  description?: string;
  languageCode?: string;
}

/** Speech recognition hint list. */
export interface SpeechContext {
  phrases?: readonly string[];
}

/** Config for SPEECH_TRANSCRIPTION. */
export interface SpeechTranscriptionConfig {
  audioTracks?: readonly number[];
  diarizationSpeakerCount?: number;
  enableAutomaticPunctuation?: boolean;
  enableSpeakerDiarization?: boolean;
  enableWordConfidence?: boolean;
  filterProfanity?: boolean;
  languageCode?: string;
  maxAlternatives?: number;
  speechContexts?: readonly SpeechContext[];
}

/** Config for LABEL_DETECTION. */
export interface LabelDetectionConfig {
  frameConfidenceThreshold?: number;
  labelDetectionMode?:
    | "LABEL_DETECTION_MODE_UNSPECIFIED"
    | "SHOT_MODE"
    | "FRAME_MODE"
    | "SHOT_AND_FRAME_MODE";
  model?: string;
  stationaryCamera?: boolean;
  videoConfidenceThreshold?: number;
}

/** Config for EXPLICIT_CONTENT_DETECTION. */
export interface ExplicitContentDetectionConfig {
  model?: string;
}

/** Config for FACE_DETECTION. */
export interface FaceDetectionConfig {
  includeAttributes?: boolean;
  includeBoundingBoxes?: boolean;
  model?: string;
}

/** Config for OBJECT_TRACKING. */
export interface ObjectTrackingConfig {
  model?: string;
}

/** Config for PERSON_DETECTION. */
export interface PersonDetectionConfig {
  includeAttributes?: boolean;
  includeBoundingBoxes?: boolean;
  includePoseLandmarks?: boolean;
}

/** Config for SHOT_CHANGE_DETECTION. */
export interface ShotChangeDetectionConfig {
  model?: string;
}

/** Config for TEXT_DETECTION. */
export interface TextDetectionConfig {
  languageHints?: readonly string[];
  model?: string;
}

/** Video context and/or feature-specific parameters. */
export interface VideoContext {
  explicitContentDetectionConfig?: ExplicitContentDetectionConfig;
  faceDetectionConfig?: FaceDetectionConfig;
  labelDetectionConfig?: LabelDetectionConfig;
  objectTrackingConfig?: ObjectTrackingConfig;
  personDetectionConfig?: PersonDetectionConfig;
  segments?: readonly VideoSegment[];
  shotChangeDetectionConfig?: ShotChangeDetectionConfig;
  speechTranscriptionConfig?: SpeechTranscriptionConfig;
  textDetectionConfig?: TextDetectionConfig;
}

/** Video annotation request body. */
export interface AnnotateVideoRequest {
  features?: readonly Feature[];
  inputContent?: string;
  inputUri?: string;
  locationId?: string;
  outputUri?: string;
  videoContext?: VideoContext;
}

/** A generic detected attribute represented by name in string format. */
export interface DetectedAttribute {
  name?: string;
  confidence?: number;
  value?: string;
}

/** A generic detected landmark represented by name in string format and a 2D location. */
export interface DetectedLandmark {
  name?: string;
  confidence?: number;
  point?: NormalizedVertex;
}

/** The `Status` type defines a logical error model. */
export interface RpcStatus {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** This resource represents a long-running operation. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: RpcStatus;
  response?: Record<string, unknown>;
}

/** Annotation progress for a single video. */
export interface VideoAnnotationProgress {
  inputUri?: string;
  progressPercent?: number;
  startTime?: string;
  updateTime?: string;
  feature?: Feature;
  segment?: VideoSegment;
}

/** Video annotation progress, carried in `Operation.metadata`. */
export interface AnnotateVideoProgress {
  annotationProgress?: readonly VideoAnnotationProgress[];
}

/** Standard Google API query parameters shared by every operation. */
export interface StandardQueryParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://videointelligence.googleapis.com";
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

function toQuery(params: StandardQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Cloud Video Intelligence API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const operation = await client.annotateVideo({ inputUri: "gs://bucket/clip.mp4", features: ["LABEL_DETECTION"] });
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

  /**
   * `POST /v1beta2/videos:annotate` — performs asynchronous video annotation.
   *
   * Progress and results are retrieved through the `google.longrunning.Operations`
   * interface: `Operation.metadata` holds an `AnnotateVideoProgress` and
   * `Operation.response` holds an `AnnotateVideoResponse`.
   */
  async annotateVideo(
    body: AnnotateVideoRequest = {},
    params: StandardQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    const query = toQuery({
      ...params,
      key: params.key ?? this.apiKey,
      accessToken: params.accessToken ?? this.accessToken,
    });
    return this.request<Operation>("POST", "/v1beta2/videos:annotate", query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
