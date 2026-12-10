/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Resource Provider
 * (`apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger`).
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
    operationId: "Clusters_Create",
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

/** Cluster operating system, the default is Windows. */
export type ClusterEnvironment = "Windows" | "Linux";

/** Durability level of a node type. */
export type DurabilityLevel = "Bronze" | "Silver" | "Gold";

/** Reliability level of the cluster. */
export type ReliabilityLevel = "None" | "Bronze" | "Silver" | "Gold" | "Platinum";

/** Upgrade mode of the cluster. */
export type UpgradeMode = "Automatic" | "Manual";

/** Local certificate store location. */
export type StoreName =
  | "AddressBook"
  | "AuthRoot"
  | "CertificateAuthority"
  | "Disallowed"
  | "My"
  | "Root"
  | "TrustedPeople"
  | "TrustedPublisher";

/** Available cluster add-on features. */
export type AddOnFeatures =
  | "RepairManager"
  | "DnsService"
  | "BackupRestoreService"
  | "ResourceMonitorService";

/** Current state of the cluster. */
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

/** Provisioning state of the cluster resource. */
export type ProvisioningState = "Updating" | "Succeeded" | "Failed" | "Canceled";

/** Port range details. */
export interface EndpointRangeDescription {
  readonly endPort: number;
  readonly startPort: number;
}

/** Describes a parameter in the fabric settings of the cluster. */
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

/** Certificate details. */
export interface CertificateDescription {
  readonly thumbprint: string;
  readonly thumbprintSecondary?: string;
  readonly x509StoreName?: StoreName;
}

/** Server certificate details referenced by common name. */
export interface ServerCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
}

/** List of server certificates referenced by common name. */
export interface ServerCertificateCommonNames {
  readonly commonNames?: readonly ServerCertificateCommonName[];
  readonly x509StoreName?: StoreName;
}

/** Client certificate details referenced by common name. */
export interface ClientCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
  readonly isAdmin: boolean;
}

/** Client certificate details referenced by thumbprint. */
export interface ClientCertificateThumbprint {
  readonly certificateThumbprint: string;
  readonly isAdmin: boolean;
}

/** Azure Active Directory settings of the cluster. */
export interface AzureActiveDirectory {
  readonly clientApplication?: string;
  readonly clusterApplication?: string;
  readonly tenantId?: string;
}

/** Storage account information for Service Fabric diagnostics. */
export interface DiagnosticsStorageAccountConfig {
  readonly blobEndpoint: string;
  readonly protectedAccountKeyName: string;
  readonly queueEndpoint: string;
  readonly storageAccountName: string;
  readonly tableEndpoint: string;
}

/** Detail of a Service Fabric runtime version. */
export interface ClusterVersionDetails {
  readonly codeVersion?: string;
  readonly environment?: ClusterEnvironment;
  readonly supportExpiryUtc?: string;
}

/** Service type health policy. */
export interface ServiceTypeHealthPolicy {
  readonly maxPercentUnhealthyServices?: number;
}

/** Map of service type health policies. */
export type ServiceTypeHealthPolicyMap = Record<string, ServiceTypeHealthPolicy>;

/** Application health policy. */
export interface ApplicationHealthPolicy {
  readonly defaultServiceTypeHealthPolicy?: ServiceTypeHealthPolicy;
  readonly serviceTypeHealthPolicies?: ServiceTypeHealthPolicyMap;
}

/** Map of application health policies. */
export type ApplicationHealthPolicyMap = Record<string, ApplicationHealthPolicy>;

/** Delta health policy for a service type. */
export interface ServiceTypeDeltaHealthPolicy {
  readonly maxPercentDeltaUnhealthyServices?: number;
}

/** Map of service type delta health policies. */
export type ServiceTypeDeltaHealthPolicyMap = Record<string, ServiceTypeDeltaHealthPolicy>;

/** Application delta health policy. */
export interface ApplicationDeltaHealthPolicy {
  readonly defaultServiceTypeDeltaHealthPolicy?: ServiceTypeDeltaHealthPolicy;
  readonly serviceTypeDeltaHealthPolicies?: ServiceTypeDeltaHealthPolicyMap;
}

/** Map of application delta health policies. */
export type ApplicationDeltaHealthPolicyMap = Record<string, ApplicationDeltaHealthPolicy>;

/** Health policy used to evaluate the cluster or a cluster node. */
export interface ClusterHealthPolicy {
  readonly applicationHealthPolicies?: ApplicationHealthPolicyMap;
  readonly maxPercentUnhealthyApplications?: number;
  readonly maxPercentUnhealthyNodes?: number;
}

/** Delta health policies for the cluster upgrade. */
export interface ClusterUpgradeDeltaHealthPolicy {
  readonly applicationDeltaHealthPolicies?: ApplicationDeltaHealthPolicyMap;
  readonly maxPercentDeltaUnhealthyApplications: number;
  readonly maxPercentDeltaUnhealthyNodes: number;
  readonly maxPercentUpgradeDomainDeltaUnhealthyNodes: number;
}

/** Policy used when upgrading the cluster. */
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

/** Cluster resource properties. */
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
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly managementEndpoint: string;
  readonly nodeTypes: readonly NodeTypeDescription[];
  readonly provisioningState?: ProvisioningState;
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly reverseProxyCertificateCommonNames?: ServerCertificateCommonNames;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
  readonly vmImage?: string;
}

/** The resource model definition. */
export interface Resource {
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

/** Properties of the cluster that can be updated during PATCH. */
export interface ClusterPropertiesUpdateParameters {
  readonly addOnFeatures?: readonly AddOnFeatures[];
  readonly certificate?: CertificateDescription;
  readonly certificateCommonNames?: ServerCertificateCommonNames;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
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

/** The result of a runtime version query. */
export interface ClusterCodeVersionsResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ClusterVersionDetails;
  readonly type?: string;
}

/** The list results of the ServiceFabric runtime versions. */
export interface ClusterCodeVersionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ClusterCodeVersionsResult[];
}

/** Display metadata of one Service Fabric RP operation. */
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

/** Describes the result of the request to list Service Fabric operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** The structure of an error detail. */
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped cluster listing. */
export interface ClustersListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group cluster listing. */
export interface ClustersListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the cluster-version queries. */
export interface ClusterVersionsListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by the cluster-version-by-environment queries. */
export interface ClusterVersionsListByEnvironmentParams {
  subscriptionId: string;
  location: string;
  environment: ClusterEnvironment;
  apiVersion?: string;
}

/** Options accepted by the single cluster-version query. */
export interface ClusterVersionGetParams extends ClusterVersionsListParams {
  clusterVersion: string;
}

/** Options accepted by the single cluster-version-by-environment query. */
export interface ClusterVersionGetByEnvironmentParams extends ClusterVersionsListByEnvironmentParams {
  clusterVersion: string;
}

/** Options accepted by the cluster CRUD operations. */
export interface ClusterResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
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
 * Typed client for the Azure Service Fabric Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.clustersList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.ServiceFabric/operations` — list RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ServiceFabric/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters`. */
  async clustersList(
    params: ClustersListParams,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ServiceFabric/clusters`;
    return this.request<ClusterListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`. */
  async clustersListByResourceGroup(
    params: ClustersListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.ServiceFabric/clusters`;
    return this.request<ClusterListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/clusterVersions` — versions available in a location. */
  async clusterVersionsList(
    params: ClusterVersionsListParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      this.versionsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/clusterVersions/{clusterVersion}`. */
  async clusterVersionsGet(
    params: ClusterVersionGetParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = `${this.versionsPath(params)}/${encodeSegment(params.clusterVersion, "clusterVersion")}`;
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/environments/{environment}/clusterVersions`. */
  async clusterVersionsListByEnvironment(
    params: ClusterVersionsListByEnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      this.environmentVersionsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environment}/clusterVersions/{clusterVersion}`. */
  async clusterVersionsGetByEnvironment(
    params: ClusterVersionGetByEnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = `${this.environmentVersionsPath(params)}/${encodeSegment(params.clusterVersion, "clusterVersion")}`;
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../clusters/{clusterName}` — get one cluster resource. */
  async clustersGet(params: ClusterResourceParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>(
      "GET",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../clusters/{clusterName}` — create or update a cluster resource. */
  async clustersCreate(
    params: ClusterResourceParams,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>(
      "PUT",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../clusters/{clusterName}` — update cluster configuration. */
  async clustersUpdate(
    params: ClusterResourceParams,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>(
      "PATCH",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../clusters/{clusterName}` — delete a cluster resource. */
  async clustersDelete(
    params: ClusterResourceParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private versionsPath(params: ClusterVersionsListParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ServiceFabric/locations/${encodeSegment(params.location, "location")}/clusterVersions`;
  }

  private environmentVersionsPath(params: ClusterVersionsListByEnvironmentParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ServiceFabric/locations/${encodeSegment(params.location, "location")}/environments/${encodeSegment(params.environment, "environment")}/clusterVersions`;
  }

  private clusterPath(params: ClusterResourceParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.ServiceFabric/clusters/${encodeSegment(params.clusterName, "clusterName")}`;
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
