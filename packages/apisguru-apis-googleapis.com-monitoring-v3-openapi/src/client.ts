/**
 * Zero-dependency TypeScript SDK for the Google Cloud Monitoring API v3
 * (`apisguru-apis-googleapis.com-monitoring-v3-openapi`).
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
  { method: "GET", path: "/v3/uptimeCheckIps", operationId: "monitoring.uptimeCheckIps.list" },
  { method: "DELETE", path: "/v3/{name}", operationId: "monitoring.services.serviceLevelObjectives.delete" },
  { method: "GET", path: "/v3/{name}", operationId: "monitoring.services.serviceLevelObjectives.get" },
  { method: "PATCH", path: "/v3/{name}", operationId: "monitoring.services.serviceLevelObjectives.patch" },
  { method: "PUT", path: "/v3/{name}", operationId: "monitoring.projects.groups.update" },
  { method: "GET", path: "/v3/{name}/alertPolicies", operationId: "monitoring.projects.alertPolicies.list" },
  { method: "POST", path: "/v3/{name}/alertPolicies", operationId: "monitoring.projects.alertPolicies.create" },
  {
    method: "POST",
    path: "/v3/{name}/collectdTimeSeries",
    operationId: "monitoring.projects.collectdTimeSeries.create",
  },
  { method: "GET", path: "/v3/{name}/groups", operationId: "monitoring.projects.groups.list" },
  { method: "POST", path: "/v3/{name}/groups", operationId: "monitoring.projects.groups.create" },
  { method: "GET", path: "/v3/{name}/members", operationId: "monitoring.projects.groups.members.list" },
  { method: "GET", path: "/v3/{name}/metricDescriptors", operationId: "monitoring.projects.metricDescriptors.list" },
  {
    method: "POST",
    path: "/v3/{name}/metricDescriptors",
    operationId: "monitoring.projects.metricDescriptors.create",
  },
  {
    method: "GET",
    path: "/v3/{name}/monitoredResourceDescriptors",
    operationId: "monitoring.projects.monitoredResourceDescriptors.list",
  },
  {
    method: "GET",
    path: "/v3/{name}/notificationChannelDescriptors",
    operationId: "monitoring.projects.notificationChannelDescriptors.list",
  },
  {
    method: "GET",
    path: "/v3/{name}/notificationChannels",
    operationId: "monitoring.projects.notificationChannels.list",
  },
  {
    method: "POST",
    path: "/v3/{name}/notificationChannels",
    operationId: "monitoring.projects.notificationChannels.create",
  },
  { method: "GET", path: "/v3/{name}/timeSeries", operationId: "monitoring.projects.timeSeries.list" },
  { method: "POST", path: "/v3/{name}/timeSeries", operationId: "monitoring.projects.timeSeries.create" },
  {
    method: "POST",
    path: "/v3/{name}/timeSeries:createService",
    operationId: "monitoring.projects.timeSeries.createService",
  },
  { method: "POST", path: "/v3/{name}/timeSeries:query", operationId: "monitoring.projects.timeSeries.query" },
  {
    method: "POST",
    path: "/v3/{name}:getVerificationCode",
    operationId: "monitoring.projects.notificationChannels.getVerificationCode",
  },
  {
    method: "POST",
    path: "/v3/{name}:sendVerificationCode",
    operationId: "monitoring.projects.notificationChannels.sendVerificationCode",
  },
  { method: "POST", path: "/v3/{name}:verify", operationId: "monitoring.projects.notificationChannels.verify" },
  {
    method: "GET",
    path: "/v3/{parent}/serviceLevelObjectives",
    operationId: "monitoring.services.serviceLevelObjectives.list",
  },
  {
    method: "POST",
    path: "/v3/{parent}/serviceLevelObjectives",
    operationId: "monitoring.services.serviceLevelObjectives.create",
  },
  { method: "GET", path: "/v3/{parent}/services", operationId: "monitoring.services.list" },
  { method: "POST", path: "/v3/{parent}/services", operationId: "monitoring.services.create" },
  { method: "GET", path: "/v3/{parent}/snoozes", operationId: "monitoring.projects.snoozes.list" },
  { method: "POST", path: "/v3/{parent}/snoozes", operationId: "monitoring.projects.snoozes.create" },
  { method: "GET", path: "/v3/{parent}/uptimeCheckConfigs", operationId: "monitoring.projects.uptimeCheckConfigs.list" },
  {
    method: "POST",
    path: "/v3/{parent}/uptimeCheckConfigs",
    operationId: "monitoring.projects.uptimeCheckConfigs.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Arbitrary JSON object, used for request payloads. */
export type JsonObject = { readonly [key: string]: unknown };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Supplies (and refreshes) an OAuth 2.0 access token. Concurrent callers share one in-flight refresh. */
export type AccessTokenProvider = () => Promise<string> | string;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://monitoring.googleapis.com`. */
  baseUrl?: string;
  /** Optional OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Optional single-flight OAuth token provider used when no `accessToken` is cached. */
  accessTokenProvider?: AccessTokenProvider;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a `Retry-After` delay in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters (e.g. `$.xgafv`, `alt`, `prettyPrint`, `quotaUser`). */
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

/** IP address metadata for an uptime checker. */
export interface UptimeCheckIp {
  readonly region?: string;
  readonly location?: string;
  readonly ipAddress?: string;
  readonly [key: string]: unknown;
}

/** Response of `uptimeCheckIps.list`. */
export interface ListUptimeCheckIpsResponse extends PageResponse {
  readonly uptimeCheckIps?: readonly UptimeCheckIp[];
  readonly [key: string]: unknown;
}

/** A monitored resource identity. */
export interface MonitoredResource {
  readonly type?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly [key: string]: unknown;
}

/** A metric identity. */
export interface Metric {
  readonly type?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly [key: string]: unknown;
}

/** A single time series. */
export interface TimeSeries {
  readonly metric?: Metric;
  readonly resource?: MonitoredResource;
  readonly metricKind?: string;
  readonly valueType?: string;
  readonly unit?: string;
  readonly points?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** An alerting policy. */
export interface AlertPolicy {
  readonly name?: string;
  readonly displayName?: string;
  readonly enabled?: boolean;
  readonly combiner?: string;
  readonly conditions?: readonly JsonObject[];
  readonly notificationChannels?: readonly string[];
  readonly [key: string]: unknown;
}

/** Response of `alertPolicies.list`. */
export interface ListAlertPoliciesResponse extends PageResponse {
  readonly alertPolicies?: readonly AlertPolicy[];
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** A dynamic group of monitored resources. */
export interface Group {
  readonly name?: string;
  readonly displayName?: string;
  readonly filter?: string;
  readonly isCluster?: boolean;
  readonly parentName?: string;
  readonly [key: string]: unknown;
}

/** Response of `groups.list`. */
export interface ListGroupsResponse extends PageResponse {
  readonly group?: readonly Group[];
  readonly [key: string]: unknown;
}

/** Response of `groups.members.list`. */
export interface ListGroupMembersResponse extends PageResponse {
  readonly members?: readonly MonitoredResource[];
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** A metric descriptor. */
export interface MetricDescriptor {
  readonly name?: string;
  readonly type?: string;
  readonly metricKind?: string;
  readonly valueType?: string;
  readonly unit?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly [key: string]: unknown;
}

/** Response of `metricDescriptors.list`. */
export interface ListMetricDescriptorsResponse extends PageResponse {
  readonly metricDescriptors?: readonly MetricDescriptor[];
  readonly [key: string]: unknown;
}

/** A monitored resource descriptor. */
export interface MonitoredResourceDescriptor {
  readonly name?: string;
  readonly type?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

/** Response of `monitoredResourceDescriptors.list`. */
export interface ListMonitoredResourceDescriptorsResponse extends PageResponse {
  readonly resourceDescriptors?: readonly MonitoredResourceDescriptor[];
  readonly [key: string]: unknown;
}

/** A notification channel descriptor. */
export interface NotificationChannelDescriptor {
  readonly name?: string;
  readonly type?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

/** Response of `notificationChannelDescriptors.list`. */
export interface ListNotificationChannelDescriptorsResponse extends PageResponse {
  readonly channelDescriptors?: readonly NotificationChannelDescriptor[];
  readonly [key: string]: unknown;
}

/** A notification channel. */
export interface NotificationChannel {
  readonly name?: string;
  readonly type?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly enabled?: boolean;
  readonly labels?: Readonly<Record<string, string>>;
  readonly userLabels?: Readonly<Record<string, string>>;
  readonly verificationStatus?: string;
  readonly [key: string]: unknown;
}

/** Response of `notificationChannels.list`. */
export interface ListNotificationChannelsResponse extends PageResponse {
  readonly notificationChannels?: readonly NotificationChannel[];
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** Response of `timeSeries.list`. */
export interface ListTimeSeriesResponse extends PageResponse {
  readonly timeSeries?: readonly TimeSeries[];
  readonly unit?: string;
  readonly executionErrors?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** Response of `timeSeries.query`. */
export interface QueryTimeSeriesResponse extends PageResponse {
  readonly timeSeriesDescriptor?: JsonObject;
  readonly timeSeriesData?: readonly JsonObject[];
  readonly partialErrors?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** Request payload of `timeSeries.query`. */
export interface QueryTimeSeriesRequest extends JsonObject {
  readonly query?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Request payload of `timeSeries.create` and `timeSeries.createService`. */
export interface CreateTimeSeriesRequest extends JsonObject {
  readonly timeSeries?: readonly TimeSeries[];
}

/** Request payload of `collectdTimeSeries.create`. */
export interface CreateCollectdTimeSeriesRequest extends JsonObject {
  readonly resource?: MonitoredResource;
  readonly collectdVersion?: string;
  readonly collectdPayloads?: readonly JsonObject[];
}

/** Response of `collectdTimeSeries.create`. */
export interface CreateCollectdTimeSeriesResponse {
  readonly payloadErrors?: readonly JsonObject[];
  readonly summary?: JsonObject;
  readonly [key: string]: unknown;
}

/** Response of `notificationChannels.getVerificationCode`. */
export interface GetNotificationChannelVerificationCodeResponse {
  readonly code?: string;
  readonly expireTime?: string;
  readonly [key: string]: unknown;
}

/** Request payload of `notificationChannels.getVerificationCode`. */
export interface GetNotificationChannelVerificationCodeRequest extends JsonObject {
  readonly expireTime?: string;
}

/** Request payload of `notificationChannels.verify`. */
export interface VerifyNotificationChannelRequest extends JsonObject {
  readonly code?: string;
}

/** A Service-Level Objective. */
export interface ServiceLevelObjective {
  readonly name?: string;
  readonly displayName?: string;
  readonly goal?: number;
  readonly calendarPeriod?: string;
  readonly rollingPeriod?: string;
  readonly serviceLevelIndicator?: JsonObject;
  readonly userLabels?: Readonly<Record<string, string>>;
  readonly [key: string]: unknown;
}

/** Response of `serviceLevelObjectives.list`. */
export interface ListServiceLevelObjectivesResponse extends PageResponse {
  readonly serviceLevelObjectives?: readonly ServiceLevelObjective[];
  readonly [key: string]: unknown;
}

/** A monitored service. */
export interface Service {
  readonly name?: string;
  readonly displayName?: string;
  readonly userLabels?: Readonly<Record<string, string>>;
  readonly telemetry?: JsonObject;
  readonly [key: string]: unknown;
}

/** Response of `services.list`. */
export interface ListServicesResponse extends PageResponse {
  readonly services?: readonly Service[];
  readonly [key: string]: unknown;
}

/** A Snooze that suppresses matching alerts. */
export interface Snooze {
  readonly name?: string;
  readonly displayName?: string;
  readonly criteria?: JsonObject;
  readonly interval?: JsonObject;
  readonly [key: string]: unknown;
}

/** Response of `snoozes.list`. */
export interface ListSnoozesResponse extends PageResponse {
  readonly snoozes?: readonly Snooze[];
  readonly [key: string]: unknown;
}

/** An uptime check configuration. */
export interface UptimeCheckConfig {
  readonly name?: string;
  readonly displayName?: string;
  readonly period?: string;
  readonly timeout?: string;
  readonly httpCheck?: JsonObject;
  readonly tcpCheck?: JsonObject;
  readonly monitoredResource?: MonitoredResource;
  readonly [key: string]: unknown;
}

/** Response of `uptimeCheckConfigs.list`. */
export interface ListUptimeCheckConfigsResponse extends PageResponse {
  readonly uptimeCheckConfigs?: readonly UptimeCheckConfig[];
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** Parameters of `timeSeries.list`. */
export interface ListTimeSeriesParams {
  filter?: string;
  intervalEndTime?: string;
  intervalStartTime?: string;
  aggregationAlignmentPeriod?: string;
  aggregationCrossSeriesReducer?: string;
  aggregationGroupByFields?: readonly string[];
  aggregationPerSeriesAligner?: string;
  secondaryAggregationAlignmentPeriod?: string;
  secondaryAggregationCrossSeriesReducer?: string;
  secondaryAggregationGroupByFields?: readonly string[];
  secondaryAggregationPerSeriesAligner?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: string;
}

const DEFAULT_BASE_URL = "https://monitoring.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_JSON_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 32;
const MAX_DECODE_ROUNDS = 3;

function enc(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function decodePath(path: string): string {
  let current = path;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafePath(path: string): void {
  if (path.includes("?") || path.includes("#")) {
    throw new Error("Path must not contain a query string or fragment");
  }
  const decoded = decodePath(path);
  if (decoded.includes("\u0000")) {
    throw new Error("Null byte in path is not allowed");
  }
  if (decoded.includes("\\")) {
    throw new Error("Backslash in path is not allowed");
  }
  const segments = decoded.split("/");
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    throw new Error("Path traversal segments are not allowed");
  }
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`Payload nesting exceeds ${MAX_JSON_DEPTH} levels`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJsonValue(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let redacted = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      redacted = redacted.split(secret).join("[REDACTED]");
    }
  }
  return redacted;
}

function redactError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  const message = error instanceof Error ? error.message : "Request failed";
  return new Error(redactSecrets(message, secrets));
}

function isAborted(signal: AbortSignal | undefined): boolean {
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
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}

/**
 * Typed client for the Google Cloud Monitoring API v3.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const ips = await client.listUptimeCheckIps();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly accessTokenProvider: AccessTokenProvider | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.accessTokenProvider = options.accessTokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Number of token refreshes currently in flight (0 or 1) — the single-flight invariant. */
  get pendingRefreshes(): number {
    return this.refreshInFlight === null ? 0 : 1;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateAccessToken(): void {
    this.accessToken = undefined;
  }

  /**
   * Resolve the bearer token, collapsing concurrent callers onto one refresh.
   * A failed refresh clears the shared promise so later callers can retry.
   */
  async getAccessToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.accessTokenProvider === undefined) {
      return undefined;
    }
    if (this.refreshInFlight === null) {
      const provider = this.accessTokenProvider;
      const pending = (async (): Promise<string> => provider())();
      this.refreshInFlight = pending;
      try {
        const token = await pending;
        this.accessToken = token;
        return token;
      } finally {
        if (this.refreshInFlight === pending) {
          this.refreshInFlight = null;
        }
      }
    }
    return this.refreshInFlight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseOrigin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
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

  /** `GET /v3/uptimeCheckIps` — list the IP addresses uptime checkers run from. */
  async listUptimeCheckIps(
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListUptimeCheckIpsResponse> {
    return this.request("GET", "/v3/uptimeCheckIps", {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `DELETE /v3/{name}` — delete the given ServiceLevelObjective. */
  async deleteServiceLevelObjective(
    name: string,
    params: { force?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request("DELETE", `/v3/${enc(name)}`, {
      query: { force: params.force, ...options.query },
      options,
    });
  }

  /** `GET /v3/{name}` — get a ServiceLevelObjective by name. */
  async getServiceLevelObjective(
    name: string,
    params: { view?: string } = {},
    options: RequestOptions = {}
  ): Promise<ServiceLevelObjective> {
    return this.request("GET", `/v3/${enc(name)}`, {
      query: { view: params.view, ...options.query },
      options,
    });
  }

  /** `PATCH /v3/{name}` — update the given ServiceLevelObjective. */
  async patchServiceLevelObjective(
    name: string,
    body: JsonObject,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<ServiceLevelObjective> {
    return this.request("PATCH", `/v3/${enc(name)}`, {
      query: { updateMask: params.updateMask, ...options.query },
      body,
      options,
    });
  }

  /** `PUT /v3/{name}` — update an existing group. */
  async updateGroup(
    name: string,
    body: JsonObject,
    params: { validateOnly?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.request("PUT", `/v3/${enc(name)}`, {
      query: { validateOnly: params.validateOnly, ...options.query },
      body,
      options,
    });
  }

  /** `GET /v3/{name}/alertPolicies` — list the alerting policies of a workspace. */
  async listAlertPolicies(
    name: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListAlertPoliciesResponse> {
    return this.request("GET", `/v3/${enc(name)}/alertPolicies`, {
      query: {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** `POST /v3/{name}/alertPolicies` — create a new alerting policy. */
  async createAlertPolicy(name: string, body: JsonObject, options: RequestOptions = {}): Promise<AlertPolicy> {
    return this.request("POST", `/v3/${enc(name)}/alertPolicies`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}/collectdTimeSeries` — write collectd payloads. */
  async createCollectdTimeSeries(
    name: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<CreateCollectdTimeSeriesResponse> {
    return this.request("POST", `/v3/${enc(name)}/collectdTimeSeries`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `GET /v3/{name}/groups` — list the existing groups. */
  async listGroups(
    name: string,
    params: {
      ancestorsOfGroup?: string;
      childrenOfGroup?: string;
      descendantsOfGroup?: string;
      pageSize?: number;
      pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListGroupsResponse> {
    return this.request("GET", `/v3/${enc(name)}/groups`, {
      query: {
        ancestorsOfGroup: params.ancestorsOfGroup,
        childrenOfGroup: params.childrenOfGroup,
        descendantsOfGroup: params.descendantsOfGroup,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** `POST /v3/{name}/groups` — create a new group. */
  async createGroup(
    name: string,
    body: JsonObject,
    params: { validateOnly?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.request("POST", `/v3/${enc(name)}/groups`, {
      query: { validateOnly: params.validateOnly, ...options.query },
      body,
      options,
    });
  }

  /** `GET /v3/{name}/members` — list the monitored resources of a group. */
  async listGroupMembers(
    name: string,
    params: {
      filter?: string;
      intervalEndTime?: string;
      intervalStartTime?: string;
      pageSize?: number;
      pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListGroupMembersResponse> {
    return this.request("GET", `/v3/${enc(name)}/members`, {
      query: {
        filter: params.filter,
        "interval.endTime": params.intervalEndTime,
        "interval.startTime": params.intervalStartTime,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** `GET /v3/{name}/metricDescriptors` — list metric descriptors matching a filter. */
  async listMetricDescriptors(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListMetricDescriptorsResponse> {
    return this.request("GET", `/v3/${enc(name)}/metricDescriptors`, {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `POST /v3/{name}/metricDescriptors` — create a metric descriptor. */
  async createMetricDescriptor(
    name: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<MetricDescriptor> {
    return this.request("POST", `/v3/${enc(name)}/metricDescriptors`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `GET /v3/{name}/monitoredResourceDescriptors` — list monitored resource descriptors. */
  async listMonitoredResourceDescriptors(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListMonitoredResourceDescriptorsResponse> {
    return this.request("GET", `/v3/${enc(name)}/monitoredResourceDescriptors`, {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `GET /v3/{name}/notificationChannelDescriptors` — list supported channel types. */
  async listNotificationChannelDescriptors(
    name: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListNotificationChannelDescriptorsResponse> {
    return this.request("GET", `/v3/${enc(name)}/notificationChannelDescriptors`, {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `GET /v3/{name}/notificationChannels` — list the notification channels of a project. */
  async listNotificationChannels(
    name: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListNotificationChannelsResponse> {
    return this.request("GET", `/v3/${enc(name)}/notificationChannels`, {
      query: {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** `POST /v3/{name}/notificationChannels` — create a notification channel. */
  async createNotificationChannel(
    name: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NotificationChannel> {
    return this.request("POST", `/v3/${enc(name)}/notificationChannels`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `GET /v3/{name}/timeSeries` — list time series matching a filter. */
  async listTimeSeries(
    name: string,
    params: ListTimeSeriesParams = {},
    options: RequestOptions = {}
  ): Promise<ListTimeSeriesResponse> {
    return this.request("GET", `/v3/${enc(name)}/timeSeries`, {
      query: {
        filter: params.filter,
        "interval.endTime": params.intervalEndTime,
        "interval.startTime": params.intervalStartTime,
        "aggregation.alignmentPeriod": params.aggregationAlignmentPeriod,
        "aggregation.crossSeriesReducer": params.aggregationCrossSeriesReducer,
        "aggregation.groupByFields": params.aggregationGroupByFields,
        "aggregation.perSeriesAligner": params.aggregationPerSeriesAligner,
        "secondaryAggregation.alignmentPeriod": params.secondaryAggregationAlignmentPeriod,
        "secondaryAggregation.crossSeriesReducer": params.secondaryAggregationCrossSeriesReducer,
        "secondaryAggregation.groupByFields": params.secondaryAggregationGroupByFields,
        "secondaryAggregation.perSeriesAligner": params.secondaryAggregationPerSeriesAligner,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
        ...options.query,
      },
      options,
    });
  }

  /** `POST /v3/{name}/timeSeries` — create or add data to time series. */
  async createTimeSeries(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Empty> {
    return this.request("POST", `/v3/${enc(name)}/timeSeries`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}/timeSeries:createService` — write service time series. */
  async createServiceTimeSeries(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Empty> {
    return this.request("POST", `/v3/${enc(name)}/timeSeries:createService`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}/timeSeries:query` — query time series with Monitoring Query Language. */
  async queryTimeSeries(
    name: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<QueryTimeSeriesResponse> {
    return this.request("POST", `/v3/${enc(name)}/timeSeries:query`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}:getVerificationCode` — request a channel verification code. */
  async getNotificationChannelVerificationCode(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<GetNotificationChannelVerificationCodeResponse> {
    return this.request("POST", `/v3/${enc(name)}:getVerificationCode`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}:sendVerificationCode` — send a verification code to a channel. */
  async sendNotificationChannelVerificationCode(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request("POST", `/v3/${enc(name)}:sendVerificationCode`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `POST /v3/{name}:verify` — verify a notification channel with its code. */
  async verifyNotificationChannel(
    name: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NotificationChannel> {
    return this.request("POST", `/v3/${enc(name)}:verify`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `GET /v3/{parent}/serviceLevelObjectives` — list SLOs of a service. */
  async listServiceLevelObjectives(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string; view?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListServiceLevelObjectivesResponse> {
    return this.request("GET", `/v3/${enc(parent)}/serviceLevelObjectives`, {
      query: {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
        ...options.query,
      },
      options,
    });
  }

  /** `POST /v3/{parent}/serviceLevelObjectives` — create an SLO for a service. */
  async createServiceLevelObjective(
    parent: string,
    body: JsonObject,
    params: { serviceLevelObjectiveId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ServiceLevelObjective> {
    return this.request("POST", `/v3/${enc(parent)}/serviceLevelObjectives`, {
      query: { serviceLevelObjectiveId: params.serviceLevelObjectiveId, ...options.query },
      body,
      options,
    });
  }

  /** `GET /v3/{parent}/services` — list services for a metrics scope. */
  async listServices(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    return this.request("GET", `/v3/${enc(parent)}/services`, {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `POST /v3/{parent}/services` — create a service. */
  async createService(
    parent: string,
    body: JsonObject,
    params: { serviceId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Service> {
    return this.request("POST", `/v3/${enc(parent)}/services`, {
      query: { serviceId: params.serviceId, ...options.query },
      body,
      options,
    });
  }

  /** `GET /v3/{parent}/snoozes` — list the Snoozes of a project. */
  async listSnoozes(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListSnoozesResponse> {
    return this.request("GET", `/v3/${enc(parent)}/snoozes`, {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `POST /v3/{parent}/snoozes` — create a Snooze. */
  async createSnooze(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Snooze> {
    return this.request("POST", `/v3/${enc(parent)}/snoozes`, {
      query: options.query,
      body,
      options,
    });
  }

  /** `GET /v3/{parent}/uptimeCheckConfigs` — list uptime check configurations. */
  async listUptimeCheckConfigs(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListUptimeCheckConfigsResponse> {
    return this.request("GET", `/v3/${enc(parent)}/uptimeCheckConfigs`, {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      options,
    });
  }

  /** `POST /v3/{parent}/uptimeCheckConfigs` — create an uptime check configuration. */
  async createUptimeCheckConfig(
    parent: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<UptimeCheckConfig> {
    return this.request("POST", `/v3/${enc(parent)}/uptimeCheckConfigs`, {
      query: options.query,
      body,
      options,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: JsonObject; options: RequestOptions }
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...init.query };
    if (this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const payload = init.body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(init.body));
    const { options } = init;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new TimeoutError(this.timeoutMs);
      }
      const token = await this.getAccessToken();
      if (isAborted(options.signal)) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const state: { timedOut: boolean } = { timedOut: false };
      const timer = setTimeout(() => {
        state.timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        const message = redactSecrets(`HTTP ${response.status} for ${method} ${path}`, [token, this.apiKey]);
        if (response.status === 401 && this.accessTokenProvider !== undefined && attempt < this.maxRetries) {
          this.invalidateAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(message, response.status, sanitizeJsonValue(parsed));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (state.timedOut) {
          throw new TimeoutError(this.timeoutMs);
        }
        if (isAborted(options.signal)) {
          throw error instanceof Error ? error : new Error("Request aborted by caller");
        }
        lastError = redactError(error, [token, this.apiKey]);
        if (attempt < this.maxRetries) {
          await sleep(this.backoffDelay(attempt));
          continue;
        }
        throw lastError;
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

  private backoffDelay(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null && retryAfter > 0) {
      return Math.min(retryAfter, this.maxRetryAfterMs);
    }
    return this.backoffDelay(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
