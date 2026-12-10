/**
 * Zero-dependency TypeScript SDK for the Google Cloud Speech-to-Text API v1
 * (`apisguru-apis-googleapis.com-speech-v1-openapi`).
 *
 * Runtime uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/operations", operationId: "speech.operations.list" },
  { method: "GET", path: "/v1/operations/{name}", operationId: "speech.operations.get" },
  { method: "POST", path: "/v1/speech:longrunningrecognize", operationId: "speech.speech.longrunningrecognize" },
  { method: "POST", path: "/v1/speech:recognize", operationId: "speech.speech.recognize" },
  { method: "DELETE", path: "/v1/{name}", operationId: "speech.projects.locations.phraseSets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "speech.projects.locations.phraseSets.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "speech.projects.locations.phraseSets.patch" },
  { method: "GET", path: "/v1/{parent}/customClasses", operationId: "speech.projects.locations.customClasses.list" },
  { method: "POST", path: "/v1/{parent}/customClasses", operationId: "speech.projects.locations.customClasses.create" },
  { method: "GET", path: "/v1/{parent}/phraseSets", operationId: "speech.projects.locations.phraseSets.list" },
  { method: "POST", path: "/v1/{parent}/phraseSets", operationId: "speech.projects.locations.phraseSets.create" },
];

/** HTTP verbs used by the API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the API for free-form payloads. */
export type JsonObject = Record<string, unknown>;

/** Common Google API system parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token (also accepted as a query parameter). */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
}

/** Paging parameters shared by list operations. */
export interface PageParams extends CommonParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `GET /v1/operations`. */
export interface ListOperationsParams extends PageParams {
  filter?: string;
  name?: string;
}

/** Parameters of `PATCH /v1/{name}`. */
export interface PatchPhraseSetParams extends CommonParams {
  updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://speech.googleapis.com`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter when none is supplied per call. */
  apiKey?: string;
  /** OAuth access token sent as a `Bearer` authorization header. */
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

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** The `Status` error model used by Google APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Response of `GET /v1/operations`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** Audio payload: inline base64 content or a Cloud Storage URI. */
export interface RecognitionAudio {
  /** Audio bytes, base64 encoded. */
  content?: string;
  /** `gs://bucket/object` URI of the audio file. */
  uri?: string;
}

/** Word-level recognition details. */
export interface WordInfo {
  startTime?: string;
  endTime?: string;
  word?: string;
  confidence?: number;
  speakerTag?: number;
  speakerLabel?: string;
}

/** One recognition hypothesis. */
export interface SpeechRecognitionAlternative {
  transcript?: string;
  confidence?: number;
  words?: readonly WordInfo[];
}

/** A recognition result for a portion of the audio. */
export interface SpeechRecognitionResult {
  alternatives?: readonly SpeechRecognitionAlternative[];
  channelTag?: number;
  resultEndTime?: string;
  languageCode?: string;
}

/** Contextual phrase hints. */
export interface SpeechContext {
  phrases?: readonly string[];
  boost?: number;
}

/** One transcript normalization replacement. */
export interface Entry {
  search?: string;
  replace?: string;
  caseSensitive?: boolean;
}

/** Transcript normalization configuration. */
export interface TranscriptNormalization {
  entries?: readonly Entry[];
}

/** One item of a custom class. */
export interface ClassItem {
  value?: string;
}

/** A phrase hint with an optional boost. */
export interface Phrase {
  value?: string;
  boost?: number;
}

/** A set of phrase hints. */
export interface PhraseSet {
  name?: string;
  phrases?: readonly Phrase[];
  boost?: number;
  uid?: string;
  state?: string;
  etag?: string;
  annotations?: Record<string, string>;
  reconciling?: boolean;
  kmsKeyName?: string;
  kmsKeyVersionName?: string;
  deleteTime?: string;
  expireTime?: string;
  displayName?: string;
}

/** A reusable class of words or phrases. */
export interface CustomClass {
  name?: string;
  customClassId?: string;
  items?: readonly ClassItem[];
  uid?: string;
  state?: string;
  etag?: string;
  annotations?: Record<string, string>;
  reconciling?: boolean;
  kmsKeyName?: string;
  kmsKeyVersionName?: string;
  deleteTime?: string;
  expireTime?: string;
  displayName?: string;
}

/** Request body of `POST /v1/{parent}/phraseSets`. */
export interface CreatePhraseSetRequest {
  phraseSet?: PhraseSet;
  phraseSetId?: string;
}

/** Request body of `POST /v1/{parent}/customClasses`. */
export interface CreateCustomClassRequest {
  customClass?: CustomClass;
  customClassId?: string;
}

/** Response of `POST /v1/{parent}/phraseSets` and `PATCH /v1/{name}`. */
export interface ListPhraseSetResponse {
  phraseSets?: readonly PhraseSet[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/customClasses`. */
export interface ListCustomClassesResponse {
  customClasses?: readonly CustomClass[];
  nextPageToken?: string;
}

/** Speaker diarization configuration. */
export interface SpeakerDiarizationConfig {
  enableSpeakerDiarization?: boolean;
  minSpeakerCount?: number;
  maxSpeakerCount?: number;
  speakerTag?: number;
}

/** Augmented Backus-Naur form grammar strings. */
export interface ABNFGrammar {
  abnfStrings?: readonly string[];
}

/** Speech adaptation configuration. */
export interface SpeechAdaptation {
  phraseSets?: readonly PhraseSet[];
  phraseSetReferences?: readonly string[];
  customClasses?: readonly CustomClass[];
  abnfGrammar?: ABNFGrammar;
}

/** Metadata describing the recognized audio. */
export interface RecognitionMetadata {
  interactionType?: string;
  industryNaicsCodeOfAudio?: number;
  microphoneDistance?: string;
  originalMediaType?: string;
  recordingDeviceType?: string;
  recordingDeviceName?: string;
  originalMimeType?: string;
  audioTopic?: string;
}

/** Recognizer configuration for a recognition request. */
export interface RecognitionConfig {
  encoding?: string;
  sampleRateHertz?: number;
  audioChannelCount?: number;
  enableSeparateRecognitionPerChannel?: boolean;
  languageCode?: string;
  maxAlternatives?: number;
  profanityFilter?: boolean;
  speechContexts?: readonly SpeechContext[];
  enableWordTimeOffsets?: boolean;
  enableWordConfidence?: boolean;
  enableAutomaticPunctuation?: boolean;
  diarizationConfig?: SpeakerDiarizationConfig;
  metadata?: RecognitionMetadata;
  model?: string;
  useEnhanced?: boolean;
  alternativeLanguageCodes?: readonly string[];
  adaptation?: SpeechAdaptation;
  transcriptNormalization?: TranscriptNormalization;
  enableSpokenPunctuation?: boolean;
  enableSpokenEmojis?: boolean;
}

/** Optional destination for asynchronous recognition output. */
export interface TranscriptOutputConfig {
  gcsUri?: string;
}

/** Information about speech adaptation in responses. */
export interface SpeechAdaptationInfo {
  adaptationTimeout?: boolean;
  timeoutMessage?: string;
}

/** Request body of `POST /v1/speech:recognize`. */
export interface RecognizeRequest {
  config?: RecognitionConfig;
  audio?: RecognitionAudio;
}

/** Response of `POST /v1/speech:recognize`. */
export interface RecognizeResponse {
  results?: readonly SpeechRecognitionResult[];
  totalBilledTime?: string;
  speechAdaptationInfo?: SpeechAdaptationInfo;
  requestId?: string;
  usingLegacyModels?: boolean;
}

/** Request body of `POST /v1/speech:longrunningrecognize`. */
export interface LongRunningRecognizeRequest {
  config?: RecognitionConfig;
  audio?: RecognitionAudio;
  outputConfig?: TranscriptOutputConfig;
}

const DEFAULT_BASE_URL = "https://speech.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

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

function decodeBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Cloud Speech-to-Text API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const response = await client.recognize({ config: { languageCode: "en-US" } });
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

  /** Build a same-origin URL for an OpenAPI path template, substituting path parameters. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value.trim() === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return value
        .split("/")
        .map((segment) => encodeSegment(segment))
        .join("/");
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/operations` — list long-running operations. */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const query: Record<string, QueryValue> = {
      ...this.commonQuery(params),
      filter: params.filter,
      name: params.name,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListOperationsResponse>("GET", "/v1/operations", {}, query, undefined, options);
  }

  /** `GET /v1/operations/{name}` — get the latest state of an operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      "/v1/operations/{name}",
      { name },
      this.commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/speech:longrunningrecognize` — asynchronous speech recognition. */
  async longRunningRecognize(
    body: LongRunningRecognizeRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/speech:longrunningrecognize",
      {},
      this.commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/speech:recognize` — synchronous speech recognition. */
  async recognize(
    body: RecognizeRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<RecognizeResponse> {
    return this.request<RecognizeResponse>(
      "POST",
      "/v1/speech:recognize",
      {},
      this.commonQuery(params),
      body,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a phrase set. */
  async deletePhraseSet(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, this.commonQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` — get a phrase set. */
  async getPhraseSet(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    return this.request<PhraseSet>("GET", "/v1/{name}", { name }, this.commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — update a phrase set. */
  async patchPhraseSet(
    name: string,
    body: PhraseSet,
    params: PatchPhraseSetParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    const query: Record<string, QueryValue> = {
      ...this.commonQuery(params),
      updateMask: params.updateMask,
    };
    return this.request<PhraseSet>("PATCH", "/v1/{name}", { name }, query, body, options);
  }

  /** `GET /v1/{parent}/customClasses` — list custom classes. */
  async listCustomClasses(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListCustomClassesResponse> {
    const query: Record<string, QueryValue> = {
      ...this.commonQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListCustomClassesResponse>(
      "GET",
      "/v1/{parent}/customClasses",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/customClasses` — create a custom class. */
  async createCustomClass(
    parent: string,
    body: CreateCustomClassRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<CustomClass> {
    return this.request<CustomClass>(
      "POST",
      "/v1/{parent}/customClasses",
      { parent },
      this.commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/phraseSets` — list phrase sets. */
  async listPhraseSets(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListPhraseSetResponse> {
    const query: Record<string, QueryValue> = {
      ...this.commonQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListPhraseSetResponse>(
      "GET",
      "/v1/{parent}/phraseSets",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/phraseSets` — create a phrase set. */
  async createPhraseSet(
    parent: string,
    body: CreatePhraseSetRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    return this.request<PhraseSet>(
      "POST",
      "/v1/{parent}/phraseSets",
      { parent },
      this.commonQuery(params),
      body,
      options
    );
  }

  private commonQuery(params: CommonParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.xgafv,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      uploadType: params.uploadType,
      upload_protocol: params.uploadProtocol,
    };
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const external = options.signal;
      const forwardAbort = (): void => controller.abort();
      if (external) {
        if (external.aborted) {
          controller.abort();
        } else {
          external.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = decodeBody(text, response.status);
        } catch (decodeError) {
          if (!RETRYABLE_STATUS.has(response.status)) {
            throw decodeError;
          }
          parsed = text;
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        external?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
