/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Scheduled Query Rules API
 * (`apisguru-apis-azure.com-monitor-scheduledqueryrule_api-2018-04-16-swagger`, version 2018-04-16).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const COLLECTION = `${SUB}/providers/microsoft.insights/scheduledQueryRules`;
const GROUP_COLLECTION = `${SUB}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules`;
const RULE = `${GROUP_COLLECTION}/{ruleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION, operationId: "ScheduledQueryRules_ListBySubscription" },
  { method: "GET", path: GROUP_COLLECTION, operationId: "ScheduledQueryRules_ListByResourceGroup" },
  { method: "DELETE", path: RULE, operationId: "ScheduledQueryRules_Delete" },
  { method: "GET", path: RULE, operationId: "ScheduledQueryRules_Get" },
  { method: "PATCH", path: RULE, operationId: "ScheduledQueryRules_Update" },
  { method: "PUT", path: RULE, operationId: "ScheduledQueryRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Severity level of an alert. */
export type AlertSeverity = "0" | "1" | "2" | "3" | "4";

/** Enabled flag of a scheduled query rule. */
export type EnabledFlag = "true" | "false";

/** Provisioning state of a scheduled query rule. */
export type ProvisioningState = "Succeeded" | "Deploying" | "Canceled" | "Failed";

/** Result condition evaluation operator. */
export type ConditionalOperator = "GreaterThan" | "LessThan" | "Equal";

/** Metric trigger evaluation type. */
export type MetricTriggerType = "Consecutive" | "Total";

/** Query type of the log search source. */
export type QueryType = "ResultCount";

/** Azure action group reference. */
export interface AzNsActionGroup {
  readonly actionGroup?: readonly string[];
  readonly customWebhookPayload?: string;
  readonly emailSubject?: string;
}

/** Log metric trigger descriptor. */
export interface LogMetricTrigger {
  readonly metricColumn?: string;
  readonly metricTriggerType?: MetricTriggerType;
  readonly threshold?: number;
  readonly thresholdOperator?: ConditionalOperator;
}

/** The condition that results in the log search rule. */
export interface TriggerCondition {
  readonly metricTrigger?: LogMetricTrigger;
  readonly threshold: number;
  readonly thresholdOperator: ConditionalOperator;
}

/** Action descriptor base shape (`odata.type` discriminates the variant). */
export interface Action {
  readonly "odata.type": string;
}

/** Alerting action: notify when the query result crosses the threshold. */
export interface AlertingAction extends Action {
  readonly aznsAction?: AzNsActionGroup;
  readonly severity: AlertSeverity;
  readonly throttlingInMin?: number;
  readonly trigger: TriggerCondition;
}

/** Dimension used when converting a log result into a metric. */
export interface Dimension {
  readonly name: string;
  readonly operator: "Include";
  readonly values: readonly string[];
}

/** Criteria for converting a log result into a metric. */
export interface Criteria {
  readonly dimensions?: readonly Dimension[];
  readonly metricName: string;
}

/** Log-to-metric action. */
export interface LogToMetricAction extends Action {
  readonly criteria: readonly Criteria[];
}

/** Union of the concrete action variants supported by the service. */
export type ActionVariant = AlertingAction | LogToMetricAction;

/** How often to run the search and the time interval it covers. */
export interface Schedule {
  readonly frequencyInMinutes: number;
  readonly timeWindowInMinutes: number;
}

/** Specifies the log search query. */
export interface Source {
  readonly authorizedResources?: readonly string[];
  readonly dataSourceId: string;
  readonly query?: string;
  readonly queryType?: QueryType;
}

/** Log search rule definition. */
export interface LogSearchRule {
  readonly action: ActionVariant;
  readonly description?: string;
  readonly enabled?: EnabledFlag;
  readonly lastUpdatedTime?: string;
  readonly provisioningState?: ProvisioningState;
  readonly schedule?: Schedule;
  readonly source: Source;
}

/** Patch payload for a log search rule. */
export interface LogSearchRulePatch {
  readonly enabled?: EnabledFlag;
}

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The log search rule resource. */
export interface LogSearchRuleResource extends Resource {
  readonly properties: LogSearchRule;
}

/** The log search rule resource for patch operations. */
export interface LogSearchRuleResourcePatch {
  readonly properties?: LogSearchRulePatch;
  readonly tags?: Record<string, string>;
}

/** Represents a collection of log search rule resources. */
export interface LogSearchRuleResourceCollection {
  readonly value?: readonly LogSearchRuleResource[];
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-04-16`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call that targets a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  /** OData filter applied to list operations. */
  readonly filter?: string;
}

/** Parameters of calls scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters of calls scoped to a single rule. */
export interface RuleParams extends ResourceGroupParams {
  readonly ruleName: string;
}

/** Parameters of the `CreateOrUpdate` operation. */
export interface CreateOrUpdateParams extends RuleParams {
  readonly body: LogSearchRuleResource;
}

/** Parameters of the `Update` operation. */
export interface UpdateParams extends RuleParams {
  readonly body: LogSearchRuleResourcePatch;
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
const DEFAULT_API_VERSION = "2018-04-16";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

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

/**
 * Typed client for the Azure Monitor Scheduled Query Rules API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const rules = await client.listBySubscription({ subscriptionId: sub });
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/scheduledQueryRules` */
  async listBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<LogSearchRuleResourceCollection> {
    return this.request<LogSearchRuleResourceCollection>(
      "GET",
      COLLECTION.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")),
      { $filter: params.filter },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules` */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LogSearchRuleResourceCollection> {
    return this.request<LogSearchRuleResourceCollection>(
      "GET",
      this.groupPath(params),
      { $filter: params.filter },
      options
    );
  }

  /** `GET .../scheduledQueryRules/{ruleName}` */
  async get(params: RuleParams, options: RequestOptions = {}): Promise<LogSearchRuleResource> {
    return this.request<LogSearchRuleResource>("GET", this.rulePath(params), {}, options);
  }

  /** `PUT .../scheduledQueryRules/{ruleName}` */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<LogSearchRuleResource> {
    return this.request<LogSearchRuleResource>(
      "PUT",
      this.rulePath(params),
      {},
      options,
      params.body
    );
  }

  /** `PATCH .../scheduledQueryRules/{ruleName}` */
  async update(params: UpdateParams, options: RequestOptions = {}): Promise<LogSearchRuleResource> {
    return this.request<LogSearchRuleResource>(
      "PATCH",
      this.rulePath(params),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../scheduledQueryRules/{ruleName}` */
  async remove(params: RuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.rulePath(params), {}, options);
  }

  private groupPath(params: ResourceGroupParams): string {
    return GROUP_COLLECTION.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    ).replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"));
  }

  private rulePath(params: RuleParams): string {
    return `${this.groupPath(params)}/${segment(params.ruleName, "ruleName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
