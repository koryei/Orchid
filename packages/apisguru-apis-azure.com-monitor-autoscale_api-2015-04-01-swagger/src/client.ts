/**
 * Zero-dependency TypeScript SDK for the Azure Monitor autoscale API
 * (`apisguru-apis-azure.com-monitor-autoscale_api-2015-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/autoscalesettings",
    operationId: "AutoscaleSettings_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings",
    operationId: "AutoscaleSettings_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
    operationId: "AutoscaleSettings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
    operationId: "AutoscaleSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
    operationId: "AutoscaleSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
    operationId: "AutoscaleSettings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error payload returned by the service on failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Time window for a fixed-date autoscale profile. */
export interface TimeWindow {
  readonly start: string;
  readonly end: string;
  readonly timeZone?: string;
}

/** Capacity limits of an autoscale profile. */
export interface ScaleCapacity {
  readonly minimum: string;
  readonly maximum: string;
  readonly default: string;
}

/** Metric trigger of a scale rule. */
export interface MetricTrigger {
  readonly metricName: string;
  readonly metricResourceUri: string;
  readonly timeGrain: string;
  readonly statistic: "Average" | "Min" | "Max" | "Sum";
  readonly timeWindow: string;
  readonly timeAggregation: "Average" | "Minimum" | "Maximum" | "Total" | "Count" | "Last";
  readonly operator:
    | "Equals"
    | "NotEquals"
    | "GreaterThan"
    | "GreaterThanOrEqual"
    | "LessThan"
    | "LessThanOrEqual";
  readonly threshold: number;
}

/** Action performed when a scale rule fires. */
export interface ScaleAction {
  readonly direction: "None" | "Increase" | "Decrease";
  readonly type: "ChangeCount" | "PercentChangeCount" | "ExactCount";
  readonly cooldown: string;
  readonly value?: string;
}

/** A single autoscale rule. */
export interface ScaleRule {
  readonly metricTrigger: MetricTrigger;
  readonly scaleAction: ScaleAction;
}

/** Weekly recurrence of a profile. */
export interface Recurrence {
  readonly frequency: "None" | "Second" | "Minute" | "Hour" | "Day" | "Week" | "Month" | "Year";
  readonly schedule: {
    readonly timeZone: string;
    readonly days: readonly string[];
    readonly hours: readonly number[];
    readonly minutes: readonly number[];
  };
}

/** One autoscale profile. */
export interface AutoscaleProfile {
  readonly name: string;
  readonly capacity: ScaleCapacity;
  readonly rules: readonly ScaleRule[];
  readonly fixedDate?: TimeWindow;
  readonly recurrence?: Recurrence;
}

/** Email notification target. */
export interface EmailNotification {
  readonly customEmails?: readonly string[];
  readonly sendToSubscriptionAdministrator?: boolean;
  readonly sendToSubscriptionCoAdministrators?: boolean;
}

/** Webhook notification target. */
export interface WebhookNotification {
  readonly serviceUri?: string;
  readonly properties?: Record<string, string>;
}

/** Notification emitted on an autoscale event. */
export interface AutoscaleNotification {
  readonly operation: "Scale";
  readonly email?: EmailNotification;
  readonly webhooks?: readonly WebhookNotification[];
}

/** Autoscale setting payload. */
export interface AutoscaleSetting {
  readonly enabled?: boolean;
  readonly name?: string;
  readonly notifications?: readonly AutoscaleNotification[];
  readonly profiles: readonly AutoscaleProfile[];
  readonly targetResourceUri?: string;
}

/** Autoscale setting resource. */
export interface AutoscaleSettingResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties: AutoscaleSetting;
}

/** Patch payload for an autoscale setting. */
export interface AutoscaleSettingResourcePatch {
  readonly tags?: Record<string, string>;
  readonly properties?: AutoscaleSetting;
}

/** Paged collection of autoscale setting resources. */
export interface AutoscaleSettingResourceCollection {
  readonly value: readonly AutoscaleSettingResource[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value, defaults to the document version. */
  apiVersion?: string;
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

/** Path parameters shared by the autoscale setting operations. */
export interface SettingPathParams {
  subscriptionId?: string;
  resourceGroupName: string;
  autoscaleSettingName: string;
  apiVersion?: string;
}

/** Path parameters shared by the list operations. */
export interface SubscriptionPathParams {
  subscriptionId?: string;
  apiVersion?: string;
}

/** Path parameters shared by the resource-group list operation. */
export interface ResourceGroupPathParams extends SubscriptionPathParams {
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2015-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SETTINGS_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Monitor autoscale API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const settings = await client.listBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  private resolveSubscription(subscriptionId?: string): string {
    return encodeSegment(subscriptionId ?? this.subscriptionId ?? "", "subscriptionId");
  }

  private settingsPath(params: SettingPathParams): string {
    return `/subscriptions/${this.resolveSubscription(params.subscriptionId)}/resourcegroups/${encodeSegment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/microsoft.insights/autoscalesettings/${encodeSegment(
      params.autoscaleSettingName,
      "autoscaleSettingName"
    )}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/autoscalesettings` */
  async listBySubscription(
    params: SubscriptionPathParams = {},
    options: RequestOptions = {}
  ): Promise<AutoscaleSettingResourceCollection> {
    return this.request<AutoscaleSettingResourceCollection>(
      "GET",
      `/subscriptions/${this.resolveSubscription(params.subscriptionId)}/providers/microsoft.insights/autoscalesettings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings` */
  async listByResourceGroup(
    params: ResourceGroupPathParams,
    options: RequestOptions = {}
  ): Promise<AutoscaleSettingResourceCollection> {
    return this.request<AutoscaleSettingResourceCollection>(
      "GET",
      `/subscriptions/${this.resolveSubscription(params.subscriptionId)}/resourcegroups/${encodeSegment(
        params.resourceGroupName,
        "resourceGroupName"
      )}/providers/microsoft.insights/autoscalesettings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}` */
  async deleteSetting(params: SettingPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.settingsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}` */
  async getSetting(
    params: SettingPathParams,
    options: RequestOptions = {}
  ): Promise<AutoscaleSettingResource> {
    return this.request<AutoscaleSettingResource>(
      "GET",
      this.settingsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}` */
  async updateSetting(
    params: SettingPathParams,
    body: AutoscaleSettingResourcePatch,
    options: RequestOptions = {}
  ): Promise<AutoscaleSettingResource> {
    return this.request<AutoscaleSettingResource>(
      "PATCH",
      this.settingsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}` */
  async createOrUpdateSetting(
    params: SettingPathParams,
    body: AutoscaleSettingResource,
    options: RequestOptions = {}
  ): Promise<AutoscaleSettingResource> {
    return this.request<AutoscaleSettingResource>(
      "PUT",
      this.settingsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
