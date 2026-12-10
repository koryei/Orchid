/**
 * Zero-dependency TypeScript SDK for the Google Cloud Video Intelligence API
 * (v1p3beta1). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Feature selector accepted by `AnnotateVideoRequest.features`. */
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
  | "CELEBRITY_RECOGNITION"
  | "PERSON_DETECTION";

export interface NormalizedVertex {
  x?: number;
  y?: number;
}

export interface NormalizedBoundingBox {
  bottom?: number;
  left?: number;
  right?: number;
  top?: number;
}

export interface NormalizedBoundingPoly {
  vertices?: NormalizedVertex[];
}

export interface VideoSegment {
  startTimeOffset?: string;
  endTimeOffset?: string;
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
  text?: string;
  segments?: TextSegment[];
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

export interface FaceDetectionAnnotation {
  tracks?: Track[];
  thumbnail?: string;
  version?: string;
}

export interface PersonDetectionAnnotation {
  tracks?: Track[];
  version?: string;
}

export interface ObjectTrackingFrame {
  normalizedBoundingBox?: NormalizedBoundingBox;
  timeOffset?: string;
}

export interface ObjectTrackingAnnotation {
  entity?: Entity;
  segment?: VideoSegment;
  frames?: ObjectTrackingFrame[];
  confidence?: number;
  trackId?: string;
  version?: string;
}

export interface Celebrity {
  name?: string;
  displayName?: string;
  description?: string;
}

export interface RecognizedCelebrity {
  celebrity?: Celebrity;
  confidence?: number;
}

export interface CelebrityTrack {
  celebrities?: RecognizedCelebrity[];
  faceTrack?: Track;
}

export interface CelebrityRecognitionAnnotation {
  celebrityTracks?: CelebrityTrack[];
  version?: string;
}

export interface LogoRecognitionAnnotation {
  entity?: Entity;
  tracks?: Track[];
  segments?: VideoSegment[];
}

export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

export interface VideoAnnotationResults {
  inputUri?: string;
  segment?: VideoSegment;
  error?: Status;
  shotAnnotations?: VideoSegment[];
  shotLabelAnnotations?: LabelAnnotation[];
  segmentLabelAnnotations?: LabelAnnotation[];
  frameLabelAnnotations?: LabelAnnotation[];
  segmentPresenceLabelAnnotations?: LabelAnnotation[];
  shotPresenceLabelAnnotations?: LabelAnnotation[];
  faceDetectionAnnotations?: FaceDetectionAnnotation[];
  explicitAnnotation?: ExplicitContentAnnotation;
  speechTranscriptions?: SpeechTranscription[];
  textAnnotations?: TextAnnotation[];
  objectAnnotations?: ObjectTrackingAnnotation[];
  logoRecognitionAnnotations?: LogoRecognitionAnnotation[];
  personDetectionAnnotations?: PersonDetectionAnnotation[];
  celebrityRecognitionAnnotations?: CelebrityRecognitionAnnotation;
}

export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Feature-specific configuration block accepted inside a video context. */
export interface LabelDetectionConfig {
  labelDetectionMode?: "LABEL_DETECTION_MODE_UNSPECIFIED" | "SHOT_MODE" | "FRAME_MODE" | "SHOT_AND_FRAME_MODE";
  stationaryCamera?: boolean;
  model?: string;
  frameConfidenceThreshold?: number;
  videoConfidenceThreshold?: number;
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

export interface SpeechContext {
  phrases?: string[];
}

export interface SpeechTranscriptionConfig {
  languageCode?: string;
  maxAlternatives?: number;
  enableAutomaticPunctuation?: boolean;
  enableWordConfidence?: boolean;
  enableSpeakerDiarization?: boolean;
  diarizationSpeakerCount?: number;
  audioTracks?: number[];
  filterProfanity?: boolean;
  speechContexts?: SpeechContext[];
}

export interface TextDetectionConfig {
  languageHints?: string[];
  model?: string;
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
  features?: VideoFeature[];
  videoContext?: VideoContext;
  outputUri?: string;
  locationId?: string;
}

/** Query parameters shared by every method of this API. */
export interface CommonQueryParams {
  access_token?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  fields?: string;
  callback?: string;
  alt?: "json" | "media" | "proto";
  xgafv?: "1" | "2";
  uploadType?: string;
  uploadProtocol?: string;
}

export interface AnnotateVideoParams extends CommonQueryParams {
  body: AnnotateVideoRequest;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1p3beta1/videos:annotate", operationId: "videointelligence.videos.annotate" },
];

const DEFAULT_BASE_URL = "https://videointelligence.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function queryFrom(params: CommonQueryParams): Record<string, string | undefined> {
  return {
    "access_token": params.access_token,
    "key": params.key,
    "oauth_token": params.oauth_token,
    "prettyPrint": params.prettyPrint === undefined ? undefined : String(params.prettyPrint),
    "quotaUser": params.quotaUser,
    "fields": params.fields,
    "callback": params.callback,
    "alt": params.alt,
    "$.xgafv": params.xgafv,
    "uploadType": params.uploadType,
    "upload_protocol": params.uploadProtocol,
  };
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

export class VideoIntelligenceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  /**
   * Performs asynchronous video annotation (POST /v1p3beta1/videos:annotate).
   * Returns a long-running `Operation`; poll it through the
   * `google.longrunning.Operations` interface for progress and results.
   */
  async annotateVideo(params: AnnotateVideoParams): Promise<Operation> {
    if (!params.body) {
      throw new Error("body is required");
    }
    return this.request<Operation>("POST", "/v1p3beta1/videos:annotate", queryFrom(params), params.body);
  }
}

export function createClient(options: ClientOptions = {}): VideoIntelligenceClient {
  return new VideoIntelligenceClient(options);
}
