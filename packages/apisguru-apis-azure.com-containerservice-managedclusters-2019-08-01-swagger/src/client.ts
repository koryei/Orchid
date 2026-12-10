/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * Managed Clusters Resource Provider
 * (`apisguru-apis-azure.com-containerservice-managedclusters-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerService/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
    operationId: "ManagedClusters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
    operationId: "ManagedClusters_ListByResourceGroup",
  },
  { method: "DELETE", path: CLUSTER_PATH, operationId: "ManagedClusters_Delete" },
  { method: "GET", path: CLUSTER_PATH, operationId: "ManagedClusters_Get" },
  { method: "PATCH", path: CLUSTER_PATH, operationId: "ManagedClusters_UpdateTags" },
  { method: "PUT", path: CLUSTER_PATH, operationId: "ManagedClusters_CreateOrUpdate" },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`,
    operationId: "ManagedClusters_GetAccessProfile",
  },
  { method: "GET", path: `${CLUSTER_PATH}/agentPools`, operationId: "AgentPools_List" },
  { method: "DELETE", path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`, operationId: "AgentPools_Delete" },
  { method: "GET", path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`, operationId: "AgentPools_Get" },
  { method: "PUT", path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`, operationId: "AgentPools_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/agentPools/{agentPoolName}/upgradeProfiles/default`,
    operationId: "AgentPools_GetUpgradeProfile",
  },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/availableAgentPoolVersions`,
    operationId: "AgentPools_GetAvailableAgentPoolVersions",
  },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/listClusterAdminCredential`,
    operationId: "ManagedClusters_ListClusterAdminCredentials",
  },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/listClusterUserCredential`,
    operationId: "ManagedClusters_ListClusterUserCredentials",
  },
  { method: "POST", path: `${CLUSTER_PATH}/resetAADProfile`, operationId: "ManagedClusters_ResetAADProfile" },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/resetServicePrincipalProfile`,
    operationId: "ManagedClusters_ResetServicePrincipalProfile",
  },
  {
    method: "POST",
    path: `${CLUSTER_PATH}/rotateClusterCertificates`,
    operationId: "ManagedClusters_RotateClusterCertificates",
  },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/upgradeProfiles/default`,
    operationId: "ManagedClusters_GetUpgradeProfile",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Networking plugin used for building the Kubernetes network. */
export type NetworkPlugin = "azure" | "kubenet";

/** Networking policy used for building the Kubernetes network. */
export type NetworkPolicy = "calico" | "azure";

/** Load balancer SKU for the managed cluster. */
export type LoadBalancerSku = "standard" | "basic";

/** OS type to be used to specify os type. */
export type OsType = "Linux" | "Windows";

/** Represents types of an agent pool. */
export type AgentPoolType = "VirtualMachineScaleSets" | "AvailabilitySet";

/** Priority of a virtual machine scale set. */
export type ScaleSetPriority = "Low" | "Regular";

/** Eviction policy of a low priority virtual machine scale set. */
export type ScaleSetEvictionPolicy = "Delete" | "Deallocate";

/** Identity type used by the managed cluster. */
export type ResourceIdentityType = "SystemAssigned" | "None";

/** Key-value tags attached to a resource. */
export type Tags = Record<string, string>;

/** SSH public key used to authenticate with Linux-based VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData?: string;
}

/** SSH configuration for Linux-based VMs running on Azure. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys?: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the container service cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername?: string;
  readonly ssh?: ContainerServiceSshConfiguration;
}

/** Reference to another Azure resource. */
export interface ResourceReference {
  readonly id?: string;
}

/** Desired managed outbound IPs for the cluster load balancer. */
export interface ManagedOutboundIPs {
  readonly count?: number;
}

/** Desired outbound IP prefix resources for the cluster load balancer. */
export interface OutboundIPPrefixes {
  readonly publicIPPrefixes?: readonly ResourceReference[];
}

/** Desired outbound IP resources for the cluster load balancer. */
export interface OutboundIPs {
  readonly publicIPs?: readonly ResourceReference[];
}

/** Profile of the managed cluster load balancer. */
export interface ManagedClusterLoadBalancerProfile {
  readonly effectiveOutboundIPs?: readonly ResourceReference[];
  readonly managedOutboundIPs?: ManagedOutboundIPs;
  readonly outboundIPPrefixes?: OutboundIPPrefixes;
  readonly outboundIPs?: OutboundIPs;
}

/** Profile of network configuration. */
export interface ContainerServiceNetworkProfile {
  readonly dnsServiceIP?: string;
  readonly dockerBridgeCidr?: string;
  readonly loadBalancerProfile?: ManagedClusterLoadBalancerProfile;
  readonly loadBalancerSku?: LoadBalancerSku;
  readonly networkPlugin?: NetworkPlugin;
  readonly networkPolicy?: NetworkPolicy;
  readonly podCidr?: string;
  readonly serviceCidr?: string;
}

/** A Kubernetes add-on profile for a managed cluster. */
export interface ManagedClusterAddonProfile {
  readonly config?: Record<string, string>;
  readonly enabled?: boolean;
}

/** AADProfile specifies attributes for Azure Active Directory integration. */
export interface ManagedClusterAADProfile {
  readonly clientAppID?: string;
  readonly serverAppID?: string;
  readonly serverAppSecret?: string;
  readonly tenantID?: string;
}

/** Access profile for managed cluster API server. */
export interface ManagedClusterAPIServerAccessProfile {
  readonly authorizedIPRanges?: readonly string[];
  readonly enablePrivateCluster?: boolean;
}

/** Properties for the container service agent pool profile. */
export interface ManagedClusterAgentPoolProfileProperties {
  readonly availabilityZones?: readonly string[];
  readonly count?: number;
  readonly enableAutoScaling?: boolean;
  readonly enableNodePublicIP?: boolean;
  readonly maxCount?: number;
  readonly maxPods?: number;
  readonly minCount?: number;
  readonly nodeTaints?: readonly string[];
  readonly orchestratorVersion?: string;
  readonly osDiskSizeGB?: number;
  readonly osType?: OsType;
  readonly provisioningState?: string;
  readonly scaleSetEvictionPolicy?: ScaleSetEvictionPolicy;
  readonly scaleSetPriority?: ScaleSetPriority;
  readonly type?: AgentPoolType;
  readonly vmSize?: string;
  readonly vnetSubnetID?: string;
}

/** Profile for the container service agent pool. */
export interface ManagedClusterAgentPoolProfile extends ManagedClusterAgentPoolProfileProperties {
  readonly name?: string;
}

/** Information about a service principal identity for the cluster. */
export interface ManagedClusterServicePrincipalProfile {
  readonly clientId?: string;
  readonly secret?: string;
}

/** Profile for Windows VMs in the container service cluster. */
export interface ManagedClusterWindowsProfile {
  readonly adminPassword?: string;
  readonly adminUsername?: string;
}

/** Identity for the managed cluster. */
export interface ManagedClusterIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: ResourceIdentityType;
}

/** Properties of the managed cluster. */
export interface ManagedClusterProperties {
  readonly aadProfile?: ManagedClusterAADProfile;
  readonly addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  readonly agentPoolProfiles?: readonly ManagedClusterAgentPoolProfile[];
  readonly apiServerAccessProfile?: ManagedClusterAPIServerAccessProfile;
  readonly dnsPrefix?: string;
  readonly enablePodSecurityPolicy?: boolean;
  readonly enableRBAC?: boolean;
  readonly fqdn?: string;
  readonly kubernetesVersion?: string;
  readonly linuxProfile?: ContainerServiceLinuxProfile;
  readonly maxAgentPools?: number;
  readonly networkProfile?: ContainerServiceNetworkProfile;
  readonly nodeResourceGroup?: string;
  readonly provisioningState?: string;
  readonly servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
  readonly windowsProfile?: ManagedClusterWindowsProfile;
}

/** Managed cluster resource. */
export interface ManagedCluster {
  readonly id?: string;
  readonly identity?: ManagedClusterIdentity;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ManagedClusterProperties;
  readonly tags?: Tags;
  readonly type?: string;
}

/** The response from the List Managed Clusters operation. */
export interface ManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedCluster[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Display information of one Container Service operation. */
export interface OperationValueDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes the properties of a Container Service operation value. */
export interface OperationValue {
  readonly display?: OperationValueDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The List Container Service Operation operation response. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** Profile for enabling a user to access a managed cluster. */
export interface AccessProfile {
  readonly kubeConfig?: string;
}

/** Managed cluster Access Profile. */
export interface ManagedClusterAccessProfile {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AccessProfile;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Agent Pool resource. */
export interface AgentPool {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagedClusterAgentPoolProfileProperties;
  readonly type?: string;
}

/** The response from the List Agent Pools operation. */
export interface AgentPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly AgentPool[];
}

/** The list of available upgrade versions for an agent pool. */
export interface AgentPoolUpgradeProfileProperties {
  readonly kubernetesVersion?: string;
  readonly osType?: OsType;
  readonly upgrades?: readonly { isPreview?: boolean; kubernetesVersion?: string }[];
}

/** The list of available upgrades for an agent pool. */
export interface AgentPoolUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AgentPoolUpgradeProfileProperties;
  readonly type?: string;
}

/** One version available for an agent pool. */
export interface AgentPoolVersion {
  readonly default?: boolean;
  readonly isPreview?: boolean;
  readonly kubernetesVersion?: string;
}

/** The list of available agent pool versions. */
export interface AgentPoolAvailableVersionsProperties {
  readonly agentPoolVersions?: readonly AgentPoolVersion[];
}

/** The list of available versions for an agent pool. */
export interface AgentPoolAvailableVersions {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AgentPoolAvailableVersionsProperties;
  readonly type?: string;
}

/** One upgrade available for a pool. */
export interface ManagedClusterPoolUpgrade {
  readonly isPreview?: boolean;
  readonly kubernetesVersion?: string;
}

/** The list of available upgrade versions for a pool. */
export interface ManagedClusterPoolUpgradeProfile {
  readonly kubernetesVersion?: string;
  readonly name?: string;
  readonly osType?: OsType;
  readonly upgrades?: readonly ManagedClusterPoolUpgrade[];
}

/** Control plane and agent pool upgrade profiles. */
export interface ManagedClusterUpgradeProfileProperties {
  readonly agentPoolProfiles?: readonly ManagedClusterPoolUpgradeProfile[];
  readonly controlPlaneProfile?: ManagedClusterPoolUpgradeProfile;
}

/** The list of available upgrades for compute pools. */
export interface ManagedClusterUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagedClusterUpgradeProfileProperties;
  readonly type?: string;
}

/** The credential result response. */
export interface CredentialResult {
  readonly name?: string;
  readonly value?: string;
}

/** The list of credential result response. */
export interface CredentialResults {
  readonly kubeconfigs?: readonly CredentialResult[];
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

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by managed-cluster-scoped operations. */
export interface ClusterParams extends ResourceGroupParams {
  resourceName: string;
}

/** Options accepted by agent-pool-scoped operations. */
export interface AgentPoolParams extends ClusterParams {
  agentPoolName: string;
}

/** Options accepted by the access-profile credential operation. */
export interface AccessProfileParams extends ClusterParams {
  roleName: string;
}

/** Options accepted by tag-patch operations. */
export interface UpdateTagsParams extends ClusterParams {
  body: TagsObject;
}

/** Options accepted by create-or-update cluster operations. */
export interface CreateClusterParams extends ClusterParams {
  body: ManagedCluster;
}

/** Options accepted by create-or-update agent pool operations. */
export interface CreateAgentPoolParams extends AgentPoolParams {
  body: AgentPool;
}

/** Options accepted by the AAD profile reset operation. */
export interface ResetAADProfileParams extends ClusterParams {
  body: ManagedClusterAADProfile;
}

/** Options accepted by the service principal reset operation. */
export interface ResetServicePrincipalParams extends ClusterParams {
  body: ManagedClusterServicePrincipalProfile;
}

/** Options accepted by operations that only need an api-version. */
export interface OperationsListParams {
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
const DEFAULT_API_VERSION = "2019-08-01";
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
 * Typed client for the Azure Container Service Managed Clusters provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.managedClustersList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.ContainerService/operations` — list provider operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerService/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`
   * — list managed clusters in the subscription.
   */
  async managedClustersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.request<ManagedClusterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerService/managedClusters`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`
   * — list managed clusters in the resource group.
   */
  async managedClustersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.request<ManagedClusterListResult>(
      "GET",
      `${this.groupPath(params)}/managedClusters`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Managed cluster path with `GET` — get one managed cluster. */
  async managedClustersGet(params: ClusterParams, options: RequestOptions = {}): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "GET",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Managed cluster path with `PUT` — create or update a managed cluster. */
  async managedClustersCreateOrUpdate(
    params: CreateClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PUT",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** Managed cluster path with `PATCH` — update the tags of a managed cluster. */
  async managedClustersUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PATCH",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** Managed cluster path with `DELETE` — delete a managed cluster. */
  async managedClustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` on the `accessProfiles/{roleName}/listCredential` sub-path of a managed cluster. */
  async managedClustersGetAccessProfile(
    params: AccessProfileParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    return this.request<ManagedClusterAccessProfile>(
      "POST",
      `${this.clusterPath(params)}/accessProfiles/${encodeSegment(params.roleName, "roleName")}/listCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on the `agentPools` sub-path of a managed cluster — list agent pools. */
  async agentPoolsList(params: ClusterParams, options: RequestOptions = {}): Promise<AgentPoolListResult> {
    return this.request<AgentPoolListResult>(
      "GET",
      `${this.clusterPath(params)}/agentPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Agent pool path with `GET` — get one agent pool. */
  async agentPoolsGet(params: AgentPoolParams, options: RequestOptions = {}): Promise<AgentPool> {
    return this.request<AgentPool>(
      "GET",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Agent pool path with `PUT` — create or update an agent pool. */
  async agentPoolsCreateOrUpdate(
    params: CreateAgentPoolParams,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.request<AgentPool>(
      "PUT",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** Agent pool path with `DELETE` — delete an agent pool. */
  async agentPoolsDelete(params: AgentPoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on the `upgradeProfiles/default` sub-path of an agent pool. */
  async agentPoolsGetUpgradeProfile(
    params: AgentPoolParams,
    options: RequestOptions = {}
  ): Promise<AgentPoolUpgradeProfile> {
    return this.request<AgentPoolUpgradeProfile>(
      "GET",
      `${this.agentPoolPath(params)}/upgradeProfiles/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on the `availableAgentPoolVersions` sub-path of a managed cluster. */
  async agentPoolsGetAvailableAgentPoolVersions(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<AgentPoolAvailableVersions> {
    return this.request<AgentPoolAvailableVersions>(
      "GET",
      `${this.clusterPath(params)}/availableAgentPoolVersions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` on the `listClusterAdminCredential` sub-path of a managed cluster. */
  async managedClustersListClusterAdminCredentials(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.clusterPath(params)}/listClusterAdminCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` on the `listClusterUserCredential` sub-path of a managed cluster. */
  async managedClustersListClusterUserCredentials(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.clusterPath(params)}/listClusterUserCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` on the `resetAADProfile` sub-path of a managed cluster. */
  async managedClustersResetAADProfile(
    params: ResetAADProfileParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.clusterPath(params)}/resetAADProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` on the `resetServicePrincipalProfile` sub-path of a managed cluster. */
  async managedClustersResetServicePrincipalProfile(
    params: ResetServicePrincipalParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.clusterPath(params)}/resetServicePrincipalProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` on the `rotateClusterCertificates` sub-path of a managed cluster. */
  async managedClustersRotateClusterCertificates(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.clusterPath(params)}/rotateClusterCertificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on the `upgradeProfiles/default` sub-path of a managed cluster. */
  async managedClustersGetUpgradeProfile(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.request<ManagedClusterUpgradeProfile>(
      "GET",
      `${this.clusterPath(params)}/upgradeProfiles/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerService"
    );
  }

  private clusterPath(params: ClusterParams): string {
    return `${this.groupPath(params)}/managedClusters/${encodeSegment(params.resourceName, "resourceName")}`;
  }

  private agentPoolPath(params: AgentPoolParams): string {
    return `${this.clusterPath(params)}/agentPools/${encodeSegment(params.agentPoolName, "agentPoolName")}`;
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
