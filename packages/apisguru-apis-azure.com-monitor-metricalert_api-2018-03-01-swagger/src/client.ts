/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Metric Alerts API
 * (Microsoft.Insights metricAlerts, api-version 2018-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_ALERTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/metricAlerts";
const GROUP_ALERTS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts";
const ALERT_PATH = `${GROUP_ALERTS}/{ruleName}`;
const ALERT_STATUS_PATH = `${ALERT_PATH}/status`;
const ALERT_STATUS_BY_NAME_PATH = `${ALERT_STATUS_PATH}/{statusName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ALERTS, operationId: "MetricAlerts_ListBySubscription" },
  { method: "GET", path: GROUP_ALERTS, operationId: "MetricAlerts_ListByResourceGroup" },
  { method: "DELETE", path: ALERT_PATH, operationId: "MetricAlerts_Delete" },
  { method: "GET", path: ALERT_PATH, operationId: "MetricAlerts_Get" },
  { method: "PATCH", path: ALERT_PATH, operationId: "MetricAlerts_Update" },
  { method: "PUT", path: ALERT_PATH, operationId: "MetricAlerts_CreateOrUpdate" },
  { method: "GET", path: ALERT_STATUS_PATH, operationId: "MetricAlertsStatus_List" },
  { method: "GET", path: ALERT_STATUS_BY_NAME_PATH, operationId: "MetricAlertsStatus_ListByName" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** An alert action. */
export interface MetricAlertAction {
  readonly actionGroupId?: string;
  readonly webhookProperties?: Readonly<Record<string, string>>;
}

/** A metric dimension filter. */
export interface MetricDimension {
  readonly name: string;
  readonly operator: string;
  readonly values: readonly string[];
}

/** Minimum violations within the lookback window before raising an alert. */
export interface DynamicThresholdFailingPeriods {
  readonly numberOfEvaluationPeriods: number;
  readonly minFailingPeriodsToAlert: number;
}

/** Shared fields of every multi-metric criterion. */
export interface MultiMetricCriteria {
  readonly criterionType: string;
  readonly name: string;
  readonly metricName: string;
  readonly metricNamespace?: string;
  readonly timeAggregation: string;
  readonly dimensions?: readonly MetricDimension[];
}

/** Static threshold criterion. */
export interface MetricCriteria extends MultiMetricCriteria {
  readonly operator: string;
  readonly threshold: number;
}

/** Dynamic threshold criterion. */
export interface DynamicMetricCriteria extends MultiMetricCriteria {
  readonly operator: string;
  readonly alertSensitivity: string;
  readonly failingPeriods: DynamicThresholdFailingPeriods;
  readonly ignoreDataBefore?: string;
}

/** Union of the supported criterion shapes. */
export type MetricAlertCriterion = MetricCriteria | DynamicMetricCriteria;

/** The rule criteria that defines the conditions of the alert rule. */
export interface MetricAlertCriteria {
  "odata.type": string;
  readonly allOf?: readonly MetricAlertCriterion[];
}

/** The metric alert properties. */
export interface MetricAlertProperties {
  readonly enabled: boolean;
  readonly description: string;
  readonly severity: number;
  readonly evaluationFrequency: string;
  readonly windowSize: string;
  readonly criteria: MetricAlertCriteria;
  readonly scopes?: readonly string[];
  readonly actions?: readonly MetricAlertAction[];
  readonly autoMitigate?: boolean;
  readonly targetResourceRegion?: string;
  readonly targetResourceType?: string;
  readonly lastUpdatedTime?: string;
}

/** An azure resource object. */
export interface AzureResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The metric alert resource. */
export interface MetricAlertResource extends AzureResource {
  readonly properties: MetricAlertProperties;
}

/** The metric alert resource for patch operations. */
export interface MetricAlertResourcePatch {
  readonly properties?: MetricAlertProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Represents a collection of alert rule resources. */
export interface MetricAlertResourceCollection {
  readonly value?: readonly MetricAlertResource[];
}

/** An alert status properties. */
export interface MetricAlertStatusProperties {
  readonly dimensions?: Readonly<Record<string, string>>;
  readonly status?: string;
  readonly timestamp?: string;
}

/** An alert status. */
export interface MetricAlertStatus {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: MetricAlertStatusProperties;
  readonly type?: string;
}

/** Represents a collection of alert statuses. */
export interface MetricAlertStatusCollection {
  readonly value?: readonly MetricAlertStatus[];
}

/** Describes the format of an Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Path parameters for the alert-rule routes. */
export interface AlertRuleParams {
  subscriptionId: string;
  resourceGroupName: string;
  ruleName: string;
}

/** Path parameters for the alert-status routes. */
export interface AlertStatusParams extends AlertRuleParams {
  statusName: string;
}

/** Path parameters for the resource-group scoped list route. */
export interface ResourceGroupParams {
  subscriptionId: string;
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
const DEFAULT_API_VERSION = "2018-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Monitor Metric Alerts API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.listMetricAlertsBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/metricAlerts`. */
  async listMetricAlertsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<MetricAlertResourceCollection> {
    return this.request<MetricAlertResourceCollection>("GET", SUBSCRIPTION_ALERTS, { subscriptionId }, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts`. */
  async listMetricAlertsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<MetricAlertResourceCollection> {
    return this.request<MetricAlertResourceCollection>(
      "GET",
      GROUP_ALERTS,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../metricAlerts/{ruleName}`. */
  async deleteMetricAlert(params: AlertRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", ALERT_PATH, rulePathParams(params), {}, options);
  }

  /** `GET .../metricAlerts/{ruleName}`. */
  async getMetricAlert(params: AlertRuleParams, options: RequestOptions = {}): Promise<MetricAlertResource> {
    return this.request<MetricAlertResource>("GET", ALERT_PATH, rulePathParams(params), {}, options);
  }

  /** `PATCH .../metricAlerts/{ruleName}`. */
  async updateMetricAlert(
    params: AlertRuleParams,
    body: MetricAlertResourcePatch,
    options: RequestOptions = {}
  ): Promise<MetricAlertResource> {
    return this.request<MetricAlertResource>("PATCH", ALERT_PATH, rulePathParams(params), {}, options, body);
  }

  /** `PUT .../metricAlerts/{ruleName}`. */
  async createOrUpdateMetricAlert(
    params: AlertRuleParams,
    body: MetricAlertResource,
    options: RequestOptions = {}
  ): Promise<MetricAlertResource> {
    return this.request<MetricAlertResource>("PUT", ALERT_PATH, rulePathParams(params), {}, options, body);
  }

  /** `GET .../metricAlerts/{ruleName}/status`. */
  async listMetricAlertStatus(
    params: AlertRuleParams,
    options: RequestOptions = {}
  ): Promise<MetricAlertStatusCollection> {
    return this.request<MetricAlertStatusCollection>("GET", ALERT_STATUS_PATH, rulePathParams(params), {}, options);
  }

  /** `GET .../metricAlerts/{ruleName}/status/{statusName}`. */
  async listMetricAlertStatusByName(
    params: AlertStatusParams,
    options: RequestOptions = {}
  ): Promise<MetricAlertStatusCollection> {
    return this.request<MetricAlertStatusCollection>(
      "GET",
      ALERT_STATUS_BY_NAME_PATH,
      { ...rulePathParams(params), statusName: params.statusName },
      {},
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function rulePathParams(params: AlertRuleParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    ruleName: params.ruleName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
