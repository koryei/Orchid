/**
 * Zero-dependency TypeScript SDK for the Transcoder API
 * (`apisguru-apis-googleapis.com-transcoder-v1beta1-openapi`).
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
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "transcoder.projects.locations.jobTemplates.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "transcoder.projects.locations.jobTemplates.get",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/jobTemplates",
    operationId: "transcoder.projects.locations.jobTemplates.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/jobTemplates",
    operationId: "transcoder.projects.locations.jobTemplates.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/jobs",
    operationId: "transcoder.projects.locations.jobs.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/jobs",
    operationId: "transcoder.projects.locations.jobs.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message, the JSON representation is `{}`. */
export type Empty = Record<string, never>;

/** Processing state of a transcoding job. */
export type JobState =
  | "PROCESSING_STATE_UNSPECIFIED"
  | "PENDING"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED";

/** Manifest container type. */
export type ManifestType = "MANIFEST_TYPE_UNSPECIFIED" | "HLS" | "DASH";

/** 2D normalized coordinates. */
export interface NormalizedCoordinate {
  x?: number;
  y?: number;
}

/** Additional information about the reasons for a failure. */
export interface FailureDetail {
  description?: string;
}

/** The origin URI of generated manifests. */
export interface OriginUri {
  dash?: string;
  hls?: string;
}

/** Estimated fractional progress for each step. */
export interface Progress {
  analyzed?: number;
  encoded?: number;
  notified?: number;
  uploaded?: number;
}

/** Ad break configuration. */
export interface AdBreak {
  startTimeOffset?: string;
}

/** Edit atom of the output timeline. */
export interface EditAtom {
  key?: string;
  inputs?: string[];
  startTimeOffset?: string;
  endTimeOffset?: string;
}

/** Preprocessing configuration for one input. */
export interface PreprocessingConfig {
  audio?: { highBoost?: boolean; lowBoost?: boolean; lufs?: number };
  color?: { brightness?: number; contrast?: number; saturation?: number };
  crop?: { topPixels?: number; bottomPixels?: number; leftPixels?: number; rightPixels?: number };
  deblock?: { enabled?: boolean; strength?: number };
  denoise?: { strength?: number; tune?: string };
  pad?: { topPixels?: number; bottomPixels?: number; leftPixels?: number; rightPixels?: number };
}

/** Input asset stored in Cloud Storage. */
export interface Input {
  key?: string;
  uri?: string;
  preprocessingConfig?: PreprocessingConfig;
}

/** Audio stream encoding settings. */
export interface AudioStream {
  codec?: string;
  bitrateBps?: number;
  channelCount?: number;
  channelLayout?: string[];
  sampleRateHertz?: number;
}

/** Video stream encoding settings. */
export interface VideoStream {
  codec?: string;
  bitrateBps?: number;
  frameRate?: number;
  widthPixels?: number;
  heightPixels?: number;
  pixelFormat?: string;
  preset?: string;
  profile?: string;
  tune?: string;
  rateControlMode?: string;
  crfLevel?: number;
  gopDuration?: string;
  gopFrameCount?: number;
  entropyCoder?: string;
  bFrameCount?: number;
  bPyramid?: boolean;
  aqStrength?: number;
  allowOpenGop?: boolean;
  enableTwoPass?: boolean;
  vbvSizeBits?: number;
  vbvFullnessBits?: number;
}

/** Text stream encoding settings. */
export interface TextStream {
  codec?: string;
  languageCode?: string;
}

/** Encoding of one input elementary stream. */
export interface ElementaryStream {
  key?: string;
  videoStream?: VideoStream;
  audioStream?: AudioStream;
  textStream?: TextStream;
}

/** Segment settings for `ts`, `fmp4` and `vtt`. */
export interface SegmentSettings {
  segmentDuration?: string;
  individualSegments?: boolean;
}

/** Encryption settings for a multiplexed stream. */
export interface Encryption {
  key?: string;
  iv?: string;
  aes128?: { keyUri?: string };
  sampleAes?: { keyUri?: string };
  mpegCenc?: { keyId?: string; scheme?: string };
}

/** Multiplexing settings for an output stream. */
export interface MuxStream {
  key?: string;
  fileName?: string;
  container?: string;
  elementaryStreams?: string[];
  segmentSettings?: SegmentSettings;
  encryption?: Encryption;
}

/** Output manifest configuration. */
export interface Manifest {
  fileName?: string;
  type?: ManifestType;
  muxStreams?: string[];
}

/** Output location in a Cloud Storage bucket. */
export interface Output {
  uri?: string;
}

/** Pub/Sub destination for job notifications. */
export interface PubsubDestination {
  topic?: string;
}

/** Overlay image configuration. */
export interface Overlay {
  image?: { uri?: string; resolution?: NormalizedCoordinate; alpha?: number };
  animations?: {
    animationStatic?: { xy?: NormalizedCoordinate; startTimeOffset?: string };
    animationFade?: {
      xy?: NormalizedCoordinate;
      startTimeOffset?: string;
      endTimeOffset?: string;
      fadeType?: string;
    };
    animationEnd?: { startTimeOffset?: string };
  }[];
}

/** Sprite sheet configuration. */
export interface SpriteSheet {
  filePrefix?: string;
  spriteWidthPixels?: number;
  spriteHeightPixels?: number;
  interval?: string;
  startTimeOffset?: string;
  endTimeOffset?: string;
  totalCount?: number;
  columnCount?: number;
  rowCount?: number;
  quality?: number;
  format?: string;
}

/** Full job configuration. */
export interface JobConfig {
  inputs?: Input[];
  editList?: EditAtom[];
  elementaryStreams?: ElementaryStream[];
  muxStreams?: MuxStream[];
  manifests?: Manifest[];
  output?: Output;
  adBreaks?: AdBreak[];
  overlays?: Overlay[];
  spriteSheets?: SpriteSheet[];
  pubsubDestination?: PubsubDestination;
}

/** Transcoding job resource. */
export interface Job {
  name?: string;
  inputUri?: string;
  outputUri?: string;
  templateId?: string;
  config?: JobConfig;
  state?: JobState;
  createTime?: string;
  startTime?: string;
  endTime?: string;
  ttlAfterCompletionDays?: number;
  priority?: number;
  failureReason?: string;
  failureDetails?: FailureDetail[];
  originUri?: OriginUri;
  progress?: Progress;
}

/** Transcoding job template resource. */
export interface JobTemplate {
  name?: string;
  config?: JobConfig;
}

/** Response message for `ListJobTemplates`. */
export interface ListJobTemplatesResponse {
  jobTemplates?: JobTemplate[];
  nextPageToken?: string;
}

/** Response message for `ListJobs`. */
export interface ListJobsResponse {
  jobs?: Job[];
  nextPageToken?: string;
}

/** Google API system query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media`, `proto`). */
  alt?: string;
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
  /** Quota-purpose opaque string, at most 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Per-call options accepted by every SDK method. */
export interface CallOptions extends GoogleQueryParams {
  signal?: AbortSignal;
}

/** Options for list operations. */
export interface ListOptions extends CallOptions {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** The `next_page_token` value from a previous List request. */
  pageToken?: string;
}

/** Options for {@link OrchidClient.createJobTemplate}. */
export interface CreateJobTemplateOptions extends CallOptions {
  /** Required. The ID to use for the job template. */
  jobTemplateId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://transcoder.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /{([a-zA-Z0-9_]+)}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Expand `{param}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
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

function toQuery(params: GoogleQueryParams): Record<string, QueryValue> {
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
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
  };
}

/**
 * Typed client for the Transcoder API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const jobs = await client.listJobs("projects/p/locations/us-central1");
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` — deletes a job template. */
  async deleteJobTemplate(name: string, options: CallOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { name }, toQuery(options), undefined, options);
  }

  /** `GET /v1beta1/{name}` — returns the job template data. */
  async getJobTemplate(name: string, options: CallOptions = {}): Promise<JobTemplate> {
    return this.request<JobTemplate>(
      "GET",
      "/v1beta1/{name}",
      { name },
      toQuery(options),
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/jobTemplates` — lists job templates in a region. */
  async listJobTemplates(
    parent: string,
    options: ListOptions = {}
  ): Promise<ListJobTemplatesResponse> {
    return this.request<ListJobTemplatesResponse>(
      "GET",
      "/v1beta1/{parent}/jobTemplates",
      { parent },
      { ...toQuery(options), pageSize: options.pageSize, pageToken: options.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/jobTemplates` — creates a job template. */
  async createJobTemplate(
    parent: string,
    body: JobTemplate,
    options: CreateJobTemplateOptions = {}
  ): Promise<JobTemplate> {
    return this.request<JobTemplate>(
      "POST",
      "/v1beta1/{parent}/jobTemplates",
      { parent },
      { ...toQuery(options), jobTemplateId: options.jobTemplateId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/jobs` — lists jobs in a region. */
  async listJobs(parent: string, options: ListOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      "/v1beta1/{parent}/jobs",
      { parent },
      { ...toQuery(options), pageSize: options.pageSize, pageToken: options.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/jobs` — creates and processes a job. */
  async createJob(parent: string, body: Job, options: CallOptions = {}): Promise<Job> {
    return this.request<Job>(
      "POST",
      "/v1beta1/{parent}/jobs",
      { parent },
      toQuery(options),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const merged: Record<string, QueryValue> = { ...query };
    if (merged.key === undefined) {
      merged.key = this.apiKey;
    }
    if (merged.access_token === undefined) {
      merged.access_token = this.accessToken;
    }
    const url = this.buildUrl(path, merged);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
