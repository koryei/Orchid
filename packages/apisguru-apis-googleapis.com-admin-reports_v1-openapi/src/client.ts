/**
 * Zero-dependency TypeScript SDK for the Google Workspace Admin SDK Reports API
 * (`apisguru-apis-googleapis.com-admin-reports_v1-openapi`).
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
    method: "GET",
    path: "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}",
    operationId: "reports.activities.list",
  },
  {
    method: "POST",
    path: "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch",
    operationId: "reports.activities.watch",
  },
  {
    method: "GET",
    path: "/admin/reports/v1/usage/dates/{date}",
    operationId: "reports.customerUsageReports.get",
  },
  {
    method: "GET",
    path: "/admin/reports/v1/usage/users/{userKey}/dates/{date}",
    operationId: "reports.userUsageReport.get",
  },
  {
    method: "GET",
    path: "/admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}",
    operationId: "reports.entityUsageReports.get",
  },
  {
    method: "POST",
    path: "/admin/reports_v1/channels/stop",
    operationId: "admin.channels.stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Global Google API query parameters shared by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token (query form). */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota bucket string (max 40 characters). */
  quotaUser?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Parameters for `GET /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}`. */
export interface ActivitiesListParams extends CommonParams {
  /** Profile ID, primary email or `all`. */
  userKey: string;
  /** Application name, e.g. `admin`, `drive`, `login`. */
  applicationName: string;
  actorIpAddress?: string;
  customerId?: string;
  endTime?: string;
  eventName?: string;
  filters?: string;
  groupIdFilter?: string;
  maxResults?: number;
  orgUnitID?: string;
  pageToken?: string;
  startTime?: string;
}

/** Parameters for `POST /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch`. */
export interface ActivitiesWatchParams extends ActivitiesListParams {
  /** The notification channel to register. */
  body?: Channel;
}

/** Parameters for `GET /admin/reports/v1/usage/dates/{date}`. */
export interface CustomerUsageReportParams extends CommonParams {
  /** Report date in `yyyy-mm-dd` form (UTC-8). */
  date: string;
  customerId?: string;
  pageToken?: string;
  parameters?: string;
}

/** Parameters for `GET /admin/reports/v1/usage/users/{userKey}/dates/{date}`. */
export interface UserUsageReportParams extends CommonParams {
  userKey: string;
  date: string;
  customerId?: string;
  filters?: string;
  groupIdFilter?: string;
  maxResults?: number;
  orgUnitID?: string;
  pageToken?: string;
  parameters?: string;
}

/** Parameters for `GET /admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}`. */
export interface EntityUsageReportParams extends CommonParams {
  /** Entity type, e.g. `gplus_communities`. */
  entityType: string;
  /** Entity key or `all`. */
  entityKey: string;
  date: string;
  customerId?: string;
  filters?: string;
  maxResults?: number;
  pageToken?: string;
  parameters?: string;
}

/** Parameters for `POST /admin/reports_v1/channels/stop`. */
export interface ChannelsStopParams extends CommonParams {
  /** The channel to stop watching. */
  body: Channel;
}

/** JSON template for a collection of activities. */
export interface Activities {
  etag?: string;
  items?: Activity[];
  kind?: string;
  nextPageToken?: string;
}

/** JSON template for the activity resource. */
export interface Activity {
  actor?: { callerType?: string; email?: string; key?: string; profileId?: string };
  etag?: string;
  events?: ActivityEvent[];
  id?: { applicationName?: string; customerId?: string; time?: string; uniqueQualifier?: string };
  ipAddress?: string;
  kind?: string;
  ownerDomain?: string;
}

/** A single activity event. */
export interface ActivityEvent {
  name?: string;
  parameters?: ActivityParameter[];
  type?: string;
}

/** A parameter value pair of an activity event. */
export interface ActivityParameter {
  boolValue?: boolean;
  intValue?: string;
  messageValue?: { parameter?: NestedParameter[] };
  multiIntValue?: string[];
  multiMessageValue?: { parameter?: NestedParameter[] }[];
  multiValue?: string[];
  name?: string;
  value?: string;
}

/** JSON template for a nested report parameter. */
export interface NestedParameter {
  boolValue?: boolean;
  intValue?: string;
  multiBoolValue?: boolean[];
  multiIntValue?: string[];
  multiValue?: string[];
  name?: string;
  value?: string;
}

/** A notification channel used to watch for resource changes. */
export interface Channel {
  address?: string;
  expiration?: string;
  id?: string;
  kind?: string;
  params?: Record<string, string>;
  payload?: boolean;
  resourceId?: string;
  resourceUri?: string;
  token?: string;
  type?: string;
}

/** Collection of usage reports. */
export interface UsageReports {
  etag?: string;
  kind?: string;
  nextPageToken?: string;
  usageReports?: UsageReport[];
  warnings?: { code?: string; data?: { key?: string; value?: string }[]; message?: string }[];
}

/** JSON template for a usage report. */
export interface UsageReport {
  date?: string;
  entity?: { customerId?: string; entityId?: string; profileId?: string; type?: string; userEmail?: string };
  etag?: string;
  kind?: string;
  parameters?: UsageParameter[];
}

/** A parameter of a usage report. */
export interface UsageParameter {
  boolValue?: boolean;
  datetimeValue?: string;
  intValue?: string;
  msgValue?: Record<string, unknown>[];
  name?: string;
  stringValue?: string;
}

const DEFAULT_BASE_URL = "https://admin.googleapis.com";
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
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

function withCommon(params: CommonParams, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  return { ...commonQuery(params), ...extra };
}

/**
 * Typed client for the Admin SDK Reports API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const report = await client.activitiesList({ userKey: "all", applicationName: "admin" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /** `GET /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}`. */
  async activitiesList(params: ActivitiesListParams, options: RequestOptions = {}): Promise<Activities> {
    return this.request<Activities>(
      "GET",
      "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}",
      { userKey: params.userKey, applicationName: params.applicationName },
      withCommon(params, {
        actorIpAddress: params.actorIpAddress,
        customerId: params.customerId,
        endTime: params.endTime,
        eventName: params.eventName,
        filters: params.filters,
        groupIdFilter: params.groupIdFilter,
        maxResults: params.maxResults,
        orgUnitID: params.orgUnitID,
        pageToken: params.pageToken,
        startTime: params.startTime,
      }),
      undefined,
      options
    );
  }

  /** `POST /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch`. */
  async activitiesWatch(params: ActivitiesWatchParams, options: RequestOptions = {}): Promise<Channel> {
    return this.request<Channel>(
      "POST",
      "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch",
      { userKey: params.userKey, applicationName: params.applicationName },
      withCommon(params, {
        actorIpAddress: params.actorIpAddress,
        customerId: params.customerId,
        endTime: params.endTime,
        eventName: params.eventName,
        filters: params.filters,
        groupIdFilter: params.groupIdFilter,
        maxResults: params.maxResults,
        orgUnitID: params.orgUnitID,
        pageToken: params.pageToken,
        startTime: params.startTime,
      }),
      params.body,
      options
    );
  }

  /** `GET /admin/reports/v1/usage/dates/{date}`. */
  async customerUsageReportGet(
    params: CustomerUsageReportParams,
    options: RequestOptions = {}
  ): Promise<UsageReports> {
    return this.request<UsageReports>(
      "GET",
      "/admin/reports/v1/usage/dates/{date}",
      { date: params.date },
      withCommon(params, {
        customerId: params.customerId,
        pageToken: params.pageToken,
        parameters: params.parameters,
      }),
      undefined,
      options
    );
  }

  /** `GET /admin/reports/v1/usage/users/{userKey}/dates/{date}`. */
  async userUsageReportGet(params: UserUsageReportParams, options: RequestOptions = {}): Promise<UsageReports> {
    return this.request<UsageReports>(
      "GET",
      "/admin/reports/v1/usage/users/{userKey}/dates/{date}",
      { userKey: params.userKey, date: params.date },
      withCommon(params, {
        customerId: params.customerId,
        filters: params.filters,
        groupIdFilter: params.groupIdFilter,
        maxResults: params.maxResults,
        orgUnitID: params.orgUnitID,
        pageToken: params.pageToken,
        parameters: params.parameters,
      }),
      undefined,
      options
    );
  }

  /** `GET /admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}`. */
  async entityUsageReportGet(
    params: EntityUsageReportParams,
    options: RequestOptions = {}
  ): Promise<UsageReports> {
    return this.request<UsageReports>(
      "GET",
      "/admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}",
      { entityType: params.entityType, entityKey: params.entityKey, date: params.date },
      withCommon(params, {
        customerId: params.customerId,
        filters: params.filters,
        maxResults: params.maxResults,
        pageToken: params.pageToken,
        parameters: params.parameters,
      }),
      undefined,
      options
    );
  }

  /** `POST /admin/reports_v1/channels/stop`. */
  async channelsStop(params: ChannelsStopParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/admin/reports_v1/channels/stop",
      {},
      withCommon(params, {}),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const finalQuery: Record<string, QueryValue> = { ...query };
    if (finalQuery.key === undefined && this.apiKey !== undefined) {
      finalQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, finalQuery);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
