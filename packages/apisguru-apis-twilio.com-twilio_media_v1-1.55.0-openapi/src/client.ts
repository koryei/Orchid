/**
 * Zero-dependency TypeScript SDK for the Twilio Media API
 * (`apisguru-apis-twilio.com-twilio_media_v1-1.55.0-openapi`).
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
  { method: "GET", path: "/v1/MediaProcessors", operationId: "ListMediaProcessor" },
  { method: "POST", path: "/v1/MediaProcessors", operationId: "CreateMediaProcessor" },
  { method: "GET", path: "/v1/MediaProcessors/{Sid}", operationId: "FetchMediaProcessor" },
  { method: "POST", path: "/v1/MediaProcessors/{Sid}", operationId: "UpdateMediaProcessor" },
  { method: "GET", path: "/v1/MediaRecordings", operationId: "ListMediaRecording" },
  { method: "GET", path: "/v1/MediaRecordings/{Sid}", operationId: "FetchMediaRecording" },
  { method: "DELETE", path: "/v1/MediaRecordings/{Sid}", operationId: "DeleteMediaRecording" },
  { method: "GET", path: "/v1/PlayerStreamers", operationId: "ListPlayerStreamer" },
  { method: "POST", path: "/v1/PlayerStreamers", operationId: "CreatePlayerStreamer" },
  { method: "GET", path: "/v1/PlayerStreamers/{Sid}", operationId: "FetchPlayerStreamer" },
  { method: "POST", path: "/v1/PlayerStreamers/{Sid}", operationId: "UpdatePlayerStreamer" },
  { method: "GET", path: "/v1/PlayerStreamers/{Sid}/PlaybackGrant", operationId: "FetchPlayerStreamerPlaybackGrant" },
  { method: "POST", path: "/v1/PlayerStreamers/{Sid}/PlaybackGrant", operationId: "CreatePlayerStreamerPlaybackGrant" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** HTTP methods Twilio accepts for status callbacks. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Sort direction for list endpoints. */
export type SortOrder = "asc" | "desc";

/** Status filter for MediaProcessor list endpoints. */
export type MediaProcessorStatus = "failed" | "started" | "ended";

/** Terminal status accepted by the MediaProcessor update endpoint. */
export type MediaProcessorUpdateStatus = "ended";

/** Status filter for MediaRecording list endpoints. */
export type MediaRecordingStatus = "processing" | "completed" | "deleted" | "failed";

/** Container format of a MediaRecording. */
export type MediaRecordingFormat = "mp4" | "webm";

/** Status filter for PlayerStreamer list endpoints. */
export type PlayerStreamerStatus = "created" | "started" | "ended" | "failed";

/** Terminal status accepted by the PlayerStreamer update endpoint. */
export type PlayerStreamerUpdateStatus = "ended";

/** Page metadata returned alongside every list response. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** A MediaProcessor resource. */
export interface MediaProcessor {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly ended_reason?: string | null;
  readonly extension?: string | null;
  readonly extension_context?: string | null;
  readonly max_duration?: number | null;
  readonly sid?: string | null;
  readonly status?: MediaProcessorStatus | null;
  readonly status_callback?: string | null;
  readonly status_callback_method?: HttpMethod | null;
  readonly url?: string | null;
}

/** A MediaRecording resource. */
export interface MediaRecording {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly duration?: number | null;
  readonly format?: MediaRecordingFormat | null;
  readonly links?: Record<string, unknown> | null;
  readonly media_size?: number | null;
  readonly processor_sid?: string | null;
  readonly resolution?: string | null;
  readonly sid?: string | null;
  readonly source_sid?: string | null;
  readonly status?: MediaRecordingStatus | null;
  readonly status_callback?: string | null;
  readonly status_callback_method?: HttpMethod | null;
  readonly url?: string | null;
}

/** A PlayerStreamer resource. */
export interface PlayerStreamer {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly ended_reason?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly max_duration?: number | null;
  readonly sid?: string | null;
  readonly status?: PlayerStreamerStatus | null;
  readonly status_callback?: string | null;
  readonly status_callback_method?: HttpMethod | null;
  readonly url?: string | null;
  readonly video?: boolean | null;
}

/** A PlaybackGrant resource authorizing a player SDK connection. */
export interface PlaybackGrant {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly grant?: unknown;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** Response envelope of `GET /v1/MediaProcessors`. */
export interface MediaProcessorList {
  readonly media_processors?: readonly MediaProcessor[];
  readonly meta?: PageMeta;
}

/** Response envelope of `GET /v1/MediaRecordings`. */
export interface MediaRecordingList {
  readonly media_recordings?: readonly MediaRecording[];
  readonly meta?: PageMeta;
}

/** Response envelope of `GET /v1/PlayerStreamers`. */
export interface PlayerStreamerList {
  readonly meta?: PageMeta;
  readonly player_streamers?: readonly PlayerStreamer[];
}

/** Common pagination parameters shared by every list endpoint. */
export interface PageParams {
  pageSize?: number;
  page?: number;
  pageToken?: string;
}

/** Parameters accepted by `GET /v1/MediaProcessors`. */
export interface ListMediaProcessorParams extends PageParams {
  order?: SortOrder;
  status?: MediaProcessorStatus;
}

/** Parameters accepted by `POST /v1/MediaProcessors`. */
export interface CreateMediaProcessorParams {
  extension: string;
  extensionContext: string;
  extensionEnvironment?: string;
  maxDuration?: number;
  statusCallback?: string;
  statusCallbackMethod?: HttpMethod;
}

/** Parameters accepted by `POST /v1/MediaProcessors/{Sid}`. */
export interface UpdateMediaProcessorParams {
  status: MediaProcessorUpdateStatus;
}

/** Parameters accepted by `GET /v1/MediaRecordings`. */
export interface ListMediaRecordingParams extends PageParams {
  order?: SortOrder;
  status?: MediaRecordingStatus;
  processorSid?: string;
  sourceSid?: string;
}

/** Parameters accepted by `POST /v1/PlayerStreamers`. */
export interface CreatePlayerStreamerParams {
  maxDuration?: number;
  statusCallback?: string;
  statusCallbackMethod?: HttpMethod;
  video?: boolean;
}

/** Parameters accepted by `GET /v1/PlayerStreamers`. */
export interface ListPlayerStreamerParams extends PageParams {
  order?: SortOrder;
  status?: PlayerStreamerStatus;
}

/** Parameters accepted by `POST /v1/PlayerStreamers/{Sid}`. */
export interface UpdatePlayerStreamerParams {
  status: PlayerStreamerUpdateStatus;
}

/** Parameters accepted by `POST /v1/PlayerStreamers/{Sid}/PlaybackGrant`. */
export interface CreatePlaybackGrantParams {
  accessControlAllowOrigin?: string;
  ttl?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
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

const DEFAULT_BASE_URL = "https://media.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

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

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function toQuery(params: Record<string, ParamValue>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function toForm(params: Record<string, ParamValue>): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      body.set(key, String(value));
    }
  }
  return body;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Twilio Media API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const streamers = await client.listPlayerStreamer({ status: "started" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /v1/MediaProcessors` — list MediaProcessor resources. */
  async listMediaProcessor(
    params: ListMediaProcessorParams = {},
    options: RequestOptions = {}
  ): Promise<MediaProcessorList> {
    return this.request<MediaProcessorList>(
      "GET",
      "/v1/MediaProcessors",
      toQuery({
        Order: params.order,
        Status: params.status,
        PageSize: params.pageSize,
        Page: params.page,
        PageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/MediaProcessors` — create a MediaProcessor resource. */
  async createMediaProcessor(
    params: CreateMediaProcessorParams,
    options: RequestOptions = {}
  ): Promise<MediaProcessor> {
    return this.request<MediaProcessor>(
      "POST",
      "/v1/MediaProcessors",
      {},
      toForm({
        Extension: params.extension,
        ExtensionContext: params.extensionContext,
        ExtensionEnvironment: params.extensionEnvironment,
        MaxDuration: params.maxDuration,
        StatusCallback: params.statusCallback,
        StatusCallbackMethod: params.statusCallbackMethod,
      }),
      options
    );
  }

  /** `GET /v1/MediaProcessors/{Sid}` — fetch one MediaProcessor resource. */
  async fetchMediaProcessor(sid: string, options: RequestOptions = {}): Promise<MediaProcessor> {
    return this.request<MediaProcessor>(
      "GET",
      `/v1/MediaProcessors/${encodePathSegment(sid)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/MediaProcessors/{Sid}` — update one MediaProcessor resource. */
  async updateMediaProcessor(
    sid: string,
    params: UpdateMediaProcessorParams,
    options: RequestOptions = {}
  ): Promise<MediaProcessor> {
    return this.request<MediaProcessor>(
      "POST",
      `/v1/MediaProcessors/${encodePathSegment(sid)}`,
      {},
      toForm({ Status: params.status }),
      options
    );
  }

  /** `GET /v1/MediaRecordings` — list MediaRecording resources. */
  async listMediaRecording(
    params: ListMediaRecordingParams = {},
    options: RequestOptions = {}
  ): Promise<MediaRecordingList> {
    return this.request<MediaRecordingList>(
      "GET",
      "/v1/MediaRecordings",
      toQuery({
        Order: params.order,
        Status: params.status,
        ProcessorSid: params.processorSid,
        SourceSid: params.sourceSid,
        PageSize: params.pageSize,
        Page: params.page,
        PageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `GET /v1/MediaRecordings/{Sid}` — fetch one MediaRecording resource. */
  async fetchMediaRecording(sid: string, options: RequestOptions = {}): Promise<MediaRecording> {
    return this.request<MediaRecording>(
      "GET",
      `/v1/MediaRecordings/${encodePathSegment(sid)}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /v1/MediaRecordings/{Sid}` — delete one MediaRecording resource. */
  async deleteMediaRecording(sid: string, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", `/v1/MediaRecordings/${encodePathSegment(sid)}`, {}, undefined, options);
  }

  /** `GET /v1/PlayerStreamers` — list PlayerStreamer resources. */
  async listPlayerStreamer(
    params: ListPlayerStreamerParams = {},
    options: RequestOptions = {}
  ): Promise<PlayerStreamerList> {
    return this.request<PlayerStreamerList>(
      "GET",
      "/v1/PlayerStreamers",
      toQuery({
        Order: params.order,
        Status: params.status,
        PageSize: params.pageSize,
        Page: params.page,
        PageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/PlayerStreamers` — create a PlayerStreamer resource. */
  async createPlayerStreamer(
    params: CreatePlayerStreamerParams = {},
    options: RequestOptions = {}
  ): Promise<PlayerStreamer> {
    return this.request<PlayerStreamer>(
      "POST",
      "/v1/PlayerStreamers",
      {},
      toForm({
        MaxDuration: params.maxDuration,
        StatusCallback: params.statusCallback,
        StatusCallbackMethod: params.statusCallbackMethod,
        Video: params.video,
      }),
      options
    );
  }

  /** `GET /v1/PlayerStreamers/{Sid}` — fetch one PlayerStreamer resource. */
  async fetchPlayerStreamer(sid: string, options: RequestOptions = {}): Promise<PlayerStreamer> {
    return this.request<PlayerStreamer>(
      "GET",
      `/v1/PlayerStreamers/${encodePathSegment(sid)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/PlayerStreamers/{Sid}` — update one PlayerStreamer resource. */
  async updatePlayerStreamer(
    sid: string,
    params: UpdatePlayerStreamerParams,
    options: RequestOptions = {}
  ): Promise<PlayerStreamer> {
    return this.request<PlayerStreamer>(
      "POST",
      `/v1/PlayerStreamers/${encodePathSegment(sid)}`,
      {},
      toForm({ Status: params.status }),
      options
    );
  }

  /** `GET /v1/PlayerStreamers/{Sid}/PlaybackGrant` — fetch the PlaybackGrant of a PlayerStreamer. */
  async fetchPlayerStreamerPlaybackGrant(
    sid: string,
    options: RequestOptions = {}
  ): Promise<PlaybackGrant> {
    return this.request<PlaybackGrant>(
      "GET",
      `/v1/PlayerStreamers/${encodePathSegment(sid)}/PlaybackGrant`,
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/PlayerStreamers/{Sid}/PlaybackGrant` — create a PlaybackGrant for a PlayerStreamer. */
  async createPlayerStreamerPlaybackGrant(
    sid: string,
    params: CreatePlaybackGrantParams = {},
    options: RequestOptions = {}
  ): Promise<PlaybackGrant> {
    return this.request<PlaybackGrant>(
      "POST",
      `/v1/PlayerStreamers/${encodePathSegment(sid)}/PlaybackGrant`,
      {},
      toForm({ AccessControlAllowOrigin: params.accessControlAllowOrigin, Ttl: params.ttl }),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    form: URLSearchParams | undefined,
    options: RequestOptions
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
        headers.set("Accept", "application/json");
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", encodeBasic(this.accountSid, this.authToken));
        }
        let body: string | undefined;
        if (form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          body = form.toString();
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
