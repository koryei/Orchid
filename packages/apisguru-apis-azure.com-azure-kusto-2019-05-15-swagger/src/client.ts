/**
 * Zero-dependency TypeScript SDK for the Azure Kusto Management API
 * (`apisguru-apis-azure.com-azure-kusto-2019-05-15-swagger`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto";
const GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto";
const CLUSTER_BASE = `${GROUP_BASE}/clusters/{clusterName}`;
const DATABASE_BASE = `${CLUSTER_BASE}/databases/{databaseName}`;
const DATA_CONNECTION_BASE = `${DATABASE_BASE}/dataConnections/{dataConnectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Kusto/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUB_BASE}/clusters`, operationId: "Clusters_List" },
  {
    method: "POST",
    path: `${SUB_BASE}/locations/{location}/checkNameAvailability`,
    operationId: "Clusters_CheckNameAvailability",
  },
  { method: "GET", path: `${SUB_BASE}/skus`, operationId: "Clusters_ListSkus" },
  { method: "GET", path: `${GROUP_BASE}/clusters`, operationId: "Clusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER_BASE, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER_BASE, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER_BASE, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER_BASE, operationId: "Clusters_CreateOrUpdate" },
  {
    method: "POST",
    path: `${CLUSTER_BASE}/checkNameAvailability`,
    operationId: "Databases_CheckNameAvailability",
  },
  { method: "GET", path: `${CLUSTER_BASE}/databases`, operationId: "Databases_ListByCluster" },
  { method: "DELETE", path: DATABASE_BASE, operationId: "Databases_Delete" },
  { method: "GET", path: DATABASE_BASE, operationId: "Databases_Get" },
  { method: "PATCH", path: DATABASE_BASE, operationId: "Databases_Update" },
  { method: "PUT", path: DATABASE_BASE, operationId: "Databases_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_BASE}/addPrincipals`, operationId: "Databases_AddPrincipals" },
  {
    method: "POST",
    path: `${DATABASE_BASE}/checkNameAvailability`,
    operationId: "DataConnections_CheckNameAvailability",
  },
  {
    method: "POST",
    path: `${DATABASE_BASE}/dataConnectionValidation`,
    operationId: "DataConnections_dataConnectionValidation",
  },
  { method: "GET", path: `${DATABASE_BASE}/dataConnections`, operationId: "DataConnections_ListByDatabase" },
  { method: "DELETE", path: DATA_CONNECTION_BASE, operationId: "DataConnections_Delete" },
  { method: "GET", path: DATA_CONNECTION_BASE, operationId: "DataConnections_Get" },
  { method: "PATCH", path: DATA_CONNECTION_BASE, operationId: "DataConnections_Update" },
  { method: "PUT", path: DATA_CONNECTION_BASE, operationId: "DataConnections_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_BASE}/listPrincipals`, operationId: "Databases_ListPrincipals" },
  { method: "POST", path: `${DATABASE_BASE}/removePrincipals`, operationId: "Databases_RemovePrincipals" },
  { method: "GET", path: `${CLUSTER_BASE}/skus`, operationId: "Clusters_ListSkusByResource" },
  { method: "POST", path: `${CLUSTER_BASE}/start`, operationId: "Clusters_Start" },
  { method: "POST", path: `${CLUSTER_BASE}/stop`, operationId: "Clusters_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Request body accepted by the Kusto management operations. */
export type KustoBody = Record<string, unknown>;

/** Azure SKU definition. */
export interface AzureSku {
  readonly name: string;
  readonly tier: string;
  readonly capacity?: number;
}

/** Properties of a Kusto cluster. */
export interface ClusterProperties {
  readonly state?: string;
  readonly provisioningState?: string;
  readonly uri?: string;
  readonly dataIngestionUri?: string;
  readonly enableDiskEncryption?: boolean;
  readonly enableStreamingIngest?: boolean;
  readonly trustedExternalTenants?: readonly { readonly value?: string }[];
  readonly optimizedAutoscale?: {
    readonly version: number;
    readonly isEnabled: boolean;
    readonly minimum: number;
    readonly maximum: number;
  };
  readonly virtualNetworkConfiguration?: {
    readonly subnetId: string;
    readonly enginePublicIpId: string;
    readonly dataManagementPublicIpId: string;
  };
}

/** Class representing a Kusto cluster. */
export interface Cluster {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly sku: AzureSku;
  readonly zones?: readonly string[];
  readonly properties?: ClusterProperties;
}

/** Class representing a Kusto database. */
export interface Database {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties?: DatabaseProperties;
}

/** Properties of a Kusto database. */
export interface DatabaseProperties {
  readonly softDeletePeriod?: string;
  readonly hotCachePeriod?: string;
  readonly provisioningState?: string;
  readonly statistics?: { readonly size?: number };
}

/** A class representing a database principal entity. */
export interface DatabasePrincipal {
  readonly name: string;
  readonly role: string;
  readonly type: string;
  readonly fqn?: string;
  readonly email?: string;
  readonly appId?: string;
  readonly tenantName?: string;
}

/** The list Kusto database principals operation request/response. */
export interface DatabasePrincipalList {
  readonly value?: readonly DatabasePrincipal[];
}

/** The result returned from a check name availability request. */
export interface CheckNameResult {
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** An error response from Kusto. */
export interface CloudError {
  readonly error?: { readonly code?: string; readonly message?: string; readonly target?: string };
}

/** The list Kusto clusters operation response. */
export interface ClusterListResult {
  readonly value?: readonly Cluster[];
}

/** The list Kusto databases operation response. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** The list Kusto data connections operation response. */
export interface DataConnectionListResult {
  readonly value?: readonly KustoBody[];
}

/** The list Kusto data connection validation result. */
export interface DataConnectionValidationListResult {
  readonly value?: readonly { readonly errorMessage?: string }[];
}

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The Kusto SKU description of a given resource type. */
export interface SkuDescription {
  readonly name?: string;
  readonly tier?: string;
  readonly locations?: readonly string[];
  readonly locationInfo?: readonly { readonly location: string; readonly zones?: readonly string[] }[];
  readonly resourceType?: string;
  readonly restrictions?: readonly KustoBody[];
}

/** The list of the Kusto SKU descriptions. */
export interface SkuDescriptionList {
  readonly value?: readonly SkuDescription[];
}

/** Azure capacity definition. */
export interface AzureCapacity {
  readonly minimum: number;
  readonly maximum: number;
  readonly default: number;
  readonly scaleType: string;
}

/** Azure resource SKU definition. */
export interface AzureResourceSku {
  readonly resourceType?: string;
  readonly sku?: AzureSku;
  readonly capacity?: AzureCapacity;
}

/** List of available SKUs for a Kusto cluster. */
export interface ListResourceSkusResult {
  readonly value?: readonly AzureResourceSku[];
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

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + cluster scoped parameters. */
export interface ClusterParams extends ResourceGroupParams {
  clusterName: string;
}

/** Subscription + resource group + cluster + database scoped parameters. */
export interface DatabaseParams extends ClusterParams {
  databaseName: string;
}

/** Subscription + resource group + cluster + database + data connection parameters. */
export interface DataConnectionParams extends DatabaseParams {
  dataConnectionName: string;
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
const DEFAULT_API_VERSION = "2019-05-15";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the Azure Kusto Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const clusters = await client.clustersList(subscriptionId);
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

  /** `GET /providers/Microsoft.Kusto/operations` — list the provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Kusto/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters` — list clusters. */
  async clustersList(subscriptionId: string, options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", `${SUB_BASE}/clusters`, { subscriptionId }, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check cluster name availability. */
  async clustersCheckNameAvailability(
    subscriptionId: string,
    location: string,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${SUB_BASE}/locations/{location}/checkNameAvailability`,
      { subscriptionId, location },
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus` — list eligible SKUs. */
  async clustersListSkus(subscriptionId: string, options: RequestOptions = {}): Promise<SkuDescriptionList> {
    return this.request<SkuDescriptionList>("GET", `${SUB_BASE}/skus`, { subscriptionId }, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters` — list by group. */
  async clustersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", `${GROUP_BASE}/clusters`, this.groupPath(params), options);
  }

  /** `DELETE .../clusters/{clusterName}` — delete a Kusto cluster. */
  async clustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CLUSTER_BASE, this.clusterPath(params), options);
  }

  /** `GET .../clusters/{clusterName}` — get a Kusto cluster. */
  async clustersGet(params: ClusterParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_BASE, this.clusterPath(params), options);
  }

  /** `PATCH .../clusters/{clusterName}` — update a Kusto cluster. */
  async clustersUpdate(params: ClusterParams, body: KustoBody, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_BASE, this.clusterPath(params), options, body);
  }

  /** `PUT .../clusters/{clusterName}` — create or update a Kusto cluster. */
  async clustersCreateOrUpdate(params: ClusterParams, body: KustoBody, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_BASE, this.clusterPath(params), options, body);
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` — check database name availability. */
  async databasesCheckNameAvailability(
    params: ClusterParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${CLUSTER_BASE}/checkNameAvailability`,
      this.clusterPath(params),
      options,
      body
    );
  }

  /** `GET .../clusters/{clusterName}/databases` — list databases of a cluster. */
  async databasesListByCluster(params: ClusterParams, options: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>("GET", `${CLUSTER_BASE}/databases`, this.clusterPath(params), options);
  }

  /** `DELETE .../databases/{databaseName}` — delete a database. */
  async databasesDelete(params: DatabaseParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", DATABASE_BASE, this.databasePath(params), options);
  }

  /** `GET .../databases/{databaseName}` — get a database. */
  async databasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("GET", DATABASE_BASE, this.databasePath(params), options);
  }

  /** `PATCH .../databases/{databaseName}` — update a database. */
  async databasesUpdate(params: DatabaseParams, body: KustoBody, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>("PATCH", DATABASE_BASE, this.databasePath(params), options, body);
  }

  /** `PUT .../databases/{databaseName}` — create or update a database. */
  async databasesCreateOrUpdate(
    params: DatabaseParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>("PUT", DATABASE_BASE, this.databasePath(params), options, body);
  }

  /** `POST .../databases/{databaseName}/addPrincipals` — add database principals. */
  async databasesAddPrincipals(
    params: DatabaseParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_BASE}/addPrincipals`,
      this.databasePath(params),
      options,
      body
    );
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability` — check data connection name. */
  async dataConnectionsCheckNameAvailability(
    params: DatabaseParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${DATABASE_BASE}/checkNameAvailability`,
      this.databasePath(params),
      options,
      body
    );
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation` — validate data connection. */
  async dataConnectionValidation(
    params: DatabaseParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<DataConnectionValidationListResult> {
    return this.request<DataConnectionValidationListResult>(
      "POST",
      `${DATABASE_BASE}/dataConnectionValidation`,
      this.databasePath(params),
      options,
      body
    );
  }

  /** `GET .../databases/{databaseName}/dataConnections` — list data connections. */
  async dataConnectionsListByDatabase(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<DataConnectionListResult> {
    return this.request<DataConnectionListResult>(
      "GET",
      `${DATABASE_BASE}/dataConnections`,
      this.databasePath(params),
      options
    );
  }

  /** `DELETE .../dataConnections/{dataConnectionName}` — delete a data connection. */
  async dataConnectionsDelete(params: DataConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", DATA_CONNECTION_BASE, this.dataConnectionPath(params), options);
  }

  /** `GET .../dataConnections/{dataConnectionName}` — get a data connection. */
  async dataConnectionsGet(params: DataConnectionParams, options: RequestOptions = {}): Promise<KustoBody> {
    return this.request<KustoBody>("GET", DATA_CONNECTION_BASE, this.dataConnectionPath(params), options);
  }

  /** `PATCH .../dataConnections/{dataConnectionName}` — update a data connection. */
  async dataConnectionsUpdate(
    params: DataConnectionParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<KustoBody> {
    return this.request<KustoBody>("PATCH", DATA_CONNECTION_BASE, this.dataConnectionPath(params), options, body);
  }

  /** `PUT .../dataConnections/{dataConnectionName}` — create or update a data connection. */
  async dataConnectionsCreateOrUpdate(
    params: DataConnectionParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<KustoBody> {
    return this.request<KustoBody>("PUT", DATA_CONNECTION_BASE, this.dataConnectionPath(params), options, body);
  }

  /** `POST .../databases/{databaseName}/listPrincipals` — list database principals. */
  async databasesListPrincipals(
    params: DatabaseParams,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_BASE}/listPrincipals`,
      this.databasePath(params),
      options
    );
  }

  /** `POST .../databases/{databaseName}/removePrincipals` — remove database principals. */
  async databasesRemovePrincipals(
    params: DatabaseParams,
    body: KustoBody,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalList> {
    return this.request<DatabasePrincipalList>(
      "POST",
      `${DATABASE_BASE}/removePrincipals`,
      this.databasePath(params),
      options,
      body
    );
  }

  /** `GET .../clusters/{clusterName}/skus` — SKUs available for a cluster. */
  async clustersListSkusByResource(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    return this.request<ListResourceSkusResult>("GET", `${CLUSTER_BASE}/skus`, this.clusterPath(params), options);
  }

  /** `POST .../clusters/{clusterName}/start` — start a Kusto cluster. */
  async clustersStart(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CLUSTER_BASE}/start`, this.clusterPath(params), options);
  }

  /** `POST .../clusters/{clusterName}/stop` — stop a Kusto cluster. */
  async clustersStop(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CLUSTER_BASE}/stop`, this.clusterPath(params), options);
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private clusterPath(params: ClusterParams): Record<string, PathValue> {
    return { ...this.groupPath(params), clusterName: params.clusterName };
  }

  private databasePath(params: DatabaseParams): Record<string, PathValue> {
    return { ...this.clusterPath(params), databaseName: params.databaseName };
  }

  private dataConnectionPath(params: DataConnectionParams): Record<string, PathValue> {
    return { ...this.databasePath(params), dataConnectionName: params.dataConnectionName };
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
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
