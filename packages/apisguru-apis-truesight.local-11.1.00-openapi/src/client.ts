/**
 * Zero-dependency TypeScript SDK for the Hardware Sentry TrueSight
 * Presentation Server REST API (`apisguru-apis-truesight.local-11.1.00-openapi`).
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
  { method: "POST", path: "/hardware/actions/{deviceId}/collect-now", operationId: "collectNow" },
  { method: "POST", path: "/hardware/actions/{deviceId}/rediscover", operationId: "rediscover" },
  { method: "POST", path: "/hardware/actions/{deviceId}/reinitialize", operationId: "reinitialize" },
  { method: "POST", path: "/hardware/actions/{deviceId}/remove", operationId: "remove" },
  { method: "POST", path: "/hardware/actions/{deviceId}/reset-error-count", operationId: "reset" },
  { method: "GET", path: "/hardware/applications", operationId: "getApplications" },
  { method: "GET", path: "/hardware/applications/{applicationId}", operationId: "getOneApplication" },
  { method: "GET", path: "/hardware/device-monitors/{deviceId}", operationId: "getDeviceMonitors" },
  { method: "GET", path: "/hardware/devices", operationId: "getDevices" },
  { method: "GET", path: "/hardware/devices-summary", operationId: "getDevicesSummary" },
  { method: "GET", path: "/hardware/devices/{deviceId}", operationId: "getDevice" },
  { method: "GET", path: "/hardware/devices/{deviceId}/agent", operationId: "getDeviceAgent" },
  { method: "GET", path: "/hardware/devices/{deviceId}/agent-devices", operationId: "getAgentDevices" },
  {
    method: "GET",
    path: "/hardware/devices/{deviceId}/parameter-history",
    operationId: "getDeviceParameterHistory",
  },
  { method: "GET", path: "/hardware/energy-usage/{deviceId}", operationId: "getDeviceEnergyUsage" },
  { method: "GET", path: "/hardware/groups", operationId: "getGroups" },
  { method: "GET", path: "/hardware/groups/{groupId}", operationId: "getOneGroup" },
  { method: "PUT", path: "/hardware/groups/{groupId}", operationId: "updateEnergyCost" },
  { method: "GET", path: "/hardware/heating-margin-devices", operationId: "getHeatingMarginCoverage" },
  { method: "GET", path: "/hardware/history", operationId: "getHistory" },
  { method: "GET", path: "/hardware/search-devices", operationId: "searchDevices" },
  { method: "GET", path: "/hardware/services", operationId: "getServices" },
  { method: "GET", path: "/hardware/services/{serviceId}", operationId: "getOneService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by endpoints without a precise schema. */
export type JsonObject = Record<string, unknown>;

/** Outcome of an operation affecting the PATROL Agent. */
export interface ActionResponse {
  readonly pslOutput?: string;
}

/** Standard error payload returned on 4xx/5xx responses. */
export interface ErrorResponse {
  readonly code?: string;
  readonly date?: string;
  readonly message?: string;
}

/** Encapsulates a list of results. */
export interface ResultPage {
  readonly items?: readonly JsonObject[];
  readonly restrictedRights?: boolean;
  readonly total?: number;
}

/** Detailed information about a PATROL Agent. */
export interface DeviceAgent {
  readonly connectionStatus?: string;
  readonly id?: string;
  readonly name?: string;
  readonly os?: string;
  readonly port?: string;
  readonly url?: string;
  readonly version?: string;
}

/** Summary of a monitored device. */
export interface DeviceSummary {
  readonly [key: string]: unknown;
  readonly agentId?: number;
  readonly agentName?: string;
  readonly heatingMargin?: number;
  readonly heatingMarginUnit?: string;
  readonly id?: number;
  readonly name?: string;
  readonly powerConsumption?: number;
  readonly powerConsumptionUnit?: string;
  readonly serverId?: number;
  readonly serverName?: string;
  readonly sid?: string;
  readonly type?: string;
  readonly updateTimestamp?: number;
}

/** Summary of a monitored application. */
export interface ApplicationSummary {
  readonly [key: string]: unknown;
  readonly id?: string;
  readonly name?: string;
  readonly numberOfDevices?: number;
  readonly deviceSummaries?: readonly DeviceSummary[];
  readonly updateTimestamp?: number;
  readonly url?: string;
}

/** Summary of a monitored service. */
export interface ServiceSummary {
  readonly [key: string]: unknown;
  readonly id?: string;
  readonly name?: string;
  readonly numberOfDevices?: number;
  readonly deviceSummaries?: readonly DeviceSummary[];
  readonly updateTimestamp?: number;
  readonly url?: string;
}

/** Summary of a monitored group. */
export interface GroupSummary {
  readonly [key: string]: unknown;
  readonly id?: string;
  readonly name?: string;
  readonly numberOfDevices?: number;
  readonly deviceSummaries?: readonly DeviceSummary[];
  readonly updateTimestamp?: number;
  readonly url?: string;
}

/** Overall summary of every monitored device. */
export interface GlobalSummary {
  readonly [key: string]: unknown;
  readonly id?: string;
  readonly co2Emission?: number;
  readonly energyCost?: number;
  readonly heatingMargin?: number;
  readonly totalPowerConsumption?: number;
  readonly updateTimestamp?: number;
}

/** Editable energy-footprint values of a group. */
export interface GroupConfiguration {
  readonly co2Emission?: number;
  readonly energyCost?: number;
  readonly groupNameFilter?: string;
}

/** Payload of the `Reinitialize KM` action. */
export interface ReinitializeActionConfiguration {
  readonly resetAlertActions?: number;
  readonly resetAlertAfterNTimes?: number;
  readonly resetDebugMode?: number;
  readonly resetDiscoveryAndPollingIntervals?: number;
  readonly resetJavaSettings?: number;
  readonly resetOtherAlertSettings?: number;
  readonly resetRemovedPausedObjectList?: number;
  readonly resetReportSettings?: number;
  readonly resetThresholds?: number;
}

/** Sorting direction accepted by list endpoints. */
export type SortDirection = "asc" | "desc";

/** Energy usage period accepted by `getDeviceEnergyUsage`. */
export type RollPeriod = "ONE_DAY" | "ONE_WEEK" | "ONE_MONTH" | "SIX_MONTHS" | "ONE_YEAR";

/** Energy usage subdivision accepted by `getDeviceEnergyUsage`. */
export type EnergyBasis = "MONTHLY" | "DAILY" | "HOURLY";

/** Pagination and sorting shared by list endpoints. */
export interface PageParams {
  page?: string;
  limit?: number;
  direction?: SortDirection;
  sort?: string;
}

/** Parent filter shared by device-oriented endpoints. */
export interface ParentFilter {
  groupId?: string;
  applicationId?: string;
  serviceId?: string;
}

/** Parameters of `getDevices` and `getHeatingMarginCoverage`. */
export interface DevicesParams extends PageParams, ParentFilter {
  covered?: boolean;
}

/** Parameters of `getDeviceParameterHistory`. */
export interface ParameterHistoryParams {
  parameterName: string;
  monitorType: string;
  from?: number;
  to?: number;
  monitorSid?: string;
}

/** Parameters of `getDeviceEnergyUsage`. */
export interface EnergyUsageParams {
  rollPeriod?: RollPeriod;
  basis?: EnergyBasis;
}

/** Parameters of `getHistory`. */
export interface HistoryParams extends ParentFilter {
  from?: number;
  to?: number;
}

/** Parameters of `searchDevices`. */
export interface SearchDevicesParams extends PageParams, ParentFilter {
  searchTerms: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "http://truesight.local";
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

function fillPath(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.replace(`{${key}}`, encodeURIComponent(String(value)));
  }
  if (/\{[^}]+\}/.test(out)) {
    throw new Error(`Missing path parameter for ${template}`);
  }
  return out;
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

/**
 * Typed client for the Hardware Sentry TrueSight Presentation Server REST API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://tsps.example:8043/tsws/10.0/api" });
 * const devices = await client.getDevices({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `POST /hardware/actions/{deviceId}/collect-now` */
  async collectNow(
    deviceId: number,
    params: { monitorClass: string },
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.request<ActionResponse>(
      "POST",
      fillPath("/hardware/actions/{deviceId}/collect-now", { deviceId }),
      { monitorClass: params.monitorClass },
      undefined,
      options
    );
  }

  /** `POST /hardware/actions/{deviceId}/rediscover` */
  async rediscover(deviceId: number, options: RequestOptions = {}): Promise<ActionResponse> {
    return this.request<ActionResponse>(
      "POST",
      fillPath("/hardware/actions/{deviceId}/rediscover", { deviceId }),
      undefined,
      undefined,
      options
    );
  }

  /** `POST /hardware/actions/{deviceId}/reinitialize` */
  async reinitialize(
    deviceId: number,
    body: ReinitializeActionConfiguration,
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.request<ActionResponse>(
      "POST",
      fillPath("/hardware/actions/{deviceId}/reinitialize", { deviceId }),
      undefined,
      body,
      options
    );
  }

  /** `POST /hardware/actions/{deviceId}/remove` */
  async remove(
    deviceId: number,
    params: { monitorClass: string; monitorSid: string },
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.request<ActionResponse>(
      "POST",
      fillPath("/hardware/actions/{deviceId}/remove", { deviceId }),
      { monitorClass: params.monitorClass, monitorSid: params.monitorSid },
      undefined,
      options
    );
  }

  /** `POST /hardware/actions/{deviceId}/reset-error-count` */
  async reset(
    deviceId: number,
    params: { monitorClass: string; monitorSid: string },
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    return this.request<ActionResponse>(
      "POST",
      fillPath("/hardware/actions/{deviceId}/reset-error-count", { deviceId }),
      { monitorClass: params.monitorClass, monitorSid: params.monitorSid },
      undefined,
      options
    );
  }

  /** `GET /hardware/applications` */
  async getApplications(params: PageParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>("GET", "/hardware/applications", pageQuery(params), undefined, options);
  }

  /** `GET /hardware/applications/{applicationId}` */
  async getOneApplication(applicationId: string, options: RequestOptions = {}): Promise<ApplicationSummary> {
    return this.request<ApplicationSummary>(
      "GET",
      fillPath("/hardware/applications/{applicationId}", { applicationId }),
      undefined,
      undefined,
      options
    );
  }

  /** `GET /hardware/device-monitors/{deviceId}` */
  async getDeviceMonitors(deviceId: number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/hardware/device-monitors/{deviceId}", { deviceId }),
      undefined,
      undefined,
      options
    );
  }

  /** `GET /hardware/devices` */
  async getDevices(params: DevicesParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      "/hardware/devices",
      { ...pageQuery(params), ...parentQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /hardware/devices-summary` */
  async getDevicesSummary(options: RequestOptions = {}): Promise<GlobalSummary> {
    return this.request<GlobalSummary>("GET", "/hardware/devices-summary", undefined, undefined, options);
  }

  /** `GET /hardware/devices/{deviceId}` */
  async getDevice(deviceId: number, options: RequestOptions = {}): Promise<DeviceSummary> {
    return this.request<DeviceSummary>(
      "GET",
      fillPath("/hardware/devices/{deviceId}", { deviceId }),
      undefined,
      undefined,
      options
    );
  }

  /** `GET /hardware/devices/{deviceId}/agent` */
  async getDeviceAgent(deviceId: number, options: RequestOptions = {}): Promise<DeviceAgent> {
    return this.request<DeviceAgent>(
      "GET",
      fillPath("/hardware/devices/{deviceId}/agent", { deviceId }),
      undefined,
      undefined,
      options
    );
  }

  /** `GET /hardware/devices/{deviceId}/agent-devices` */
  async getAgentDevices(deviceId: number, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      fillPath("/hardware/devices/{deviceId}/agent-devices", { deviceId }),
      undefined,
      undefined,
      options
    );
  }

  /** `GET /hardware/devices/{deviceId}/parameter-history` */
  async getDeviceParameterHistory(
    deviceId: number,
    params: ParameterHistoryParams,
    options: RequestOptions = {}
  ): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      fillPath("/hardware/devices/{deviceId}/parameter-history", { deviceId }),
      {
        parameterName: params.parameterName,
        monitorType: params.monitorType,
        from: params.from,
        to: params.to,
        monitorSid: params.monitorSid,
      },
      undefined,
      options
    );
  }

  /** `GET /hardware/energy-usage/{deviceId}` */
  async getDeviceEnergyUsage(
    deviceId: number,
    params: EnergyUsageParams = {},
    options: RequestOptions = {}
  ): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      fillPath("/hardware/energy-usage/{deviceId}", { deviceId }),
      { rollPeriod: params.rollPeriod, basis: params.basis },
      undefined,
      options
    );
  }

  /** `GET /hardware/groups` */
  async getGroups(params: PageParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>("GET", "/hardware/groups", pageQuery(params), undefined, options);
  }

  /** `GET /hardware/groups/{groupId}` */
  async getOneGroup(groupId: string, options: RequestOptions = {}): Promise<GroupSummary> {
    return this.request<GroupSummary>(
      "GET",
      fillPath("/hardware/groups/{groupId}", { groupId }),
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /hardware/groups/{groupId}` */
  async updateEnergyCost(
    groupId: string,
    body: GroupConfiguration = {},
    options: RequestOptions = {}
  ): Promise<GlobalSummary> {
    return this.request<GlobalSummary>(
      "PUT",
      fillPath("/hardware/groups/{groupId}", { groupId }),
      undefined,
      body,
      options
    );
  }

  /** `GET /hardware/heating-margin-devices` */
  async getHeatingMarginCoverage(params: DevicesParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      "/hardware/heating-margin-devices",
      { covered: params.covered, ...pageQuery(params), ...parentQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /hardware/history` */
  async getHistory(params: HistoryParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      "/hardware/history",
      { ...parentQuery(params), from: params.from, to: params.to },
      undefined,
      options
    );
  }

  /** `GET /hardware/search-devices` */
  async searchDevices(params: SearchDevicesParams, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>(
      "GET",
      "/hardware/search-devices",
      { searchTerms: params.searchTerms, ...parentQuery(params), ...pageQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /hardware/services` */
  async getServices(params: PageParams = {}, options: RequestOptions = {}): Promise<ResultPage> {
    return this.request<ResultPage>("GET", "/hardware/services", pageQuery(params), undefined, options);
  }

  /** `GET /hardware/services/{serviceId}` */
  async getOneService(serviceId: string, options: RequestOptions = {}): Promise<ServiceSummary> {
    return this.request<ServiceSummary>(
      "GET",
      fillPath("/hardware/services/{serviceId}", { serviceId }),
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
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

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return { page: params.page, limit: params.limit, direction: params.direction, sort: params.sort };
}

function parentQuery(params: ParentFilter): Record<string, QueryValue> {
  return { groupId: params.groupId, applicationId: params.applicationId, serviceId: params.serviceId };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
