/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Update Runs API
 * (`apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TOP_LEVEL_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns";
const TOP_LEVEL_ITEM = `${TOP_LEVEL_COLLECTION}/{runName}`;
const UPDATE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns";
const UPDATE_ITEM = `${UPDATE_COLLECTION}/{runName}`;
const UPDATE_RERUN = `${UPDATE_ITEM}/rerun`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TOP_LEVEL_COLLECTION, operationId: "UpdateRuns_ListTopLevel" },
  { method: "GET", path: TOP_LEVEL_ITEM, operationId: "UpdateRuns_GetTopLevel" },
  { method: "GET", path: UPDATE_COLLECTION, operationId: "UpdateRuns_List" },
  { method: "GET", path: UPDATE_ITEM, operationId: "UpdateRuns_Get" },
  { method: "POST", path: UPDATE_RERUN, operationId: "UpdateRuns_Rerun" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base Azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Information about each step of the update process. */
export interface Step {
  /** Description of the step. */
  readonly description?: string;
  /** Time at which this step stopped executing. */
  readonly endTimeUtc?: string;
  /** Error message, if any. */
  readonly errorMessage?: string;
  /** Name of the step. */
  readonly name?: string;
  /** Time at which this step started executing. */
  readonly startTimeUtc?: string;
  /** State of the step. */
  readonly status?: string;
  /** Inner steps. */
  readonly steps?: readonly Step[];
}

/** State of the update run. */
export type UpdateRunState = "Unknown" | "Succeeded" | "InProgress" | "Failed";

/** Properties of an update run. */
export interface UpdateRunModel {
  /** Duration of the update. */
  readonly duration?: string;
  /** Progress of the update. */
  readonly progress?: Step;
  /** State of the update run. */
  readonly state?: UpdateRunState;
  /** Update start time. */
  readonly timeStarted?: string;
}

/** Representation of an update run resource. */
export interface UpdateRun extends Resource {
  readonly properties?: UpdateRunModel;
}

/** Pageable list of update runs. */
export interface UpdateRunList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of update runs. */
  readonly value?: readonly UpdateRun[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
  /** Resource group name used by templated Azure resource paths. */
  resourceGroupName?: string;
  /** Update location used by templated Azure resource paths. */
  updateLocation?: string;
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

/** Path and query parameters shared by every operation. */
export interface BaseParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId?: string;
  /** Resource group name. */
  resourceGroupName?: string;
  /** The name of the update location. */
  updateLocation?: string;
  /** Client API version. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.updateRunsListTopLevel}. */
export type UpdateRunsListTopLevelParams = BaseParams;

/** Parameters accepted by {@link OrchidClient.updateRunsGetTopLevel}. */
export interface UpdateRunsGetTopLevelParams extends BaseParams {
  /** Update run identifier. */
  runName: string;
}

/** Parameters accepted by {@link OrchidClient.updateRunsList}. */
export interface UpdateRunsListParams extends BaseParams {
  /** Name of the update. */
  updateName: string;
}

/** Parameters accepted by {@link OrchidClient.updateRunsGet}. */
export interface UpdateRunsGetParams extends UpdateRunsListParams {
  /** Update run identifier. */
  runName: string;
}

/** Parameters accepted by {@link OrchidClient.updateRunsRerun}. */
export type UpdateRunsRerunParams = UpdateRunsGetParams;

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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Stack Admin Update Runs API.
 *
 * @example
 * const client = new OrchidClient({
 *   accessToken,
 *   subscriptionId: "sub",
 *   resourceGroupName: "System.Redmond",
 *   updateLocation: "Redmond",
 * });
 * const runs = await client.updateRunsListTopLevel();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly updateLocation: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.updateLocation = options.updateLocation;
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

  /** Render the top-level update run collection path. */
  private topLevelPath(params: BaseParams): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    const resourceGroupName = params.resourceGroupName ?? this.resourceGroupName;
    const updateLocation = params.updateLocation ?? this.updateLocation;
    return [
      "/subscriptions",
      segment(subscriptionId ?? "", "subscriptionId"),
      "resourcegroups",
      segment(resourceGroupName ?? "", "resourceGroupName"),
      "providers/Microsoft.Update.Admin/updateLocations",
      segment(updateLocation ?? "", "updateLocation"),
      "updateRuns",
    ].join("/");
  }

  /** Render the update-scoped update run collection path. */
  private updatePath(params: UpdateRunsListParams): string {
    return `${this.topLevelPath(params)}`
      .replace(/\/updateRuns$/, "/updates")
      .concat(`/${segment(params.updateName, "updateName")}`, "/updateRuns");
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns`
   * — get the list of update runs.
   */
  async updateRunsListTopLevel(
    params: UpdateRunsListTopLevelParams = {},
    options: RequestOptions = {}
  ): Promise<UpdateRunList> {
    return this.request<UpdateRunList>(
      "GET",
      this.topLevelPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns/{runName}`
   * — get an instance of update run using the ID.
   */
  async updateRunsGetTopLevel(
    params: UpdateRunsGetTopLevelParams,
    options: RequestOptions = {}
  ): Promise<UpdateRun> {
    const path = `${this.topLevelPath(params)}/${segment(params.runName, "runName")}`;
    return this.request<UpdateRun>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns`
   * — get the list of update runs for a specific update.
   */
  async updateRunsList(
    params: UpdateRunsListParams,
    options: RequestOptions = {}
  ): Promise<UpdateRunList> {
    return this.request<UpdateRunList>(
      "GET",
      this.updatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns/{runName}`
   * — get an instance of update run using the ID.
   */
  async updateRunsGet(
    params: UpdateRunsGetParams,
    options: RequestOptions = {}
  ): Promise<UpdateRun> {
    const path = `${this.updatePath(params)}/${segment(params.runName, "runName")}`;
    return this.request<UpdateRun>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns/{runName}/rerun`
   * — resume a failed update.
   */
  async updateRunsRerun(
    params: UpdateRunsRerunParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.updatePath(params)}/${segment(params.runName, "runName")}/rerun`;
    await this.request<unknown>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
