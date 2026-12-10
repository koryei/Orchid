/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Network Experiment
 * API (`apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/NetworkExperimentProfiles",
    operationId: "NetworkExperimentProfiles_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles",
    operationId: "NetworkExperimentProfiles_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}",
    operationId: "NetworkExperimentProfiles_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}",
    operationId: "NetworkExperimentProfiles_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}",
    operationId: "NetworkExperimentProfiles_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}",
    operationId: "NetworkExperimentProfiles_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments",
    operationId: "Experiments_ListByProfile",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}",
    operationId: "Experiments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}",
    operationId: "Experiments_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}",
    operationId: "Experiments_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}",
    operationId: "Experiments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}/LatencyScorecard",
    operationId: "Reports_GetLatencyScorecards",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}/Timeseries",
    operationId: "Reports_GetTimeseries",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/PreconfiguredEndpoints",
    operationId: "PreconfiguredEndpoints_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Server-side resource state of a Network Experiment resource. */
export type NetworkExperimentResourceState =
  | "Creating"
  | "Enabling"
  | "Enabled"
  | "Disabling"
  | "Disabled"
  | "Deleting";

/** Enabled/disabled toggle shared by profiles and experiments. */
export type EnabledState = "Enabled" | "Disabled";

/** A pair of endpoints compared by an experiment. */
export interface Endpoint {
  readonly endpoint?: string;
  readonly name?: string;
}

/** Properties of an Experiment. */
export interface ExperimentProperties {
  readonly description?: string;
  readonly enabledState?: EnabledState;
  readonly endpointA?: Endpoint;
  readonly endpointB?: Endpoint;
  readonly resourceState?: NetworkExperimentResourceState;
  readonly scriptFileUri?: string;
  readonly status?: string;
}

/** Modifiable properties of an Experiment. */
export interface ExperimentUpdateProperties {
  readonly description?: string;
  readonly enabledState?: EnabledState;
}

/** Defines an Experiment resource. */
export interface Experiment {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ExperimentProperties;
}

/** Defines the modifiable attributes of an Experiment. */
export interface ExperimentUpdateModel {
  readonly properties?: ExperimentUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** Defines a list of Experiments. */
export interface ExperimentList {
  readonly nextLink?: string;
  readonly value?: Experiment[];
}

/** Properties of a Network Experiment Profile. */
export interface ProfileProperties {
  readonly enabledState?: EnabledState;
  readonly resourceState?: NetworkExperimentResourceState;
}

/** Modifiable properties of a Profile. */
export interface ProfileUpdateProperties {
  readonly enabledState?: EnabledState;
}

/** Defines a Network Experiment Profile. */
export interface Profile {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ProfileProperties;
}

/** Defines the modifiable attributes of a Profile. */
export interface ProfileUpdateModel {
  readonly properties?: ProfileUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** Defines a list of Profiles. */
export interface ProfileList {
  readonly nextLink?: string;
  readonly value?: Profile[];
}

/** Defines the properties of a preconfigured endpoint. */
export interface PreconfiguredEndpointProperties {
  readonly backend?: string;
  readonly description?: string;
  readonly endpoint?: string;
  readonly endpointType?: "AFD" | "AzureRegion" | "CDN" | "ATM";
}

/** Defines a preconfigured endpoint resource. */
export interface PreconfiguredEndpoint {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: PreconfiguredEndpointProperties;
}

/** Defines a list of preconfigured endpoints. */
export interface PreconfiguredEndpointList {
  readonly nextLink?: string;
  readonly value?: PreconfiguredEndpoint[];
}

/** One latency metric of a Latency Scorecard. */
export interface LatencyMetric {
  readonly aCLower95CI?: number;
  readonly aHUpper95CI?: number;
  readonly aValue?: number;
  readonly bCLower95CI?: number;
  readonly bUpper95CI?: number;
  readonly bValue?: number;
  readonly delta?: number;
  readonly deltaPercent?: number;
  readonly endDateTimeUTC?: string;
  readonly name?: string;
}

/** Defines the properties of a Latency Scorecard. */
export interface LatencyScorecardProperties {
  readonly country?: string;
  readonly description?: string;
  readonly endDateTimeUTC?: string;
  readonly endpointA?: string;
  readonly endpointB?: string;
  readonly id?: string;
  readonly latencyMetrics?: LatencyMetric[];
  readonly name?: string;
  readonly startDateTimeUTC?: string;
}

/** Defines a Latency Scorecard resource. */
export interface LatencyScorecard {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: LatencyScorecardProperties;
}

/** One data point of a Timeseries. */
export interface TimeseriesDataPoint {
  readonly dateTimeUTC?: string;
  readonly value?: number;
}

/** Defines the properties of a Timeseries. */
export interface TimeseriesProperties {
  readonly aggregationInterval?: "Hourly" | "Daily";
  readonly country?: string;
  readonly endDateTimeUTC?: string;
  readonly endpoint?: string;
  readonly startDateTimeUTC?: string;
  readonly timeseriesData?: TimeseriesDataPoint[];
  readonly timeseriesType?: "MeasurementCounts" | "LatencyP50" | "LatencyP75" | "LatencyP95";
}

/** Defines a Timeseries resource. */
export interface Timeseries {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: TimeseriesProperties;
}

/** Error payload returned by Azure for failed operations. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-11-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for profile scoped operations. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Path parameters for experiment scoped operations. */
export interface ExperimentParams extends ProfileParams {
  experimentName: string;
}

/** Query parameters of the Latency Scorecard report. */
export interface LatencyScorecardParams {
  aggregationInterval: "Daily" | "Weekly" | "Monthly";
  endDateTimeUTC?: string;
  country?: string;
}

/** Query parameters of the Timeseries report. */
export interface TimeseriesParams {
  startDateTimeUTC: string;
  endDateTimeUTC: string;
  aggregationInterval: "Hourly" | "Daily";
  timeseriesType: "MeasurementCounts" | "LatencyP50" | "LatencyP75" | "LatencyP95";
  endpoint?: string;
  country?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-11-01";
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

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Front Door Network Experiment API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listProfiles({ subscriptionId: "sub-id" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` on the subscription-wide profile collection. */
  async listProfiles(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProfileList> {
    return this.request<ProfileList>(
      "GET",
      expandPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/NetworkExperimentProfiles",
        { subscriptionId: params.subscriptionId }
      ),
      undefined,
      options
    );
  }

  /** `GET` on the resource-group profile collection. */
  async listProfilesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileList> {
    return this.request<ProfileList>(
      "GET",
      expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles",
        { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
      ),
      undefined,
      options
    );
  }

  /** `GET` a single profile by name. */
  async getProfile(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.request<Profile>("GET", this.profilePath(params), undefined, options);
  }

  /** `PUT` (create or replace) a profile. */
  async createOrUpdateProfile(
    params: ProfileParams,
    body: Profile,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>("PUT", this.profilePath(params), body, options);
  }

  /** `PATCH` (partial update) a profile. */
  async updateProfile(
    params: ProfileParams,
    body: ProfileUpdateModel,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>("PATCH", this.profilePath(params), body, options);
  }

  /** `DELETE` a profile by name. */
  async deleteProfile(params: ProfileParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.profilePath(params), undefined, options);
  }

  /** `GET` the experiments of a profile. */
  async listExperiments(params: ProfileParams, options: RequestOptions = {}): Promise<ExperimentList> {
    return this.request<ExperimentList>(
      "GET",
      `${this.profilePath(params)}/Experiments`,
      undefined,
      options
    );
  }

  /** `GET` a single experiment by name. */
  async getExperiment(params: ExperimentParams, options: RequestOptions = {}): Promise<Experiment> {
    return this.request<Experiment>("GET", this.experimentPath(params), undefined, options);
  }

  /** `PUT` (create or replace) an experiment. */
  async createOrUpdateExperiment(
    params: ExperimentParams,
    body: Experiment,
    options: RequestOptions = {}
  ): Promise<Experiment> {
    return this.request<Experiment>("PUT", this.experimentPath(params), body, options);
  }

  /** `PATCH` (partial update) an experiment. */
  async updateExperiment(
    params: ExperimentParams,
    body: ExperimentUpdateModel,
    options: RequestOptions = {}
  ): Promise<Experiment> {
    return this.request<Experiment>("PATCH", this.experimentPath(params), body, options);
  }

  /** `DELETE` an experiment by name. */
  async deleteExperiment(params: ExperimentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.experimentPath(params), undefined, options);
  }

  /** `GET` the latency scorecard of an experiment. */
  async getLatencyScorecard(
    params: ExperimentParams,
    query: LatencyScorecardParams,
    options: RequestOptions = {}
  ): Promise<LatencyScorecard> {
    return this.request<LatencyScorecard>(
      "GET",
      `${this.experimentPath(params)}/LatencyScorecard`,
      undefined,
      options,
      {
        aggregationInterval: query.aggregationInterval,
        endDateTimeUTC: query.endDateTimeUTC,
        country: query.country,
      }
    );
  }

  /** `GET` the timeseries of an experiment. */
  async getTimeseries(
    params: ExperimentParams,
    query: TimeseriesParams,
    options: RequestOptions = {}
  ): Promise<Timeseries> {
    return this.request<Timeseries>(
      "GET",
      `${this.experimentPath(params)}/Timeseries`,
      undefined,
      options,
      {
        startDateTimeUTC: query.startDateTimeUTC,
        endDateTimeUTC: query.endDateTimeUTC,
        aggregationInterval: query.aggregationInterval,
        timeseriesType: query.timeseriesType,
        endpoint: query.endpoint,
        country: query.country,
      }
    );
  }

  /** `GET` the preconfigured endpoints of a profile. */
  async listPreconfiguredEndpoints(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<PreconfiguredEndpointList> {
    return this.request<PreconfiguredEndpointList>(
      "GET",
      `${this.profilePath(params)}/PreconfiguredEndpoints`,
      undefined,
      options
    );
  }

  private profilePath(params: ProfileParams): string {
    return expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        profileName: params.profileName,
      }
    );
  }

  private experimentPath(params: ExperimentParams): string {
    return `${this.profilePath(params)}/Experiments/${encodeURIComponent(params.experimentName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
