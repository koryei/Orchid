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

const OPS_PATH = "/providers/Microsoft.ContainerService/operations";
const SUB_PATH = "/subscriptions/{subscriptionId}";
const GROUP_PATH = `${SUB_PATH}/resourceGroups/{resourceGroupName}`;
const CLUSTERS_SEGMENT = "/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_PATH}${CLUSTERS_SEGMENT}/{resourceName}`;
const POOL_PATH = `${CLUSTER_PATH}/agentPools/{agentPoolName}`;

type EndpointRow = readonly [method: string, path: string, operationId: string];

const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", OPS_PATH, "Operations_List"],
  ["GET", `${SUB_PATH}${CLUSTERS_SEGMENT}`, "ManagedClusters_List"],
  ["GET", `${GROUP_PATH}${CLUSTERS_SEGMENT}`, "ManagedClusters_ListByResourceGroup"],
  ["DELETE", CLUSTER_PATH, "ManagedClusters_Delete"],
  ["GET", CLUSTER_PATH, "ManagedClusters_Get"],
  ["PATCH", CLUSTER_PATH, "ManagedClusters_UpdateTags"],
  ["PUT", CLUSTER_PATH, "ManagedClusters_CreateOrUpdate"],
  ["POST", `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`, "ManagedClusters_GetAccessProfile"],
  ["GET", `${CLUSTER_PATH}/agentPools`, "AgentPools_List"],
  ["DELETE", POOL_PATH, "AgentPools_Delete"],
  ["GET", POOL_PATH, "AgentPools_Get"],
  ["PUT", POOL_PATH, "AgentPools_CreateOrUpdate"],
  ["GET", `${POOL_PATH}/upgradeProfiles/default`, "AgentPools_GetUpgradeProfile"],
  ["GET", `${CLUSTER_PATH}/availableAgentPoolVersions`, "AgentPools_GetAvailableAgentPoolVersions"],
  ["POST", `${CLUSTER_PATH}/listClusterAdminCredential`, "ManagedClusters_ListClusterAdminCredentials"],
  ["POST", `${CLUSTER_PATH}/listClusterUserCredential`, "ManagedClusters_ListClusterUserCredentials"],
  ["POST", `${CLUSTER_PATH}/resetAADProfile`, "ManagedClusters_ResetAADProfile"],
  ["POST", `${CLUSTER_PATH}/resetServicePrincipalProfile`, "ManagedClusters_ResetServicePrincipalProfile"],
  ["POST", `${CLUSTER_PATH}/rotateClusterCertificates`, "ManagedClusters_RotateClusterCertificates"],
  ["GET", `${CLUSTER_PATH}/upgradeProfiles/default`, "ManagedClusters_GetUpgradeProfile"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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

/** Fields shared by every operation. */
export interface BaseParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams extends BaseParams {
  subscriptionId: string;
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
export type OperationsListParams = BaseParams;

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-08-01";
const RETRYABLE = [429, 502, 503, 504];

/** Fill `{placeholder}` segments of an OpenAPI path template with encoded values. */
function fill(template: string, values: object): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = (values as Record<string, string | undefined>)[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function header(value: string): string {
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
 * Typed client for the Azure Container Service Managed Clusters provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.managedClustersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly ver: string;
  private readonly tok: string | undefined;
  private readonly hdr: Readonly<Record<string, string>>;
  private readonly tmo: number;
  private readonly ret: number;
  private readonly dly: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.ver = options.apiVersion ?? API_VERSION;
    this.tok = options.accessToken;
    this.hdr = options.headers ?? {};
    this.tmo = options.timeoutMs ?? 15_000;
    this.ret = options.maxRetries ?? 2;
    this.dly = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ContainerService/operations` — list provider operations. */
  operationsList(params: OperationsListParams = {}, options?: RequestOptions): Promise<OperationListResult> {
    return this.request("GET", OPS_PATH, params, options);
  }

  /** List managed clusters in the subscription. */
  managedClustersList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ManagedClusterListResult> {
    return this.request("GET", `${SUB_PATH}${CLUSTERS_SEGMENT}`, params, options);
  }

  /** List managed clusters in the resource group. */
  managedClustersListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ManagedClusterListResult> {
    return this.request("GET", `${GROUP_PATH}${CLUSTERS_SEGMENT}`, params, options);
  }

  /** Get one managed cluster. */
  managedClustersGet(params: ClusterParams, options?: RequestOptions): Promise<ManagedCluster> {
    return this.request("GET", CLUSTER_PATH, params, options);
  }

  /** Create or update a managed cluster. */
  managedClustersCreateOrUpdate(
    params: CreateClusterParams,
    options?: RequestOptions
  ): Promise<ManagedCluster> {
    return this.request("PUT", CLUSTER_PATH, params, options, params.body);
  }

  /** Update the tags of a managed cluster. */
  managedClustersUpdateTags(params: UpdateTagsParams, options?: RequestOptions): Promise<ManagedCluster> {
    return this.request("PATCH", CLUSTER_PATH, params, options, params.body);
  }

  /** Delete a managed cluster. */
  managedClustersDelete(params: ClusterParams, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", CLUSTER_PATH, params, options);
  }

  /** Read the credentials of an access profile role. */
  managedClustersGetAccessProfile(
    params: AccessProfileParams,
    options?: RequestOptions
  ): Promise<ManagedClusterAccessProfile> {
    return this.request(
      "POST",
      `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`,
      params,
      options
    );
  }

  /** List the agent pools of a managed cluster. */
  agentPoolsList(params: ClusterParams, options?: RequestOptions): Promise<AgentPoolListResult> {
    return this.request("GET", `${CLUSTER_PATH}/agentPools`, params, options);
  }

  /** Get one agent pool. */
  agentPoolsGet(params: AgentPoolParams, options?: RequestOptions): Promise<AgentPool> {
    return this.request("GET", POOL_PATH, params, options);
  }

  /** Create or update an agent pool. */
  agentPoolsCreateOrUpdate(params: CreateAgentPoolParams, options?: RequestOptions): Promise<AgentPool> {
    return this.request("PUT", POOL_PATH, params, options, params.body);
  }

  /** Delete an agent pool. */
  agentPoolsDelete(params: AgentPoolParams, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", POOL_PATH, params, options);
  }

  /** Get the upgrade profile of an agent pool. */
  agentPoolsGetUpgradeProfile(
    params: AgentPoolParams,
    options?: RequestOptions
  ): Promise<AgentPoolUpgradeProfile> {
    return this.request("GET", `${POOL_PATH}/upgradeProfiles/default`, params, options);
  }

  /** List the versions available to an agent pool. */
  agentPoolsGetAvailableAgentPoolVersions(
    params: ClusterParams,
    options?: RequestOptions
  ): Promise<AgentPoolAvailableVersions> {
    return this.request("GET", `${CLUSTER_PATH}/availableAgentPoolVersions`, params, options);
  }

  /** List the cluster admin credentials. */
  managedClustersListClusterAdminCredentials(
    params: ClusterParams,
    options?: RequestOptions
  ): Promise<CredentialResults> {
    return this.request("POST", `${CLUSTER_PATH}/listClusterAdminCredential`, params, options);
  }

  /** List the cluster user credentials. */
  managedClustersListClusterUserCredentials(
    params: ClusterParams,
    options?: RequestOptions
  ): Promise<CredentialResults> {
    return this.request("POST", `${CLUSTER_PATH}/listClusterUserCredential`, params, options);
  }

  /** Reset the AAD profile of a managed cluster. */
  managedClustersResetAADProfile(
    params: ResetAADProfileParams,
    options?: RequestOptions
  ): Promise<void> {
    return this.request("POST", `${CLUSTER_PATH}/resetAADProfile`, params, options, params.body);
  }

  /** Reset the service principal profile of a managed cluster. */
  managedClustersResetServicePrincipalProfile(
    params: ResetServicePrincipalParams,
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "POST",
      `${CLUSTER_PATH}/resetServicePrincipalProfile`,
      params,
      options,
      params.body
    );
  }

  /** Rotate the certificates of a managed cluster. */
  managedClustersRotateClusterCertificates(
    params: ClusterParams,
    options?: RequestOptions
  ): Promise<void> {
    return this.request("POST", `${CLUSTER_PATH}/rotateClusterCertificates`, params, options);
  }

  /** Get the upgrade profile of a managed cluster. */
  managedClustersGetUpgradeProfile(
    params: ClusterParams,
    options?: RequestOptions
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.request("GET", `${CLUSTER_PATH}/upgradeProfiles/default`, params, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: BaseParams,
    options?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = fill(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.ver });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.tmo);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hdr)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (this.tok !== undefined) {
          headers.set("Authorization", `Bearer ${header(this.tok)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.f(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const error = new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        if (!RETRYABLE.includes(response.status) || attempt >= this.ret) {
          throw error;
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.dly * (attempt + 1));
      } catch (caught) {
        if (caught instanceof ApiError) {
          throw caught;
        }
        if (attempt >= this.ret) {
          throw caught;
        }
        await sleep(this.dly * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
