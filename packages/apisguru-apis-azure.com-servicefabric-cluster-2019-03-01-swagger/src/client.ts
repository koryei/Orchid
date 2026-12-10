/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Resource Provider
 * API (`apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger`).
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
    path: "/providers/Microsoft.ServiceFabric/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
    operationId: "Clusters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
    operationId: "ClusterVersions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
    operationId: "ClusterVersions_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
    operationId: "ClusterVersions_ListByEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
    operationId: "ClusterVersions_GetByEnvironment",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    operationId: "Clusters_ListByResourceGroup",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Available cluster add-on features. */
export type AddOnFeatures = "RepairManager" | "DnsService" | "BackupRestoreService" | "ResourceMonitorService";

/** Cluster operating system, the default will be Windows. */
export type ClusterEnvironment = "Windows" | "Linux";

/** The current state of the cluster. */
export type ClusterState =
  | "WaitingForNodes"
  | "Deploying"
  | "BaselineUpgrade"
  | "UpdatingUserConfiguration"
  | "UpdatingUserCertificate"
  | "UpdatingInfrastructure"
  | "EnforcingClusterVersion"
  | "UpgradeServiceUnreachable"
  | "AutoScale"
  | "Ready";

/** The durability level of the node type. */
export type DurabilityLevel = "Bronze" | "Silver" | "Gold";

/** The reliability level sets the replica set size of system services. */
export type ReliabilityLevel = "None" | "Bronze" | "Silver" | "Gold" | "Platinum";

/** The local certificate store location. */
export type StoreName =
  | "AddressBook"
  | "AuthRoot"
  | "CertificateAuthority"
  | "Disallowed"
  | "My"
  | "Root"
  | "TrustedPeople"
  | "TrustedPublisher";

/** The upgrade mode of the cluster when a new Service Fabric runtime version is available. */
export type UpgradeMode = "Automatic" | "Manual";

/** Operation supported by the Service Fabric resource provider. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Available operation list result. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Describes the result of the request to list Service Fabric resource provider operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** The settings to enable AAD authentication on the cluster. */
export interface AzureActiveDirectory {
  readonly clientApplication?: string;
  readonly clusterApplication?: string;
  readonly tenantId?: string;
}

/** Describes the certificate details. */
export interface CertificateDescription {
  readonly thumbprint: string;
  readonly thumbprintSecondary?: string;
  readonly x509StoreName?: StoreName;
}

/** Describes the client certificate details using common name. */
export interface ClientCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
  readonly isAdmin: boolean;
}

/** Describes the client certificate details using thumbprint. */
export interface ClientCertificateThumbprint {
  readonly certificateThumbprint: string;
  readonly isAdmin: boolean;
}

/** Describes the server certificate details using common name. */
export interface ServerCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
}

/** Describes a list of server certificates referenced by common name. */
export interface ServerCertificateCommonNames {
  readonly commonNames?: readonly ServerCertificateCommonName[];
  readonly x509StoreName?: StoreName;
}

/** Port range details. */
export interface EndpointRangeDescription {
  readonly endPort: number;
  readonly startPort: number;
}

/** Describes a parameter in fabric settings of the cluster. */
export interface SettingsParameterDescription {
  readonly name: string;
  readonly value: string;
}

/** Describes a section in the fabric settings of the cluster. */
export interface SettingsSectionDescription {
  readonly name: string;
  readonly parameters: readonly SettingsParameterDescription[];
}

/** Describes a node type in the cluster. */
export interface NodeTypeDescription {
  readonly applicationPorts?: EndpointRangeDescription;
  readonly capacities?: Record<string, string>;
  readonly clientConnectionEndpointPort: number;
  readonly durabilityLevel?: DurabilityLevel;
  readonly ephemeralPorts?: EndpointRangeDescription;
  readonly httpGatewayEndpointPort: number;
  readonly isPrimary: boolean;
  readonly name: string;
  readonly placementProperties?: Record<string, string>;
  readonly reverseProxyEndpointPort?: number;
  readonly vmInstanceCount: number;
}

/** The storage account information for storing Service Fabric diagnostic logs. */
export interface DiagnosticsStorageAccountConfig {
  readonly blobEndpoint: string;
  readonly protectedAccountKeyName: string;
  readonly queueEndpoint: string;
  readonly storageAccountName: string;
  readonly tableEndpoint: string;
}

/** The detail of the Service Fabric runtime version result. */
export interface ClusterVersionDetails {
  readonly codeVersion?: string;
  readonly environment?: ClusterEnvironment;
  readonly supportExpiryUtc?: string;
}

/** Represents a health policy used to evaluate the health of a service type. */
export interface ServiceTypeHealthPolicy {
  readonly maxPercentUnhealthyServices?: number;
}

/** Defines a ServiceTypeHealthPolicy per service type name. */
export type ServiceTypeHealthPolicyMap = Record<string, ServiceTypeHealthPolicy>;

/** Represents the delta health policy used to evaluate the health of services belonging to a service type. */
export interface ServiceTypeDeltaHealthPolicy {
  readonly maxPercentDeltaUnhealthyServices?: number;
}

/** Defines a map that contains specific delta health policies for different service types. */
export type ServiceTypeDeltaHealthPolicyMap = Record<string, ServiceTypeDeltaHealthPolicy>;

/** Defines a health policy used to evaluate the health of an application or one of its children entities. */
export interface ApplicationHealthPolicy {
  readonly defaultServiceTypeHealthPolicy?: ServiceTypeHealthPolicy;
  readonly serviceTypeHealthPolicies?: ServiceTypeHealthPolicyMap;
}

/** Defines a map that contains specific application health policies for different applications. */
export type ApplicationHealthPolicyMap = Record<string, ApplicationHealthPolicy>;

/** Defines a delta health policy used to evaluate the health of an application when upgrading the cluster. */
export interface ApplicationDeltaHealthPolicy {
  readonly defaultServiceTypeDeltaHealthPolicy?: ServiceTypeDeltaHealthPolicy;
  readonly serviceTypeDeltaHealthPolicies?: ServiceTypeDeltaHealthPolicyMap;
}

/** Defines a map that contains specific application delta health policies for different applications. */
export type ApplicationDeltaHealthPolicyMap = Record<string, ApplicationDeltaHealthPolicy>;

/** Defines a health policy used to evaluate the health of the cluster or of a cluster node. */
export interface ClusterHealthPolicy {
  readonly applicationHealthPolicies?: ApplicationHealthPolicyMap;
  readonly maxPercentUnhealthyApplications?: number;
  readonly maxPercentUnhealthyNodes?: number;
}

/** Describes the delta health policies for the cluster upgrade. */
export interface ClusterUpgradeDeltaHealthPolicy {
  readonly applicationDeltaHealthPolicies?: ApplicationDeltaHealthPolicyMap;
  readonly maxPercentDeltaUnhealthyApplications: number;
  readonly maxPercentDeltaUnhealthyNodes: number;
  readonly maxPercentUpgradeDomainDeltaUnhealthyNodes: number;
}

/** Describes the policy used when upgrading the cluster. */
export interface ClusterUpgradePolicy {
  readonly deltaHealthPolicy?: ClusterUpgradeDeltaHealthPolicy;
  readonly forceRestart?: boolean;
  readonly healthCheckRetryTimeout: string;
  readonly healthCheckStableDuration: string;
  readonly healthCheckWaitDuration: string;
  readonly healthPolicy: ClusterHealthPolicy;
  readonly upgradeDomainTimeout: string;
  readonly upgradeReplicaSetCheckTimeout: string;
  readonly upgradeTimeout: string;
}

/** Describes the cluster resource properties. */
export interface ClusterProperties {
  readonly addOnFeatures?: readonly AddOnFeatures[];
  readonly availableClusterVersions?: readonly ClusterVersionDetails[];
  readonly azureActiveDirectory?: AzureActiveDirectory;
  readonly certificate?: CertificateDescription;
  readonly certificateCommonNames?: ServerCertificateCommonNames;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly clusterEndpoint?: string;
  readonly clusterId?: string;
  readonly clusterState?: ClusterState;
  readonly diagnosticsStorageAccountConfig?: DiagnosticsStorageAccountConfig;
  readonly eventStoreServiceEnabled?: boolean;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly managementEndpoint: string;
  readonly nodeTypes: readonly NodeTypeDescription[];
  readonly provisioningState?: "Updating" | "Succeeded" | "Failed" | "Canceled";
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly reverseProxyCertificateCommonNames?: ServerCertificateCommonNames;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
  readonly vmImage?: string;
}

/** The resource model definition. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The cluster resource. */
export interface Cluster extends Resource {
  readonly properties?: ClusterProperties;
}

/** Cluster list results. */
export interface ClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cluster[];
}

/** Describes the cluster resource properties that can be updated during PATCH. */
export interface ClusterPropertiesUpdateParameters {
  readonly addOnFeatures?: readonly AddOnFeatures[];
  readonly certificate?: CertificateDescription;
  readonly certificateCommonNames?: ServerCertificateCommonNames;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly eventStoreServiceEnabled?: boolean;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly nodeTypes?: readonly NodeTypeDescription[];
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
}

/** Cluster update request. */
export interface ClusterUpdateParameters {
  readonly properties?: ClusterPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** The result of the Service Fabric runtime versions. */
export interface ClusterCodeVersionsResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ClusterVersionDetails;
  readonly type?: string;
}

/** The list results of the Service Fabric runtime versions. */
export interface ClusterCodeVersionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ClusterCodeVersionsResult[];
}

/** The structure of the error. */
export interface ErrorModelError {
  readonly code?: string;
  readonly message?: string;
}

/** The structure of the error. */
export interface ErrorModel {
  readonly error?: ErrorModelError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one cluster resource. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly clusterName: string;
}

/** Parameters identifying one cluster code version. */
export interface ClusterVersionParams {
  readonly location: string;
  readonly clusterVersion: string;
}

/** Parameters identifying one cluster code version within an environment. */
export interface ClusterVersionEnvironmentParams extends ClusterVersionParams {
  readonly environment: ClusterEnvironment;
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
const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric";
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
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
 * Typed client for the Azure Service Fabric Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const clusters = await client.listClusters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET /providers/Microsoft.ServiceFabric/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ServiceFabric/operations", {}, undefined, options);
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters` — list clusters. */
  async listClusters(options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", `${PROVIDER_PATH}/clusters`, {}, undefined, options);
  }

  /** `GET .../locations/{location}/clusterVersions` — list cluster code versions by location. */
  async listClusterVersions(location: string, options: RequestOptions = {}): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${PROVIDER_PATH}/locations/{location}/clusterVersions`,
      { location },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/clusterVersions/{clusterVersion}` — get one cluster code version. */
  async getClusterVersion(
    params: ClusterVersionParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${PROVIDER_PATH}/locations/{location}/clusterVersions/{clusterVersion}`,
      { location: params.location, clusterVersion: params.clusterVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/environments/{environment}/clusterVersions` — list versions by environment. */
  async listClusterVersionsByEnvironment(
    params: { location: string; environment: ClusterEnvironment },
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${PROVIDER_PATH}/locations/{location}/environments/{environment}/clusterVersions`,
      { location: params.location, environment: params.environment },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`. */
  async getClusterVersionByEnvironment(
    params: ClusterVersionEnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${PROVIDER_PATH}/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`,
      { location: params.location, environment: params.environment, clusterVersion: params.clusterVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/.../clusters` — clusters in one resource group. */
  async listClustersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../clusters/{clusterName}` — get one cluster resource. */
  async getCluster(params: ClusterParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../clusters/{clusterName}` — create or update a cluster (long running). */
  async createOrUpdateCluster(
    params: ClusterParams,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_PATH, { ...params }, body, options);
  }

  /** `PATCH .../clusters/{clusterName}` — update cluster configuration (long running). */
  async updateCluster(
    params: ClusterParams,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../clusters/{clusterName}` — delete one cluster resource. */
  async deleteCluster(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CLUSTER_PATH, { ...params }, undefined, options);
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
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
