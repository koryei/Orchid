/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service Resource Provider.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-11-02-privatepreview-swagge.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON value returned by the alerts management service. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Free-form JSON object accepted or returned by the service. */
export type JsonObject = { [key: string]: Json };

/** Query parameters accepted by a single operation. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Path parameters accepted by a single operation. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Configuration for {@link AlertsManagementClient}. */
export interface AlertsManagementClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link AlertsManagementClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AlertsManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AlertsManagementApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-02-privatepreview";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof AlertsManagementApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const ALERTS_MANAGEMENT = `${SUBSCRIPTION}/providers/Microsoft.AlertsManagement`;
const ACTION_RULES_RG = `${SUBSCRIPTION}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules`;
const ALERTS = `${ALERTS_MANAGEMENT}/alerts`;
const SMART_GROUPS = `${ALERTS_MANAGEMENT}/smartGroups`;

/**
 * Typed client for the Azure Alerts Management Service Resource Provider.
 * Every operation of the OpenAPI document is available as a method.
 */
export class AlertsManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AlertsManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AlertsManagementApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AlertsManagementApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Assembles the query object shared by every operation. Precedence is:
   * explicit argument, then an `api-version` already present in the query
   * (MCP tool override), then the client default.
   */
  private withApiVersion(query: QueryParams = {}, apiVersion?: string): QueryParams {
    const requested = query["api-version"];
    const fromQuery = typeof requested === "string" ? requested : undefined;
    return { ...query, "api-version": apiVersion ?? fromQuery ?? this.apiVersion };
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /providers/Microsoft.AlertsManagement/operations` - Lists all operations available through the resource provider. */
  listOperations(query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.AlertsManagement/operations", {
      query: this.withApiVersion(query),
    });
  }

  // ---- action rules -------------------------------------------------------

  /** `GET {ALERTS_MANAGEMENT}/actionRules` - Lists all action rules of the subscription. */
  listActionRulesForSubscription(subscriptionId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${ALERTS_MANAGEMENT}/actionRules`, {
      pathParams: { subscriptionId },
      query: this.withApiVersion(query),
    });
  }

  /** `GET {ACTION_RULES_RG}` - Lists all action rules created in a resource group. */
  listActionRulesForResourceGroup(subscriptionId: string, resourceGroup: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", ACTION_RULES_RG, {
      pathParams: { subscriptionId, resourceGroup },
      query: this.withApiVersion(query),
    });
  }

  /** `GET {ACTION_RULES_RG}/{actionRuleName}` - Gets a specific action rule. */
  getActionRule(subscriptionId: string, resourceGroup: string, actionRuleName: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${ACTION_RULES_RG}/{actionRuleName}`, {
      pathParams: { subscriptionId, resourceGroup, actionRuleName },
      query: this.withApiVersion(query),
    });
  }

  /** `PUT {ACTION_RULES_RG}/{actionRuleName}` - Creates or updates an action rule. */
  createOrUpdateActionRule(
    subscriptionId: string,
    resourceGroup: string,
    actionRuleName: string,
    body: JsonObject,
    query: QueryParams = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", `${ACTION_RULES_RG}/{actionRuleName}`, {
      pathParams: { subscriptionId, resourceGroup, actionRuleName },
      query: this.withApiVersion(query),
      body,
    });
  }

  /** `PATCH {ACTION_RULES_RG}/{actionRuleName}` - Updates the enabled flag and/or tags of an action rule. */
  patchActionRule(
    subscriptionId: string,
    resourceGroup: string,
    actionRuleName: string,
    body: JsonObject,
    query: QueryParams = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", `${ACTION_RULES_RG}/{actionRuleName}`, {
      pathParams: { subscriptionId, resourceGroup, actionRuleName },
      query: this.withApiVersion(query),
      body,
    });
  }

  /** `DELETE {ACTION_RULES_RG}/{actionRuleName}` - Deletes a given action rule. */
  deleteActionRule(subscriptionId: string, resourceGroup: string, actionRuleName: string, query: QueryParams = {}): Promise<Json> {
    return this.request<Json>("DELETE", `${ACTION_RULES_RG}/{actionRuleName}`, {
      pathParams: { subscriptionId, resourceGroup, actionRuleName },
      query: this.withApiVersion(query),
    });
  }

  // ---- alerts -------------------------------------------------------------

  /** `GET {ALERTS}` - Lists existing alerts, optionally filtered. */
  listAlerts(subscriptionId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", ALERTS, {
      pathParams: { subscriptionId },
      query: this.withApiVersion(query),
    });
  }

  /** `GET {ALERTS}/{alertId}` - Gets information related to a specific alert. */
  getAlert(subscriptionId: string, alertId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${ALERTS}/{alertId}`, {
      pathParams: { subscriptionId, alertId },
      query: this.withApiVersion(query),
    });
  }

  /** `POST {ALERTS}/{alertId}/changestate` - Changes the state of an alert. */
  changeAlertState(subscriptionId: string, alertId: string, newState: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${ALERTS}/{alertId}/changestate`, {
      pathParams: { subscriptionId, alertId },
      query: this.withApiVersion({ ...query, newState }),
    });
  }

  /** `GET {ALERTS}/{alertId}/history` - Gets the history of the changes of an alert. */
  getAlertHistory(subscriptionId: string, alertId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${ALERTS}/{alertId}/history`, {
      pathParams: { subscriptionId, alertId },
      query: this.withApiVersion(query),
    });
  }

  /** `GET {ALERTS_MANAGEMENT}/alertsSummary` - Summarizes alerts with the count of each severity. */
  getAlertsSummary(subscriptionId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${ALERTS_MANAGEMENT}/alertsSummary`, {
      pathParams: { subscriptionId },
      query: this.withApiVersion(query),
    });
  }

  // ---- smart groups -------------------------------------------------------

  /** `GET {SMART_GROUPS}` - Lists all smart groups within the subscription. */
  listSmartGroups(subscriptionId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", SMART_GROUPS, {
      pathParams: { subscriptionId },
      query: this.withApiVersion(query),
    });
  }

  /** `GET {SMART_GROUPS}/{smartGroupId}` - Gets details of a smart group. */
  getSmartGroup(subscriptionId: string, smartGroupId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${SMART_GROUPS}/{smartGroupId}`, {
      pathParams: { subscriptionId, smartGroupId },
      query: this.withApiVersion(query),
    });
  }

  /** `POST {SMART_GROUPS}/{smartGroupId}/changeState` - Changes the state of a smart group and all alerts within it. */
  changeSmartGroupState(subscriptionId: string, smartGroupId: string, newState: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${SMART_GROUPS}/{smartGroupId}/changeState`, {
      pathParams: { subscriptionId, smartGroupId },
      query: this.withApiVersion({ ...query, newState }),
    });
  }

  /** `GET {SMART_GROUPS}/{smartGroupId}/history` - Gets the history of the changes of a smart group. */
  getSmartGroupHistory(subscriptionId: string, smartGroupId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${SMART_GROUPS}/{smartGroupId}/history`, {
      pathParams: { subscriptionId, smartGroupId },
      query: this.withApiVersion(query),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.AlertsManagement/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: `${ALERTS_MANAGEMENT}/actionRules`,
    operationId: "ActionRules_GetAll_Subscription",
  },
  {
    method: "GET",
    path: ACTION_RULES_RG,
    operationId: "ActionRules_GetAll_ResourceGroup",
  },
  {
    method: "GET",
    path: `${ACTION_RULES_RG}/{actionRuleName}`,
    operationId: "ActionRules_GetByName",
  },
  {
    method: "PUT",
    path: `${ACTION_RULES_RG}/{actionRuleName}`,
    operationId: "ActionRules_CreateUpdate",
  },
  {
    method: "PATCH",
    path: `${ACTION_RULES_RG}/{actionRuleName}`,
    operationId: "ActionRules_Patch",
  },
  {
    method: "DELETE",
    path: `${ACTION_RULES_RG}/{actionRuleName}`,
    operationId: "ActionRules_Delete",
  },
  { method: "GET", path: ALERTS, operationId: "Alerts_GetAll" },
  { method: "GET", path: `${ALERTS}/{alertId}`, operationId: "Alerts_GetById" },
  { method: "POST", path: `${ALERTS}/{alertId}/changestate`, operationId: "Alerts_ChangeState" },
  { method: "GET", path: `${ALERTS}/{alertId}/history`, operationId: "Alerts_GetHistory" },
  { method: "GET", path: `${ALERTS_MANAGEMENT}/alertsSummary`, operationId: "Alerts_GetSummary" },
  { method: "GET", path: SMART_GROUPS, operationId: "SmartGroups_GetAll" },
  { method: "GET", path: `${SMART_GROUPS}/{smartGroupId}`, operationId: "SmartGroups_GetById" },
  { method: "POST", path: `${SMART_GROUPS}/{smartGroupId}/changeState`, operationId: "SmartGroups_ChangeState" },
  { method: "GET", path: `${SMART_GROUPS}/{smartGroupId}/history`, operationId: "SmartGroups_GetHistory" },
];
