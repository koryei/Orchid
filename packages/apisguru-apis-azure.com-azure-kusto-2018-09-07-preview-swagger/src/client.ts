/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API
 * (`apisguru-apis-azure.com-azure-kusto-2018-09-07-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertHeaderName,
  assertSafeUrlPath,
  encodePathSegment,
  redactError,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.Kusto";
const SUBSCRIPTION = `/subscriptions/{subscriptionId}${PROVIDER}`;
const CLUSTERS = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER}/clusters`;
const CLUSTER = `${CLUSTERS}/{clusterName}`;
const DATABASES = `${CLUSTER}/databases`;
const DATABASE = `${DATABASES}/{databaseName}`;
const EVENT_HUBS = `${DATABASE}/eventhubconnections`;
const EVENT_HUB = `${EVENT_HUBS}/{eventHubConnectionName}`;

const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["GET", `${SUBSCRIPTION}/clusters`, "Clusters_List"],
  ["POST", `${SUBSCRIPTION}/locations/{location}/checkNameAvailability`, "Clusters_CheckNameAvailability"],
  ["GET", `${SUBSCRIPTION}/skus`, "Clusters_ListSkus"],
  ["GET", CLUSTERS, "Clusters_ListByResourceGroup"],
  ["DELETE", CLUSTER, "Clusters_Delete"],
  ["GET", CLUSTER, "Clusters_Get"],
  ["PATCH", CLUSTER, "Clusters_Update"],
  ["PUT", CLUSTER, "Clusters_CreateOrUpdate"],
  ["POST", `${CLUSTER}/checkNameAvailability`, "Databases_CheckNameAvailability"],
  ["GET", DATABASES, "Databases_ListByCluster"],
  ["DELETE", DATABASE, "Databases_Delete"],
  ["GET", DATABASE, "Databases_Get"],
  ["PATCH", DATABASE, "Databases_Update"],
  ["PUT", DATABASE, "Databases_CreateOrUpdate"],
  ["POST", `${DATABASE}/addPrincipals`, "Databases_AddPrincipals"],
  ["POST", `${DATABASE}/eventhubConnectionValidation`, "EventHubConnections_eventhubConnectionValidation"],
  ["GET", EVENT_HUBS, "EventHubConnections_ListByDatabase"],
  ["DELETE", EVENT_HUB, "EventHubConnections_Delete"],
  ["GET", EVENT_HUB, "EventHubConnections_Get"],
  ["PATCH", EVENT_HUB, "EventHubConnections_Update"],
  ["PUT", EVENT_HUB, "EventHubConnections_CreateOrUpdate"],
  ["POST", `${DATABASE}/listPrincipals`, "Databases_ListPrincipals"],
  ["POST", `${DATABASE}/removePrincipals`, "Databases_RemovePrincipals"],
  ["GET", `${CLUSTER}/skus`, "Clusters_ListSkusByResource"],
  ["POST", `${CLUSTER}/start`, "Clusters_Start"],
  ["POST", `${CLUSTER}/stop`, "Clusters_Stop"],
];

/** 100% of the operations defined in the KustoManagementClient OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource SKU. */
export interface AzureSku {
  name?: string;
  tier?: string;
  capacity?: number;
}

/** Capacity limits of an Azure resource SKU. */
export interface AzureCapacity {
  minimum?: number;
  maximum?: number;
  default?: number;
  scaleType?: string;
}

/** A SKU available for an existing resource. */
export interface AzureResourceSku {
  resourceType?: string;
  sku?: AzureSku;
  capacity?: AzureCapacity;
}

/** A GUID representing an external tenant. */
export interface TrustedExternalTenant {
  value?: string;
}

/** Properties of a Kusto cluster. */
export interface ClusterProperties {
  state?: string;
  provisioningState?: string;
  uri?: string;
  dataIngestionUri?: string;
  trustedExternalTenants?: TrustedExternalTenant[];
}

/** Class representing a Kusto cluster. */
export interface Cluster {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  sku?: AzureSku;
  properties?: ClusterProperties;
}

/** Class representing an update to a Kusto cluster. */
export interface ClusterUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  sku?: AzureSku;
  properties?: ClusterProperties;
}

/** The list Kusto clusters operation response. */
export interface ClusterListResult {
  value?: Cluster[];
}

/** Cluster name availability request. */
export interface ClusterCheckNameRequest {
  name: string;
  type: string;
}

/** Database name availability request. */
export interface DatabaseCheckNameRequest {
  name: string;
  type: string;
}

/** Result of a name availability check. */
export interface CheckNameResult {
  nameAvailable?: boolean;
  name?: string;
  message?: string;
}

/** Statistics of a Kusto database. */
export interface DatabaseStatistics {
  size?: number;
}

/** Properties of a Kusto database. */
export interface DatabaseProperties {
  softDeletePeriodInDays?: number;
  hotCachePeriodInDays?: number;
  provisioningState?: string;
  statistics?: DatabaseStatistics;
}

/** Class representing a Kusto database. */
export interface Database {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: DatabaseProperties;
}

/** Class representing an update to a Kusto database. */
export interface DatabaseUpdate {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  properties?: DatabaseProperties;
}

/** The list Kusto databases operation response. */
export interface DatabaseListResult {
  value?: Database[];
}

/** A database principal. */
export interface DatabasePrincipal {
  name?: string;
  role?: string;
  type?: string;
  fqn?: string;
  email?: string;
  appId?: string;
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
  eventHubResourceId?: string;
  consumerGroup?: string;
  tableName?: string;
  mappingRuleName?: string;
  dataFormat?: string;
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

/** List of available SKUs for a new Kusto cluster. */
export interface ListSkusResult {
  value?: AzureSku[];
}

/** List of available SKUs for an existing Kusto cluster. */
export interface ListResourceSkusResult {
  value?: AzureResourceSku[];
}

/** Display information of a REST operation. */
export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** A REST API operation. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Body of a Kusto error response. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** An error response from Kusto. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link KustoManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-07-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async token source; concurrent requests share one refresh. */
  tokenProvider?: () => Promise<string>;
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
const DEFAULT_API_VERSION = "2018-09-07-preview";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path parameters keyed by their OpenAPI template name. */
type PathParams = Readonly<Record<string, string>>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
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
 * Typed client for the Azure Kusto management API.
 *
 * @example
 * const client = new KustoManagementClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listClusters("00000000-0000-0000-0000-000000000000");
 */
export class KustoManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly tokenProvider?: () => Promise<string>;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken?: Promise<string>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeUrlPath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token. Concurrent callers share one pending refresh,
   * so N parallel requests trigger a single token request.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.pendingToken === undefined) {
      this.pendingToken = this.tokenProvider().finally(() => {
        this.pendingToken = undefined;
      });
    }
    return this.pendingToken;
  }

  /** `GET /providers/Microsoft.Kusto/operations` - available Kusto provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send("GET", `${PROVIDER}/operations`, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters`. */
  async listClusters(subscriptionId: string, options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.send("GET", `${SUBSCRIPTION}/clusters`, { subscriptionId }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`. */
  async checkClusterNameAvailability(
    subscriptionId: string,
    location: string,
    body: ClusterCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.send("POST", `${SUBSCRIPTION}/locations/{location}/checkNameAvailability`, { subscriptionId, location }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus`. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<ListSkusResult> {
    return this.send("GET", `${SUBSCRIPTION}/skus`, { subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`. */
  async listClustersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.send("GET", CLUSTERS, { subscriptionId, resourceGroupName }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async deleteCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", CLUSTER, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async getCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send("GET", CLUSTER, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async updateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdate,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send("PATCH", CLUSTER, { subscriptionId, resourceGroupName, clusterName }, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`. */
  async createOrUpdateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.send("PUT", CLUSTER, { subscriptionId, resourceGroupName, clusterName }, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability`. */
  async checkDatabaseNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: DatabaseCheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.send("POST", `${CLUSTER}/checkNameAvailability`, { subscriptionId, resourceGroupName, clusterName }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases`. */
  async listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.send("GET", DATABASES, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", DATABASE, { subscriptionId, resourceGroupName, clusterName, databaseName }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send("GET", DATABASE, { subscriptionId, resourceGroupName, clusterName, databaseName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async updateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabaseUpdate,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send("PATCH", DATABASE, { subscriptionId, resourceGroupName, clusterName, databaseName }, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`. */
  async createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.send("PUT", DATABASE, { subscriptionId, resourceGroupName, clusterName, databaseName }, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals`. */
  async addPrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.send("POST", `${DATABASE}/addPrincipals`, { subscriptionId, resourceGroupName, clusterName, databaseName }, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation`. */
  async validateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: EventHubConnectionValidation,
    options: RequestOptions = {}
  ): Promise<EventHubConnectionValidationListResult> {
    return this.send("POST", `${DATABASE}/eventhubConnectionValidation`, { subscriptionId, resourceGroupName, clusterName, databaseName }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections`. */
  async listEventHubConnections(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<EventHubConnectionListResult> {
    return this.send("GET", EVENT_HUBS, { subscriptionId, resourceGroupName, clusterName, databaseName }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async deleteEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", EVENT_HUB, { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async getEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    return this.send("GET", EVENT_HUB, { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async updateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    body: EventHubConnectionUpdate,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    return this.send("PATCH", EVENT_HUB, { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}`. */
  async createOrUpdateEventHubConnection(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    eventHubConnectionName: string,
    body: EventHubConnection,
    options: RequestOptions = {}
  ): Promise<EventHubConnection> {
    return this.send("PUT", EVENT_HUB, { subscriptionId, resourceGroupName, clusterName, databaseName, eventHubConnectionName }, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals`. */
  async listPrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.send("POST", `${DATABASE}/listPrincipals`, { subscriptionId, resourceGroupName, clusterName, databaseName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals`. */
  async removePrincipals(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    databaseName: string,
    body: DatabasePrincipalListRequest,
    options: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.send("POST", `${DATABASE}/removePrincipals`, { subscriptionId, resourceGroupName, clusterName, databaseName }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus`. */
  async listSkusByResource(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    return this.send("GET", `${CLUSTER}/skus`, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start`. */
  async startCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", `${CLUSTER}/start`, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop`. */
  async stopCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", `${CLUSTER}/stop`, { subscriptionId, resourceGroupName, clusterName }, options);
  }

  private async send<T>(
    method: string,
    template: string,
    params: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const clean = body === undefined ? undefined : sanitizeJson(body);
    const payload = clean === undefined ? undefined : JSON.stringify(clean);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      const bearer = await this.resolveToken();
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, [bearer, this.token]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw redactError(error, [bearer, this.token]);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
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

/** Convenience factory mirroring `new KustoManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoManagementClient {
  return new KustoManagementClient(options);
}
