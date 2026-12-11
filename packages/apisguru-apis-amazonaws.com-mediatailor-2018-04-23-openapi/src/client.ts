/**
 * Zero-dependency TypeScript SDK for AWS MediaTailor
 * (`apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All path, query, header, and body input passes through the hardening helpers
 * in `./security` before it can reach the network.
 */

import {
  SecurityError,
  assertSafeBaseUrl,
  assertSafeJsonValue,
  assertSafeQueryKey,
  assertSafeQueryValue,
  encodePathParam,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/configureLogs/channel", operationId: "ConfigureLogsForChannel" },
  { method: "PUT", path: "/configureLogs/playbackConfiguration", operationId: "ConfigureLogsForPlaybackConfiguration" },
  { method: "POST", path: "/channel/{ChannelName}", operationId: "CreateChannel" },
  { method: "DELETE", path: "/channel/{ChannelName}", operationId: "DeleteChannel" },
  { method: "GET", path: "/channel/{ChannelName}", operationId: "DescribeChannel" },
  { method: "PUT", path: "/channel/{ChannelName}", operationId: "UpdateChannel" },
  { method: "POST", path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", operationId: "CreateLiveSource" },
  { method: "DELETE", path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", operationId: "DeleteLiveSource" },
  { method: "GET", path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", operationId: "DescribeLiveSource" },
  { method: "PUT", path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", operationId: "UpdateLiveSource" },
  { method: "POST", path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", operationId: "CreatePrefetchSchedule" },
  { method: "DELETE", path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", operationId: "DeletePrefetchSchedule" },
  { method: "GET", path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", operationId: "GetPrefetchSchedule" },
  { method: "POST", path: "/channel/{ChannelName}/program/{ProgramName}", operationId: "CreateProgram" },
  { method: "DELETE", path: "/channel/{ChannelName}/program/{ProgramName}", operationId: "DeleteProgram" },
  { method: "GET", path: "/channel/{ChannelName}/program/{ProgramName}", operationId: "DescribeProgram" },
  { method: "PUT", path: "/channel/{ChannelName}/program/{ProgramName}", operationId: "UpdateProgram" },
  { method: "POST", path: "/sourceLocation/{SourceLocationName}", operationId: "CreateSourceLocation" },
  { method: "DELETE", path: "/sourceLocation/{SourceLocationName}", operationId: "DeleteSourceLocation" },
  { method: "GET", path: "/sourceLocation/{SourceLocationName}", operationId: "DescribeSourceLocation" },
  { method: "PUT", path: "/sourceLocation/{SourceLocationName}", operationId: "UpdateSourceLocation" },
  { method: "POST", path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", operationId: "CreateVodSource" },
  { method: "DELETE", path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", operationId: "DeleteVodSource" },
  { method: "GET", path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", operationId: "DescribeVodSource" },
  { method: "PUT", path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", operationId: "UpdateVodSource" },
  { method: "DELETE", path: "/channel/{ChannelName}/policy", operationId: "DeleteChannelPolicy" },
  { method: "GET", path: "/channel/{ChannelName}/policy", operationId: "GetChannelPolicy" },
  { method: "PUT", path: "/channel/{ChannelName}/policy", operationId: "PutChannelPolicy" },
  { method: "DELETE", path: "/playbackConfiguration/{Name}", operationId: "DeletePlaybackConfiguration" },
  { method: "GET", path: "/playbackConfiguration/{Name}", operationId: "GetPlaybackConfiguration" },
  { method: "GET", path: "/channel/{ChannelName}/schedule", operationId: "GetChannelSchedule" },
  { method: "GET", path: "/alerts#resourceArn", operationId: "ListAlerts" },
  { method: "GET", path: "/channels", operationId: "ListChannels" },
  { method: "GET", path: "/sourceLocation/{SourceLocationName}/liveSources", operationId: "ListLiveSources" },
  { method: "GET", path: "/playbackConfigurations", operationId: "ListPlaybackConfigurations" },
  { method: "POST", path: "/prefetchSchedule/{PlaybackConfigurationName}", operationId: "ListPrefetchSchedules" },
  { method: "GET", path: "/sourceLocations", operationId: "ListSourceLocations" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/sourceLocation/{SourceLocationName}/vodSources", operationId: "ListVodSources" },
  { method: "PUT", path: "/playbackConfiguration", operationId: "PutPlaybackConfiguration" },
  { method: "PUT", path: "/channel/{ChannelName}/start", operationId: "StartChannel" },
  { method: "PUT", path: "/channel/{ChannelName}/stop", operationId: "StopChannel" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/** Arbitrary JSON request body. */
export type JsonBody = Record<string, unknown>;

/** Resolved JSON payload; AWS responses may be objects or empty. */
export type JsonPayload = Record<string, unknown>;

/** Supplies an `Authorization` header (AWS Signature V4 or a static token). */
export type AuthProvider = () => Promise<string | undefined> | string | undefined;

/** Path parameters accepted by a request. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.mediatailor.<region>.amazonaws.com`. */
  baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  region?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static `Authorization` header value or a provider callback. */
  auth?: string | AuthProvider;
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

/** Pagination query parameters shared by the list operations. */
export interface PaginationParams {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query parameters of `GetChannelSchedule`. */
export interface GetChannelScheduleParams extends PaginationParams {
  durationMinutes?: string;
}

/** Query parameters of `ListAlerts`. */
export interface ListAlertsParams extends PaginationParams {
  resourceArn: string;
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

/** Options accepted by the low-level {@link OrchidClient.call} helper. */
export interface CallOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Record<string, QueryValue>;
  body?: JsonBody;
  headers?: Record<string, string>;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

/** Error raised when the caller aborts a request. */
function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

/** Abort-aware backoff so an aborted request never waits out a retry delay. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a `Retry-After` header, accepting both delta-seconds and HTTP-date
 * forms (RFC 9110). Returns milliseconds, or `null` when absent/unparseable.
 */
function parseRetryAfter(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const value = header.trim();
  if (value.length === 0) {
    return null;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, Math.round(seconds * 1000));
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, timestamp - Date.now());
}

/** Decode a response body, preserving the real status for malformed JSON. */
function parseBody(text: string, status: number): unknown {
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

/** Redact credential-looking substrings from a failure before it is rethrown. */
function redactError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const out = new Error(redactSecrets(message));
  out.name = "NetworkError";
  return out;
}

/**
 * Typed client for AWS MediaTailor.
 *
 * @example
 * const client = new OrchidClient({ region: "eu-west-1", auth: signV4 });
 * const channels = await client.listChannels({ maxResults: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly auth: string | AuthProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    const baseUrl = options.baseUrl ?? `https://api.mediatailor.${region}.amazonaws.com`;
    this.baseUrl = assertSafeBaseUrl(baseUrl);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      sanitizeHeaderValue(key);
      sanitizeHeaderValue(value);
    }
    this.headers = options.headers ?? {};
    this.auth = options.auth;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * A `#fragment` suffix in the OpenAPI path key (for example
   * `/tags/{ResourceArn}#tagKeys`) is dropped before the URL is built.
   */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const template = path.split("#")[0] ?? path;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(String(value));
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(assertSafeQueryKey(key), assertSafeQueryValue(String(item)));
        }
      } else {
        url.searchParams.set(key, assertSafeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** `PUT /configureLogs/channel` — configure CloudWatch logs for a channel. */
  configureLogsForChannel(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/configureLogs/channel", { body, ...options });
  }

  /** `PUT /configureLogs/playbackConfiguration` — configure CloudWatch logs for a playback configuration. */
  configureLogsForPlaybackConfiguration(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/configureLogs/playbackConfiguration", { body, ...options });
  }

  /** `POST /channel/{ChannelName}` — create a channel. */
  createChannel(channelName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("POST", "/channel/{ChannelName}", { pathParams: { ChannelName: channelName }, body, ...options });
  }

  /** `DELETE /channel/{ChannelName}` — delete a channel. */
  deleteChannel(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/channel/{ChannelName}", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `GET /channel/{ChannelName}` — describe a channel. */
  describeChannel(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/channel/{ChannelName}", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `PUT /channel/{ChannelName}` — update a channel. */
  updateChannel(channelName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/channel/{ChannelName}", { pathParams: { ChannelName: channelName }, body, ...options });
  }

  /** `POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — create a live source. */
  createLiveSource(
    sourceLocationName: string,
    liveSourceName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("POST", "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, LiveSourceName: liveSourceName },
      body,
      ...options,
    });
  }

  /** `DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — delete a live source. */
  deleteLiveSource(sourceLocationName: string, liveSourceName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, LiveSourceName: liveSourceName },
      ...options,
    });
  }

  /** `GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — describe a live source. */
  describeLiveSource(sourceLocationName: string, liveSourceName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, LiveSourceName: liveSourceName },
      ...options,
    });
  }

  /** `PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — update a live source. */
  updateLiveSource(
    sourceLocationName: string,
    liveSourceName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("PUT", "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, LiveSourceName: liveSourceName },
      body,
      ...options,
    });
  }

  /** `POST /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — create a prefetch schedule. */
  createPrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("POST", "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", {
      pathParams: { PlaybackConfigurationName: playbackConfigurationName, Name: name },
      body,
      ...options,
    });
  }

  /** `DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — delete a prefetch schedule. */
  deletePrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("DELETE", "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", {
      pathParams: { PlaybackConfigurationName: playbackConfigurationName, Name: name },
      ...options,
    });
  }

  /** `GET /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — get a prefetch schedule. */
  getPrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("GET", "/prefetchSchedule/{PlaybackConfigurationName}/{Name}", {
      pathParams: { PlaybackConfigurationName: playbackConfigurationName, Name: name },
      ...options,
    });
  }

  /** `POST /channel/{ChannelName}/program/{ProgramName}` — create a program. */
  createProgram(channelName: string, programName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("POST", "/channel/{ChannelName}/program/{ProgramName}", {
      pathParams: { ChannelName: channelName, ProgramName: programName },
      body,
      ...options,
    });
  }

  /** `DELETE /channel/{ChannelName}/program/{ProgramName}` — delete a program. */
  deleteProgram(channelName: string, programName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/channel/{ChannelName}/program/{ProgramName}", {
      pathParams: { ChannelName: channelName, ProgramName: programName },
      ...options,
    });
  }

  /** `GET /channel/{ChannelName}/program/{ProgramName}` — describe a program. */
  describeProgram(channelName: string, programName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/channel/{ChannelName}/program/{ProgramName}", {
      pathParams: { ChannelName: channelName, ProgramName: programName },
      ...options,
    });
  }

  /** `PUT /channel/{ChannelName}/program/{ProgramName}` — update a program. */
  updateProgram(channelName: string, programName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/channel/{ChannelName}/program/{ProgramName}", {
      pathParams: { ChannelName: channelName, ProgramName: programName },
      body,
      ...options,
    });
  }

  /** `POST /sourceLocation/{SourceLocationName}` — create a source location. */
  createSourceLocation(sourceLocationName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("POST", "/sourceLocation/{SourceLocationName}", {
      pathParams: { SourceLocationName: sourceLocationName },
      body,
      ...options,
    });
  }

  /** `DELETE /sourceLocation/{SourceLocationName}` — delete a source location. */
  deleteSourceLocation(sourceLocationName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/sourceLocation/{SourceLocationName}", {
      pathParams: { SourceLocationName: sourceLocationName },
      ...options,
    });
  }

  /** `GET /sourceLocation/{SourceLocationName}` — describe a source location. */
  describeSourceLocation(sourceLocationName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocation/{SourceLocationName}", {
      pathParams: { SourceLocationName: sourceLocationName },
      ...options,
    });
  }

  /** `PUT /sourceLocation/{SourceLocationName}` — update a source location. */
  updateSourceLocation(sourceLocationName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/sourceLocation/{SourceLocationName}", {
      pathParams: { SourceLocationName: sourceLocationName },
      body,
      ...options,
    });
  }

  /** `POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — create a VOD source. */
  createVodSource(
    sourceLocationName: string,
    vodSourceName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("POST", "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, VodSourceName: vodSourceName },
      body,
      ...options,
    });
  }

  /** `DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — delete a VOD source. */
  deleteVodSource(sourceLocationName: string, vodSourceName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, VodSourceName: vodSourceName },
      ...options,
    });
  }

  /** `GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — describe a VOD source. */
  describeVodSource(sourceLocationName: string, vodSourceName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, VodSourceName: vodSourceName },
      ...options,
    });
  }

  /** `PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — update a VOD source. */
  updateVodSource(
    sourceLocationName: string,
    vodSourceName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("PUT", "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}", {
      pathParams: { SourceLocationName: sourceLocationName, VodSourceName: vodSourceName },
      body,
      ...options,
    });
  }

  /** `DELETE /channel/{ChannelName}/policy` — delete a channel policy. */
  deleteChannelPolicy(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/channel/{ChannelName}/policy", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `GET /channel/{ChannelName}/policy` — get a channel policy. */
  getChannelPolicy(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/channel/{ChannelName}/policy", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `PUT /channel/{ChannelName}/policy` — put a channel policy. */
  putChannelPolicy(channelName: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/channel/{ChannelName}/policy", { pathParams: { ChannelName: channelName }, body, ...options });
  }

  /** `DELETE /playbackConfiguration/{Name}` — delete a playback configuration. */
  deletePlaybackConfiguration(name: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/playbackConfiguration/{Name}", { pathParams: { Name: name }, ...options });
  }

  /** `GET /playbackConfiguration/{Name}` — get a playback configuration. */
  getPlaybackConfiguration(name: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/playbackConfiguration/{Name}", { pathParams: { Name: name }, ...options });
  }

  /** `GET /channel/{ChannelName}/schedule` — get a channel schedule. */
  getChannelSchedule(
    channelName: string,
    params: GetChannelScheduleParams = {},
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("GET", "/channel/{ChannelName}/schedule", {
      pathParams: { ChannelName: channelName },
      query: { ...params },
      ...options,
    });
  }

  /** `GET /alerts#resourceArn` — list alerts for a channel assembly resource. */
  listAlerts(params: ListAlertsParams, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/alerts#resourceArn", { query: { ...params }, ...options });
  }

  /** `GET /channels` — list channels. */
  listChannels(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/channels", { query: { ...params }, ...options });
  }

  /** `GET /sourceLocation/{SourceLocationName}/liveSources` — list live sources. */
  listLiveSources(
    sourceLocationName: string,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocation/{SourceLocationName}/liveSources", {
      pathParams: { SourceLocationName: sourceLocationName },
      query: { ...params },
      ...options,
    });
  }

  /** `GET /playbackConfigurations` — list playback configurations. */
  listPlaybackConfigurations(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/playbackConfigurations", { query: { ...params }, ...options });
  }

  /** `POST /prefetchSchedule/{PlaybackConfigurationName}` — list prefetch schedules. */
  listPrefetchSchedules(
    playbackConfigurationName: string,
    body: JsonBody,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("POST", "/prefetchSchedule/{PlaybackConfigurationName}", {
      pathParams: { PlaybackConfigurationName: playbackConfigurationName },
      query: { ...params },
      body,
      ...options,
    });
  }

  /** `GET /sourceLocations` — list source locations. */
  listSourceLocations(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocations", { query: { ...params }, ...options });
  }

  /** `GET /tags/{ResourceArn}` — list tags for a resource. */
  listTagsForResource(resourceArn: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("GET", "/tags/{ResourceArn}", { pathParams: { ResourceArn: resourceArn }, ...options });
  }

  /** `POST /tags/{ResourceArn}` — tag a resource. */
  tagResource(resourceArn: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("POST", "/tags/{ResourceArn}", { pathParams: { ResourceArn: resourceArn }, body, ...options });
  }

  /** `GET /sourceLocation/{SourceLocationName}/vodSources` — list VOD sources. */
  listVodSources(
    sourceLocationName: string,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.call("GET", "/sourceLocation/{SourceLocationName}/vodSources", {
      pathParams: { SourceLocationName: sourceLocationName },
      query: { ...params },
      ...options,
    });
  }

  /** `PUT /playbackConfiguration` — create or update a playback configuration. */
  putPlaybackConfiguration(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/playbackConfiguration", { body, ...options });
  }

  /** `PUT /channel/{ChannelName}/start` — start a channel. */
  startChannel(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/channel/{ChannelName}/start", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `PUT /channel/{ChannelName}/stop` — stop a channel. */
  stopChannel(channelName: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("PUT", "/channel/{ChannelName}/stop", { pathParams: { ChannelName: channelName }, ...options });
  }

  /** `DELETE /tags/{ResourceArn}#tagKeys` — remove the given tag keys from a resource. */
  untagResource(resourceArn: string, tagKeys: readonly string[], options: RequestOptions = {}): Promise<JsonPayload> {
    return this.call("DELETE", "/tags/{ResourceArn}#tagKeys", {
      pathParams: { ResourceArn: resourceArn },
      query: { tagKeys },
      ...options,
    });
  }

  /**
   * Resolve the `Authorization` header, collapsing concurrent refreshes into a
   * single in-flight provider call so a token race cannot leak or double-spend.
   */
  private async resolveAuth(): Promise<string | undefined> {
    if (typeof this.auth !== "function") {
      return this.auth;
    }
    if (this.authInFlight === null) {
      const pending = Promise.resolve()
        .then(() => (this.auth as AuthProvider)())
        .finally(() => {
          this.authInFlight = null;
        });
      this.authInFlight = pending;
    }
    return this.authInFlight;
  }

  /** Dispatch one operation by method and OpenAPI path template. */
  async call<T = JsonPayload>(method: string, path: string, opts: CallOptions = {}): Promise<T> {
    if (!/^[A-Z]+$/.test(method)) {
      throw new SecurityError(`Invalid HTTP method: ${method}`);
    }
    if (/[\r\n\0]/.test(path)) {
      throw new SecurityError("Invalid CRLF sequence in request path");
    }
    if (opts.body !== undefined) {
      assertSafeJsonValue(opts.body);
    }
    const url = this.buildUrl(path, opts.pathParams ?? {}, opts.query ?? {});
    // One token resolution per logical call: every retry attempt reuses the
    // same Authorization value, so a refresh race cannot rotate it mid-call.
    const auth = await this.resolveAuth();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (opts.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), opts.signal);
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        lastError = error;
        if (opts.signal?.aborted) {
          throw abortError();
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), opts.signal);
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Backoff for a retryable response: `Retry-After` (seconds or HTTP-date)
   * wins, capped at {@link MAX_RETRY_DELAY_MS}; otherwise linear backoff.
   */
  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { SecurityError };
