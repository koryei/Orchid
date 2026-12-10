/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Alert Rules API
 * (`apisguru-apis-azure.com-monitor-alertrules_api-2016-03-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules",
    operationId: "AlertRules_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules",
    operationId: "AlertRules_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
    operationId: "AlertRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
    operationId: "AlertRules_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
    operationId: "AlertRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
    operationId: "AlertRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operators allowed in a rule condition. */
export type ConditionOperator = "GreaterThan" | "GreaterThanOrEqual" | "LessThan" | "LessThanOrEqual";

/** Aggregation operators allowed in a rule. */
export type TimeAggregationOperator = "Average" | "Minimum" | "Maximum" | "Total" | "Last";

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The resource from which the rule collects its data. */
export interface RuleDataSource {
  readonly "odata.type": string;
  readonly resourceUri?: string;
}

/** A rule metric data source. */
export interface RuleMetricDataSource extends RuleDataSource {
  readonly metricName?: string;
}

/** The claims for a rule management event data source. */
export interface RuleManagementEventClaimsDataSource {
  readonly emailAddress?: string;
}

/** A rule management event data source. */
export interface RuleManagementEventDataSource extends RuleDataSource {
  readonly claims?: RuleManagementEventClaimsDataSource;
  readonly eventName?: string;
  readonly eventSource?: string;
  readonly level?: string;
  readonly operationName?: string;
  readonly resourceGroupName?: string;
  readonly resourceProviderName?: string;
  readonly status?: string;
  readonly subStatus?: string;
}

/** The condition that results in the alert rule being activated. */
export interface RuleCondition {
  readonly dataSource?: RuleDataSource;
  readonly "odata.type": string;
}

/** A rule condition based on a metric crossing a threshold. */
export interface ThresholdRuleCondition extends RuleCondition {
  readonly operator: ConditionOperator;
  readonly threshold: number;
  readonly timeAggregation?: TimeAggregationOperator;
  readonly windowSize?: string;
}

/** A rule condition based on a certain number of locations failing. */
export interface LocationThresholdRuleCondition extends RuleCondition {
  readonly failedLocationCount: number;
  readonly windowSize?: string;
}

/** How the data that is collected should be combined over time. */
export interface ManagementEventAggregationCondition {
  readonly operator?: ConditionOperator;
  readonly threshold?: number;
  readonly windowSize?: string;
}

/** A management event rule condition. */
export interface ManagementEventRuleCondition extends RuleCondition {
  readonly aggregation?: ManagementEventAggregationCondition;
}

/** The action performed when the alert rule becomes active or resolved. */
export interface RuleAction {
  readonly "odata.type": string;
}

/** Email action of an alert rule. */
export interface RuleEmailAction extends RuleAction {
  readonly customEmails?: string[];
  readonly sendToServiceOwners?: boolean;
}

/** Webhook action of an alert rule. */
export interface RuleWebhookAction extends RuleAction {
  readonly properties?: Record<string, string>;
  readonly serviceUri?: string;
}

/** An alert rule. */
export interface AlertRule {
  readonly actions?: RuleAction[];
  readonly condition: RuleCondition;
  readonly description?: string;
  readonly isEnabled: boolean;
  readonly lastUpdatedTime?: string;
  readonly name: string;
}

/** The alert rule resource. */
export interface AlertRuleResource extends Resource {
  readonly properties: AlertRule;
}

/** Represents a collection of alert rule resources. */
export interface AlertRuleResourceCollection {
  readonly value?: AlertRuleResource[];
}

/** The alert rule object for patch operations. */
export interface AlertRuleResourcePatch {
  readonly properties?: AlertRule;
  readonly tags?: Record<string, string>;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  signal?: AbortSignal;
}

/** Parameters of the subscription-wide list operation. */
export interface SubscriptionListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters of the resource-group list operation. */
export interface ResourceGroupListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Parameters identifying a single alert rule. */
export interface AlertRuleParams {
  subscriptionId: string;
  resourceGroupName: string;
  ruleName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Monitor Alert Rules API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const rules = await client.alertRulesListBySubscription({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules` — list alert rules in a subscription. */
  async alertRulesListBySubscription(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<AlertRuleResourceCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/microsoft.insights/alertrules";
    return this.request<AlertRuleResourceCollection>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules` — list alert rules in a resource group. */
  async alertRulesListByResourceGroup(
    params: ResourceGroupListParams,
    options: RequestOptions = {}
  ): Promise<AlertRuleResourceCollection> {
    return this.request<AlertRuleResourceCollection>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../alertrules/{ruleName}` — get an alert rule. */
  async alertRulesGet(
    params: AlertRuleParams,
    options: RequestOptions = {}
  ): Promise<AlertRuleResource> {
    return this.request<AlertRuleResource>(
      "GET",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../alertrules/{ruleName}` — create or update an alert rule. */
  async alertRulesCreateOrUpdate(
    params: AlertRuleParams,
    body: AlertRuleResource,
    options: RequestOptions = {}
  ): Promise<AlertRuleResource> {
    return this.request<AlertRuleResource>(
      "PUT",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../alertrules/{ruleName}` — update an existing alert rule. */
  async alertRulesUpdate(
    params: AlertRuleParams,
    body: AlertRuleResourcePatch,
    options: RequestOptions = {}
  ): Promise<AlertRuleResource> {
    return this.request<AlertRuleResource>(
      "PATCH",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../alertrules/{ruleName}` — delete an alert rule. */
  async alertRulesDelete(
    params: AlertRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ResourceGroupListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/microsoft.insights/alertrules"
    );
  }

  private rulePath(params: AlertRuleParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.ruleName, "ruleName")}`;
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
