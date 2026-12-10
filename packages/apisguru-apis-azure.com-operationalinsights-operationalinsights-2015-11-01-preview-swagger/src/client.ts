/**
 * Zero-dependency TypeScript SDK for the Azure Log Analytics management API
 * (`apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPS_PATH = "/providers/Microsoft.OperationalInsights/operations";
const WS_SUB_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/workspaces";
const WS_RG_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces";
const WS_PATH = `${WS_RG_PATH}/{workspaceName}`;
const DS_PATH = `${WS_PATH}/dataSources`;
const DS_ITEM_PATH = `${DS_PATH}/{dataSourceName}`;
const IP_PATH = `${WS_PATH}/intelligencePacks`;
const IP_ITEM_PATH = `${IP_PATH}/{intelligencePackName}`;
const LS_PATH = `${WS_PATH}/linkedServices`;
const LS_ITEM_PATH = `${LS_PATH}/{linkedServiceName}`;
const MG_PATH = `${WS_PATH}/managementGroups`;
const SHARED_KEYS_PATH = `${WS_PATH}/sharedKeys`;
const USAGES_PATH = `${WS_PATH}/usages`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPS_PATH, operationId: "Operations_List" },
  { method: "GET", path: WS_SUB_PATH, operationId: "Workspaces_List" },
  { method: "GET", path: WS_RG_PATH, operationId: "Workspaces_ListByResourceGroup" },
  { method: "DELETE", path: WS_PATH, operationId: "Workspaces_Delete" },
  { method: "GET", path: WS_PATH, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WS_PATH, operationId: "Workspaces_Update" },
  { method: "PUT", path: WS_PATH, operationId: "Workspaces_CreateOrUpdate" },
  { method: "GET", path: DS_PATH, operationId: "DataSources_ListByWorkspace" },
  { method: "DELETE", path: DS_ITEM_PATH, operationId: "DataSources_Delete" },
  { method: "GET", path: DS_ITEM_PATH, operationId: "DataSources_Get" },
  { method: "PUT", path: DS_ITEM_PATH, operationId: "DataSources_CreateOrUpdate" },
  { method: "GET", path: IP_PATH, operationId: "Workspaces_ListIntelligencePacks" },
  { method: "POST", path: `${IP_ITEM_PATH}/Disable`, operationId: "Workspaces_DisableIntelligencePack" },
  { method: "POST", path: `${IP_ITEM_PATH}/Enable`, operationId: "Workspaces_EnableIntelligencePack" },
  { method: "GET", path: LS_PATH, operationId: "LinkedServices_ListByWorkspace" },
  { method: "DELETE", path: LS_ITEM_PATH, operationId: "LinkedServices_Delete" },
  { method: "GET", path: LS_ITEM_PATH, operationId: "LinkedServices_Get" },
  { method: "PUT", path: LS_ITEM_PATH, operationId: "LinkedServices_CreateOrUpdate" },
  { method: "GET", path: MG_PATH, operationId: "Workspaces_ListManagementGroups" },
  { method: "POST", path: SHARED_KEYS_PATH, operationId: "Workspaces_GetSharedKeys" },
  { method: "GET", path: USAGES_PATH, operationId: "Workspaces_ListUsages" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters that address an Azure subscription. */
export interface SubscriptionParams extends CommonParams {
  subscriptionId: string;
}

/** Parameters that address a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters that address a Log Analytics workspace. */
export interface WorkspaceParams extends ResourceGroupParams {
  workspaceName: string;
}

/** Parameters that address a data source. */
export interface DataSourceParams extends WorkspaceParams {
  dataSourceName: string;
}

/** Parameters that address a linked service. */
export interface LinkedServiceParams extends WorkspaceParams {
  linkedServiceName: string;
}

/** Parameters that address an intelligence pack. */
export interface IntelligencePackParams extends WorkspaceParams {
  intelligencePackName: string;
}

/** Parameters of `DataSources_ListByWorkspace`. */
export interface DataSourceListParams extends WorkspaceParams {
  /** The filter to apply on the operation, e.g. `kind='WindowsEvent'`. */
  filter: string;
  /** Starting point of the collection of data source instances. */
  skiptoken?: string;
}

/** Parameters of `Workspaces_CreateOrUpdate` / `Workspaces_Update`. */
export interface WorkspaceBodyParams extends WorkspaceParams {
  body: Workspace;
}

/** Parameters of `DataSources_CreateOrUpdate`. */
export interface DataSourceBodyParams extends DataSourceParams {
  body: DataSource;
}

/** Parameters of `LinkedServices_CreateOrUpdate`. */
export interface LinkedServiceBodyParams extends LinkedServiceParams {
  body: LinkedService;
}

/** The SKU (tier) of a workspace. */
export interface Sku {
  name: string;
}

/** Provisioning state of a workspace. */
export type ProvisioningState =
  | "Creating"
  | "Succeeded"
  | "Failed"
  | "Canceled"
  | "Deleting"
  | "ProvisioningAccount";

/** Workspace properties. */
export interface WorkspaceProperties {
  customerId?: string;
  portalUrl?: string;
  provisioningState?: ProvisioningState;
  retentionInDays?: number;
  sku?: Sku;
  source?: string;
}

/** Common ARM resource envelope. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Common ARM proxy resource envelope. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

/** The top level Workspace resource container. */
export interface Workspace extends Resource {
  eTag?: string;
  properties?: WorkspaceProperties;
}

/** The list workspaces operation response. */
export interface WorkspaceListResult {
  value?: readonly Workspace[];
}

/** The kind of a data source. */
export type DataSourceKind =
  | "AzureActivityLog"
  | "ChangeTrackingPath"
  | "ChangeTrackingDefaultPath"
  | "ChangeTrackingDefaultRegistry"
  | "ChangeTrackingCustomRegistry"
  | "CustomLog"
  | "CustomLogCollection"
  | "GenericDataSource"
  | "IISLogs"
  | "LinuxPerformanceObject"
  | "LinuxPerformanceCollection"
  | "LinuxSyslog"
  | "LinuxSyslogCollection"
  | "WindowsEvent"
  | "WindowsPerformanceCounter";

/** Datasource under an OMS Workspace. */
export interface DataSource extends ProxyResource {
  eTag?: string;
  kind: DataSourceKind;
  properties: Record<string, unknown>;
}

/** DataSource filter (only filtering by kind is supported). */
export interface DataSourceFilter {
  kind?: DataSourceKind;
}

/** The list data source by workspace operation response. */
export interface DataSourceListResult {
  nextLink?: string;
  value?: readonly DataSource[];
}

/** Linked service properties. */
export interface LinkedServiceProperties {
  resourceId: string;
}

/** The top level Linked service resource container. */
export interface LinkedService extends ProxyResource {
  properties: LinkedServiceProperties;
}

/** The list linked service operation response. */
export interface LinkedServiceListResult {
  value?: readonly LinkedService[];
}

/** Intelligence Pack containing a name and whether it is enabled. */
export interface IntelligencePack {
  displayName?: string;
  enabled?: boolean;
  name?: string;
}

/** Management group properties. */
export interface ManagementGroupProperties {
  created?: string;
  dataReceived?: string;
  id?: string;
  isGateway?: boolean;
  name?: string;
  serverCount?: number;
  sku?: string;
  version?: string;
}

/** A management group that is connected to a workspace. */
export interface ManagementGroup {
  properties?: ManagementGroupProperties;
}

/** The list workspace management groups operation response. */
export interface WorkspaceListManagementGroupsResult {
  value?: readonly ManagementGroup[];
}

/** The shared keys for a workspace. */
export interface SharedKeys {
  primarySharedKey?: string;
  secondarySharedKey?: string;
}

/** The name of a metric. */
export interface MetricName {
  localizedValue?: string;
  value?: string;
}

/** A metric describing the usage of a resource. */
export interface UsageMetric {
  currentValue?: number;
  limit?: number;
  name?: MetricName;
  nextResetTime?: string;
  quotaPeriod?: string;
  unit?: string;
}

/** The list workspace usages operation response. */
export interface WorkspaceListUsagesResult {
  value?: readonly UsageMetric[];
}

/** Display metadata of a supported operation. */
export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Supported operation of the OperationalInsights resource provider. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

/** Result of the request to list OperationalInsights operations. */
export interface OperationListResult {
  nextLink?: string;
  value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sanitize(value: string): string {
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Log Analytics management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const workspaces = await client.listWorkspaces({ subscriptionId: sub });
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

  private ws(p: WorkspaceParams): string {
    return (
      `/subscriptions/${segment(p.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${segment(p.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.OperationalInsights/workspaces/${segment(p.workspaceName, "workspaceName")}`
    );
  }

  /** `GET /providers/Microsoft.OperationalInsights/operations` */
  async listOperations(params: CommonParams = {}): Promise<OperationListResult> {
    return this.json<OperationListResult>("GET", OPS_PATH, this.query(params), undefined, params.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/workspaces` */
  async listWorkspaces(params: SubscriptionParams): Promise<WorkspaceListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.OperationalInsights/workspaces`;
    return this.json<WorkspaceListResult>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces` */
  async listWorkspacesByResourceGroup(params: ResourceGroupParams): Promise<WorkspaceListResult> {
    const path =
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${segment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.OperationalInsights/workspaces`;
    return this.json<WorkspaceListResult>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../workspaces/{workspaceName}` */
  async getWorkspace(params: WorkspaceParams): Promise<Workspace> {
    return this.json<Workspace>("GET", this.ws(params), this.query(params), undefined, params.signal);
  }

  /** `DELETE .../workspaces/{workspaceName}` */
  async deleteWorkspace(params: WorkspaceParams): Promise<void> {
    await this.send("DELETE", this.ws(params), this.query(params), undefined, params.signal);
  }

  /** `PATCH .../workspaces/{workspaceName}` */
  async updateWorkspace(params: WorkspaceBodyParams): Promise<Workspace> {
    return this.json<Workspace>("PATCH", this.ws(params), this.query(params), params.body, params.signal);
  }

  /** `PUT .../workspaces/{workspaceName}` */
  async createOrUpdateWorkspace(params: WorkspaceBodyParams): Promise<Workspace> {
    return this.json<Workspace>("PUT", this.ws(params), this.query(params), params.body, params.signal);
  }

  /** `GET .../workspaces/{workspaceName}/dataSources` */
  async listDataSources(params: DataSourceListParams): Promise<DataSourceListResult> {
    const query = this.query(params, { $filter: params.filter, $skiptoken: params.skiptoken });
    return this.json<DataSourceListResult>("GET", `${this.ws(params)}/dataSources`, query, undefined, params.signal);
  }

  /** `GET .../dataSources/{dataSourceName}` */
  async getDataSource(params: DataSourceParams): Promise<DataSource> {
    const path = `${this.ws(params)}/dataSources/${segment(params.dataSourceName, "dataSourceName")}`;
    return this.json<DataSource>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `DELETE .../dataSources/{dataSourceName}` */
  async deleteDataSource(params: DataSourceParams): Promise<void> {
    const path = `${this.ws(params)}/dataSources/${segment(params.dataSourceName, "dataSourceName")}`;
    await this.send("DELETE", path, this.query(params), undefined, params.signal);
  }

  /** `PUT .../dataSources/{dataSourceName}` */
  async createOrUpdateDataSource(params: DataSourceBodyParams): Promise<DataSource> {
    const path = `${this.ws(params)}/dataSources/${segment(params.dataSourceName, "dataSourceName")}`;
    return this.json<DataSource>("PUT", path, this.query(params), params.body, params.signal);
  }

  /** `GET .../workspaces/{workspaceName}/intelligencePacks` */
  async listIntelligencePacks(params: WorkspaceParams): Promise<IntelligencePack[]> {
    return this.json<IntelligencePack[]>(
      "GET",
      `${this.ws(params)}/intelligencePacks`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../intelligencePacks/{intelligencePackName}/Disable` */
  async disableIntelligencePack(params: IntelligencePackParams): Promise<void> {
    const path = `${this.ws(params)}/intelligencePacks/${segment(params.intelligencePackName, "intelligencePackName")}/Disable`;
    await this.send("POST", path, this.query(params), undefined, params.signal);
  }

  /** `POST .../intelligencePacks/{intelligencePackName}/Enable` */
  async enableIntelligencePack(params: IntelligencePackParams): Promise<void> {
    const path = `${this.ws(params)}/intelligencePacks/${segment(params.intelligencePackName, "intelligencePackName")}/Enable`;
    await this.send("POST", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../workspaces/{workspaceName}/linkedServices` */
  async listLinkedServices(params: WorkspaceParams): Promise<LinkedServiceListResult> {
    return this.json<LinkedServiceListResult>(
      "GET",
      `${this.ws(params)}/linkedServices`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../linkedServices/{linkedServiceName}` */
  async getLinkedService(params: LinkedServiceParams): Promise<LinkedService> {
    const path = `${this.ws(params)}/linkedServices/${segment(params.linkedServiceName, "linkedServiceName")}`;
    return this.json<LinkedService>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `DELETE .../linkedServices/{linkedServiceName}` */
  async deleteLinkedService(params: LinkedServiceParams): Promise<void> {
    const path = `${this.ws(params)}/linkedServices/${segment(params.linkedServiceName, "linkedServiceName")}`;
    await this.send("DELETE", path, this.query(params), undefined, params.signal);
  }

  /** `PUT .../linkedServices/{linkedServiceName}` */
  async createOrUpdateLinkedService(params: LinkedServiceBodyParams): Promise<LinkedService> {
    const path = `${this.ws(params)}/linkedServices/${segment(params.linkedServiceName, "linkedServiceName")}`;
    return this.json<LinkedService>("PUT", path, this.query(params), params.body, params.signal);
  }

  /** `GET .../workspaces/{workspaceName}/managementGroups` */
  async listManagementGroups(params: WorkspaceParams): Promise<WorkspaceListManagementGroupsResult> {
    return this.json<WorkspaceListManagementGroupsResult>(
      "GET",
      `${this.ws(params)}/managementGroups`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../workspaces/{workspaceName}/sharedKeys` */
  async getSharedKeys(params: WorkspaceParams): Promise<SharedKeys> {
    return this.json<SharedKeys>(
      "POST",
      `${this.ws(params)}/sharedKeys`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../workspaces/{workspaceName}/usages` */
  async listUsages(params: WorkspaceParams): Promise<WorkspaceListUsagesResult> {
    return this.json<WorkspaceListUsagesResult>(
      "GET",
      `${this.ws(params)}/usages`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  private query(params: CommonParams, extra?: Record<string, QueryValue>): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
