/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * managedClusters resource provider (API version 2019-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input (path parameters, query values, headers, JSON bodies and
 * error text) passes through the hostile-input defences in `./security`.
 */
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJsonText,
  assertSafePathSegment,
  redactSecrets,
  sanitizeJsonPayload,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const SUBSCRIPTION_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const GROUP_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/{resourceName}`;
const ACCESS_PROFILE_CREDENTIAL_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`;
const AGENT_POOLS_PATH = `${CLUSTER_PATH}/agentPools`;
const AGENT_POOL_PATH = `${AGENT_POOLS_PATH}/{agentPoolName}`;
const AGENT_POOL_UPGRADE_PROFILE_PATH = `${AGENT_POOL_PATH}/upgradeProfiles/default`;
const AVAILABLE_AGENT_POOL_VERSIONS_PATH = `${CLUSTER_PATH}/availableAgentPoolVersions`;
const CLUSTER_ADMIN_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterAdminCredential`;
const CLUSTER_USER_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterUserCredential`;
const RESET_AAD_PROFILE_PATH = `${CLUSTER_PATH}/resetAADProfile`;
const RESET_SERVICE_PRINCIPAL_PATH = `${CLUSTER_PATH}/resetServicePrincipalProfile`;
const CLUSTER_UPGRADE_PROFILE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: SUBSCRIPTION_CLUSTERS_PATH, operationId: "ManagedClusters_List" },
  { method: "GET", path: GROUP_CLUSTERS_PATH, operationId: "ManagedClusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER_PATH, operationId: "ManagedClusters_Delete" },
  { method: "GET", path: CLUSTER_PATH, operationId: "ManagedClusters_Get" },
  { method: "PATCH", path: CLUSTER_PATH, operationId: "ManagedClusters_UpdateTags" },
  { method: "PUT", path: CLUSTER_PATH, operationId: "ManagedClusters_CreateOrUpdate" },
  {
    method: "POST",
    path: ACCESS_PROFILE_CREDENTIAL_PATH,
    operationId: "ManagedClusters_GetAccessProfile",
  },
  { method: "GET", path: AGENT_POOLS_PATH, operationId: "AgentPools_List" },
  { method: "DELETE", path: AGENT_POOL_PATH, operationId: "AgentPools_Delete" },
  { method: "GET", path: AGENT_POOL_PATH, operationId: "AgentPools_Get" },
  { method: "PUT", path: AGENT_POOL_PATH, operationId: "AgentPools_CreateOrUpdate" },
  {
    method: "GET",
    path: AGENT_POOL_UPGRADE_PROFILE_PATH,
    operationId: "AgentPools_GetUpgradeProfile",
  },
  {
    method: "GET",
    path: AVAILABLE_AGENT_POOL_VERSIONS_PATH,
    operationId: "AgentPools_GetAvailableAgentPoolVersions",
  },
  {
    method: "POST",
    path: CLUSTER_ADMIN_CREDENTIAL_PATH,
    operationId: "ManagedClusters_ListClusterAdminCredentials",
  },
  {
    method: "POST",
    path: CLUSTER_USER_CREDENTIAL_PATH,
    operationId: "ManagedClusters_ListClusterUserCredentials",
  },
  { method: "POST", path: RESET_AAD_PROFILE_PATH, operationId: "ManagedClusters_ResetAADProfile" },
  {
    method: "POST",
    path: RESET_SERVICE_PRINCIPAL_PATH,
    operationId: "ManagedClusters_ResetServicePrincipalProfile",
  },
  {
    method: "GET",
    path: CLUSTER_UPGRADE_PROFILE_PATH,
    operationId: "ManagedClusters_GetUpgradeProfile",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource tags. */
export type ResourceTags = Record<string, string>;

/** OS type of a pool node. */
export type OSType = "Linux" | "Windows";

/** Agent pool backing type. */
export type AgentPoolType = "VirtualMachineScaleSets" | "AvailabilitySet";

/** Priority of the underlying scale set. */
export type ScaleSetPriority = "Low" | "Regular";

/** Eviction policy for low priority scale sets. */
export type ScaleSetEvictionPolicy = "Delete" | "Deallocate";

/** Identity type used by the managed cluster. */
export type ResourceIdentityType = "SystemAssigned" | "None";

/** Details of a compute operation. */
export interface OperationValueDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes the properties of a Compute Operation value. */
export interface OperationValue {
  readonly display?: OperationValueDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The List Compute Operation operation response. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** SSH public key used to authenticate against Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData?: string;
}

/** SSH configuration for Linux-based VMs running on Azure. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the container service cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Profile for Windows VMs in the container service cluster. */
export interface ManagedClusterWindowsProfile {
  readonly adminPassword?: string;
  readonly adminUsername: string;
}

/** Network configuration of a managed cluster. */
export interface ContainerServiceNetworkProfile {
  readonly dnsServiceIP?: string;
  readonly dockerBridgeCidr?: string;
  readonly loadBalancerSku?: "standard" | "basic";
  readonly networkPlugin?: "azure" | "kubenet";
  readonly networkPolicy?: "calico" | "azure";
  readonly podCidr?: string;
  readonly serviceCidr?: string;
}

/** AAD profile attributes for Azure Active Directory integration. */
export interface ManagedClusterAADProfile {
  readonly clientAppID: string;
  readonly serverAppID: string;
  readonly serverAppSecret?: string;
  readonly tenantID?: string;
}

/** A Kubernetes add-on profile for a managed cluster. */
export interface ManagedClusterAddonProfile {
  readonly config?: Record<string, string>;
  readonly enabled: boolean;
}

/** Information about a service principal identity for the cluster. */
export interface ManagedClusterServicePrincipalProfile {
  readonly clientId: string;
  readonly secret?: string;
}

/** Identity for the managed cluster. */
export interface ManagedClusterIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: ResourceIdentityType;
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
  readonly osType?: OSType;
  readonly provisioningState?: string;
  readonly scaleSetEvictionPolicy?: ScaleSetEvictionPolicy;
  readonly scaleSetPriority?: ScaleSetPriority;
  readonly type?: AgentPoolType;
  readonly vmSize?: string;
  readonly vnetSubnetID?: string;
}

/** Profile for the container service agent pool. */
export interface ManagedClusterAgentPoolProfile extends ManagedClusterAgentPoolProfileProperties {
  readonly name: string;
}

/** Properties of the managed cluster. */
export interface ManagedClusterProperties {
  readonly aadProfile?: ManagedClusterAADProfile;
  readonly addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  readonly agentPoolProfiles?: readonly ManagedClusterAgentPoolProfile[];
  readonly apiServerAuthorizedIPRanges?: readonly string[];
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

/** Managed cluster. */
export interface ManagedCluster extends Resource {
  readonly identity?: ManagedClusterIdentity;
  readonly properties?: ManagedClusterProperties;
}

/** The response from the List Managed Clusters operation. */
export interface ManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedCluster[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Profile for enabling a user to access a managed cluster. */
export interface AccessProfile {
  readonly kubeConfig?: string;
}

/** Managed cluster Access Profile. */
export interface ManagedClusterAccessProfile extends Resource {
  readonly properties?: AccessProfile;
}

/** Agent Pool. */
export interface AgentPool extends SubResource {
  readonly properties?: ManagedClusterAgentPoolProfileProperties;
}

/** The response from the List Agent Pools operation. */
export interface AgentPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly AgentPool[];
}

/** Version entry available for an agent pool. */
export interface AgentPoolAvailableVersion {
  readonly default?: boolean;
  readonly isPreview?: boolean;
  readonly kubernetesVersion?: string;
}

/** The list of available agent pool versions. */
export interface AgentPoolAvailableVersionsProperties {
  readonly agentPoolVersions?: readonly AgentPoolAvailableVersion[];
}

/** The list of available versions for an agent pool. */
export interface AgentPoolAvailableVersions {
  readonly id?: string;
  readonly name?: string;
  readonly properties: AgentPoolAvailableVersionsProperties;
  readonly type?: string;
}

/** Orchestrator upgrade entry. */
export interface OrchestratorVersionProfileUpgrades {
  readonly isPreview?: boolean;
  readonly kubernetesVersion?: string;
}

/** The list of available upgrade versions. */
export interface AgentPoolUpgradeProfileProperties {
  readonly kubernetesVersion: string;
  readonly osType: OSType;
  readonly upgrades?: readonly OrchestratorVersionProfileUpgrades[];
}

/** The list of available upgrades for an agent pool. */
export interface AgentPoolUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly properties: AgentPoolUpgradeProfileProperties;
  readonly type?: string;
}

/** The list of available upgrade versions for a pool. */
export interface ManagedClusterPoolUpgradeProfile {
  readonly kubernetesVersion: string;
  readonly name?: string;
  readonly osType: OSType;
  readonly upgrades?: readonly OrchestratorVersionProfileUpgrades[];
}

/** Control plane and agent pool upgrade profiles. */
export interface ManagedClusterUpgradeProfileProperties {
  readonly agentPoolProfiles: readonly ManagedClusterPoolUpgradeProfile[];
  readonly controlPlaneProfile: ManagedClusterPoolUpgradeProfile;
}

/** The list of available upgrades for compute pools. */
export interface ManagedClusterUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly properties: ManagedClusterUpgradeProfileProperties;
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

/** An error response from the Container service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Container service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2019-06-01`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Async bearer-token source (OAuth refresh). Concurrent requests share a
   * single in-flight refresh so a token race can never happen.
   */
  accessTokenProvider?: () => Promise<string>;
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

/** Options accepted by `ManagedClusters_List`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group scoped list. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the per-cluster operations. */
export interface ClusterParams extends ResourceGroupParams {
  resourceName: string;
}

/** Options accepted by the access-profile credential operation. */
export interface AccessProfileParams extends ClusterParams {
  roleName: string;
}

/** Options accepted by the per-agent-pool operations. */
export interface AgentPoolParams extends ClusterParams {
  agentPoolName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);
const MAX_RETRY_AFTER_SECONDS = 2;

function encodeSegment(value: string, label: string): string {
  return assertSafePathSegment(value, label);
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
  assertSafeJsonText(text);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Container Service managedClusters provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.managedClustersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly accessTokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const raw = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = raw.endsWith("/") ? raw.slice(0, -1) : raw;
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.accessTokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects protocol smuggling (`javascript:`, `file:`), origin overrides
   * (`@host`, absolute URLs, `//host`) and unsafe query keys/values (SSRF,
   * CRLF and prototype-pollution guards).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\u0000]/.test(path)) {
      throw new Error("Invalid characters in request path");
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Absolute or protocol-relative paths are not allowed");
    }
    if (path.includes("@")) {
      throw new Error("Origin override is not allowed in request path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const base = this.baseUrl;
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (!/^[A-Za-z0-9_.-]{1,64}$/.test(key) || key === "__proto__" || key === "constructor") {
        throw new Error("Invalid query parameter name");
      }
      const text = String(value);
      if (/[\r\n\u0000]/.test(text)) {
        throw new Error("Invalid characters in query parameter value");
      }
      if (text.length > 512) {
        throw new Error("Query parameter value too long");
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** `GET /providers/Microsoft.ContainerService/operations` — list compute operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`. */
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

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`. */
  async managedClustersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.request<ManagedClusterListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managedClusters/{resourceName}` — get a managed cluster. */
  async managedClustersGet(params: ClusterParams, options: RequestOptions = {}): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "GET",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedClusters/{resourceName}` — create or update a managed cluster. */
  async managedClustersCreateOrUpdate(
    params: ClusterParams,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PUT",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../managedClusters/{resourceName}` — update managed cluster tags. */
  async managedClustersUpdateTags(
    params: ClusterParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PATCH",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedClusters/{resourceName}` — delete a managed cluster. */
  async managedClustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../accessProfiles/{roleName}/listCredential` — get an access profile. */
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

  /** `POST .../listClusterAdminCredential` — get cluster admin credentials. */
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

  /** `POST .../listClusterUserCredential` — get cluster user credentials. */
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

  /** `POST .../resetAADProfile` — reset the AAD profile of a managed cluster. */
  async managedClustersResetAADProfile(
    params: ClusterParams,
    body: ManagedClusterAADProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.clusterPath(params)}/resetAADProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../resetServicePrincipalProfile` — reset the service principal profile. */
  async managedClustersResetServicePrincipalProfile(
    params: ClusterParams,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.clusterPath(params)}/resetServicePrincipalProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../upgradeProfiles/default` — get the managed cluster upgrade profile. */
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

  /** `GET .../availableAgentPoolVersions` — supported agent pool versions. */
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

  /** `GET .../agentPools` — list agent pools of a managed cluster. */
  async agentPoolsList(params: ClusterParams, options: RequestOptions = {}): Promise<AgentPoolListResult> {
    return this.request<AgentPoolListResult>(
      "GET",
      `${this.clusterPath(params)}/agentPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../agentPools/{agentPoolName}` — get an agent pool. */
  async agentPoolsGet(params: AgentPoolParams, options: RequestOptions = {}): Promise<AgentPool> {
    return this.request<AgentPool>(
      "GET",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../agentPools/{agentPoolName}` — create or update an agent pool. */
  async agentPoolsCreateOrUpdate(
    params: AgentPoolParams,
    body: AgentPool,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.request<AgentPool>(
      "PUT",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../agentPools/{agentPoolName}` — delete an agent pool. */
  async agentPoolsDelete(params: AgentPoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.agentPoolPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../agentPools/{agentPoolName}/upgradeProfiles/default` — agent pool upgrade profile. */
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

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerService/managedClusters"
    );
  }

  private clusterPath(params: ClusterParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.resourceName, "resourceName")}`;
  }

  private agentPoolPath(params: AgentPoolParams): string {
    return `${this.clusterPath(params)}/agentPools/${encodeSegment(params.agentPoolName, "agentPoolName")}`;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into a single
   * in-flight promise so parallel requests can never race the OAuth endpoint.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessTokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.accessTokenProvider().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  private buildHeaders(token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      const name = assertSafeHeaderName(key);
      if (name.toLowerCase() === "authorization") {
        continue;
      }
      headers.set(name, assertSafeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", `Bearer ${assertSafeHeaderValue(token)}`);
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : sanitizeJsonPayload(body);
    const serialized = payload === undefined ? undefined : JSON.stringify(payload);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = this.buildHeaders(token);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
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
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter, MAX_RETRY_AFTER_SECONDS) * 1000;
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
