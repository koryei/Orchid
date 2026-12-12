/**
 * Zero-dependency TypeScript SDK for the Google Cloud Monitoring API v3.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation of the OpenAPI document as `METHOD path operationId` rows. */
const ROWS =
  "GET /v3/uptimeCheckIps monitoring.uptimeCheckIps.list|DELETE /v3/{name} monitoring.services.serviceLevelObjectives.delete|GET /v3/{name} monitoring.services.serviceLevelObjectives.get|PATCH /v3/{name} monitoring.services.serviceLevelObjectives.patch|PUT /v3/{name} monitoring.projects.groups.update|GET /v3/{name}/alertPolicies monitoring.projects.alertPolicies.list|POST /v3/{name}/alertPolicies monitoring.projects.alertPolicies.create|POST /v3/{name}/collectdTimeSeries monitoring.projects.collectdTimeSeries.create|GET /v3/{name}/groups monitoring.projects.groups.list|POST /v3/{name}/groups monitoring.projects.groups.create|GET /v3/{name}/members monitoring.projects.groups.members.list|GET /v3/{name}/metricDescriptors monitoring.projects.metricDescriptors.list|POST /v3/{name}/metricDescriptors monitoring.projects.metricDescriptors.create|GET /v3/{name}/monitoredResourceDescriptors monitoring.projects.monitoredResourceDescriptors.list|GET /v3/{name}/notificationChannelDescriptors monitoring.projects.notificationChannelDescriptors.list|GET /v3/{name}/notificationChannels monitoring.projects.notificationChannels.list|POST /v3/{name}/notificationChannels monitoring.projects.notificationChannels.create|GET /v3/{name}/timeSeries monitoring.projects.timeSeries.list|POST /v3/{name}/timeSeries monitoring.projects.timeSeries.create|POST /v3/{name}/timeSeries:createService monitoring.projects.timeSeries.createService|POST /v3/{name}/timeSeries:query monitoring.projects.timeSeries.query|POST /v3/{name}:getVerificationCode monitoring.projects.notificationChannels.getVerificationCode|POST /v3/{name}:sendVerificationCode monitoring.projects.notificationChannels.sendVerificationCode|POST /v3/{name}:verify monitoring.projects.notificationChannels.verify|GET /v3/{parent}/serviceLevelObjectives monitoring.services.serviceLevelObjectives.list|POST /v3/{parent}/serviceLevelObjectives monitoring.services.serviceLevelObjectives.create|GET /v3/{parent}/services monitoring.services.list|POST /v3/{parent}/services monitoring.services.create|GET /v3/{parent}/snoozes monitoring.projects.snoozes.list|POST /v3/{parent}/snoozes monitoring.projects.snoozes.create|GET /v3/{parent}/uptimeCheckConfigs monitoring.projects.uptimeCheckConfigs.list|POST /v3/{parent}/uptimeCheckConfigs monitoring.projects.uptimeCheckConfigs.create";

function parseRow(row: string): EndpointSpec {
  const first = row.indexOf(" ");
  const second = row.indexOf(" ", first + 1);
  return {
    method: row.slice(0, first),
    path: row.slice(first + 1, second),
    operationId: row.slice(second + 1),
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.split("|").map(parseRow);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Loose query parameter bag accepted by every SDK method. */
export type Params = Record<string, QueryValue>;

/** Arbitrary JSON object, used for request payloads. */
export type JsonObject = { readonly [key: string]: unknown };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Supplies (and refreshes) an OAuth 2.0 access token. Concurrent callers share one in-flight refresh. */
export type AccessTokenProvider = () => Promise<string> | string;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  accessTokenProvider?: AccessTokenProvider;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryAfterMs?: number;
  fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, QueryValue>;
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

/** Raised when a request exceeds `timeoutMs` or the caller aborts it before it starts. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs} ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** A response envelope that may carry a continuation token. */
export interface PageResponse {
  readonly nextPageToken?: string;
}

/** Generic empty message returned by write operations. */
export interface Empty {
  readonly [key: string]: unknown;
}

export interface UptimeCheckIp extends JsonObject {
  readonly region?: string;
  readonly ipAddress?: string;
}

export interface ListUptimeCheckIpsResponse extends PageResponse {
  readonly uptimeCheckIps?: readonly UptimeCheckIp[];
}

export interface MonitoredResource extends JsonObject {
  readonly type?: string;
}

export interface Metric extends JsonObject {
  readonly type?: string;
}

export interface TimeSeries extends JsonObject {
  readonly metric?: Metric;
  readonly resource?: MonitoredResource;
}

export interface AlertPolicy extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListAlertPoliciesResponse extends PageResponse {
  readonly alertPolicies?: readonly AlertPolicy[];
}

export interface Group extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListGroupsResponse extends PageResponse {
  readonly group?: readonly Group[];
}

export interface ListGroupMembersResponse extends PageResponse {
  readonly members?: readonly MonitoredResource[];
}

export interface MetricDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListMetricDescriptorsResponse extends PageResponse {
  readonly metricDescriptors?: readonly MetricDescriptor[];
}

export interface MonitoredResourceDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListMonitoredResourceDescriptorsResponse extends PageResponse {
  readonly resourceDescriptors?: readonly MonitoredResourceDescriptor[];
}

export interface NotificationChannelDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListNotificationChannelDescriptorsResponse extends PageResponse {
  readonly channelDescriptors?: readonly NotificationChannelDescriptor[];
}

export interface NotificationChannel extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListNotificationChannelsResponse extends PageResponse {
  readonly notificationChannels?: readonly NotificationChannel[];
}

export interface ListTimeSeriesResponse extends PageResponse {
  readonly timeSeries?: readonly TimeSeries[];
}

export interface QueryTimeSeriesResponse extends PageResponse {
  readonly timeSeriesData?: readonly JsonObject[];
}

export interface CreateCollectdTimeSeriesResponse extends JsonObject {
  readonly payloadErrors?: readonly JsonObject[];
}

export interface GetNotificationChannelVerificationCodeResponse extends JsonObject {
  readonly code?: string;
}

export interface ServiceLevelObjective extends JsonObject {
  readonly name?: string;
  readonly goal?: number;
}

export interface ListServiceLevelObjectivesResponse extends PageResponse {
  readonly serviceLevelObjectives?: readonly ServiceLevelObjective[];
}

export interface Service extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListServicesResponse extends PageResponse {
  readonly services?: readonly Service[];
}

export interface Snooze extends JsonObject {
  readonly name?: string;
}

export interface ListSnoozesResponse extends PageResponse {
  readonly snoozes?: readonly Snooze[];
}

export interface UptimeCheckConfig extends JsonObject {
  readonly name?: string;
}

export interface ListUptimeCheckConfigsResponse extends PageResponse {
  readonly uptimeCheckConfigs?: readonly UptimeCheckConfig[];
}

/** Parameters of `timeSeries.list`. */
export type ListTimeSeriesParams = Params;

const DEFAULT_BASE_URL = "https://monitoring.googleapis.com";
const RETRYABLE = new Set([429, 502, 503, 504]);
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_ROUNDS = 3;

function assertPath(path: string): void {
  if (path.includes("?") || path.includes("#")) {
    throw new Error("Path must not contain a query string or fragment");
  }
  let decoded = path;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("\u0000")) {
    throw new Error("Null byte in path is not allowed");
  }
  if (decoded.includes("\\")) {
    throw new Error("Backslash in path is not allowed");
  }
  if (decoded.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("Path traversal segments are not allowed");
  }
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function cleanJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => cleanJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!FORBIDDEN.has(key)) {
        out[key] = cleanJson(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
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

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.round(Number(trimmed) * 1000);
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/** Typed client for the Google Cloud Monitoring API v3. */
export class OrchidClient {
  readonly baseUrl: string;
  private token: string | undefined;
  private readonly provider: AccessTokenProvider | undefined;
  private inflight: Promise<string> | null = null;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.accessToken;
    this.provider = options.accessTokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Number of token refreshes currently in flight (0 or 1). */
  get pendingRefreshes(): number {
    return this.inflight === null ? 0 : 1;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateAccessToken(): void {
    this.token = undefined;
  }

  /** Resolve the bearer token, collapsing concurrent callers onto one refresh. */
  async getAccessToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.provider === undefined) {
      return undefined;
    }
    if (this.inflight === null) {
      const provider = this.provider;
      const pending = (async (): Promise<string> => provider())();
      this.inflight = pending;
      try {
        const token = await pending;
        this.token = token;
        return token;
      } finally {
        if (this.inflight === pending) {
          this.inflight = null;
        }
      }
    }
    return this.inflight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertPath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          url.searchParams.append(key, entry);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Generic request function: every operation funnels through here. */
  async call<T>(
    method: string,
    path: string,
    params: Params = {},
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...params, ...options.query };
    if (this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(cleanJson(body));
    const { signal } = options;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (aborted(signal)) {
        throw new TimeoutError(this.timeoutMs);
      }
      const token = await this.getAccessToken();
      if (aborted(signal)) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const state = { timedOut: false };
      const timer = setTimeout(() => {
        state.timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const message = redact(`HTTP ${response.status} for ${method} ${path}`, [token, this.apiKey]);
        if (response.status === 401 && this.provider !== undefined && attempt < this.maxRetries) {
          this.invalidateAccessToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const after = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(after !== null && after > 0 ? Math.min(after, this.maxRetryAfterMs) : this.backoff(attempt));
          continue;
        }
        throw new ApiError(message, response.status, cleanJson(parsed));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (state.timedOut) {
          throw new TimeoutError(this.timeoutMs);
        }
        if (aborted(signal)) {
          throw error instanceof Error ? error : new Error("Request aborted by caller");
        }
        const message = error instanceof Error ? error.message : "Request failed";
        lastError = new Error(redact(message, [token, this.apiKey]));
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
