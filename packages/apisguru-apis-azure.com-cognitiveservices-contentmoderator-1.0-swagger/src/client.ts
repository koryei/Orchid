/**
 * Zero-dependency TypeScript SDK for the Azure Content Moderator API
 * (`apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_MANAGEMENT_IMAGE_LISTS = "/contentmoderator/lists/v1.0/imagelists";
const LIST_MANAGEMENT_IMAGE_LIST = "/contentmoderator/lists/v1.0/imagelists/{listId}";
const LIST_MANAGEMENT_IMAGE_REFRESH = "/contentmoderator/lists/v1.0/imagelists/{listId}/RefreshIndex";
const LIST_MANAGEMENT_IMAGES = "/contentmoderator/lists/v1.0/imagelists/{listId}/images";
const LIST_MANAGEMENT_IMAGE = "/contentmoderator/lists/v1.0/imagelists/{listId}/images/{ImageId}";
const LIST_MANAGEMENT_TERM_LISTS = "/contentmoderator/lists/v1.0/termlists";
const LIST_MANAGEMENT_TERM_LIST = "/contentmoderator/lists/v1.0/termlists/{listId}";
const LIST_MANAGEMENT_TERM_REFRESH = "/contentmoderator/lists/v1.0/termlists/{listId}/RefreshIndex";
const LIST_MANAGEMENT_TERMS = "/contentmoderator/lists/v1.0/termlists/{listId}/terms";
const LIST_MANAGEMENT_TERM = "/contentmoderator/lists/v1.0/termlists/{listId}/terms/{term}";
const IMAGE_EVALUATE = "/contentmoderator/moderate/v1.0/ProcessImage/Evaluate";
const IMAGE_FIND_FACES = "/contentmoderator/moderate/v1.0/ProcessImage/FindFaces";
const IMAGE_MATCH = "/contentmoderator/moderate/v1.0/ProcessImage/Match";
const IMAGE_OCR = "/contentmoderator/moderate/v1.0/ProcessImage/OCR";
const TEXT_DETECT_LANGUAGE = "/contentmoderator/moderate/v1.0/ProcessText/DetectLanguage";
const TEXT_SCREEN = "/contentmoderator/moderate/v1.0/ProcessText/Screen/";
const REVIEW_JOBS = "/contentmoderator/review/v1.0/teams/{teamName}/jobs";
const REVIEW_JOB = "/contentmoderator/review/v1.0/teams/{teamName}/jobs/{JobId}";
const REVIEWS = "/contentmoderator/review/v1.0/teams/{teamName}/reviews";
const REVIEW = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}";
const REVIEW_FRAMES = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/frames";
const REVIEW_PUBLISH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/publish";
const REVIEW_TRANSCRIPT = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/transcript";
const REVIEW_TRANSCRIPT_RESULT =
  "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/transcriptmoderationresult";

/** 100% of the operations defined in `paths` of the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_MANAGEMENT_IMAGE_LISTS, operationId: "ListManagementImageLists_GetAllImageLists" },
  { method: "POST", path: LIST_MANAGEMENT_IMAGE_LISTS, operationId: "ListManagementImageLists_Create" },
  { method: "DELETE", path: LIST_MANAGEMENT_IMAGE_LIST, operationId: "ListManagementImageLists_Delete" },
  { method: "GET", path: LIST_MANAGEMENT_IMAGE_LIST, operationId: "ListManagementImageLists_GetDetails" },
  { method: "PUT", path: LIST_MANAGEMENT_IMAGE_LIST, operationId: "ListManagementImageLists_Update" },
  { method: "POST", path: LIST_MANAGEMENT_IMAGE_REFRESH, operationId: "ListManagementImageLists_RefreshIndex" },
  { method: "DELETE", path: LIST_MANAGEMENT_IMAGES, operationId: "ListManagementImage_DeleteAllImages" },
  { method: "GET", path: LIST_MANAGEMENT_IMAGES, operationId: "ListManagementImage_GetAllImageIds" },
  { method: "POST", path: LIST_MANAGEMENT_IMAGES, operationId: "ListManagementImage_AddImage" },
  { method: "DELETE", path: LIST_MANAGEMENT_IMAGE, operationId: "ListManagementImage_DeleteImage" },
  { method: "GET", path: LIST_MANAGEMENT_TERM_LISTS, operationId: "ListManagementTermLists_GetAllTermLists" },
  { method: "POST", path: LIST_MANAGEMENT_TERM_LISTS, operationId: "ListManagementTermLists_Create" },
  { method: "DELETE", path: LIST_MANAGEMENT_TERM_LIST, operationId: "ListManagementTermLists_Delete" },
  { method: "GET", path: LIST_MANAGEMENT_TERM_LIST, operationId: "ListManagementTermLists_GetDetails" },
  { method: "PUT", path: LIST_MANAGEMENT_TERM_LIST, operationId: "ListManagementTermLists_Update" },
  { method: "POST", path: LIST_MANAGEMENT_TERM_REFRESH, operationId: "ListManagementTermLists_RefreshIndex" },
  { method: "DELETE", path: LIST_MANAGEMENT_TERMS, operationId: "ListManagementTerm_DeleteAllTerms" },
  { method: "GET", path: LIST_MANAGEMENT_TERMS, operationId: "ListManagementTerm_GetAllTerms" },
  { method: "DELETE", path: LIST_MANAGEMENT_TERM, operationId: "ListManagementTerm_DeleteTerm" },
  { method: "POST", path: LIST_MANAGEMENT_TERM, operationId: "ListManagementTerm_AddTerm" },
  { method: "POST", path: IMAGE_EVALUATE, operationId: "ImageModeration_Evaluate" },
  { method: "POST", path: IMAGE_FIND_FACES, operationId: "ImageModeration_FindFaces" },
  { method: "POST", path: IMAGE_MATCH, operationId: "ImageModeration_Match" },
  { method: "POST", path: IMAGE_OCR, operationId: "ImageModeration_OCR" },
  { method: "POST", path: TEXT_DETECT_LANGUAGE, operationId: "TextModeration_DetectLanguage" },
  { method: "POST", path: TEXT_SCREEN, operationId: "TextModeration_ScreenText" },
  { method: "POST", path: REVIEW_JOBS, operationId: "Reviews_CreateJob" },
  { method: "GET", path: REVIEW_JOB, operationId: "Reviews_GetJobDetails" },
  { method: "POST", path: REVIEWS, operationId: "Reviews_CreateReviews" },
  { method: "GET", path: REVIEW, operationId: "Reviews_GetReview" },
  { method: "GET", path: REVIEW_FRAMES, operationId: "Reviews_GetVideoFrames" },
  { method: "POST", path: REVIEW_FRAMES, operationId: "Reviews_AddVideoFrame" },
  { method: "POST", path: REVIEW_PUBLISH, operationId: "Reviews_PublishVideoReview" },
  { method: "PUT", path: REVIEW_TRANSCRIPT, operationId: "Reviews_AddVideoTranscript" },
  { method: "PUT", path: REVIEW_TRANSCRIPT_RESULT, operationId: "Reviews_AddVideoTranscriptModerationResult" },
  {
    method: "POST",
    path: `${LIST_MANAGEMENT_IMAGES}?overload=stream`,
    operationId: "ListManagementImage_AddImageFileInput",
  },
  {
    method: "POST",
    path: `${LIST_MANAGEMENT_IMAGES}?overload=url`,
    operationId: "ListManagementImage_AddImageUrlInput",
  },
  { method: "POST", path: `${IMAGE_EVALUATE}?overload=stream`, operationId: "ImageModeration_EvaluateFileInput" },
  { method: "POST", path: `${IMAGE_EVALUATE}?overload=url`, operationId: "ImageModeration_EvaluateUrlInput" },
  { method: "POST", path: `${IMAGE_FIND_FACES}?overload=stream`, operationId: "ImageModeration_FindFacesFileInput" },
  { method: "POST", path: `${IMAGE_FIND_FACES}?overload=url`, operationId: "ImageModeration_FindFacesUrlInput" },
  { method: "POST", path: `${IMAGE_MATCH}?overload=stream`, operationId: "ImageModeration_MatchFileInput" },
  { method: "POST", path: `${IMAGE_MATCH}?overload=url`, operationId: "ImageModeration_MatchUrlInput" },
  { method: "POST", path: `${IMAGE_OCR}?overload=stream`, operationId: "ImageModeration_OCRFileInput" },
  { method: "POST", path: `${IMAGE_OCR}?overload=url`, operationId: "ImageModeration_OCRUrlInput" },
  { method: "POST", path: `${REVIEW_FRAMES}?overload=stream`, operationId: "Reviews_AddVideoFrameStream" },
  { method: "POST", path: `${REVIEW_FRAMES}?overload=url`, operationId: "Reviews_AddVideoFrameUrl" },
  { method: "POST", path: `${REVIEWS}?overload=video`, operationId: "Reviews_CreateVideoReviews" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Request payload accepted by the SDK. */
export type RequestPayload =
  | string
  | ArrayBuffer
  | ArrayBufferView
  | Blob
  | FormData
  | URLSearchParams
  | object;

/** Binary source accepted by the file based endpoints. */
export type BlobLike =
  | Blob
  | {
      readonly data: string | ArrayBuffer;
      readonly type?: string;
      readonly encoding?: "base64" | "utf8";
    };

/** Content type of a text moderation request body. */
export type TextContentType = "text/plain" | "text/html" | "text/xml" | "text/markdown";

/** Status properties returned by Content Moderator. */
export interface Status {
  readonly Code?: number;
  readonly Description?: string;
  readonly Exception?: string;
}

/** Error information returned by the API. */
export interface APIError {
  readonly Error?: { readonly Code?: string; readonly Message?: string };
}

/** Image List Properties. */
export interface ImageList {
  readonly Description?: string;
  readonly Id?: number;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Term List Properties. */
export interface TermList {
  readonly Description?: string;
  readonly Id?: number;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Body used when creating or updating an image / term list. */
export interface ListBody {
  readonly Description?: string;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Refresh Index Response. */
export interface RefreshIndex {
  readonly AdvancedInfo?: readonly Record<string, string>[];
  readonly ContentSourceId?: string;
  readonly IsUpdateSuccess?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Image Id properties. */
export interface ImageIds {
  readonly ContentIds?: readonly number[];
  readonly ContentSource?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Image Properties. */
export interface Image {
  readonly AdditionalInfo?: readonly { readonly Key?: string; readonly Value?: string }[];
  readonly ContentId?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** The key value pair object properties. */
export interface KeyValuePair {
  readonly Key?: string;
  readonly Value?: string;
}

/** Coordinates to the found face. */
export interface Face {
  readonly Bottom?: number;
  readonly Left?: number;
  readonly Right?: number;
  readonly Top?: number;
}

/** Evaluate response object. */
export interface Evaluate {
  readonly AdultClassificationScore?: number;
  readonly AdvancedInfo?: readonly KeyValuePair[];
  readonly CacheID?: string;
  readonly IsImageAdultClassified?: boolean;
  readonly IsImageRacyClassified?: boolean;
  readonly RacyClassificationScore?: number;
  readonly Result?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Request object that contains found faces. */
export interface FoundFaces {
  readonly AdvancedInfo?: readonly KeyValuePair[];
  readonly CacheId?: string;
  readonly Count?: number;
  readonly Faces?: readonly Face[];
  readonly Result?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** The match details. */
export interface Match {
  readonly Label?: string;
  readonly MatchId?: number;
  readonly Score?: number;
  readonly Source?: string;
  readonly Tags?: readonly number[];
}

/** The response for a Match request. */
export interface MatchResponse {
  readonly CacheID?: string;
  readonly IsMatch?: boolean;
  readonly Matches?: readonly Match[];
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** OCR candidate text. */
export interface Candidate {
  readonly Confidence?: number;
  readonly Text?: string;
}

/** Contains the text found in image for the language specified. */
export interface OCR {
  readonly CacheId?: string;
  readonly Candidates?: readonly Candidate[];
  readonly Language?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly Status?: Status;
  readonly Text?: string;
  readonly TrackingId?: string;
}

/** Detect language result. */
export interface DetectedLanguage {
  readonly DetectedLanguage?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Detected Terms details. */
export interface DetectedTerms {
  readonly Index?: number;
  readonly ListId?: number;
  readonly OriginalIndex?: number;
  readonly Term?: string;
}

/** Address details. */
export interface Address {
  readonly Index?: number;
  readonly Text?: string;
}

/** Email Address details. */
export interface Email {
  readonly Detected?: string;
  readonly Index?: number;
  readonly SubType?: string;
  readonly Text?: string;
}

/** IP Address details. */
export interface IPA {
  readonly Index?: number;
  readonly SubType?: string;
  readonly Text?: string;
}

/** Phone Property details. */
export interface Phone {
  readonly CountryCode?: string;
  readonly Index?: number;
  readonly Text?: string;
}

/** Detected SSN details. */
export interface SSN {
  readonly Index?: number;
  readonly Text?: string;
}

/** Personal Identifier Information details. */
export interface PII {
  readonly Address?: readonly Address[];
  readonly Email?: readonly Email[];
  readonly IPA?: readonly IPA[];
  readonly Phone?: readonly Phone[];
  readonly SSN?: readonly SSN[];
}

/** The classification details of the text. */
export interface Classification {
  readonly Category1?: { readonly Score?: number };
  readonly Category2?: { readonly Score?: number };
  readonly Category3?: { readonly Score?: number };
  readonly ReviewRecommended?: boolean;
}

/** The response for a Screen text request. */
export interface Screen {
  readonly AutoCorrectedText?: string;
  readonly Classification?: Classification;
  readonly Language?: string;
  readonly Misrepresentation?: readonly string[];
  readonly NormalizedText?: string;
  readonly OriginalText?: string;
  readonly PII?: PII;
  readonly Status?: Status;
  readonly Terms?: readonly DetectedTerms[];
  readonly TrackingId?: string;
}

/** Id of the created job. */
export interface JobId {
  readonly JobId?: string;
}

/** Job Execution Report Values. */
export interface JobExecutionReportDetails {
  readonly Msg?: string;
  readonly Ts?: string;
}

/** The Job object. */
export interface Job {
  readonly CallBackEndpoint?: string;
  readonly Id?: string;
  readonly JobExecutionReport?: readonly JobExecutionReportDetails[];
  readonly ResultMetaData?: readonly KeyValuePair[];
  readonly ReviewId?: string;
  readonly Status?: string;
  readonly TeamName?: string;
  readonly Type?: string;
  readonly WorkflowId?: string;
}

/** The Review object. */
export interface Review {
  readonly CallbackEndpoint?: string;
  readonly Content?: string;
  readonly ContentId?: string;
  readonly CreatedBy?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly ReviewId?: string;
  readonly ReviewerResultTags?: readonly KeyValuePair[];
  readonly Status?: string;
  readonly SubTeam?: string;
  readonly Type?: string;
}

/** The list of review ids. */
export type ReviewList = readonly string[];

/** Tag details. */
export interface Tag {
  readonly Key?: string;
  readonly Value?: string;
}

/** Video frame property details. */
export interface Frame {
  readonly FrameImage?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly ReviewerResultTags?: readonly Tag[];
  readonly Timestamp?: string;
}

/** The response for a Get Frames request. */
export interface Frames {
  readonly ReviewId?: string;
  readonly VideoFrames?: readonly Frame[];
}

/** One entry of the metadata / reviewer tag arrays sent to the review API. */
export interface ReviewTagInput {
  readonly Key: string;
  readonly Value: string;
}

/** One frame of a video review submitted through the JSON overload. */
export interface VideoFrameInput {
  readonly Timestamp: string;
  readonly FrameImage: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly ReviewerResultTags?: readonly ReviewTagInput[];
}

/** One transcript term moderation result. */
export interface TranscriptTermInput {
  readonly Index: number;
  readonly Term: string;
}

/** One transcript moderation entry. */
export interface TranscriptModerationEntry {
  readonly Timestamp: string;
  readonly Terms: readonly TranscriptTermInput[];
}

/** One review submitted to the reviews endpoint. */
export interface ReviewInput {
  readonly Content: string;
  readonly ContentId: string;
  readonly Type: "Image" | "Text";
  readonly CallbackEndpoint?: string;
  readonly Metadata?: readonly ReviewTagInput[];
}

/** One video frame of a video review. */
export interface VideoReviewFrameInput {
  readonly Id: string;
  readonly Timestamp: number;
  readonly FrameImage: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly ReviewerResultTags?: readonly ReviewTagInput[];
}

/** One video review submitted through the video overload. */
export interface VideoReviewInput {
  readonly Content: string;
  readonly ContentId: string;
  readonly Type: "Video";
  readonly Status: "Complete" | "Unpublished" | "Pending";
  readonly CallbackEndpoint?: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly Timescale?: number;
  readonly VideoFrames?: readonly VideoReviewFrameInput[];
}

/** Body of the create-job request. */
export interface JobContent {
  readonly ContentValue: string;
}

/** Image url body accepted by the url overloads. */
export interface ImageUrlBody {
  readonly DataRepresentation?: string;
  readonly Value?: string;
}

/** Options accepted by {@link OrchidClient} constructor. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  subscriptionKey?: string;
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
  /**
   * Async bearer token source. Concurrent callers share a single in-flight
   * refresh so a rotating token is fetched exactly once (no refresh races).
   */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  /** Correlation id for the request. */
  correlationId?: string;
  /** Abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Overrides the `Content-Type` header (needed by text endpoints). */
  contentType?: string;
  /** Raw body overriding the JSON body (binary uploads, transcripts). */
  body?: RequestPayload;
}

/** Path parameter of the image / term list family. */
export interface ListParams {
  listId: string;
}

/** Path parameter of the image family. */
export interface ListImageParams extends ListParams {
  ImageId: string;
}

/** Query parameters accepted when adding an image to a list. */
export interface AddImageParams extends ListParams {
  tag?: number;
  label?: string;
}

/** Parameters of the term endpoints, which all require a language. */
export interface TermParams extends ListParams {
  language: string;
}

/** Parameters of the single term endpoints. */
export interface SingleTermParams extends TermParams {
  term: string;
}

/** Pagination parameters of the term listing endpoint. */
export interface TermQueryParams extends TermParams {
  offset?: number;
  limit?: number;
}

/** Parameters shared by every image moderation endpoint. */
export interface ImageParams {
  CacheImage?: boolean;
  language?: string;
  enhanced?: boolean;
  listId?: string;
}

/** Parameters of the text moderation endpoints. */
export interface TextParams {
  language?: string;
  autocorrect?: boolean;
  PII?: boolean;
  listId?: string;
  classify?: boolean;
}

/** Path parameters of the team scoped review endpoints. */
export interface TeamParams {
  teamName: string;
}

/** Path parameters of the job details endpoint. */
export interface JobParams extends TeamParams {
  JobId: string;
}

/** Path parameters of the review scoped endpoints. */
export interface ReviewParams extends TeamParams {
  reviewId: string;
}

/** Query parameters of the frame listing endpoint. */
export interface FramesParams extends ReviewParams {
  startSeed?: number;
  noOfRecords?: number;
  filter?: string;
}

/** Parameters of the create job endpoint. */
export interface CreateJobParams extends TeamParams {
  ContentType: "Image" | "Text" | "Video";
  ContentId: string;
  WorkflowName: string;
  CallBackEndpoint?: string;
}

/** Parameters of the reviews creation endpoints. */
export interface ReviewsParams extends TeamParams {
  subTeam?: string;
}

/** Parameters of the video frame endpoints. */
export interface VideoFrameParams extends ReviewParams {
  timescale?: number;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 64;
const MAX_QUERY_VALUE_LENGTH = 8192;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  if (value.includes("..")) {
    throw new Error(`Invalid path traversal sequence in path parameter: ${label}`);
  }
  return encodeURIComponent(value).replace(/\./g, "%2E");
}

function assertSafePath(path: string): void {
  if (path.includes("\\")) {
    throw new Error("Invalid endpoint path: backslashes are not allowed");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Invalid endpoint path: control characters are not allowed");
  }
  const pathname = path.split("?")[0] ?? "";
  if (/(^|\/)\.\.?(\/|$)/.test(pathname)) {
    throw new Error("Invalid endpoint path: dot segments are not allowed");
  }
}

function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON body exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value instanceof Date || value instanceof Blob || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("JSON body contains an unexpected prototype");
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden JSON key: ${key}`);
    }
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
  }
}

function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBinary(value: unknown): value is ArrayBuffer | ArrayBufferView | Blob {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value) || value instanceof Blob;
}

function decodeBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function toBlob(value: BlobLike): Blob {
  if (value instanceof Blob) {
    return value;
  }
  const type = value.type ?? "application/octet-stream";
  if (value.encoding === "base64" && typeof value.data === "string") {
    return new Blob([decodeBase64(value.data)], { type });
  }
  return new Blob([value.data], { type });
}

/**
 * Typed client for the Azure Content Moderator API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey });
 * const result = await client.textModerationScreenText({}, "text to screen");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Paths are resolved relative to the configured base so that protocol
   * relative inputs (`//host/path`) cannot retarget the request host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`;
    const relative = path.startsWith("/") ? path.slice(1) : path;
    const url = new URL(relative, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE_LENGTH) {
          throw new Error(`Query parameter too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  // ---------------------------------------------------------------- image lists

  /** `GET /contentmoderator/lists/v1.0/imagelists` — gets all the Image Lists. */
  listManagementImageListsGetAll(options: RequestOptions = {}): Promise<readonly ImageList[]> {
    return this.request("GET", LIST_MANAGEMENT_IMAGE_LISTS, {}, undefined, options);
  }

  /** `POST /contentmoderator/lists/v1.0/imagelists` — creates an image list. */
  listManagementImageListsCreate(body: ListBody, options: RequestOptions = {}): Promise<ImageList> {
    return this.request("POST", LIST_MANAGEMENT_IMAGE_LISTS, {}, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  /** `DELETE .../imagelists/{listId}` — deletes the image list. */
  listManagementImageListsDelete(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", this.imageListPath(params), {}, undefined, options);
  }

  /** `GET .../imagelists/{listId}` — returns the details of the image list. */
  listManagementImageListsGetDetails(params: ListParams, options: RequestOptions = {}): Promise<ImageList> {
    return this.request("GET", this.imageListPath(params), {}, undefined, options);
  }

  /** `PUT .../imagelists/{listId}` — updates the image list. */
  listManagementImageListsUpdate(
    params: ListParams,
    body: ListBody,
    options: RequestOptions = {}
  ): Promise<ImageList> {
    return this.request("PUT", this.imageListPath(params), {}, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  /** `POST .../imagelists/{listId}/RefreshIndex` — refreshes the list index. */
  listManagementImageListsRefreshIndex(params: ListParams, options: RequestOptions = {}): Promise<RefreshIndex> {
    return this.request("POST", `${this.imageListPath(params)}/RefreshIndex`, {}, undefined, options);
  }

  /** `DELETE .../imagelists/{listId}/images` — deletes all images from the list. */
  listManagementImageDeleteAllImages(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", `${this.imageListPath(params)}/images`, {}, undefined, options);
  }

  /** `GET .../imagelists/{listId}/images` — gets all image Ids from the list. */
  listManagementImageGetAllImageIds(params: ListParams, options: RequestOptions = {}): Promise<ImageIds> {
    return this.request("GET", `${this.imageListPath(params)}/images`, {}, undefined, options);
  }

  /** `POST .../imagelists/{listId}/images` — adds an image to the list. */
  listManagementImageAddImage(params: AddImageParams, options: RequestOptions = {}): Promise<Image> {
    return this.request(
      "POST",
      `${this.imageListPath(params)}/images`,
      { tag: params.tag, label: params.label },
      options.body,
      options
    );
  }

  /** `POST .../imagelists/{listId}/images?overload=stream` — adds an image file. */
  listManagementImageAddImageFileInput(
    params: AddImageParams,
    image: BlobLike,
    options: RequestOptions = {}
  ): Promise<Image> {
    const blob = toBlob(image);
    return this.request(
      "POST",
      `${this.imageListPath(params)}/images`,
      { overload: "stream", tag: params.tag, label: params.label },
      blob,
      { ...options, contentType: options.contentType ?? blob.type }
    );
  }

  /** `POST .../imagelists/{listId}/images?overload=url` — adds an image by url. */
  listManagementImageAddImageUrlInput(
    params: AddImageParams,
    body: ImageUrlBody,
    options: RequestOptions = {}
  ): Promise<Image> {
    return this.request(
      "POST",
      `${this.imageListPath(params)}/images`,
      { overload: "url", tag: params.tag, label: params.label },
      body,
      { ...options, contentType: options.contentType ?? "application/json" }
    );
  }

  /** `DELETE .../imagelists/{listId}/images/{ImageId}` — deletes an image from the list. */
  listManagementImageDeleteImage(params: ListImageParams, options: RequestOptions = {}): Promise<string> {
    const path = `${this.imageListPath(params)}/images/${encodeSegment(params.ImageId, "ImageId")}`;
    return this.request("DELETE", path, {}, undefined, options);
  }

  // ---------------------------------------------------------------- term lists

  /** `GET /contentmoderator/lists/v1.0/termlists` — gets all the Term Lists. */
  listManagementTermListsGetAll(options: RequestOptions = {}): Promise<readonly TermList[]> {
    return this.request("GET", LIST_MANAGEMENT_TERM_LISTS, {}, undefined, options);
  }

  /** `POST /contentmoderator/lists/v1.0/termlists` — creates a Term List. */
  listManagementTermListsCreate(body: ListBody, options: RequestOptions = {}): Promise<TermList> {
    return this.request("POST", LIST_MANAGEMENT_TERM_LISTS, {}, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  /** `DELETE .../termlists/{listId}` — deletes the term list. */
  listManagementTermListsDelete(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", this.termListPath(params), {}, undefined, options);
  }

  /** `GET .../termlists/{listId}` — returns the details of the term list. */
  listManagementTermListsGetDetails(params: ListParams, options: RequestOptions = {}): Promise<TermList> {
    return this.request("GET", this.termListPath(params), {}, undefined, options);
  }

  /** `PUT .../termlists/{listId}` — updates the term list. */
  listManagementTermListsUpdate(
    params: ListParams,
    body: ListBody,
    options: RequestOptions = {}
  ): Promise<TermList> {
    return this.request("PUT", this.termListPath(params), {}, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  /** `POST .../termlists/{listId}/RefreshIndex` — refreshes the term list index. */
  listManagementTermListsRefreshIndex(params: TermParams, options: RequestOptions = {}): Promise<RefreshIndex> {
    return this.request(
      "POST",
      `${this.termListPath(params)}/RefreshIndex`,
      { language: params.language },
      undefined,
      options
    );
  }

  /** `DELETE .../termlists/{listId}/terms` — deletes all terms from the list. */
  listManagementTermDeleteAllTerms(
    params: TermParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.request(
      "DELETE",
      `${this.termListPath(params)}/terms`,
      { language: params.language },
      undefined,
      options
    );
  }

  /** `GET .../termlists/{listId}/terms` — gets all terms from the list. */
  listManagementTermGetAllTerms(params: TermQueryParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      `${this.termListPath(params)}/terms`,
      { language: params.language, offset: params.offset, limit: params.limit },
      undefined,
      options
    );
  }

  /** `DELETE .../termlists/{listId}/terms/{term}` — deletes a term from the list. */
  listManagementTermDeleteTerm(
    params: SingleTermParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.request("DELETE", this.termPath(params), { language: params.language }, undefined, options);
  }

  /** `POST .../termlists/{listId}/terms/{term}` — adds a term to the list. */
  listManagementTermAddTerm(params: SingleTermParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", this.termPath(params), { language: params.language }, undefined, options);
  }

  // ---------------------------------------------------------------- image moderation

  /** `POST .../ProcessImage/Evaluate` — returns racy / adult probabilities. */
  imageModerationEvaluate(params: ImageParams = {}, options: RequestOptions = {}): Promise<Evaluate> {
    return this.imageCall(IMAGE_EVALUATE, params, options);
  }

  /** `POST .../ProcessImage/Evaluate?overload=stream` — evaluate an image file. */
  imageModerationEvaluateFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<Evaluate> {
    return this.imageFileCall(IMAGE_EVALUATE, image, params, options);
  }

  /** `POST .../ProcessImage/Evaluate?overload=url` — evaluate an image url. */
  imageModerationEvaluateUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<Evaluate> {
    return this.imageUrlCall(IMAGE_EVALUATE, body, params, options);
  }

  /** `POST .../ProcessImage/FindFaces` — returns the list of faces found. */
  imageModerationFindFaces(params: ImageParams = {}, options: RequestOptions = {}): Promise<FoundFaces> {
    return this.imageCall(IMAGE_FIND_FACES, params, options);
  }

  /** `POST .../ProcessImage/FindFaces?overload=stream` — find faces in an image file. */
  imageModerationFindFacesFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<FoundFaces> {
    return this.imageFileCall(IMAGE_FIND_FACES, image, params, options);
  }

  /** `POST .../ProcessImage/FindFaces?overload=url` — find faces in an image url. */
  imageModerationFindFacesUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<FoundFaces> {
    return this.imageUrlCall(IMAGE_FIND_FACES, body, params, options);
  }

  /** `POST .../ProcessImage/Match` — fuzzily match an image against a list. */
  imageModerationMatch(params: ImageParams = {}, options: RequestOptions = {}): Promise<MatchResponse> {
    return this.imageCall(IMAGE_MATCH, params, options);
  }

  /** `POST .../ProcessImage/Match?overload=stream` — match an image file. */
  imageModerationMatchFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<MatchResponse> {
    return this.imageFileCall(IMAGE_MATCH, image, params, options);
  }

  /** `POST .../ProcessImage/Match?overload=url` — match an image url. */
  imageModerationMatchUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<MatchResponse> {
    return this.imageUrlCall(IMAGE_MATCH, body, params, options);
  }

  /** `POST .../ProcessImage/OCR` — returns any text found in the image. */
  imageModerationOCR(params: ImageParams = {}, options: RequestOptions = {}): Promise<OCR> {
    return this.imageCall(IMAGE_OCR, params, options);
  }

  /** `POST .../ProcessImage/OCR?overload=stream` — OCR an image file. */
  imageModerationOCRFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<OCR> {
    return this.imageFileCall(IMAGE_OCR, image, params, options);
  }

  /** `POST .../ProcessImage/OCR?overload=url` — OCR an image url. */
  imageModerationOCRUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<OCR> {
    return this.imageUrlCall(IMAGE_OCR, body, params, options);
  }

  // ---------------------------------------------------------------- text moderation

  /** `POST .../ProcessText/DetectLanguage` — detects the language of the text. */
  textModerationDetectLanguage(body: string, options: RequestOptions = {}): Promise<DetectedLanguage> {
    return this.request("POST", TEXT_DETECT_LANGUAGE, {}, body, {
      ...options,
      contentType: options.contentType ?? "text/plain",
    });
  }

  /** `POST .../ProcessText/Screen/` — detects profanity and matches blacklists. */
  textModerationScreenText(params: TextParams, body: string, options: RequestOptions = {}): Promise<Screen> {
    return this.request(
      "POST",
      TEXT_SCREEN,
      {
        language: params.language,
        autocorrect: params.autocorrect,
        PII: params.PII,
        listId: params.listId,
        classify: params.classify,
      },
      body,
      { ...options, contentType: options.contentType ?? "text/plain" }
    );
  }

  // ---------------------------------------------------------------- reviews

  /** `POST .../teams/{teamName}/jobs` — creates a review job. */
  reviewsCreateJob(params: CreateJobParams, body: JobContent, options: RequestOptions = {}): Promise<JobId> {
    return this.request(
      "POST",
      this.teamPath(params, "jobs"),
      {
        ContentType: params.ContentType,
        ContentId: params.ContentId,
        WorkflowName: params.WorkflowName,
        CallBackEndpoint: params.CallBackEndpoint,
      },
      body,
      { ...options, contentType: options.contentType ?? "application/json" }
    );
  }

  /** `GET .../teams/{teamName}/jobs/{JobId}` — gets the job details. */
  reviewsGetJobDetails(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.request(
      "GET",
      `${this.teamPath(params, "jobs")}/${encodeSegment(params.JobId, "JobId")}`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../teams/{teamName}/reviews` — creates image / text reviews. */
  reviewsCreateReviews(
    params: ReviewsParams,
    body: readonly ReviewInput[],
    options: RequestOptions = {}
  ): Promise<ReviewList> {
    return this.request(
      "POST",
      this.teamPath(params, "reviews"),
      { subTeam: params.subTeam },
      body,
      { ...options, contentType: options.contentType ?? "application/json" }
    );
  }

  /** `POST .../teams/{teamName}/reviews?overload=video` — creates video reviews. */
  reviewsCreateVideoReviews(
    params: ReviewsParams,
    body: readonly VideoReviewInput[],
    options: RequestOptions = {}
  ): Promise<ReviewList> {
    return this.request(
      "POST",
      this.teamPath(params, "reviews"),
      { overload: "video", subTeam: params.subTeam },
      body,
      { ...options, contentType: options.contentType ?? "application/json" }
    );
  }

  /** `GET .../teams/{teamName}/reviews/{reviewId}` — returns the review details. */
  reviewsGetReview(params: ReviewParams, options: RequestOptions = {}): Promise<Review> {
    return this.request("GET", this.reviewPath(params), {}, undefined, options);
  }

  /** `GET .../reviews/{reviewId}/frames` — lists the frames of a video review. */
  reviewsGetVideoFrames(params: FramesParams, options: RequestOptions = {}): Promise<Frames> {
    return this.request(
      "GET",
      `${this.reviewPath(params)}/frames`,
      { startSeed: params.startSeed, noOfRecords: params.noOfRecords, filter: params.filter },
      undefined,
      options
    );
  }

  /** `POST .../reviews/{reviewId}/frames` — adds a frame to a video review. */
  reviewsAddVideoFrame(params: VideoFrameParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request(
      "POST",
      `${this.reviewPath(params)}/frames`,
      { timescale: params.timescale },
      options.body,
      options
    );
  }

  /** `POST .../reviews/{reviewId}/frames?overload=stream` — uploads frames as a zip. */
  reviewsAddVideoFrameStream(
    params: VideoFrameParams,
    frameImageZip: BlobLike,
    frameMetadata: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const form = new FormData();
    form.set("frameImageZip", toBlob(frameImageZip), "frames.zip");
    form.set("frameMetadata", frameMetadata);
    return this.request(
      "POST",
      `${this.reviewPath(params)}/frames`,
      { overload: "stream", timescale: params.timescale },
      form,
      options
    );
  }

  /** `POST .../reviews/{reviewId}/frames?overload=url` — adds frames by url. */
  reviewsAddVideoFrameUrl(
    params: VideoFrameParams,
    body: readonly VideoFrameInput[],
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${this.reviewPath(params)}/frames`,
      { overload: "url", timescale: params.timescale },
      body,
      { ...options, contentType: options.contentType ?? "application/json" }
    );
  }

  /** `POST .../reviews/{reviewId}/publish` — publishes a video review. */
  reviewsPublishVideoReview(params: ReviewParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", `${this.reviewPath(params)}/publish`, {}, undefined, options);
  }

  /** `PUT .../reviews/{reviewId}/transcript` — adds a WebVTT transcript. */
  reviewsAddVideoTranscript(
    params: ReviewParams,
    transcript: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request("PUT", `${this.reviewPath(params)}/transcript`, {}, transcript, {
      ...options,
      contentType: options.contentType ?? "text/plain",
    });
  }

  /** `PUT .../reviews/{reviewId}/transcriptmoderationresult` — adds a screened transcript. */
  reviewsAddVideoTranscriptModerationResult(
    params: ReviewParams,
    body: readonly TranscriptModerationEntry[],
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request("PUT", `${this.reviewPath(params)}/transcriptmoderationresult`, {}, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  // ---------------------------------------------------------------- path helpers

  private imageListPath(params: ListParams): string {
    return `${LIST_MANAGEMENT_IMAGE_LISTS}/${encodeSegment(params.listId, "listId")}`;
  }

  private termListPath(params: ListParams): string {
    return `${LIST_MANAGEMENT_TERM_LISTS}/${encodeSegment(params.listId, "listId")}`;
  }

  private termPath(params: SingleTermParams): string {
    return `${this.termListPath(params)}/terms/${encodeSegment(params.term, "term")}`;
  }

  private teamPath(params: TeamParams, suffix: string): string {
    return `/contentmoderator/review/v1.0/teams/${encodeSegment(params.teamName, "teamName")}/${suffix}`;
  }

  private reviewPath(params: ReviewParams): string {
    return `${this.teamPath(params, "reviews")}/${encodeSegment(params.reviewId, "reviewId")}`;
  }

  private imageQuery(params: ImageParams): Record<string, QueryValue> {
    return {
      language: params.language,
      CacheImage: params.CacheImage,
      enhanced: params.enhanced,
      listId: params.listId,
    };
  }

  private imageCall<T>(path: string, params: ImageParams, options: RequestOptions): Promise<T> {
    return this.request("POST", path, this.imageQuery(params), options.body, options);
  }

  private imageFileCall<T>(
    path: string,
    image: BlobLike,
    params: ImageParams,
    options: RequestOptions
  ): Promise<T> {
    const blob = toBlob(image);
    return this.request("POST", path, { ...this.imageQuery(params), overload: "stream" }, blob, {
      ...options,
      contentType: options.contentType ?? blob.type,
    });
  }

  private imageUrlCall<T>(
    path: string,
    body: ImageUrlBody,
    params: ImageParams,
    options: RequestOptions
  ): Promise<T> {
    return this.request("POST", path, { ...this.imageQuery(params), overload: "url" }, body, {
      ...options,
      contentType: options.contentType ?? "application/json",
    });
  }

  // ---------------------------------------------------------------- transport

  /**
   * Resolve the bearer token, sharing one in-flight refresh between
   * concurrent callers so a rotating token is never fetched twice.
   */
  private async getToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return undefined;
    }
    if (this.tokenInFlight === null) {
      this.tokenInFlight = this.tokenProvider().finally(() => {
        this.tokenInFlight = null;
      });
    }
    return this.tokenInFlight;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: RequestPayload | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.getToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.subscriptionKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
        }
        if (token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (options.correlationId !== undefined) {
          headers.set("X-Correlation-Id", sanitizeHeaderValue(options.correlationId));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = this.encodeBody(body, headers, options.contentType);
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

  private encodeBody(body: RequestPayload, headers: Headers, contentType?: string): BodyInit {
    if (typeof body === "string") {
      headers.set("Content-Type", contentType ?? "text/plain; charset=utf-8");
      return body;
    }
    if (body instanceof FormData || body instanceof URLSearchParams) {
      return body;
    }
    if (isBinary(body)) {
      headers.set("Content-Type", contentType ?? "application/octet-stream");
      return body as BodyInit;
    }
    assertSafeJson(body);
    headers.set("Content-Type", contentType ?? "application/json");
    return JSON.stringify(body);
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

/** Narrowing helper for transport failures. */
export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Narrowing helper for plain JSON objects returned by the API. */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}

/** Redact known secrets from a message before it is logged or surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  return redact(message, secrets);
}
