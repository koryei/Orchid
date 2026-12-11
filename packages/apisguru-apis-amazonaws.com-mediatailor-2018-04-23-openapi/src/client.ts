/**
 * Zero-dependency TypeScript SDK for AWS MediaTailor
 * (`apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the {@link ROUTES} table: `SDK_ENDPOINTS`, the
 * typed methods and the request dispatcher are all derived from it, so OpenAPI
 * parity stays exact and the bundle stays small.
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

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

/** Options accepted by the low-level {@link OrchidClient.call} helper. */
export interface CallOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Record<string, QueryValue>;
  body?: JsonBody;
  headers?: Record<string, string>;
}

/** One route row: HTTP method, OpenAPI path, operationId and argument flags. */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly flags: string;
}

/**
 * Every OpenAPI operation as one compact row: `<METHOD> <path> <operationId> <flags>`.
 *
 * Flags describe the arguments that follow the path parameters: `b` = JSON
 * body, `q` = query parameters, `k` = `tagKeys` query list. A trailing
 * {@link RequestOptions} object is always accepted.
 */
const ROUTES: readonly Route[] = [
  "PUT /configureLogs/channel ConfigureLogsForChannel b",
  "PUT /configureLogs/playbackConfiguration ConfigureLogsForPlaybackConfiguration b",
  "POST /channel/{ChannelName} CreateChannel b",
  "DELETE /channel/{ChannelName} DeleteChannel",
  "GET /channel/{ChannelName} DescribeChannel",
  "PUT /channel/{ChannelName} UpdateChannel b",
  "POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName} CreateLiveSource b",
  "DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName} DeleteLiveSource",
  "GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName} DescribeLiveSource",
  "PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName} UpdateLiveSource b",
  "POST /prefetchSchedule/{PlaybackConfigurationName}/{Name} CreatePrefetchSchedule b",
  "DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name} DeletePrefetchSchedule",
  "GET /prefetchSchedule/{PlaybackConfigurationName}/{Name} GetPrefetchSchedule",
  "POST /channel/{ChannelName}/program/{ProgramName} CreateProgram b",
  "DELETE /channel/{ChannelName}/program/{ProgramName} DeleteProgram",
  "GET /channel/{ChannelName}/program/{ProgramName} DescribeProgram",
  "PUT /channel/{ChannelName}/program/{ProgramName} UpdateProgram b",
  "POST /sourceLocation/{SourceLocationName} CreateSourceLocation b",
  "DELETE /sourceLocation/{SourceLocationName} DeleteSourceLocation",
  "GET /sourceLocation/{SourceLocationName} DescribeSourceLocation",
  "PUT /sourceLocation/{SourceLocationName} UpdateSourceLocation b",
  "POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName} CreateVodSource b",
  "DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName} DeleteVodSource",
  "GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName} DescribeVodSource",
  "PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName} UpdateVodSource b",
  "DELETE /channel/{ChannelName}/policy DeleteChannelPolicy",
  "GET /channel/{ChannelName}/policy GetChannelPolicy",
  "PUT /channel/{ChannelName}/policy PutChannelPolicy b",
  "DELETE /playbackConfiguration/{Name} DeletePlaybackConfiguration",
  "GET /playbackConfiguration/{Name} GetPlaybackConfiguration",
  "GET /channel/{ChannelName}/schedule GetChannelSchedule q",
  "GET /alerts#resourceArn ListAlerts q",
  "GET /channels ListChannels q",
  "GET /sourceLocation/{SourceLocationName}/liveSources ListLiveSources q",
  "GET /playbackConfigurations ListPlaybackConfigurations q",
  "POST /prefetchSchedule/{PlaybackConfigurationName} ListPrefetchSchedules bq",
  "GET /sourceLocations ListSourceLocations q",
  "GET /tags/{ResourceArn} ListTagsForResource",
  "POST /tags/{ResourceArn} TagResource b",
  "GET /sourceLocation/{SourceLocationName}/vodSources ListVodSources q",
  "PUT /playbackConfiguration PutPlaybackConfiguration b",
  "PUT /channel/{ChannelName}/start StartChannel",
  "PUT /channel/{ChannelName}/stop StopChannel",
  "DELETE /tags/{ResourceArn}#tagKeys UntagResource k",
].map((row) => {
  const [method = "", path = "", operationId = "", flags = ""] = row.split(" ");
  return { method, path, operationId, flags };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Path parameter names of a route, in template order. */
function paramNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Dispatch one table row: path parameters first, then the flagged arguments. */
function invoke(client: OrchidClient, route: Route, args: readonly unknown[]): Promise<JsonPayload> {
  const names = paramNames(route.path);
  const pathParams: PathParams = {};
  names.forEach((name, index) => {
    pathParams[name] = args[index] as string;
  });
  let next = names.length;
  const opts: CallOptions = { pathParams };
  for (const flag of route.flags) {
    const value = args[next];
    next += 1;
    if (flag === "b") {
      opts.body = value as JsonBody;
    } else if (flag === "q") {
      opts.query = value as Record<string, QueryValue>;
    } else {
      opts.query = { tagKeys: value as readonly string[] };
    }
  }
  const tail = (args[next] as RequestOptions | undefined) ?? {};
  return client.call(route.method, route.path, { ...opts, ...tail });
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
 * The typed surface of {@link OrchidClient}: every method is implemented at
 * runtime by {@link OPERATIONS} from the {@link ROUTES} table, so this
 * interface is the single place that has to describe the signatures.
 */
export interface OrchidClient {
  /** `PUT /configureLogs/channel` — configure CloudWatch logs for a channel. */
  configureLogsForChannel(body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /configureLogs/playbackConfiguration` — configure logs for a playback configuration. */
  configureLogsForPlaybackConfiguration(body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `POST /channel/{ChannelName}` — create a channel. */
  createChannel(channelName: string, body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `DELETE /channel/{ChannelName}` — delete a channel. */
  deleteChannel(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /channel/{ChannelName}` — describe a channel. */
  describeChannel(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /channel/{ChannelName}` — update a channel. */
  updateChannel(channelName: string, body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — create a live source. */
  createLiveSource(
    sourceLocationName: string,
    liveSourceName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — delete a live source. */
  deleteLiveSource(sourceLocationName: string, liveSourceName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — describe a live source. */
  describeLiveSource(
    sourceLocationName: string,
    liveSourceName: string,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}` — update a live source. */
  updateLiveSource(
    sourceLocationName: string,
    liveSourceName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `POST /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — create a prefetch schedule. */
  createPrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — delete a prefetch schedule. */
  deletePrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `GET /prefetchSchedule/{PlaybackConfigurationName}/{Name}` — get a prefetch schedule. */
  getPrefetchSchedule(
    playbackConfigurationName: string,
    name: string,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `POST /channel/{ChannelName}/program/{ProgramName}` — create a program. */
  createProgram(
    channelName: string,
    programName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /channel/{ChannelName}/program/{ProgramName}` — delete a program. */
  deleteProgram(channelName: string, programName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /channel/{ChannelName}/program/{ProgramName}` — describe a program. */
  describeProgram(channelName: string, programName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /channel/{ChannelName}/program/{ProgramName}` — update a program. */
  updateProgram(
    channelName: string,
    programName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `POST /sourceLocation/{SourceLocationName}` — create a source location. */
  createSourceLocation(
    sourceLocationName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /sourceLocation/{SourceLocationName}` — delete a source location. */
  deleteSourceLocation(sourceLocationName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /sourceLocation/{SourceLocationName}` — describe a source location. */
  describeSourceLocation(sourceLocationName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /sourceLocation/{SourceLocationName}` — update a source location. */
  updateSourceLocation(
    sourceLocationName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — create a VOD source. */
  createVodSource(
    sourceLocationName: string,
    vodSourceName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — delete a VOD source. */
  deleteVodSource(sourceLocationName: string, vodSourceName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — describe a VOD source. */
  describeVodSource(
    sourceLocationName: string,
    vodSourceName: string,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}` — update a VOD source. */
  updateVodSource(
    sourceLocationName: string,
    vodSourceName: string,
    body: JsonBody,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `DELETE /channel/{ChannelName}/policy` — delete a channel policy. */
  deleteChannelPolicy(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /channel/{ChannelName}/policy` — get a channel policy. */
  getChannelPolicy(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /channel/{ChannelName}/policy` — put a channel policy. */
  putChannelPolicy(channelName: string, body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `DELETE /playbackConfiguration/{Name}` — delete a playback configuration. */
  deletePlaybackConfiguration(name: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /playbackConfiguration/{Name}` — get a playback configuration. */
  getPlaybackConfiguration(name: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /channel/{ChannelName}/schedule` — get a channel schedule. */
  getChannelSchedule(
    channelName: string,
    params?: GetChannelScheduleParams,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `GET /alerts#resourceArn` — list alerts for a channel assembly resource. */
  listAlerts(params: ListAlertsParams, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /channels` — list channels. */
  listChannels(params?: PaginationParams, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /sourceLocation/{SourceLocationName}/liveSources` — list live sources. */
  listLiveSources(
    sourceLocationName: string,
    params?: PaginationParams,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `GET /playbackConfigurations` — list playback configurations. */
  listPlaybackConfigurations(params?: PaginationParams, options?: RequestOptions): Promise<JsonPayload>;
  /** `POST /prefetchSchedule/{PlaybackConfigurationName}` — list prefetch schedules. */
  listPrefetchSchedules(
    playbackConfigurationName: string,
    body: JsonBody,
    params?: PaginationParams,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `GET /sourceLocations` — list source locations. */
  listSourceLocations(params?: PaginationParams, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /tags/{ResourceArn}` — list tags for a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `POST /tags/{ResourceArn}` — tag a resource. */
  tagResource(resourceArn: string, body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `GET /sourceLocation/{SourceLocationName}/vodSources` — list VOD sources. */
  listVodSources(
    sourceLocationName: string,
    params?: PaginationParams,
    options?: RequestOptions
  ): Promise<JsonPayload>;
  /** `PUT /playbackConfiguration` — create or update a playback configuration. */
  putPlaybackConfiguration(body: JsonBody, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /channel/{ChannelName}/start` — start a channel. */
  startChannel(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `PUT /channel/{ChannelName}/stop` — stop a channel. */
  stopChannel(channelName: string, options?: RequestOptions): Promise<JsonPayload>;
  /** `DELETE /tags/{ResourceArn}#tagKeys` — remove the given tag keys from a resource. */
  untagResource(resourceArn: string, tagKeys: readonly string[], options?: RequestOptions): Promise<JsonPayload>;
}

/** Typed client for AWS MediaTailor. */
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

/**
 * Install one typed method per route. The table is the single source of truth:
 * a route that leaves it also leaves the runtime surface and the manifest.
 */
for (const route of ROUTES) {
  const key = route.operationId.charAt(0).toLowerCase() + route.operationId.slice(1);
  (OrchidClient.prototype as unknown as Record<string, unknown>)[key] = function (
    this: OrchidClient,
    ...args: readonly unknown[]
  ): Promise<JsonPayload> {
    return invoke(this, route, args);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { SecurityError };
