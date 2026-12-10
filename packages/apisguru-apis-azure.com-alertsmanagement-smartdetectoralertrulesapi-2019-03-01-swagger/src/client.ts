/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Smart Detector
 * Alert Rules API (`apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/subscriptions/{subscriptionId}";
const RULES = `${P}/providers/microsoft.alertsManagement/smartDetectorAlertRules`;
const GROUP = `${P}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules`;
const RULE = `${GROUP}/{alertRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RULES, operationId: "SmartDetectorAlertRules_List" },
  { method: "GET", path: GROUP, operationId: "SmartDetectorAlertRules_ListByResourceGroup" },
  { method: "DELETE", path: RULE, operationId: "SmartDetectorAlertRules_Delete" },
  { method: "GET", path: RULE, operationId: "SmartDetectorAlertRules_Get" },
  { method: "PUT", path: RULE, operationId: "SmartDetectorAlertRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Severity of an alert rule. */
export type AlertRuleSeverity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** State of an alert rule. */
export type AlertRuleState = "Enabled" | "Disabled";

/** Action groups notified by an alert rule. */
export interface ActionGroupsInformation {
  readonly groupIds: readonly string[];
  readonly customEmailSubject?: string;
  readonly customWebhookPayload?: string;
}

/** Detector metadata (populated when `expandDetector` is requested). */
export interface Detector {
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  readonly imagePaths?: readonly string[];
  readonly supportedResourceTypes?: readonly string[];
  readonly parameters?: Record<string, Record<string, unknown>>;
}

/** Optional throttling information for an alert rule. */
export interface ThrottlingInformation {
  readonly duration?: string;
}

/** Properties of a Smart Detector alert rule. */
export interface AlertRuleProperties {
  readonly state: AlertRuleState;
  readonly severity: AlertRuleSeverity;
  readonly frequency: string;
  readonly detector: Detector;
  readonly scope: readonly string[];
  readonly actionGroups: ActionGroupsInformation;
  readonly description?: string;
  readonly throttling?: ThrottlingInformation;
}

/** A Smart Detector alert rule resource. */
export interface AlertRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AlertRuleProperties;
}

/** Page of Smart Detector alert rules. */
export interface AlertRulesList {
  readonly value?: readonly AlertRule[];
  readonly nextLink?: string;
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
  /** Default `api-version` query value (default `2019-03-01`). */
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
  signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
}

/** Parameters shared by every call that targets a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters of calls scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters of calls scoped to a single alert rule. */
export interface AlertRuleParams extends ResourceGroupParams {
  alertRuleName: string;
}

/** Parameters of the `Get` operation. */
export interface GetAlertRuleParams extends AlertRuleParams {
  expandDetector?: boolean;
}

/** Parameters of the `CreateOrUpdate` operation. */
export interface CreateOrUpdateParams extends AlertRuleParams {
  body: AlertRule;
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Smart Detector Alert Rules API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const rules = await client.listAlertRules({ subscriptionId: sub });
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules` */
  async listAlertRules(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AlertRulesList> {
    return this.request<AlertRulesList>(
      "GET",
      `${P}/providers/microsoft.alertsManagement/smartDetectorAlertRules`.replace(
        "{subscriptionId}",
        segment(params.subscriptionId, "subscriptionId")
      ),
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules` */
  async listAlertRulesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AlertRulesList> {
    return this.request<AlertRulesList>("GET", this.groupPath(params), {}, options);
  }

  /** `GET .../smartDetectorAlertRules/{alertRuleName}` */
  async getAlertRule(params: GetAlertRuleParams, options: RequestOptions = {}): Promise<AlertRule> {
    return this.request<AlertRule>(
      "GET",
      this.rulePath(params),
      { expandDetector: params.expandDetector },
      options
    );
  }

  /** `PUT .../smartDetectorAlertRules/{alertRuleName}` */
  async createOrUpdateAlertRule(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<AlertRule> {
    return this.request<AlertRule>("PUT", this.rulePath(params), {}, options, params.body);
  }

  /** `DELETE .../smartDetectorAlertRules/{alertRuleName}` */
  async deleteAlertRule(
    params: AlertRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.rulePath(params), {}, options);
  }

  private groupPath(params: ResourceGroupParams): string {
    return `${P}/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}/providers/microsoft.alertsManagement/smartDetectorAlertRules`.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    );
  }

  private rulePath(params: AlertRuleParams): string {
    return `${this.groupPath(params)}/${segment(params.alertRuleName, "alertRuleName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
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
