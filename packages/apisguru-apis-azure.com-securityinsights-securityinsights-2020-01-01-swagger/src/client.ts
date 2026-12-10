/**
 * Zero-dependency TypeScript SDK for the Azure Security Insights API
 * (`apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.SecurityInsights/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules",
    operationId: "AlertRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}",
    operationId: "AlertRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}",
    operationId: "AlertRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}",
    operationId: "AlertRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions",
    operationId: "Actions_ListByAlertRule",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}",
    operationId: "AlertRules_DeleteAction",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}",
    operationId: "AlertRules_GetAction",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}",
    operationId: "AlertRules_CreateOrUpdateAction",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors",
    operationId: "DataConnectors_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}",
    operationId: "DataConnectors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}",
    operationId: "DataConnectors_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}",
    operationId: "DataConnectors_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Base shape of an Azure Resource Manager resource carrying an etag. */
export interface ResourceWithEtag extends ArmResource {
  etag?: string;
}

/** Display information of an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** An operation provided by the Security Insights resource provider. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

/** A page of provider operations. */
export interface OperationsList {
  value: Operation[];
  nextLink?: string;
}

/** Error details returned by the resource provider. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
}

/** Error response structure returned by the resource provider. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Describes an Azure resource with a discriminator `kind`. */
export interface AlertRuleKind {
  kind: "Scheduled" | "MicrosoftSecurityIncidentCreation" | "Fusion";
}

/** Alert rule payload union member discriminator values. */
export type AlertRule = ResourceWithEtag & AlertRuleKind & Record<string, unknown>;

/** A page of alert rules. */
export interface AlertRulesList {
  value: AlertRule[];
  nextLink?: string;
}

/** Action property bag base. */
export interface ActionPropertiesBase {
  logicAppResourceId: string;
}

/** Action request property bag. */
export interface ActionRequestProperties extends ActionPropertiesBase {
  triggerUri?: string;
}

/** Action for an alert rule (request body). */
export interface ActionRequest extends ResourceWithEtag {
  properties?: ActionRequestProperties;
}

/** Action response property bag. */
export interface ActionResponseProperties extends ActionPropertiesBase {
  workflowId?: string;
}

/** Action for an alert rule (response body). */
export interface ActionResponse extends ArmResource {
  etag?: string;
  properties?: ActionResponseProperties;
}

/** All actions of an alert rule. */
export interface ActionsList {
  value: ActionResponse[];
  nextLink?: string;
}

/** Common field for a data type in data connectors. */
export interface DataConnectorDataTypeCommon {
  state?: "Enabled" | "Disabled";
}

/** Alerts data type for data connectors. */
export interface AlertsDataTypeOfDataConnector {
  alerts?: DataConnectorDataTypeCommon;
}

/** Discriminator values of the data connector `kind` property. */
export type DataConnectorKindValue =
  | "AzureActiveDirectory"
  | "AzureSecurityCenter"
  | "MicrosoftCloudAppSecurity"
  | "ThreatIntelligence"
  | "Office365"
  | "AmazonWebServicesCloudTrail"
  | "AzureAdvancedThreatProtection"
  | "MicrosoftDefenderAdvancedThreatProtection";

/** Describes an Azure resource with a data connector `kind`. */
export interface DataConnectorKind {
  kind: DataConnectorKindValue;
}

/** Data connector payload union member. */
export type DataConnector = ResourceWithEtag & DataConnectorKind & Record<string, unknown>;

/** A page of data connectors. */
export interface DataConnectorList {
  value: DataConnector[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by workspace-scoped operations. */
  resourceGroupName?: string;
  /** Default Log Analytics workspace name used by workspace-scoped operations. */
  workspaceName?: string;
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

/** Path parameters shared by every workspace-scoped operation. */
export interface WorkspaceScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  workspaceName?: string;
}

/** Options accepted by `AlertRules_List`. */
export interface ListAlertRulesParams extends WorkspaceScope {}

/** Options accepted by `AlertRules_Get`. */
export interface GetAlertRuleParams extends WorkspaceScope {
  ruleId: string;
}

/** Options accepted by `AlertRules_Delete`. */
export interface DeleteAlertRuleParams extends WorkspaceScope {
  ruleId: string;
}

/** Options accepted by `AlertRules_CreateOrUpdate`. */
export interface CreateOrUpdateAlertRuleParams extends WorkspaceScope {
  ruleId: string;
  body: AlertRule;
}

/** Options accepted by `Actions_ListByAlertRule`. */
export interface ListActionsParams extends WorkspaceScope {
  ruleId: string;
}

/** Options accepted by `AlertRules_GetAction`. */
export interface GetActionParams extends WorkspaceScope {
  ruleId: string;
  actionId: string;
}

/** Options accepted by `AlertRules_DeleteAction`. */
export interface DeleteActionParams extends WorkspaceScope {
  ruleId: string;
  actionId: string;
}

/** Options accepted by `AlertRules_CreateOrUpdateAction`. */
export interface CreateOrUpdateActionParams extends WorkspaceScope {
  ruleId: string;
  actionId: string;
  body: ActionRequest;
}

/** Options accepted by `DataConnectors_List`. */
export interface ListDataConnectorsParams extends WorkspaceScope {}

/** Options accepted by `DataConnectors_Get`. */
export interface GetDataConnectorParams extends WorkspaceScope {
  dataConnectorId: string;
}

/** Options accepted by `DataConnectors_Delete`. */
export interface DeleteDataConnectorParams extends WorkspaceScope {
  dataConnectorId: string;
}

/** Options accepted by `DataConnectors_CreateOrUpdate`. */
export interface CreateOrUpdateDataConnectorParams extends WorkspaceScope {
  dataConnectorId: string;
  body: DataConnector;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const WORKSPACE_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Security Insights API.
 *
 * @example
 * const client = new OrchidClient({
 *   subscriptionId: process.env.AZURE_SUBSCRIPTION_ID,
 *   resourceGroupName: "myRg",
 *   workspaceName: "myWorkspace",
 * });
 * const rules = await client.listAlertRules();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly workspaceName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.workspaceName = options.workspaceName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private required(value: string | undefined, name: string): string {
    if (!value) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return value;
  }

  private workspacePath(scope: WorkspaceScope, suffix: string): string {
    const subscriptionId = this.required(scope.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = this.required(scope.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    const workspaceName = this.required(scope.workspaceName ?? this.workspaceName, "workspaceName");
    return `${WORKSPACE_PREFIX.replace("{subscriptionId}", encodeSegment(subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(resourceGroupName))
      .replace("{workspaceName}", encodeSegment(workspaceName))}${suffix}`;
  }

  /** `GET /providers/Microsoft.SecurityInsights/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationsList> {
    return this.request<OperationsList>(
      "GET",
      "/providers/Microsoft.SecurityInsights/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../alertRules` — list all alert rules of a workspace. */
  async listAlertRules(params: ListAlertRulesParams = {}, options: RequestOptions = {}): Promise<AlertRulesList> {
    return this.request<AlertRulesList>("GET", this.workspacePath(params, "/alertRules"), {}, undefined, options);
  }

  /** `GET .../alertRules/{ruleId}` — get one alert rule. */
  async getAlertRule(params: GetAlertRuleParams, options: RequestOptions = {}): Promise<AlertRule> {
    const ruleId = this.required(params.ruleId, "ruleId");
    return this.request<AlertRule>(
      "GET",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}`),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../alertRules/{ruleId}` — delete an alert rule. */
  async deleteAlertRule(params: DeleteAlertRuleParams, options: RequestOptions = {}): Promise<void> {
    const ruleId = this.required(params.ruleId, "ruleId");
    await this.request<unknown>(
      "DELETE",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}`),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../alertRules/{ruleId}` — create or update an alert rule. */
  async createOrUpdateAlertRule(
    params: CreateOrUpdateAlertRuleParams,
    options: RequestOptions = {}
  ): Promise<AlertRule> {
    const ruleId = this.required(params.ruleId, "ruleId");
    return this.request<AlertRule>(
      "PUT",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}`),
      {},
      params.body,
      options
    );
  }

  /** `GET .../alertRules/{ruleId}/actions` — list all actions of an alert rule. */
  async listActions(params: ListActionsParams, options: RequestOptions = {}): Promise<ActionsList> {
    const ruleId = this.required(params.ruleId, "ruleId");
    return this.request<ActionsList>(
      "GET",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}/actions`),
      {},
      undefined,
      options
    );
  }

  /** `GET .../alertRules/{ruleId}/actions/{actionId}` — get one action of an alert rule. */
  async getAction(params: GetActionParams, options: RequestOptions = {}): Promise<ActionResponse> {
    const ruleId = this.required(params.ruleId, "ruleId");
    const actionId = this.required(params.actionId, "actionId");
    return this.request<ActionResponse>(
      "GET",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}/actions/${encodeSegment(actionId)}`),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../alertRules/{ruleId}/actions/{actionId}` — delete an action of an alert rule. */
  async deleteAction(params: DeleteActionParams, options: RequestOptions = {}): Promise<void> {
    const ruleId = this.required(params.ruleId, "ruleId");
    const actionId = this.required(params.actionId, "actionId");
    await this.request<unknown>(
      "DELETE",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}/actions/${encodeSegment(actionId)}`),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../alertRules/{ruleId}/actions/{actionId}` — create or update an action of an alert rule. */
  async createOrUpdateAction(
    params: CreateOrUpdateActionParams,
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    const ruleId = this.required(params.ruleId, "ruleId");
    const actionId = this.required(params.actionId, "actionId");
    return this.request<ActionResponse>(
      "PUT",
      this.workspacePath(params, `/alertRules/${encodeSegment(ruleId)}/actions/${encodeSegment(actionId)}`),
      {},
      params.body,
      options
    );
  }

  /** `GET .../dataConnectors` — list all data connectors of a workspace. */
  async listDataConnectors(
    params: ListDataConnectorsParams = {},
    options: RequestOptions = {}
  ): Promise<DataConnectorList> {
    return this.request<DataConnectorList>(
      "GET",
      this.workspacePath(params, "/dataConnectors"),
      {},
      undefined,
      options
    );
  }

  /** `GET .../dataConnectors/{dataConnectorId}` — get one data connector. */
  async getDataConnector(
    params: GetDataConnectorParams,
    options: RequestOptions = {}
  ): Promise<DataConnector> {
    const dataConnectorId = this.required(params.dataConnectorId, "dataConnectorId");
    return this.request<DataConnector>(
      "GET",
      this.workspacePath(params, `/dataConnectors/${encodeSegment(dataConnectorId)}`),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../dataConnectors/{dataConnectorId}` — delete a data connector. */
  async deleteDataConnector(params: DeleteDataConnectorParams, options: RequestOptions = {}): Promise<void> {
    const dataConnectorId = this.required(params.dataConnectorId, "dataConnectorId");
    await this.request<unknown>(
      "DELETE",
      this.workspacePath(params, `/dataConnectors/${encodeSegment(dataConnectorId)}`),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../dataConnectors/{dataConnectorId}` — create or update a data connector. */
  async createOrUpdateDataConnector(
    params: CreateOrUpdateDataConnectorParams,
    options: RequestOptions = {}
  ): Promise<DataConnector> {
    const dataConnectorId = this.required(params.dataConnectorId, "dataConnectorId");
    return this.request<DataConnector>(
      "PUT",
      this.workspacePath(params, `/dataConnectors/${encodeSegment(dataConnectorId)}`),
      {},
      params.body,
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
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
