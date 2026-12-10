/**
 * Zero-dependency TypeScript SDK for the Rev.ai Asynchronous Speech-To-Text API
 * (`apisguru-apis-rev.ai-v1-openapi`).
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
  { method: "GET", path: "/account", operationId: "GetAccount" },
  { method: "GET", path: "/jobs", operationId: "GetListOfJobs" },
  { method: "POST", path: "/jobs", operationId: "SubmitTranscriptionJob" },
  { method: "GET", path: "/jobs/{id}", operationId: "GetJobById" },
  { method: "DELETE", path: "/jobs/{id}", operationId: "DeleteJobById" },
  { method: "GET", path: "/jobs/{id}/captions", operationId: "GetCaptions" },
  { method: "GET", path: "/jobs/{id}/transcript", operationId: "GetTranscriptById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Rev.ai developer account model. */
export interface Account {
  readonly email?: string;
  readonly balance_seconds?: number;
}

/** Job status values returned by the API. */
export type JobStatus = "in_progress" | "transcribed" | "failed";

/** Rev.ai transcription job model. */
export interface Job {
  readonly id: string;
  readonly status: JobStatus;
  readonly created_on?: string;
  readonly completed_on?: string | null;
  readonly name?: string | null;
  readonly media_url?: string | null;
  readonly metadata?: string | null;
  readonly callback_url?: string | null;
  readonly duration_seconds?: number | null;
  readonly language?: string | null;
  readonly failure?: string | null;
  readonly failure_detail?: string | null;
  readonly type?: string;
}

/** Custom vocabulary phrase collection accepted on job submission. */
export interface CustomVocabulary {
  readonly phrases: readonly string[];
}

/** Options accepted when submitting a transcription job. */
export interface SubmitJobOptions {
  media_url?: string;
  metadata?: string;
  callback_url?: string;
  language?: string;
  skip_diarization?: boolean;
  skip_punctuation?: boolean;
  remove_disfluencies?: boolean;
  filter_profanity?: boolean;
  speaker_channels_count?: number;
  delete_after_seconds?: number;
  custom_vocabulary_id?: string;
  custom_vocabularies?: readonly CustomVocabulary[];
}

/** Parameters accepted by {@link OrchidClient.getListOfJobs}. */
export interface ListJobsParams {
  limit?: number;
  starting_after?: string;
}

/** Parameters accepted by {@link OrchidClient.getCaptions}. */
export interface CaptionsParams {
  accept?: "application/x-subrip" | "text/vtt";
  speaker_channel?: number;
}

/** Parameters accepted by {@link OrchidClient.getTranscriptById}. */
export interface TranscriptParams {
  accept?: "application/vnd.rev.transcript.v1.0+json" | "text/plain";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://api.rev.ai/speechtotext/v1";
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Rev.ai Asynchronous Speech-To-Text API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.REV_ACCESS_TOKEN });
 * const account = await client.getAccount();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /account` — developer account information. */
  async getAccount(options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("GET", "/account", {}, undefined, options);
  }

  /** `GET /jobs` — transcription jobs submitted within the last 30 days. */
  async getListOfJobs(params: ListJobsParams = {}, options: RequestOptions = {}): Promise<Job[]> {
    const jobs = await this.request<readonly Job[]>(
      "GET",
      "/jobs",
      { limit: params.limit, starting_after: params.starting_after },
      undefined,
      options
    );
    return [...jobs];
  }

  /** `POST /jobs` — submit a transcription job from a media URL or options object. */
  async submitTranscriptionJob(payload: SubmitJobOptions, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("POST", "/jobs", {}, payload, options);
  }

  /** `GET /jobs/{id}` — details of a single transcription job. */
  async getJobById(id: string, options: RequestOptions = {}): Promise<Job> {
    const jobId = requireId(id);
    return this.request<Job>("GET", `/jobs/${encodeSegment(jobId)}`, {}, undefined, options);
  }

  /** `DELETE /jobs/{id}` — permanently delete a completed transcription job. */
  async deleteJobById(id: string, options: RequestOptions = {}): Promise<void> {
    const jobId = requireId(id);
    await this.request<undefined>("DELETE", `/jobs/${encodeSegment(jobId)}`, {}, undefined, options);
  }

  /** `GET /jobs/{id}/captions` — SRT or VTT captions for a completed job. */
  async getCaptions(id: string, params: CaptionsParams = {}, options: RequestOptions = {}): Promise<string> {
    const jobId = requireId(id);
    const text = await this.request<string>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/captions`,
      { speaker_channel: params.speaker_channel },
      undefined,
      options,
      params.accept ? { Accept: params.accept } : undefined
    );
    return typeof text === "string" ? text : JSON.stringify(text);
  }

  /** `GET /jobs/{id}/transcript` — Rev JSON or plaintext transcript of a completed job. */
  async getTranscriptById(
    id: string,
    params: TranscriptParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const jobId = requireId(id);
    return this.request<unknown>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/transcript`,
      {},
      undefined,
      options,
      params.accept ? { Accept: params.accept } : undefined
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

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

function requireId(id: string): string {
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new Error("A non-empty job id is required");
  }
  if (/[/\\]/.test(id) || id.includes("..")) {
    throw new Error("Invalid job id (path traversal blocked)");
  }
  return id;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
