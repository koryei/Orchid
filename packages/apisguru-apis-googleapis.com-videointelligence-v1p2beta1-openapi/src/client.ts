/**
 * Zero-dependency TypeScript SDK for the Cloud Video Intelligence API (v1p2beta1).
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined | null;

export type QueryParams = Record<string, unknown>;

export interface JsonObject {
  [key: string]: unknown;
}

export interface RpcStatus {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export interface VideoSegment {
  startTimeOffset?: string;
  endTimeOffset?: string;
}

export interface NormalizedVertex {
  x?: number;
  y?: number;
}

export interface NormalizedBoundingBox {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

export interface NormalizedBoundingPoly {
  vertices?: NormalizedVertex[];
}

export interface Entity {
  entityId?: string;
  description?: string;
  languageCode?: string;
}

export interface DetectedAttribute {
  name?: string;
  confidence?: number;
  value?: string;
}

export interface DetectedLandmark {
  name?: string;
  confidence?: number;
  point?: NormalizedVertex;
}

export interface LabelFrame {
  timeOffset?: string;
  confidence?: number;
}

export interface LabelSegment {
  segment?: VideoSegment;
  confidence?: number;
}

export interface LabelAnnotation {
  entity?: Entity;
  categoryEntities?: Entity[];
  segments?: LabelSegment[];
  frames?: LabelFrame[];
  version?: string;
}

export interface ExplicitContentFrame {
  timeOffset?: string;
  pornographyLikelihood?: string;
}

export interface ExplicitContentAnnotation {
  frames?: ExplicitContentFrame[];
  version?: string;
}

export interface TimestampedObject {
  normalizedBoundingBox?: NormalizedBoundingBox;
  timeOffset?: string;
  attributes?: DetectedAttribute[];
  landmarks?: DetectedLandmark[];
}

export interface Track {
  segment?: VideoSegment;
  timestampedObjects?: TimestampedObject[];
  attributes?: DetectedAttribute[];
  confidence?: number;
}

export interface ObjectTrackingFrame {
  normalizedBoundingBox?: NormalizedBoundingBox;
  timeOffset?: string;
}

export interface ObjectTrackingAnnotation {
  segment?: VideoSegment;
  trackId?: string;
  entity?: Entity;
  confidence?: number;
  frames?: ObjectTrackingFrame[];
  version?: string;
}

export interface FaceDetectionAnnotation {
  tracks?: Track[];
  thumbnail?: string;
  version?: string;
}

export interface PersonDetectionAnnotation {
  tracks?: Track[];
  version?: string;
}

export interface LogoRecognitionAnnotation {
  entity?: Entity;
  tracks?: Track[];
  segments?: VideoSegment[];
}

export interface WordInfo {
  startTime?: string;
  endTime?: string;
  word?: string;
  confidence?: number;
  speakerTag?: number;
}

export interface SpeechRecognitionAlternative {
  transcript?: string;
  confidence?: number;
  words?: WordInfo[];
}

export interface SpeechTranscription {
  alternatives?: SpeechRecognitionAlternative[];
  languageCode?: string;
}

export interface TextFrame {
  rotatedBoundingBox?: NormalizedBoundingPoly;
  timeOffset?: string;
}

export interface TextSegment {
  segment?: VideoSegment;
  confidence?: number;
  frames?: TextFrame[];
}

export interface TextAnnotation {
  segments?: TextSegment[];
  text?: string;
  version?: string;
}

export interface VideoAnnotationResults {
  inputUri?: string;
  segment?: VideoSegment;
  error?: RpcStatus;
  shotAnnotations?: VideoSegment[];
  segmentLabelAnnotations?: LabelAnnotation[];
  segmentPresenceLabelAnnotations?: LabelAnnotation[];
  shotLabelAnnotations?: LabelAnnotation[];
  shotPresenceLabelAnnotations?: LabelAnnotation[];
  frameLabelAnnotations?: LabelAnnotation[];
  faceDetectionAnnotations?: FaceDetectionAnnotation[];
  personDetectionAnnotations?: PersonDetectionAnnotation[];
  logoRecognitionAnnotations?: LogoRecognitionAnnotation[];
  objectAnnotations?: ObjectTrackingAnnotation[];
  explicitAnnotation?: ExplicitContentAnnotation;
  speechTranscriptions?: SpeechTranscription[];
  textAnnotations?: TextAnnotation[];
}

export interface VideoAnnotationProgress {
  inputUri?: string;
  progressPercent?: number;
  startTime?: string;
  updateTime?: string;
  feature?: string;
  segment?: VideoSegment;
}

export interface AnnotateVideoProgress {
  annotationProgress?: VideoAnnotationProgress[];
}

export interface AnnotateVideoResponse {
  annotationResults?: VideoAnnotationResults[];
}

export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: RpcStatus;
  response?: JsonObject;
}

export interface LabelDetectionConfig {
  labelDetectionMode?: string;
  stationaryCamera?: boolean;
  model?: string;
  videoConfidenceThreshold?: number;
  frameConfidenceThreshold?: number;
}

export interface ShotChangeDetectionConfig {
  model?: string;
}

export interface ExplicitContentDetectionConfig {
  model?: string;
}

export interface FaceDetectionConfig {
  model?: string;
  includeBoundingBoxes?: boolean;
  includeAttributes?: boolean;
}

export interface PersonDetectionConfig {
  includeBoundingBoxes?: boolean;
  includeAttributes?: boolean;
  includePoseLandmarks?: boolean;
}

export interface ObjectTrackingConfig {
  model?: string;
}

export interface TextDetectionConfig {
  languageHints?: string[];
  model?: string;
}

export interface SpeechContext {
  phrases?: string[];
}

export interface SpeechTranscriptionConfig {
  languageCode?: string;
  maxAlternatives?: number;
  filterProfanity?: boolean;
  speechContexts?: SpeechContext[];
  enableAutomaticPunctuation?: boolean;
  audioTracks?: number[];
  enableSpeakerDiarization?: boolean;
  diarizationSpeakerCount?: number;
  enableWordConfidence?: boolean;
}

export interface VideoContext {
  segments?: VideoSegment[];
  labelDetectionConfig?: LabelDetectionConfig;
  shotChangeDetectionConfig?: ShotChangeDetectionConfig;
  explicitContentDetectionConfig?: ExplicitContentDetectionConfig;
  faceDetectionConfig?: FaceDetectionConfig;
  speechTranscriptionConfig?: SpeechTranscriptionConfig;
  textDetectionConfig?: TextDetectionConfig;
  objectTrackingConfig?: ObjectTrackingConfig;
  personDetectionConfig?: PersonDetectionConfig;
}

export interface AnnotateVideoRequest {
  inputUri?: string;
  inputContent?: string;
  features?: string[];
  videoContext?: VideoContext;
  outputUri?: string;
  locationId?: string;
}

export const VIDEO_FEATURES = [
  "FEATURE_UNSPECIFIED",
  "LABEL_DETECTION",
  "SHOT_CHANGE_DETECTION",
  "EXPLICIT_CONTENT_DETECTION",
  "FACE_DETECTION",
  "SPEECH_TRANSCRIPTION",
  "TEXT_DETECTION",
  "OBJECT_TRACKING",
  "LOGO_RECOGNITION",
  "PERSON_DETECTION",
] as const;

export type VideoFeature = (typeof VIDEO_FEATURES)[number];

export interface AnnotateQueryParams {
  alt?: "json" | "media" | "proto";
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
  callback?: string;
  xgafv?: "1" | "2";
  accessToken?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const DEFAULT_BASE_URL = "https://videointelligence.googleapis.com";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: "/v1p2beta1/videos:annotate",
    operationId: "videointelligence.videos.annotate",
  },
];

interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toQuery(params: AnnotateQueryParams): QueryParams {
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

function validateAnnotateRequest(payload: AnnotateVideoRequest): void {
  if (payload.inputUri === undefined && payload.inputContent === undefined) {
    throw new Error("Either inputUri or inputContent is required");
  }
  if (payload.inputUri !== undefined && payload.inputContent !== undefined) {
    throw new Error("inputUri and inputContent are mutually exclusive");
  }
  if (payload.features !== undefined) {
    for (const feature of payload.features) {
      if (!(VIDEO_FEATURES as readonly string[]).includes(feature)) {
        throw new Error(`Unknown video feature: ${feature}`);
      }
    }
  }
}

export class VideoIntelligenceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private token: string | undefined;
  private apiKey: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Stores a bearer token used for subsequent requests. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Stores an API key used for subsequent requests. */
  setApiKey(apiKey: string | undefined): void {
    this.apiKey = apiKey;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const query: QueryParams = { ...(options.query ?? {}) };
    if (this.apiKey && query.key === undefined) query.key = this.apiKey;
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (this.token) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: BodyInit | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** POST /v1p2beta1/videos:annotate — starts an asynchronous annotation operation. */
  annotateVideo(
    payload: AnnotateVideoRequest,
    query: AnnotateQueryParams = {}
  ): Promise<Operation> {
    validateAnnotateRequest(payload);
    return this.request<Operation>("POST", "/v1p2beta1/videos:annotate", {
      query: toQuery(query),
      body: payload,
    });
  }

  /** Polls an operation by name until it is done, using a caller supplied operation getter. */
  async awaitOperation<T = AnnotateVideoResponse>(
    getOperation: (name: string) => Promise<Operation>,
    name: string,
    options: { maxAttempts?: number; pollIntervalMs?: number } = {}
  ): Promise<Operation & { response?: T }> {
    const maxAttempts = options.maxAttempts ?? 10;
    const pollIntervalMs = options.pollIntervalMs ?? 0;
    let latest: Operation = { name };
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      latest = await getOperation(name);
      if (latest.done) {
        return latest as Operation & { response?: T };
      }
      if (pollIntervalMs > 0) await delay(pollIntervalMs);
    }
    return latest as Operation & { response?: T };
  }
}

export function createClient(options: ClientOptions = {}): VideoIntelligenceClient {
  return new VideoIntelligenceClient(options);
}
