/**
 * Zero-dependency TypeScript SDK for the Chrome Management API
 * (`apisguru-apis-googleapis.com-chromemanagement-v1-openapi`).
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
  { method: "GET", path: "/v1/{customer}/apps:countChromeAppRequests", operationId: "chromemanagement.customers.apps.countChromeAppRequests" },
  { method: "GET", path: "/v1/{customer}/reports:countChromeBrowsersNeedingAttention", operationId: "chromemanagement.customers.reports.countChromeBrowsersNeedingAttention" },
  { method: "GET", path: "/v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate", operationId: "chromemanagement.customers.reports.countChromeDevicesReachingAutoExpirationDate" },
  { method: "GET", path: "/v1/{customer}/reports:countChromeDevicesThatNeedAttention", operationId: "chromemanagement.customers.reports.countChromeDevicesThatNeedAttention" },
  { method: "GET", path: "/v1/{customer}/reports:countChromeHardwareFleetDevices", operationId: "chromemanagement.customers.reports.countChromeHardwareFleetDevices" },
  { method: "GET", path: "/v1/{customer}/reports:countChromeVersions", operationId: "chromemanagement.customers.reports.countChromeVersions" },
  { method: "GET", path: "/v1/{customer}/reports:countInstalledApps", operationId: "chromemanagement.customers.reports.countInstalledApps" },
  { method: "GET", path: "/v1/{customer}/reports:countPrintJobsByPrinter", operationId: "chromemanagement.customers.reports.countPrintJobsByPrinter" },
  { method: "GET", path: "/v1/{customer}/reports:countPrintJobsByUser", operationId: "chromemanagement.customers.reports.countPrintJobsByUser" },
  { method: "GET", path: "/v1/{customer}/reports:enumeratePrintJobs", operationId: "chromemanagement.customers.reports.enumeratePrintJobs" },
  { method: "GET", path: "/v1/{customer}/reports:findInstalledAppDevices", operationId: "chromemanagement.customers.reports.findInstalledAppDevices" },
  { method: "DELETE", path: "/v1/{name}", operationId: "chromemanagement.customers.telemetry.notificationConfigs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "chromemanagement.customers.telemetry.users.get" },
  { method: "GET", path: "/v1/{parent}/telemetry/devices", operationId: "chromemanagement.customers.telemetry.devices.list" },
  { method: "GET", path: "/v1/{parent}/telemetry/events", operationId: "chromemanagement.customers.telemetry.events.list" },
  { method: "GET", path: "/v1/{parent}/telemetry/notificationConfigs", operationId: "chromemanagement.customers.telemetry.notificationConfigs.list" },
  { method: "POST", path: "/v1/{parent}/telemetry/notificationConfigs", operationId: "chromemanagement.customers.telemetry.notificationConfigs.create" },
  { method: "GET", path: "/v1/{parent}/telemetry/users", operationId: "chromemanagement.customers.telemetry.users.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON payload returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Generic JSON object document (Google discovery responses are sparse objects). */
export type JsonObject = { [key: string]: JsonValue };

/** The app types accepted by app-detail filters. */
export type AppType = "APP_TYPE_UNSPECIFIED" | "EXTENSION" | "APP" | "THEME" | "HOSTED_APP" | "ANDROID_APP";

/** The common Google discovery query parameters attached to every operation. */
export interface GoogleQueryParams {
  /** V1 error format: "1" or "2". */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: json, media or proto. */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking string for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (raw or multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol (media or multipart). */
  uploadType?: string;
}

/** Request body of `telemetry.notificationConfigs.create`. */
export interface TelemetryNotificationConfigInput {
  /** Pub/Sub topic receiving the notifications. */
  googleCloudPubsubTopic?: string;
  /** Filter narrowing which telemetry data triggers a notification. */
  filter?: {
    deviceId?: string;
    deviceOrgUnitId?: string;
    userEmail?: string;
    userOrgUnitId?: string;
    telemetryEventNotificationFilter?: { eventTypes?: string[] };
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `access_token` when no per-call token is given. */
  bearerToken?: string;
  /** API key sent as the `key` query parameter when none is given per call. */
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

const DEFAULT_BASE_URL = "https://chromemanagement.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (segment.includes("/")) {
    // Google resource names legitimately contain slashes: customers/{id}/telemetry/...
    return segment
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/");
  }
  return encodeURIComponent(segment);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value);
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

function pick<T extends object>(source: T, keys: readonly (keyof T & string)[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of keys) {
    const value: unknown = source[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Per-request descriptor shared by every generated method. */
interface CallSpec {
  readonly method: string;
  readonly template: string;
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
}

/**
 * Typed client for the Chrome Management API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.CHROME_TOKEN });
 * const devices = await client.telemetryDevicesList("customers/my_customer", { readMask: "deviceId" });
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
    this.accessToken = options.bearerToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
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

  /** `GET /v1/{customer}/apps:countChromeAppRequests` — summary of app installation requests. */
  async appsCountChromeAppRequests(
    customer: string,
    params: { orderBy?: string; orgUnitId?: string; pageSize?: number; pageToken?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/apps:countChromeAppRequests",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["orderBy", "orgUnitId", "pageSize", "pageToken"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countChromeBrowsersNeedingAttention` — browsers needing attention. */
  async reportsCountChromeBrowsersNeedingAttention(
    customer: string,
    params: { orgUnitId?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countChromeBrowsersNeedingAttention",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["orgUnitId"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate` — devices expiring per month. */
  async reportsCountChromeDevicesReachingAutoExpirationDate(
    customer: string,
    params: { maxAueDate?: string; minAueDate?: string; orgUnitId?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["maxAueDate", "minAueDate", "orgUnitId"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countChromeDevicesThatNeedAttention` — devices that need attention. */
  async reportsCountChromeDevicesThatNeedAttention(
    customer: string,
    params: { orgUnitId?: string; readMask?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countChromeDevicesThatNeedAttention",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["orgUnitId", "readMask"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countChromeHardwareFleetDevices` — hardware specification counts. */
  async reportsCountChromeHardwareFleetDevices(
    customer: string,
    params: { orgUnitId?: string; readMask?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countChromeHardwareFleetDevices",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["orgUnitId", "readMask"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countChromeVersions` — installed Chrome versions. */
  async reportsCountChromeVersions(
    customer: string,
    params: { filter?: string; orgUnitId?: string; pageSize?: number; pageToken?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countChromeVersions",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "orgUnitId", "pageSize", "pageToken"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countInstalledApps` — app installations. */
  async reportsCountInstalledApps(
    customer: string,
    params: { filter?: string; orderBy?: string; orgUnitId?: string; pageSize?: number; pageToken?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countInstalledApps",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "orderBy", "orgUnitId", "pageSize", "pageToken"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countPrintJobsByPrinter` — printing summary per printer. */
  async reportsCountPrintJobsByPrinter(
    customer: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; printerOrgUnitId?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countPrintJobsByPrinter",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "orderBy", "pageSize", "pageToken", "printerOrgUnitId"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:countPrintJobsByUser` — printing summary per user. */
  async reportsCountPrintJobsByUser(
    customer: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; printerOrgUnitId?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:countPrintJobsByUser",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "orderBy", "pageSize", "pageToken", "printerOrgUnitId"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:enumeratePrintJobs` — list of print jobs. */
  async reportsEnumeratePrintJobs(
    customer: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; printerOrgUnitId?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:enumeratePrintJobs",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "orderBy", "pageSize", "pageToken", "printerOrgUnitId"]) },
    }, options);
  }

  /** `GET /v1/{customer}/reports:findInstalledAppDevices` — devices with a given app installed. */
  async reportsFindInstalledAppDevices(
    customer: string,
    params: { appId?: string; appType?: AppType; filter?: string; orderBy?: string; orgUnitId?: string; pageSize?: number; pageToken?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{customer}/reports:findInstalledAppDevices",
      pathParams: { customer },
      query: { ...this.commonQuery(params), ...pick(params, ["appId", "appType", "filter", "orderBy", "orgUnitId", "pageSize", "pageToken"]) },
    }, options);
  }

  /** `DELETE /v1/{name}` — delete a telemetry notification config. */
  async notificationConfigsDelete(name: string, params: GoogleQueryParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "DELETE",
      template: "/v1/{name}",
      pathParams: { name },
      query: this.commonQuery(params),
    }, options);
  }

  /** `GET /v1/{name}` — get a telemetry user. */
  async telemetryUsersGet(name: string, params: { readMask?: string } & GoogleQueryParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{name}",
      pathParams: { name },
      query: { ...this.commonQuery(params), ...pick(params, ["readMask"]) },
    }, options);
  }

  /** `GET /v1/{parent}/telemetry/devices` — list telemetry devices. */
  async telemetryDevicesList(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{parent}/telemetry/devices",
      pathParams: { parent },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "pageSize", "pageToken", "readMask"]) },
    }, options);
  }

  /** `GET /v1/{parent}/telemetry/events` — list telemetry events. */
  async telemetryEventsList(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{parent}/telemetry/events",
      pathParams: { parent },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "pageSize", "pageToken", "readMask"]) },
    }, options);
  }

  /** `GET /v1/{parent}/telemetry/notificationConfigs` — list telemetry notification configs. */
  async notificationConfigsList(
    parent: string,
    params: { pageSize?: number; pageToken?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{parent}/telemetry/notificationConfigs",
      pathParams: { parent },
      query: { ...this.commonQuery(params), ...pick(params, ["pageSize", "pageToken"]) },
    }, options);
  }

  /** `POST /v1/{parent}/telemetry/notificationConfigs` — create a telemetry notification config. */
  async notificationConfigsCreate(
    parent: string,
    body: TelemetryNotificationConfigInput,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      template: "/v1/{parent}/telemetry/notificationConfigs",
      pathParams: { parent },
      query: this.commonQuery(params),
      body,
    }, options);
  }

  /** `GET /v1/{parent}/telemetry/users` — list telemetry users. */
  async telemetryUsersList(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } & GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      template: "/v1/{parent}/telemetry/users",
      pathParams: { parent },
      query: { ...this.commonQuery(params), ...pick(params, ["filter", "pageSize", "pageToken", "readMask"]) },
    }, options);
  }

  private commonQuery(params: GoogleQueryParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.dollarXgafv,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
  }

  private async request<T>(spec: CallSpec, options: RequestOptions): Promise<T> {
    const path = fillPath(spec.template, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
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
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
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
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${spec.method} ${path}`);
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
