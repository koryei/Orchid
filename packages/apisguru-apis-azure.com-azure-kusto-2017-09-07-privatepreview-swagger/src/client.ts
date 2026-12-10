/**
 * Zero-dependency TypeScript SDK for Azure Data Explorer (Kusto) Management
 * (`apisguru-apis-azure.com-azure-kusto-2017-09-07-privatepreview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPS = "/providers/Microsoft.Kusto/operations";
const SUB = "/subscriptions/{subscriptionId}";
const CLUSTERS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`;
const CLUSTER = `${CLUSTERS}/{clusterName}`;
const DATABASES = `${CLUSTER}/databases`;
const DATABASE = `${DATABASES}/{databaseName}`;
const EVENT_HUB_CONNECTIONS = `${DATABASE}/eventhubconnections`;
const EVENT_HUB_CONNECTION = `${EVENT_HUB_CONNECTIONS}/{eventHubConnectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPS, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}/providers/Microsoft.Kusto/clusters`, operationId: "Clusters_List" },
  {
    method: "POST",
    path: `${SUB}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
    operationId: "Clusters_CheckNameAvailability",
  },
  { method: "GET", path: `${SUB}/providers/Microsoft.Kusto/skus`, operationId: "Clusters_ListSkus" },
  { method: "GET", path: CLUSTERS, operationId: "Clusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER, operationId: "Clusters_CreateOrUpdate" },
  { method: "POST", path: `${CLUSTER}/checkNameAvailability`, operationId: "Databases_CheckNameAvailability" },
  { method: "GET", path: DATABASES, operationId: "Databases_ListByCluster" },
  { method: "DELETE", path: DATABASE, operationId: "Databases_Delete" },
  { method: "GET", path: DATABASE, operationId: "Databases_Get" },
  { method: "PATCH", path: DATABASE, operationId: "Databases_Update" },
  { method: "PUT", path: DATABASE, operationId: "Databases_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE}/addPrincipals`, operationId: "Databases_AddPrincipals" },
  {
    method: "POST",
    path: `${DATABASE}/eventhubConnectionValidation`,
    operationId: "EventHubConnections_eventhubConnectionValidation",
  },
  { method: "GET", path: EVENT_HUB_CONNECTIONS, operationId: "EventHubConnections_ListByDatabase" },
  { method: "DELETE", path: EVENT_HUB_CONNECTION, operationId: "EventHubConnections_Delete" },
  { method: "GET", path: EVENT_HUB_CONNECTION, operationId: "EventHubConnections_Get" },
  { method: "PATCH", path: EVENT_HUB_CONNECTION, operationId: "EventHubConnections_Update" },
  { method: "PUT", path: EVENT_HUB_CONNECTION, operationId: "EventHubConnections_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE}/listPrincipals`, operationId: "Databases_ListPrincipals" },
  { method: "POST", path: `${DATABASE}/removePrincipals`, operationId: "Databases_RemovePrincipals" },
  { method: "GET", path: `${CLUSTER}/skus`, operationId: "Clusters_ListSkusByResource" },
  { method: "POST", path: `${CLUSTER}/start`, operationId: "Clusters_Start" },
  { method: "POST", path: `${CLUSTER}/stop`, operationId: "Clusters_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for open-ended payload members. */
export type JsonObject = Record<string, unknown>;

/** A REST operation of the Microsoft.Kusto resource provider. */
export interface Operation {
  display?: { description?: string; operation?: string; provider?: string; resource?: string };
  name?: string;
  origin?: string;
  properties?: JsonObject;
}

/** Result of the operations list call. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** SKU name supported by Kusto clusters. */
export type AzureSkuName = "KC8" | "KC16" | "KS8" | "KS16" | "D13_v2" | "D14_v2" | "L8" | "L16";

/** SKU tier supported by Kusto clusters. */
export type AzureSkuTier = "Standard";

/** SKU of a Kusto cluster. */
export interface AzureSku {
  capacity?: number;
  name: AzureSkuName;
  tier: AzureSkuTier;
}

/** External tenant trusted by a cluster. */
export interface TrustedExternalTenant {
  value?: string;
}

/** Provisioned state of a Kusto resource. */
export type ProvisioningState = "Running" | "Creating" | "Deleting" | "Succeeded" | "Failed";

/** Properties of a Kusto cluster. */
export interface ClusterProperties {
  dataIngestionUri?: string;
  provisioningState?: ProvisioningState;
  state?:
    | "Creating"
    | "Unavailable"
    | "Running"
    | "Deleting"
    | "Deleted"
    | "Stopping"
    | "Stopped"
    | "Starting";
  trustedExternalTenants?: TrustedExternalTenant[];
  uri?: string;
}

/** Class representing a Kusto cluster. */
export interface Cluster {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: ClusterProperties;
  sku: AzureSku;
}

/** Class representing an update to a Kusto cluster. */
export interface ClusterUpdate {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: ClusterProperties;
  sku?: AzureSku;
}

/** The list Kusto clusters operation response. */
export interface ClusterListResult {
  value?: Cluster[];
}

/** Request payload to check a cluster name. */
export interface ClusterCheckNameRequest {
  name: string;
  type: "Microsoft.Kusto/clusters";
}

/** Request payload to check a database name. */
export interface DatabaseCheckNameRequest {
  name: string;
  type: "Microsoft.Kusto/clusters/databases";
}

/** Result of a name availability check. */
export interface CheckNameResult {
  message?: string;
  name?: string;
  nameAvailable?: boolean;
}

/** Statistics of a Kusto database. */
export interface DatabaseStatistics {
  size?: number;
}

/** Properties of a Kusto database. */
export interface DatabaseProperties {
  hotCachePeriodInDays?: number;
  provisioningState?: ProvisioningState;
  softDeletePeriodInDays: number;
  statistics?: DatabaseStatistics;
}

/** Class representing a Kusto database. */
export interface Database {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: DatabaseProperties;
}

/** Class representing an update to a Kusto database. */
export interface DatabaseUpdate {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  location?: string;
  properties?: DatabaseProperties;
}

/** The list Kusto databases operation response. */
export interface DatabaseListResult {
  value?: Database[];
}

/** Role of a database principal. */
export type DatabasePrincipalRole =
  | "Admin"
  | "Ingestor"
  | "Monitor"
  | "User"
  | "UnrestrictedViewers"
  | "Viewer";

/** Type of a database principal. */
export type DatabasePrincipalType = "App" | "Group" | "User";

/** A principal with access to a Kusto database. */
export interface DatabasePrincipal {
  appId?: string;
  email?: string;
  fqn?: string;
  name: string;
  role: DatabasePrincipalRole;
  type: DatabasePrincipalType;
}

/** The list Kusto database principals operation request. */
export interface DatabasePrincipalListRequest {
  value?: DatabasePrincipal[];
}

/** The list Kusto database principals operation response. */
export interface DatabasePrincipalListResult {
  value?: DatabasePrincipal[];
}

/** Properties of a Kusto event hub connection. */
export interface EventHubConnectionProperties {
  consumerGroup: string;
  dataFormat?: "MULTIJSON" | "JSON" | "CSV";
  eventHubResourceId: string;
  mappingRuleName?: string;
  tableName?: string;
}

/** Class representing an event hub connection. */
export interface EventHubConnection {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: EventHubConnectionProperties;
}

/** Class representing an update to an event hub connection. */
export interface EventHubConnectionUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: EventHubConnectionProperties;
}

/** The list Kusto event hub connections operation response. */
export interface EventHubConnectionListResult {
  value?: EventHubConnection[];
}

/** Class representing an event hub connection validation. */
export interface EventHubConnectionValidation {
  eventhubConnectionName?: string;
  properties?: EventHubConnectionProperties;
}

/** One validation error of an event hub connection. */
export interface EventHubConnectionValidationResult {
  errorMessage?: string;
}

/** The list Kusto event hub connection validation result. */
export interface EventHubConnectionValidationListResult {
  value?: EventHubConnectionValidationResult[];
}

/** Capacity of an Azure resource SKU. */
export interface AzureCapacity {
  default: number;
  maximum: number;
  minimum: number;
  scaleType: "automatic" | "manual" | "none";
}

/** Available SKU for an existing resource. */
export interface AzureResourceSku {
  capacity?: AzureCapacity;
  resourceType?: string;
  sku?: AzureSku;
}

/** List of available SKUs for an existing Kusto cluster. */
export interface ListResourceSkusResult {
  value?: AzureResourceSku[];
}

/** List of available SKUs for a new Kusto cluster. */
export interface ListSkusResult {
  value?: AzureSku[];
}

/** An error response from Kusto. */
export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

/** An error response from Kusto. */
export interface CloudError {
  error?: CloudErrorBody;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters addressing a cluster. */
export interface ClusterParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
}

/** Path parameters addressing a database. */
export interface DatabaseParams extends ClusterParams {
  databaseName: string;
}

/** Path parameters addressing an event hub connection. */
export interface EventHubConnectionParams extends DatabaseParams {
  eventHubConnectionName: string;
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
const DEFAULT_API_VERSION = "2017-09-07-privatepreview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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
 * Typed client for the Azure Data Explorer (Kusto) management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.clustersList("subscription-id");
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

  /** Resolve `{param}` placeholders of a path template, percent-encoding values. */
  resolvePath(template: string, params: Record<string, string>): string {
    return template.replace(PATH_PARAM, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /providers/Microsoft.Kusto/operations` — list provider operations. */
  operationsList(options?: RequestOptions): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPS, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters` — list clusters. */
  clustersList(subscriptionId: string, options?: RequestOptions): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Kusto/clusters`,
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a cluster name. */
  clustersCheckNameAvailability(
    subscriptionId: string,
    location: string,
    body: ClusterCheckNameRequest,
    options?: RequestOptions
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${SUB}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
      { subscriptionId, location },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus` — list eligible SKUs. */
  clustersListSkus(subscriptionId: string, options?: RequestOptions): Promise<ListSkusResult> {
    return this.request<ListSkusResult>(
      "GET",
      `${SUB}/providers/Microsoft.Kusto/skus`,
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters` — list clusters in a group. */
  clustersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      CLUSTERS,
      { subscriptionId, resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../clusters/{clusterName}` — delete a cluster. */
  clustersDelete(params: ClusterParams, options?: RequestOptions): Promise<void> {
    return this.request<void>("DELETE", CLUSTER, this.pathParams(params), undefined, options);
  }

  /** `GET .../clusters/{clusterName}` — get a cluster. */
  clustersGet(params: ClusterParams, options?: RequestOptions): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER, this.pathParams(params), undefined, options);
  }

  /** `PATCH .../clusters/{clusterName}` — update a cluster. */
  clustersUpdate(params: ClusterParams, body: ClusterUpdate, options?: RequestOptions): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER, this.pathParams(params), body, options);
  }

  /** `PUT .../clusters/{clusterName}` — create or update a cluster. */
  clustersCreateOrUpdate(params: ClusterParams, body: Cluster, options?: RequestOptions): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER, this.pathParams(params), body, options);
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` — check a database name. */
  databasesCheckNameAvailability(
    params: ClusterParams,
    body: DatabaseCheckNameRequest,
    options?: RequestOptions
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${CLUSTER}/checkNameAvailability`,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `GET .../clusters/{clusterName}/databases` — list databases of a cluster. */
  databasesListByCluster(params: ClusterParams, options?: RequestOptions): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>("GET", DATABASES, this.pathParams(params), undefined, options);
  }

  /** `DELETE .../databases/{databaseName}` — delete a database. */
  databasesDelete(params: DatabaseParams, options?: RequestOptions): Promise<void> {
    return this.request<void>("DELETE", DATABASE, this.pathParams(params), undefined, options);
  }

  /** `GET .../databases/{databaseName}` — get a database. */
  databasesGet(params: DatabaseParams, options?: RequestOptions): Promise<Database> {
    return this.request<Database>("GET", DATABASE, this.pathParams(params), undefined, options);
  }

  /** `PATCH .../databases/{databaseName}` — update a database. */
  databasesUpdate(params: DatabaseParams, body: DatabaseUpdate, options?: RequestOptions): Promise<Database> {
    return this.request<Database>("PATCH", DATABASE, this.pathParams(params), body, options);
  }

  /** `PUT .../databases/{databaseName}` — create or update a database. */
  databasesCreateOrUpdate(params: DatabaseParams, body: Database, options?: RequestOptions): Promise<Database> {
    return this.request<Database>("PUT", DATABASE, this.pathParams(params), body, options);
  }

  /** `POST .../databases/{databaseName}/addPrincipals` — add database principals. */
  databasesAddPrincipals(
    params: DatabaseParams,
    body: DatabasePrincipalListRequest,
    options?: RequestOptions
  ): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE}/addPrincipals`,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/listPrincipals` — list database principals. */
  databasesListPrincipals(params: DatabaseParams, options?: RequestOptions): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE}/listPrincipals`,
      this.pathParams(params),
      undefined,
      options
    );
  }

  /** `POST .../databases/{databaseName}/removePrincipals` — remove database principals. */
  databasesRemovePrincipals(
    params: DatabaseParams,
    body: DatabasePrincipalListRequest,
    options?: RequestOptions
  ): Promise<DatabasePrincipalListResult> {
    return this.request<DatabasePrincipalListResult>(
      "POST",
      `${DATABASE}/removePrincipals`,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `POST .../databases/{databaseName}/eventhubConnectionValidation` — validate an event hub connection. */
  eventHubConnectionsEventhubConnectionValidation(
    params: DatabaseParams,
    body: EventHubConnectionValidation,
    options?: RequestOptions
  ): Promise<EventHubConnectionValidationListResult> {
    return this.request<EventHubConnectionValidationListResult>(
      "POST",
      `${DATABASE}/eventhubConnectionValidation`,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `GET .../eventhubconnections` — list event hub connections of a database. */
  eventHubConnectionsListByDatabase(
    params: DatabaseParams,
    options?: RequestOptions
  ): Promise<EventHubConnectionListResult> {
    return this.request<EventHubConnectionListResult>(
      "GET",
      EVENT_HUB_CONNECTIONS,
      this.pathParams(params),
      undefined,
      options
    );
  }

  /** `DELETE .../eventhubconnections/{eventHubConnectionName}` — delete an event hub connection. */
  eventHubConnectionsDelete(params: EventHubConnectionParams, options?: RequestOptions): Promise<void> {
    return this.request<void>("DELETE", EVENT_HUB_CONNECTION, this.pathParams(params), undefined, options);
  }

  /** `GET .../eventhubconnections/{eventHubConnectionName}` — get an event hub connection. */
  eventHubConnectionsGet(params: EventHubConnectionParams, options?: RequestOptions): Promise<EventHubConnection> {
    return this.request<EventHubConnection>(
      "GET",
      EVENT_HUB_CONNECTION,
      this.pathParams(params),
      undefined,
      options
    );
  }

  /** `PATCH .../eventhubconnections/{eventHubConnectionName}` — update an event hub connection. */
  eventHubConnectionsUpdate(
    params: EventHubConnectionParams,
    body: EventHubConnectionUpdate,
    options?: RequestOptions
  ): Promise<EventHubConnection> {
    return this.request<EventHubConnection>(
      "PATCH",
      EVENT_HUB_CONNECTION,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `PUT .../eventhubconnections/{eventHubConnectionName}` — create or update an event hub connection. */
  eventHubConnectionsCreateOrUpdate(
    params: EventHubConnectionParams,
    body: EventHubConnection,
    options?: RequestOptions
  ): Promise<EventHubConnection> {
    return this.request<EventHubConnection>(
      "PUT",
      EVENT_HUB_CONNECTION,
      this.pathParams(params),
      body,
      options
    );
  }

  /** `GET .../clusters/{clusterName}/skus` — SKUs available for an existing cluster. */
  clustersListSkusByResource(params: ClusterParams, options?: RequestOptions): Promise<ListResourceSkusResult> {
    return this.request<ListResourceSkusResult>(
      "GET",
      `${CLUSTER}/skus`,
      this.pathParams(params),
      undefined,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/start` — start a cluster. */
  clustersStart(params: ClusterParams, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", `${CLUSTER}/start`, this.pathParams(params), undefined, options);
  }

  /** `POST .../clusters/{clusterName}/stop` — stop a cluster. */
  clustersStop(params: ClusterParams, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", `${CLUSTER}/stop`, this.pathParams(params), undefined, options);
  }

  private pathParams(params: ClusterParams | DatabaseParams | EventHubConnectionParams): Record<string, string> {
    return { ...params };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forwardAbort);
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
