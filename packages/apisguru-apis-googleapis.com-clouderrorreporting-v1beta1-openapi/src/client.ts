/**
 * Zero-dependency TypeScript SDK for the Error Reporting API
 * (`apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/{groupName}", operationId: "clouderrorreporting.projects.groups.get" },
  { method: "PUT", path: "/v1beta1/{name}", operationId: "clouderrorreporting.projects.groups.update" },
  {
    method: "DELETE",
    path: "/v1beta1/{projectName}/events",
    operationId: "clouderrorreporting.projects.deleteEvents",
  },
  {
    method: "GET",
    path: "/v1beta1/{projectName}/events",
    operationId: "clouderrorreporting.projects.events.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{projectName}/events:report",
    operationId: "clouderrorreporting.projects.events.report",
  },
  {
    method: "GET",
    path: "/v1beta1/{projectName}/groupStats",
    operationId: "clouderrorreporting.projects.groupStats.list",
  },
];

/** Resolution status of an error group. */
export type ResolutionStatus =
  | "RESOLUTION_STATUS_UNSPECIFIED"
  | "OPEN"
  | "ACKNOWLEDGED"
  | "RESOLVED"
  | "MUTED";

/** Time range accepted by the list endpoints. */
export type TimeRangePeriod =
  | "PERIOD_UNSPECIFIED"
  | "PERIOD_1_HOUR"
  | "PERIOD_6_HOURS"
  | "PERIOD_1_DAY"
  | "PERIOD_1_WEEK"
  | "PERIOD_30_DAYS";

/** Timed-count alignment for `groupStats.list`. */
export type ErrorCountAlignment =
  | "ERROR_COUNT_ALIGNMENT_UNSPECIFIED"
  | "ALIGNMENT_EQUAL_ROUNDED"
  | "ALIGNMENT_EQUAL_AT_END";

/** Sort order for `groupStats.list`. */
export type GroupOrder =
  | "GROUP_ORDER_UNSPECIFIED"
  | "COUNT_DESC"
  | "LAST_SEEN_DESC"
  | "CREATED_DESC"
  | "AFFECTED_USERS_DESC";

/** Data format for the response. */
export type AltFormat = "json" | "media" | "proto";

/** Information related to tracking the progress on resolving the error. */
export interface TrackingIssue {
  readonly url?: string;
}

/** Description of a group of similar error events. */
export interface ErrorGroup {
  readonly groupId?: string;
  readonly name?: string;
  readonly resolutionStatus?: ResolutionStatus;
  readonly trackingIssues?: readonly TrackingIssue[];
}

/** Indicates a location in the source code of the service. */
export interface SourceLocation {
  readonly filePath?: string;
  readonly functionName?: string;
  readonly lineNumber?: number;
}

/** A reference to a particular snapshot of the source tree. */
export interface SourceReference {
  readonly repository?: string;
  readonly revisionId?: string;
}

/** HTTP request data related to a reported error. */
export interface HttpRequestContext {
  readonly method?: string;
  readonly referrer?: string;
  readonly remoteIp?: string;
  readonly responseStatusCode?: number;
  readonly url?: string;
  readonly userAgent?: string;
}

/** A description of the context in which an error occurred. */
export interface ErrorContext {
  readonly httpRequest?: HttpRequestContext;
  readonly reportLocation?: SourceLocation;
  readonly sourceReferences?: readonly SourceReference[];
  readonly user?: string;
}

/** Describes a running service that sends errors. */
export interface ServiceContext {
  readonly resourceType?: string;
  readonly service?: string;
  readonly version?: string;
}

/** An error event returned by the Error Reporting system. */
export interface ErrorEvent {
  readonly context?: ErrorContext;
  readonly eventTime?: string;
  readonly message?: string;
  readonly serviceContext?: ServiceContext;
}

/** The number of errors in a given time period. */
export interface TimedCount {
  readonly count?: string;
  readonly endTime?: string;
  readonly startTime?: string;
}

/** Data extracted for a specific group based on filter criteria. */
export interface ErrorGroupStats {
  readonly affectedServices?: readonly ServiceContext[];
  readonly affectedUsersCount?: string;
  readonly count?: string;
  readonly firstSeenTime?: string;
  readonly group?: ErrorGroup;
  readonly lastSeenTime?: string;
  readonly numAffectedServices?: number;
  readonly representative?: ErrorEvent;
  readonly timedCounts?: readonly TimedCount[];
}

/** Contains a set of requested error events. */
export interface ListEventsResponse {
  readonly errorEvents?: readonly ErrorEvent[];
  readonly nextPageToken?: string;
  readonly timeRangeBegin?: string;
}

/** Contains a set of requested error group stats. */
export interface ListGroupStatsResponse {
  readonly errorGroupStats?: readonly ErrorGroupStats[];
  readonly nextPageToken?: string;
  readonly timeRangeBegin?: string;
}

/** Response message for deleting error events. */
export type DeleteEventsResponse = Record<string, never>;

/** Response for reporting an individual error event. */
export type ReportErrorEventResponse = Record<string, never>;

/** An error event reported to the Error Reporting system. */
export interface ReportedErrorEvent {
  readonly context?: ErrorContext;
  readonly eventTime?: string;
  readonly message?: string;
  readonly serviceContext?: ServiceContext;
}

/** Query parameters shared by every operation of the API. */
export interface GlobalParams {
  readonly alt?: AltFormat;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
  readonly accessToken?: string;
  readonly xgafv?: "1" | "2";
}

/** Parameters of `GET /v1beta1/{groupName}`. */
export type GetGroupParams = GlobalParams;

/** Parameters of `PUT /v1beta1/{name}`. */
export type UpdateGroupParams = GlobalParams;

/** Parameters of `DELETE /v1beta1/{projectName}/events`. */
export type DeleteEventsParams = GlobalParams;

/** Parameters of `GET /v1beta1/{projectName}/events`. */
export interface ListEventsParams extends GlobalParams {
  readonly groupId?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly resourceType?: string;
  readonly service?: string;
  readonly version?: string;
  readonly period?: TimeRangePeriod;
}

/** Parameters of `POST /v1beta1/{projectName}/events:report`. */
export type ReportEventParams = GlobalParams;

/** Parameters of `GET /v1beta1/{projectName}/groupStats`. */
export interface ListGroupStatsParams extends GlobalParams {
  readonly alignment?: ErrorCountAlignment;
  readonly alignmentTime?: string;
  readonly groupId?: string | readonly string[];
  readonly order?: GroupOrder;
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly resourceType?: string;
  readonly service?: string;
  readonly version?: string;
  readonly period?: TimeRangePeriod;
  readonly timedCountDuration?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query value that may repeat a parameter (OpenAPI `explode: true` arrays). */
export type QueryInput = QueryValue | readonly string[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth bearer token sent as the `Authorization` header. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://clouderrorreporting.googleapis.com";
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return ok ? {} : undefined;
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

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(segment);
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}

function globalQuery(params: GlobalParams): Record<string, QueryInput> {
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
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Error Reporting API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const stats = await client.listGroupStats("projects/my-project");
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
  buildUrl(path: string, query?: Record<string, QueryInput>): URL {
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
    for (const [name, value] of Object.entries(query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(name, item);
        }
        continue;
      }
      const scalar = value as QueryValue;
      if (scalar !== undefined && scalar !== null && scalar !== "") {
        url.searchParams.set(name, String(scalar));
      }
    }
    return url;
  }

  /** `GET /v1beta1/{groupName}` — get the specified group. */
  getGroup(
    groupName: string,
    params: GetGroupParams = {},
    options: RequestOptions = {}
  ): Promise<ErrorGroup> {
    const path = expandPath("/v1beta1/{groupName}", { groupName });
    return this.request<ErrorGroup>("GET", path, globalQuery(params), undefined, options);
  }

  /** `PUT /v1beta1/{name}` — replace the data for the specified group. */
  updateGroup(
    name: string,
    body: ErrorGroup,
    params: UpdateGroupParams = {},
    options: RequestOptions = {}
  ): Promise<ErrorGroup> {
    const path = expandPath("/v1beta1/{name}", { name });
    return this.request<ErrorGroup>("PUT", path, globalQuery(params), body, options);
  }

  /** `DELETE /v1beta1/{projectName}/events` — delete all error events of a project. */
  deleteEvents(
    projectName: string,
    params: DeleteEventsParams = {},
    options: RequestOptions = {}
  ): Promise<DeleteEventsResponse> {
    const path = expandPath("/v1beta1/{projectName}/events", { projectName });
    return this.request<DeleteEventsResponse>("DELETE", path, globalQuery(params), undefined, options);
  }

  /** `GET /v1beta1/{projectName}/events` — list the specified events. */
  listEvents(
    projectName: string,
    params: ListEventsParams = {},
    options: RequestOptions = {}
  ): Promise<ListEventsResponse> {
    const path = expandPath("/v1beta1/{projectName}/events", { projectName });
    const query: Record<string, QueryInput> = {
      ...globalQuery(params),
      groupId: params.groupId,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      "serviceFilter.resourceType": params.resourceType,
      "serviceFilter.service": params.service,
      "serviceFilter.version": params.version,
      "timeRange.period": params.period,
    };
    return this.request<ListEventsResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{projectName}/events:report` — report an individual error event. */
  reportEvent(
    projectName: string,
    body: ReportedErrorEvent,
    params: ReportEventParams = {},
    options: RequestOptions = {}
  ): Promise<ReportErrorEventResponse> {
    const path = expandPath("/v1beta1/{projectName}/events:report", { projectName });
    return this.request<ReportErrorEventResponse>("POST", path, globalQuery(params), body, options);
  }

  /** `GET /v1beta1/{projectName}/groupStats` — list the specified groups. */
  listGroupStats(
    projectName: string,
    params: ListGroupStatsParams = {},
    options: RequestOptions = {}
  ): Promise<ListGroupStatsResponse> {
    const path = expandPath("/v1beta1/{projectName}/groupStats", { projectName });
    const query: Record<string, QueryInput> = {
      ...globalQuery(params),
      alignment: params.alignment,
      alignmentTime: params.alignmentTime,
      groupId: params.groupId,
      order: params.order,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      "serviceFilter.resourceType": params.resourceType,
      "serviceFilter.service": params.service,
      "serviceFilter.version": params.version,
      "timeRange.period": params.period,
      timedCountDuration: params.timedCountDuration,
    };
    return this.request<ListGroupStatsResponse>("GET", path, query, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryInput>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const withKey: Record<string, QueryInput> = { ...query };
    if (withKey.key === undefined && this.apiKey !== undefined) {
      withKey.key = this.apiKey;
    }
    const url = this.buildUrl(path, withKey);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
