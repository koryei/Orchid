/**
 * Zero-dependency TypeScript SDK for the Cloud Video Intelligence API
 * (`apisguru-apis-googleapis.com-videointelligence-v1p1beta1-openapi`).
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
  { method: "POST", path: "/v1p1beta1/videos:annotate", operationId: "videointelligence.videos.annotate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** V1 error format selector for the `$.xgafv` query parameter. */
export type XgafvVersion = "1" | "2";

/** Data format selector for the `alt` query parameter. */
export type AltFormat = "json" | "media" | "proto";

/** System parameters accepted by every Google API method. */
export interface SystemParams {
  /** V1 error format. */
  xgafv?: XgafvVersion;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: AltFormat;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Whether to return the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string (max 40 characters) used for quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media (for example `raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (for example `media` or `multipart`). */
  uploadType?: string;
}

/** Video annotation feature selectors accepted by `AnnotateVideoRequest.features`. */
export type VideoFeature =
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

/** A time range inside the source video, expressed as `google-duration` strings. */
export interface VideoSegment {
  readonly startTimeOffset?: string;
  readonly endTimeOffset?: string;
}

/** Config for `LABEL_DETECTION`. */
export interface LabelDetectionConfig {
  readonly labelDetectionMode?:
    | "LABEL_DETECTION_MODE_UNSPECIFIED"
    | "SHOT_MODE"
    | "FRAME_MODE"
    | "SHOT_AND_FRAME_MODE";
  readonly stationaryCamera?: boolean;
  readonly model?: string;
  readonly frameConfidenceThreshold?: number;
  readonly videoConfidenceThreshold?: number;
}

/** Config for `SHOT_CHANGE_DETECTION`. */
export interface ShotChangeDetectionConfig {
  readonly model?: string;
}

/** Config for `EXPLICIT_CONTENT_DETECTION`. */
export interface ExplicitContentDetectionConfig {
  readonly model?: string;
}

/** Config for `FACE_DETECTION`. */
export interface FaceDetectionConfig {
  readonly model?: string;
  readonly includeBoundingBoxes?: boolean;
  readonly includeAttributes?: boolean;
}

/** Config for `OBJECT_TRACKING`. */
export interface ObjectTrackingConfig {
  readonly model?: string;
}

/** Config for `PERSON_DETECTION`. */
export interface PersonDetectionConfig {
  readonly includeBoundingBoxes?: boolean;
  readonly includeAttributes?: boolean;
  readonly includePoseLandmarks?: boolean;
}

/** Config for `TEXT_DETECTION`. */
export interface TextDetectionConfig {
  readonly languageHints?: readonly string[];
  readonly model?: string;
}

/** Speech recognition context hints. */
export interface SpeechContext {
  readonly phrases?: readonly string[];
}

/** Config for `SPEECH_TRANSCRIPTION`. */
export interface SpeechTranscriptionConfig {
  readonly languageCode?: string;
  readonly maxAlternatives?: number;
  readonly audioTracks?: readonly number[];
  readonly enableAutomaticPunctuation?: boolean;
  readonly enableWordConfidence?: boolean;
  readonly enableSpeakerDiarization?: boolean;
  readonly diarizationSpeakerCount?: number;
  readonly filterProfanity?: boolean;
  readonly speechContexts?: readonly SpeechContext[];
}

/** Additional video context and/or feature-specific parameters. */
export interface VideoContext {
  readonly segments?: readonly VideoSegment[];
  readonly labelDetectionConfig?: LabelDetectionConfig;
  readonly shotChangeDetectionConfig?: ShotChangeDetectionConfig;
  readonly explicitContentDetectionConfig?: ExplicitContentDetectionConfig;
  readonly faceDetectionConfig?: FaceDetectionConfig;
  readonly objectTrackingConfig?: ObjectTrackingConfig;
  readonly personDetectionConfig?: PersonDetectionConfig;
  readonly speechTranscriptionConfig?: SpeechTranscriptionConfig;
  readonly textDetectionConfig?: TextDetectionConfig;
}

/** Request body for `POST /v1p1beta1/videos:annotate`. */
export interface AnnotateVideoRequest {
  /** Requested video annotation features. */
  readonly features?: readonly VideoFeature[];
  /** Input video location, e.g. `gs://bucket-id/object-id`. */
  readonly inputUri?: string;
  /** Inline video bytes, base64 encoded. Mutually exclusive with `inputUri`. */
  readonly inputContent?: string;
  /** Optional output location for the JSON results. */
  readonly outputUri?: string;
  /** Optional cloud region where annotation should take place. */
  readonly locationId?: string;
  /** Additional video context and/or feature-specific parameters. */
  readonly videoContext?: VideoContext;
}

/** A `google.rpc.Status` error payload. */
export interface RpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A `google.longrunning.Operation` returned by the annotate call. */
export interface LongRunningOperation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: RpcStatus;
  readonly response?: Record<string, unknown>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

function systemQuery(params: SystemParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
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
 * const op = await client.annotateVideo({ inputUri: "gs://bucket/clip.mp4", features: ["LABEL_DETECTION"] });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
   * `POST /v1p1beta1/videos:annotate` — performs asynchronous video annotation.
   * Progress and results are retrieved through the long-running operations interface.
   */
  async annotateVideo(
    request: AnnotateVideoRequest,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<LongRunningOperation> {
    return this.request<LongRunningOperation>(
      "POST",
      "/v1p1beta1/videos:annotate",
      systemQuery(params, this.apiKey),
      request,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = JSON.stringify(body ?? {});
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
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
