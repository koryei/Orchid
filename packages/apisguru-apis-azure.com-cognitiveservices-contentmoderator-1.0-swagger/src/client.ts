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

const ROOT = "/contentmoderator/";
const LISTS = `${ROOT}lists/v1.0`;
const MODERATE = `${ROOT}moderate/v1.0/Process`;
const TEAMS = `${ROOT}review/v1.0/teams`;
const TEAM = `${TEAMS}/{teamName}`;

const IMG_LISTS = `${LISTS}/imagelists`;
const IMG_LIST = `${IMG_LISTS}/{listId}`;
const IMG_REFRESH = `${IMG_LIST}/RefreshIndex`;
const IMAGES = `${IMG_LIST}/images`;
const IMAGE = `${IMAGES}/{ImageId}`;
const TERM_LISTS = `${LISTS}/termlists`;
const TERM_LIST = `${TERM_LISTS}/{listId}`;
const TERM_REFRESH = `${TERM_LIST}/RefreshIndex`;
const TERMS = `${TERM_LIST}/terms`;
const TERM = `${TERMS}/{term}`;
const EVALUATE = `${MODERATE}Image/Evaluate`;
const FIND_FACES = `${MODERATE}Image/FindFaces`;
const MATCH = `${MODERATE}Image/Match`;
const OCR_PATH = `${MODERATE}Image/OCR`;
const DETECT_LANGUAGE = `${MODERATE}Text/DetectLanguage`;
const SCREEN = `${MODERATE}Text/Screen/`;
const JOBS = `${TEAM}/jobs`;
const JOB = `${JOBS}/{JobId}`;
const REVIEWS = `${TEAM}/reviews`;
const REVIEW = `${REVIEWS}/{reviewId}`;
const FRAMES = `${REVIEW}/frames`;
const PUBLISH = `${REVIEW}/publish`;
const TRANSCRIPT = `${REVIEW}/transcript`;
const TRANSCRIPT_RESULT = `${REVIEW}/transcriptmoderationresult`;

const JSON_TYPE = "application/json";
const TEXT_TYPE = "text/plain";

/** Expands one service group into fully qualified endpoint specs. */
const ops = (prefix: string, entries: readonly (readonly [string, string, string])[]): EndpointSpec[] =>
  entries.map(([method, path, suffix]) => ({ method, path, operationId: `${prefix}_${suffix}` }));

/** 100% of the operations defined in `paths` of the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ...ops("ListManagementImageLists", [
    ["GET", IMG_LISTS, "GetAllImageLists"],
    ["POST", IMG_LISTS, "Create"],
    ["DELETE", IMG_LIST, "Delete"],
    ["GET", IMG_LIST, "GetDetails"],
    ["PUT", IMG_LIST, "Update"],
    ["POST", IMG_REFRESH, "RefreshIndex"],
  ]),
  ...ops("ListManagementImage", [
    ["DELETE", IMAGES, "DeleteAllImages"],
    ["GET", IMAGES, "GetAllImageIds"],
    ["POST", IMAGES, "AddImage"],
    ["DELETE", IMAGE, "DeleteImage"],
    ["POST", `${IMAGES}?overload=stream`, "AddImageFileInput"],
    ["POST", `${IMAGES}?overload=url`, "AddImageUrlInput"],
  ]),
  ...ops("ListManagementTermLists", [
    ["GET", TERM_LISTS, "GetAllTermLists"],
    ["POST", TERM_LISTS, "Create"],
    ["DELETE", TERM_LIST, "Delete"],
    ["GET", TERM_LIST, "GetDetails"],
    ["PUT", TERM_LIST, "Update"],
    ["POST", TERM_REFRESH, "RefreshIndex"],
  ]),
  ...ops("ListManagementTerm", [
    ["DELETE", TERMS, "DeleteAllTerms"],
    ["GET", TERMS, "GetAllTerms"],
    ["DELETE", TERM, "DeleteTerm"],
    ["POST", TERM, "AddTerm"],
  ]),
  ...ops("ImageModeration", [
    ["POST", EVALUATE, "Evaluate"],
    ["POST", FIND_FACES, "FindFaces"],
    ["POST", MATCH, "Match"],
    ["POST", OCR_PATH, "OCR"],
    ["POST", `${EVALUATE}?overload=stream`, "EvaluateFileInput"],
    ["POST", `${EVALUATE}?overload=url`, "EvaluateUrlInput"],
    ["POST", `${FIND_FACES}?overload=stream`, "FindFacesFileInput"],
    ["POST", `${FIND_FACES}?overload=url`, "FindFacesUrlInput"],
    ["POST", `${MATCH}?overload=stream`, "MatchFileInput"],
    ["POST", `${MATCH}?overload=url`, "MatchUrlInput"],
    ["POST", `${OCR_PATH}?overload=stream`, "OCRFileInput"],
    ["POST", `${OCR_PATH}?overload=url`, "OCRUrlInput"],
  ]),
  ...ops("TextModeration", [
    ["POST", DETECT_LANGUAGE, "DetectLanguage"],
    ["POST", SCREEN, "ScreenText"],
  ]),
  ...ops("Reviews", [
    ["POST", JOBS, "CreateJob"],
    ["GET", JOB, "GetJobDetails"],
    ["POST", REVIEWS, "CreateReviews"],
    ["GET", REVIEW, "GetReview"],
    ["GET", FRAMES, "GetVideoFrames"],
    ["POST", FRAMES, "AddVideoFrame"],
    ["POST", PUBLISH, "PublishVideoReview"],
    ["PUT", TRANSCRIPT, "AddVideoTranscript"],
    ["PUT", TRANSCRIPT_RESULT, "AddVideoTranscriptModerationResult"],
    ["POST", `${FRAMES}?overload=stream`, "AddVideoFrameStream"],
    ["POST", `${FRAMES}?overload=url`, "AddVideoFrameUrl"],
    ["POST", `${REVIEWS}?overload=video`, "CreateVideoReviews"],
  ]),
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
const RETRYABLE = [429, 502, 503, 504];
const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];
const MAX_JSON_DEPTH = 64;
const MAX_QUERY_VALUE_LENGTH = 8192;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;

function headerValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(
      CRLF.test(value)
        ? "Invalid CRLF sequence in header value"
        : "Invalid control character in header value"
    );
  }
  return value;
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character");
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error("Invalid path separator");
  }
  if (value.includes("..")) {
    throw new Error("Invalid path traversal sequence");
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
  if (/(^|\/)\.\.?(\/|$)/.test(path.split("?")[0] ?? "")) {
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
  if (value instanceof Date || isBinary(value)) {
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("JSON body contains an unexpected prototype");
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.includes(key)) {
      throw new Error(`Forbidden JSON key: ${key}`);
    }
    assertSafeJson(entry, depth + 1);
  }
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

function isBinary(value: unknown): value is ArrayBuffer | ArrayBufferView | Blob {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value) || value instanceof Blob;
}

function toBlob(value: BlobLike): Blob {
  if (value instanceof Blob) {
    return value;
  }
  const type = value.type ?? "application/octet-stream";
  if (value.encoding === "base64" && typeof value.data === "string") {
    return new Blob([Uint8Array.from(atob(value.data), (char) => char.charCodeAt(0))], { type });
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
  private readonly K: string | undefined;
  private readonly H: Readonly<Record<string, string>>;
  private readonly T: number;
  private readonly R: number;
  private readonly B: number;
  private readonly F: FetchLike;
  private readonly P: (() => Promise<string>) | undefined;
  private I: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.K = options.subscriptionKey;
    this.H = options.headers ?? {};
    this.T = options.timeoutMs ?? 15_000;
    this.R = options.maxRetries ?? 2;
    this.B = options.baseDelayMs ?? 50;
    this.F = options.fetch ?? globalThis.fetch;
    this.P = options.tokenProvider;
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
    const url = new URL(path.startsWith("/") ? path.slice(1) : path, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.includes(key)) {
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
    return this.req("GET", IMG_LISTS, options);
  }

  /** `POST /contentmoderator/lists/v1.0/imagelists` — creates an image list. */
  listManagementImageListsCreate(body: ListBody, options: RequestOptions = {}): Promise<ImageList> {
    return this.req("POST", IMG_LISTS, options, {}, body);
  }

  /** `DELETE .../imagelists/{listId}` — deletes the image list. */
  listManagementImageListsDelete(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.req("DELETE", this.il(params), options);
  }

  /** `GET .../imagelists/{listId}` — returns the details of the image list. */
  listManagementImageListsGetDetails(params: ListParams, options: RequestOptions = {}): Promise<ImageList> {
    return this.req("GET", this.il(params), options);
  }

  /** `PUT .../imagelists/{listId}` — updates the image list. */
  listManagementImageListsUpdate(
    params: ListParams,
    body: ListBody,
    options: RequestOptions = {}
  ): Promise<ImageList> {
    return this.req("PUT", this.il(params), options, {}, body);
  }

  /** `POST .../imagelists/{listId}/RefreshIndex` — refreshes the list index. */
  listManagementImageListsRefreshIndex(params: ListParams, options: RequestOptions = {}): Promise<RefreshIndex> {
    return this.req("POST", `${this.il(params)}/RefreshIndex`, options);
  }

  /** `DELETE .../imagelists/{listId}/images` — deletes all images from the list. */
  listManagementImageDeleteAllImages(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.req("DELETE", `${this.il(params)}/images`, options);
  }

  /** `GET .../imagelists/{listId}/images` — gets all image Ids from the list. */
  listManagementImageGetAllImageIds(params: ListParams, options: RequestOptions = {}): Promise<ImageIds> {
    return this.req("GET", `${this.il(params)}/images`, options);
  }

  /** `POST .../imagelists/{listId}/images` — adds an image to the list. */
  listManagementImageAddImage(params: AddImageParams, options: RequestOptions = {}): Promise<Image> {
    return this.req("POST", `${this.il(params)}/images`, options, { tag: params.tag, label: params.label });
  }

  /** `POST .../imagelists/{listId}/images?overload=stream` — adds an image file. */
  listManagementImageAddImageFileInput(
    params: AddImageParams,
    image: BlobLike,
    options: RequestOptions = {}
  ): Promise<Image> {
    const blob = toBlob(image);
    return this.req(
      "POST",
      `${this.il(params)}/images`,
      { ...options, contentType: options.contentType ?? blob.type },
      { overload: "stream", tag: params.tag, label: params.label },
      blob
    );
  }

  /** `POST .../imagelists/{listId}/images?overload=url` — adds an image by url. */
  listManagementImageAddImageUrlInput(
    params: AddImageParams,
    body: ImageUrlBody,
    options: RequestOptions = {}
  ): Promise<Image> {
    return this.req(
      "POST",
      `${this.il(params)}/images`,
      options,
      { overload: "url", tag: params.tag, label: params.label },
      body
    );
  }

  /** `DELETE .../imagelists/{listId}/images/{ImageId}` — deletes an image from the list. */
  listManagementImageDeleteImage(params: ListImageParams, options: RequestOptions = {}): Promise<string> {
    return this.req("DELETE", `${this.il(params)}/images/${segment(params.ImageId)}`, options);
  }

  // ---------------------------------------------------------------- term lists

  /** `GET /contentmoderator/lists/v1.0/termlists` — gets all the Term Lists. */
  listManagementTermListsGetAll(options: RequestOptions = {}): Promise<readonly TermList[]> {
    return this.req("GET", TERM_LISTS, options);
  }

  /** `POST /contentmoderator/lists/v1.0/termlists` — creates a Term List. */
  listManagementTermListsCreate(body: ListBody, options: RequestOptions = {}): Promise<TermList> {
    return this.req("POST", TERM_LISTS, options, {}, body);
  }

  /** `DELETE .../termlists/{listId}` — deletes the term list. */
  listManagementTermListsDelete(params: ListParams, options: RequestOptions = {}): Promise<string> {
    return this.req("DELETE", this.tl(params), options);
  }

  /** `GET .../termlists/{listId}` — returns the details of the term list. */
  listManagementTermListsGetDetails(params: ListParams, options: RequestOptions = {}): Promise<TermList> {
    return this.req("GET", this.tl(params), options);
  }

  /** `PUT .../termlists/{listId}` — updates the term list. */
  listManagementTermListsUpdate(
    params: ListParams,
    body: ListBody,
    options: RequestOptions = {}
  ): Promise<TermList> {
    return this.req("PUT", this.tl(params), options, {}, body);
  }

  /** `POST .../termlists/{listId}/RefreshIndex` — refreshes the term list index. */
  listManagementTermListsRefreshIndex(params: TermParams, options: RequestOptions = {}): Promise<RefreshIndex> {
    return this.req("POST", `${this.tl(params)}/RefreshIndex`, options, { language: params.language });
  }

  /** `DELETE .../termlists/{listId}/terms` — deletes all terms from the list. */
  listManagementTermDeleteAllTerms(
    params: TermParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.req("DELETE", `${this.tl(params)}/terms`, options, { language: params.language });
  }

  /** `GET .../termlists/{listId}/terms` — gets all terms from the list. */
  listManagementTermGetAllTerms(params: TermQueryParams, options: RequestOptions = {}): Promise<unknown> {
    return this.req("GET", `${this.tl(params)}/terms`, options, {
      language: params.language,
      offset: params.offset,
      limit: params.limit,
    });
  }

  /** `DELETE .../termlists/{listId}/terms/{term}` — deletes a term from the list. */
  listManagementTermDeleteTerm(
    params: SingleTermParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.req("DELETE", this.single(params), options, { language: params.language });
  }

  /** `POST .../termlists/{listId}/terms/{term}` — adds a term to the list. */
  listManagementTermAddTerm(params: SingleTermParams, options: RequestOptions = {}): Promise<undefined> {
    return this.req("POST", this.single(params), options, { language: params.language });
  }

  // ---------------------------------------------------------------- image moderation

  /** `POST .../ProcessImage/Evaluate` — returns racy / adult probabilities. */
  imageModerationEvaluate(params: ImageParams = {}, options: RequestOptions = {}): Promise<Evaluate> {
    return this.img<Evaluate>(EVALUATE, params, options);
  }

  /** `POST .../ProcessImage/Evaluate?overload=stream` — evaluate an image file. */
  imageModerationEvaluateFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<Evaluate> {
    return this.img<Evaluate>(EVALUATE, params, options, image);
  }

  /** `POST .../ProcessImage/Evaluate?overload=url` — evaluate an image url. */
  imageModerationEvaluateUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<Evaluate> {
    return this.img<Evaluate>(EVALUATE, params, options, undefined, body);
  }

  /** `POST .../ProcessImage/FindFaces` — returns the list of faces found. */
  imageModerationFindFaces(params: ImageParams = {}, options: RequestOptions = {}): Promise<FoundFaces> {
    return this.img<FoundFaces>(FIND_FACES, params, options);
  }

  /** `POST .../ProcessImage/FindFaces?overload=stream` — find faces in an image file. */
  imageModerationFindFacesFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<FoundFaces> {
    return this.img<FoundFaces>(FIND_FACES, params, options, image);
  }

  /** `POST .../ProcessImage/FindFaces?overload=url` — find faces in an image url. */
  imageModerationFindFacesUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<FoundFaces> {
    return this.img<FoundFaces>(FIND_FACES, params, options, undefined, body);
  }

  /** `POST .../ProcessImage/Match` — fuzzily match an image against a list. */
  imageModerationMatch(params: ImageParams = {}, options: RequestOptions = {}): Promise<MatchResponse> {
    return this.img<MatchResponse>(MATCH, params, options);
  }

  /** `POST .../ProcessImage/Match?overload=stream` — match an image file. */
  imageModerationMatchFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<MatchResponse> {
    return this.img<MatchResponse>(MATCH, params, options, image);
  }

  /** `POST .../ProcessImage/Match?overload=url` — match an image url. */
  imageModerationMatchUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<MatchResponse> {
    return this.img<MatchResponse>(MATCH, params, options, undefined, body);
  }

  /** `POST .../ProcessImage/OCR` — returns any text found in the image. */
  imageModerationOCR(params: ImageParams = {}, options: RequestOptions = {}): Promise<OCR> {
    return this.img<OCR>(OCR_PATH, params, options);
  }

  /** `POST .../ProcessImage/OCR?overload=stream` — OCR an image file. */
  imageModerationOCRFileInput(
    image: BlobLike,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<OCR> {
    return this.img<OCR>(OCR_PATH, params, options, image);
  }

  /** `POST .../ProcessImage/OCR?overload=url` — OCR an image url. */
  imageModerationOCRUrlInput(
    body: ImageUrlBody,
    params: ImageParams = {},
    options: RequestOptions = {}
  ): Promise<OCR> {
    return this.img<OCR>(OCR_PATH, params, options, undefined, body);
  }

  // ---------------------------------------------------------------- text moderation

  /** `POST .../ProcessText/DetectLanguage` — detects the language of the text. */
  textModerationDetectLanguage(body: string, options: RequestOptions = {}): Promise<DetectedLanguage> {
    return this.req("POST", DETECT_LANGUAGE, this.txt(options), {}, body);
  }

  /** `POST .../ProcessText/Screen/` — detects profanity and matches blacklists. */
  textModerationScreenText(params: TextParams, body: string, options: RequestOptions = {}): Promise<Screen> {
    return this.req(
      "POST",
      SCREEN,
      this.txt(options),
      {
        language: params.language,
        autocorrect: params.autocorrect,
        PII: params.PII,
        listId: params.listId,
        classify: params.classify,
      },
      body
    );
  }

  // ---------------------------------------------------------------- reviews

  /** `POST .../teams/{teamName}/jobs` — creates a review job. */
  reviewsCreateJob(params: CreateJobParams, body: JobContent, options: RequestOptions = {}): Promise<JobId> {
    return this.req(
      "POST",
      this.team(params, "jobs"),
      options,
      {
        ContentType: params.ContentType,
        ContentId: params.ContentId,
        WorkflowName: params.WorkflowName,
        CallBackEndpoint: params.CallBackEndpoint,
      },
      body
    );
  }

  /** `GET .../teams/{teamName}/jobs/{JobId}` — gets the job details. */
  reviewsGetJobDetails(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.req("GET", `${this.team(params, "jobs")}/${segment(params.JobId)}`, options);
  }

  /** `POST .../teams/{teamName}/reviews` — creates image / text reviews. */
  reviewsCreateReviews(
    params: ReviewsParams,
    body: readonly ReviewInput[],
    options: RequestOptions = {}
  ): Promise<ReviewList> {
    return this.req("POST", this.team(params, "reviews"), options, { subTeam: params.subTeam }, body);
  }

  /** `POST .../teams/{teamName}/reviews?overload=video` — creates video reviews. */
  reviewsCreateVideoReviews(
    params: ReviewsParams,
    body: readonly VideoReviewInput[],
    options: RequestOptions = {}
  ): Promise<ReviewList> {
    return this.req(
      "POST",
      this.team(params, "reviews"),
      options,
      { overload: "video", subTeam: params.subTeam },
      body
    );
  }

  /** `GET .../teams/{teamName}/reviews/{reviewId}` — returns the review details. */
  reviewsGetReview(params: ReviewParams, options: RequestOptions = {}): Promise<Review> {
    return this.req("GET", this.rv(params), options);
  }

  /** `GET .../reviews/{reviewId}/frames` — lists the frames of a video review. */
  reviewsGetVideoFrames(params: FramesParams, options: RequestOptions = {}): Promise<Frames> {
    return this.req("GET", `${this.rv(params)}/frames`, options, {
      startSeed: params.startSeed,
      noOfRecords: params.noOfRecords,
      filter: params.filter,
    });
  }

  /** `POST .../reviews/{reviewId}/frames` — adds a frame to a video review. */
  reviewsAddVideoFrame(params: VideoFrameParams, options: RequestOptions = {}): Promise<undefined> {
    return this.req("POST", `${this.rv(params)}/frames`, options, { timescale: params.timescale }, options.body);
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
    return this.req(
      "POST",
      `${this.rv(params)}/frames`,
      options,
      { overload: "stream", timescale: params.timescale },
      form
    );
  }

  /** `POST .../reviews/{reviewId}/frames?overload=url` — adds frames by url. */
  reviewsAddVideoFrameUrl(
    params: VideoFrameParams,
    body: readonly VideoFrameInput[],
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.req(
      "POST",
      `${this.rv(params)}/frames`,
      options,
      { overload: "url", timescale: params.timescale },
      body
    );
  }

  /** `POST .../reviews/{reviewId}/publish` — publishes a video review. */
  reviewsPublishVideoReview(params: ReviewParams, options: RequestOptions = {}): Promise<undefined> {
    return this.req("POST", `${this.rv(params)}/publish`, options);
  }

  /** `PUT .../reviews/{reviewId}/transcript` — adds a WebVTT transcript. */
  reviewsAddVideoTranscript(
    params: ReviewParams,
    transcript: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.req("PUT", `${this.rv(params)}/transcript`, this.txt(options), {}, transcript);
  }

  /** `PUT .../reviews/{reviewId}/transcriptmoderationresult` — adds a screened transcript. */
  reviewsAddVideoTranscriptModerationResult(
    params: ReviewParams,
    body: readonly TranscriptModerationEntry[],
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.req("PUT", `${this.rv(params)}/transcriptmoderationresult`, options, {}, body);
  }

  // ---------------------------------------------------------------- path helpers

  private il(params: ListParams): string {
    return `${IMG_LISTS}/${segment(params.listId)}`;
  }

  private tl(params: ListParams): string {
    return `${TERM_LISTS}/${segment(params.listId)}`;
  }

  private single(params: SingleTermParams): string {
    return `${this.tl(params)}/terms/${segment(params.term)}`;
  }

  private team(params: TeamParams, suffix: string): string {
    return `${TEAMS}/${segment(params.teamName)}/${suffix}`;
  }

  private rv(params: ReviewParams): string {
    return `${this.team(params, "reviews")}/${segment(params.reviewId)}`;
  }

  /** Forces the text content type while keeping any explicit override. */
  private txt(options: RequestOptions): RequestOptions {
    return { ...options, contentType: options.contentType ?? TEXT_TYPE };
  }

  /**
   * Image moderation call in its three shapes: binary upload (`file`),
   * url body (`url`) or the raw body of the call options.
   */
  private img<T>(
    path: string,
    params: ImageParams,
    options: RequestOptions,
    file?: BlobLike,
    url?: ImageUrlBody
  ): Promise<T> {
    const query: Record<string, QueryValue> = {
      language: params.language,
      CacheImage: params.CacheImage,
      enhanced: params.enhanced,
      listId: params.listId,
    };
    if (url !== undefined) {
      return this.req("POST", path, options, { ...query, overload: "url" }, url);
    }
    if (file !== undefined) {
      const blob = toBlob(file);
      return this.req(
        "POST",
        path,
        { ...options, contentType: options.contentType ?? blob.type },
        { ...query, overload: "stream" },
        blob
      );
    }
    return this.req("POST", path, options, query, options.body);
  }

  // ---------------------------------------------------------------- transport

  private async req<T>(
    method: string,
    path: string,
    options: RequestOptions,
    query: Record<string, QueryValue> = {},
    body?: RequestPayload
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (this.P && this.I === null) {
      this.I = this.P().finally(() => {
        this.I = null;
      });
    }
    const token = this.I ? await this.I : undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.T);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.H)) {
          headers.set(headerValue(key), headerValue(value));
        }
        headers.set("Accept", JSON_TYPE);
        if (this.K !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", headerValue(this.K));
        }
        if (token !== undefined) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }
        if (options.correlationId !== undefined) {
          headers.set("X-Correlation-Id", headerValue(options.correlationId));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          const contentType = options.contentType;
          if (typeof body === "string") {
            headers.set("Content-Type", contentType ?? TEXT_TYPE);
            init.body = body;
          } else if (body instanceof FormData || body instanceof URLSearchParams) {
            init.body = body;
          } else if (isBinary(body)) {
            headers.set("Content-Type", contentType ?? "application/octet-stream");
            init.body = body as BodyInit;
          } else {
            assertSafeJson(body);
            headers.set("Content-Type", contentType ?? JSON_TYPE);
            init.body = JSON.stringify(body);
          }
        }

        const response = await this.F(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE.includes(response.status) || attempt >= this.R) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        const wait = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(wait > 0 ? Math.min(wait * 1000, 2_000) : this.B * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.R) {
          throw error;
        }
        await sleep(this.B * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Redact known secrets from a message before it is logged or surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
