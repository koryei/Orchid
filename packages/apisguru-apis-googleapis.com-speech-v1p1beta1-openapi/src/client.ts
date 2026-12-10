/**
 * Zero-dependency TypeScript SDK for the Google Cloud Speech-to-Text API
 * (`apisguru-apis-googleapis.com-speech-v1p1beta1-openapi`).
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
  { method: "GET", path: "/v1p1beta1/operations", operationId: "speech.operations.list" },
  { method: "GET", path: "/v1p1beta1/operations/{name}", operationId: "speech.operations.get" },
  {
    method: "POST",
    path: "/v1p1beta1/speech:longrunningrecognize",
    operationId: "speech.speech.longrunningrecognize",
  },
  { method: "POST", path: "/v1p1beta1/speech:recognize", operationId: "speech.speech.recognize" },
  {
    method: "DELETE",
    path: "/v1p1beta1/{name}",
    operationId: "speech.projects.locations.phraseSets.delete",
  },
  { method: "GET", path: "/v1p1beta1/{name}", operationId: "speech.projects.locations.phraseSets.get" },
  {
    method: "PATCH",
    path: "/v1p1beta1/{name}",
    operationId: "speech.projects.locations.phraseSets.patch",
  },
  {
    method: "GET",
    path: "/v1p1beta1/{parent}/customClasses",
    operationId: "speech.projects.locations.customClasses.list",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/customClasses",
    operationId: "speech.projects.locations.customClasses.create",
  },
  {
    method: "GET",
    path: "/v1p1beta1/{parent}/phraseSets",
    operationId: "speech.projects.locations.phraseSets.list",
  },
  {
    method: "POST",
    path: "/v1p1beta1/{parent}/phraseSets",
    operationId: "speech.projects.locations.phraseSets.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Common Google API query parameters shared by every operation. */
export interface GoogleQueryParams {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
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

/** `google.rpc.Status` error payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: unknown;
}

/** A single phrase hint. */
export interface Phrase {
  value?: string;
  boost?: number;
}

/** A phrase set resource. */
export interface PhraseSet {
  name?: string;
  phrases?: readonly Phrase[];
  boost?: number;
  uid?: string;
  state?: string;
  etag?: string;
  displayName?: string;
  annotations?: Record<string, string>;
  reconciling?: boolean;
  [key: string]: unknown;
}

/** One item of a custom class. */
export interface ClassItem {
  value?: string;
}

/** A custom class resource. */
export interface CustomClass {
  name?: string;
  customClassId?: string;
  items?: readonly ClassItem[];
  uid?: string;
  state?: string;
  etag?: string;
  annotations?: Record<string, string>;
  [key: string]: unknown;
}

/** Response of `phraseSets.list`. */
export interface ListPhraseSetResponse {
  phraseSets?: readonly PhraseSet[];
  nextPageToken?: string;
}

/** Response of `customClasses.list`. */
export interface ListCustomClassesResponse {
  customClasses?: readonly CustomClass[];
  nextPageToken?: string;
}

/** Request body of `phraseSets.create`. */
export interface CreatePhraseSetRequest {
  phraseSet?: PhraseSet;
  phraseSetId?: string;
}

/** Request body of `customClasses.create`. */
export interface CreateCustomClassRequest {
  customClass?: CustomClass;
  customClassId?: string;
}

/** Audio payload for recognition. */
export interface RecognitionAudio {
  content?: string;
  uri?: string;
}

/** Recognizer configuration. */
export interface RecognitionConfig {
  encoding?: string;
  sampleRateHertz?: number;
  languageCode?: string;
  maxAlternatives?: number;
  model?: string;
  audioChannelCount?: number;
  enableAutomaticPunctuation?: boolean;
  enableWordTimeOffsets?: boolean;
  enableWordConfidence?: boolean;
  profanityFilter?: boolean;
  useEnhanced?: boolean;
  [key: string]: unknown;
}

/** Request body of `speech.recognize`. */
export interface RecognizeRequest {
  config?: RecognitionConfig;
  audio?: RecognitionAudio;
}

/** Request body of `speech.longrunningrecognize`. */
export interface LongRunningRecognizeRequest {
  config?: RecognitionConfig;
  audio?: RecognitionAudio;
  outputConfig?: TranscriptOutputConfig;
}

/** Optional destination for recognition results. */
export interface TranscriptOutputConfig {
  gcsUri?: string;
}

/** One recognition alternative. */
export interface SpeechRecognitionAlternative {
  transcript?: string;
  confidence?: number;
  words?: readonly WordInfo[];
}

/** One recognition result. */
export interface SpeechRecognitionResult {
  alternatives?: readonly SpeechRecognitionAlternative[];
  channelTag?: number;
  languageCode?: string;
  resultEndTime?: string;
}

/** Word-level information. */
export interface WordInfo {
  startTime?: string;
  endTime?: string;
  word?: string;
  confidence?: number;
  speakerLabel?: string;
}

/** Response of `speech.recognize`. */
export interface RecognizeResponse {
  requestId?: string;
  results?: readonly SpeechRecognitionResult[];
  totalBilledTime?: string;
  usingLegacyModels?: boolean;
  [key: string]: unknown;
}

/** Parameters of `operations.list`. */
export interface ListOperationsParams extends GoogleQueryParams {
  filter?: string;
  name?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of paginated collection listing. */
export interface ListParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `phraseSets.patch`. */
export interface UpdatePhraseSetParams extends GoogleQueryParams {
  updateMask?: string;
}

const DEFAULT_BASE_URL = "https://speech.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function encodePathValue(value: string): string {
  const segments = value.replace(/^\/+|\/+$/g, "").split("/");
  if (segments.length === 0 || segments.some((segment) => segment.length === 0)) {
    throw new Error("Invalid path parameter: empty resource segment");
  }
  for (const segment of segments) {
    const decoded = decodeURIComponent(segment);
    if (decoded === "." || decoded === "..") {
      throw new Error("Invalid path parameter: traversal segment rejected");
    }
    if (/[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error("Invalid path parameter: control character rejected");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(encodePathValue(value));
  }
  if (out.includes("{")) {
    throw new Error(`Unresolved path parameter for ${template}`);
  }
  return out;
}

function queryEntries(params: Record<string, QueryValue>): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    entries.push([key, Array.isArray(value) ? value.join(",") : String(value)]);
  }
  return entries;
}

/**
 * Typed client for the Google Cloud Speech-to-Text API.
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of queryEntries(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /v1p1beta1/operations` — lists operations matching the filter. */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const { filter, name, pageSize, pageToken, ...common } = params;
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1p1beta1/operations",
      { ...common, filter, name, pageSize, pageToken, key: common.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `GET /v1p1beta1/operations/{name}` — gets the latest state of an operation. */
  async getOperation(
    name: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      fillPath("/v1p1beta1/operations/{name}", { name }),
      { ...params, key: params.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `POST /v1p1beta1/speech:longrunningrecognize` — asynchronous recognition. */
  async longRunningRecognize(
    body: LongRunningRecognizeRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1p1beta1/speech:longrunningrecognize",
      { ...params, key: params.key ?? this.apiKey },
      body,
      options
    );
  }

  /** `POST /v1p1beta1/speech:recognize` — synchronous recognition. */
  async recognize(
    body: RecognizeRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<RecognizeResponse> {
    return this.request<RecognizeResponse>(
      "POST",
      "/v1p1beta1/speech:recognize",
      { ...params, key: params.key ?? this.apiKey },
      body,
      options
    );
  }

  /** `DELETE /v1p1beta1/{name}` — deletes a phrase set. */
  async deletePhraseSet(
    name: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      fillPath("/v1p1beta1/{name}", { name }),
      { ...params, key: params.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `GET /v1p1beta1/{name}` — gets a phrase set. */
  async getPhraseSet(
    name: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    return this.request<PhraseSet>(
      "GET",
      fillPath("/v1p1beta1/{name}", { name }),
      { ...params, key: params.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `PATCH /v1p1beta1/{name}` — updates a phrase set. */
  async updatePhraseSet(
    name: string,
    body: PhraseSet,
    params: UpdatePhraseSetParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    const { updateMask, ...common } = params;
    return this.request<PhraseSet>(
      "PATCH",
      fillPath("/v1p1beta1/{name}", { name }),
      { ...common, updateMask, key: common.key ?? this.apiKey },
      body,
      options
    );
  }

  /** `GET /v1p1beta1/{parent}/customClasses` — lists custom classes. */
  async listCustomClasses(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListCustomClassesResponse> {
    const { pageSize, pageToken, ...common } = params;
    return this.request<ListCustomClassesResponse>(
      "GET",
      fillPath("/v1p1beta1/{parent}/customClasses", { parent }),
      { ...common, pageSize, pageToken, key: common.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `POST /v1p1beta1/{parent}/customClasses` — creates a custom class. */
  async createCustomClass(
    parent: string,
    body: CreateCustomClassRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<CustomClass> {
    return this.request<CustomClass>(
      "POST",
      fillPath("/v1p1beta1/{parent}/customClasses", { parent }),
      { ...params, key: params.key ?? this.apiKey },
      body,
      options
    );
  }

  /** `GET /v1p1beta1/{parent}/phraseSets` — lists phrase sets. */
  async listPhraseSets(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListPhraseSetResponse> {
    const { pageSize, pageToken, ...common } = params;
    return this.request<ListPhraseSetResponse>(
      "GET",
      fillPath("/v1p1beta1/{parent}/phraseSets", { parent }),
      { ...common, pageSize, pageToken, key: common.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `POST /v1p1beta1/{parent}/phraseSets` — creates a phrase set. */
  async createPhraseSet(
    parent: string,
    body: CreatePhraseSetRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PhraseSet> {
    return this.request<PhraseSet>(
      "POST",
      fillPath("/v1p1beta1/{parent}/phraseSets", { parent }),
      { ...params, key: params.key ?? this.apiKey },
      body,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
