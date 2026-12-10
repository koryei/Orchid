/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters API
 * (`apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER = `${CLUSTERS}/{resourceName}`;
const POOL = `${CLUSTER}/agentPools/{agentPoolName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerService/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
    operationId: "ManagedClusters_List",
  },
  { method: "GET", path: CLUSTERS, operationId: "ManagedClusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER, operationId: "ManagedClusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "ManagedClusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "ManagedClusters_UpdateTags" },
  { method: "PUT", path: CLUSTER, operationId: "ManagedClusters_CreateOrUpdate" },
  { method: "POST", path: `${CLUSTER}/accessProfiles/{roleName}/listCredential`, operationId: "ManagedClusters_GetAccessProfile" },
  { method: "GET", path: `${CLUSTER}/agentPools`, operationId: "AgentPools_List" },
  { method: "DELETE", path: POOL, operationId: "AgentPools_Delete" },
  { method: "GET", path: POOL, operationId: "AgentPools_Get" },
  { method: "PUT", path: POOL, operationId: "AgentPools_CreateOrUpdate" },
  { method: "GET", path: `${POOL}/upgradeProfiles/default`, operationId: "AgentPools_GetUpgradeProfile" },
  { method: "GET", path: `${CLUSTER}/availableAgentPoolVersions`, operationId: "AgentPools_GetAvailableAgentPoolVersions" },
  { method: "POST", path: `${CLUSTER}/listClusterAdminCredential`, operationId: "ManagedClusters_ListClusterAdminCredentials" },
  {
    method: "POST",
    path: `${CLUSTER}/listClusterMonitoringUserCredential`,
    operationId: "ManagedClusters_ListClusterMonitoringUserCredentials",
  },
  { method: "POST", path: `${CLUSTER}/listClusterUserCredential`, operationId: "ManagedClusters_ListClusterUserCredentials" },
  { method: "POST", path: `${CLUSTER}/resetAADProfile`, operationId: "ManagedClusters_ResetAADProfile" },
  { method: "POST", path: `${CLUSTER}/resetServicePrincipalProfile`, operationId: "ManagedClusters_ResetServicePrincipalProfile" },
  { method: "POST", path: `${CLUSTER}/rotateClusterCertificates`, operationId: "ManagedClusters_RotateClusterCertificates" },
  { method: "GET", path: `${CLUSTER}/upgradeProfiles/default`, operationId: "ManagedClusters_GetUpgradeProfile" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object bag used by the ARM resource models. */
export type JsonObject = Record<string, unknown>;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Profile for enabling a user to access a managed cluster. */
export interface AccessProfile {
  kubeConfig?: string;
}

/** Managed cluster access profile. */
export interface ManagedClusterAccessProfile extends ArmResource {
  properties?: AccessProfile;
}

/** Properties of a cluster agent pool. */
export interface AgentPoolProperties extends JsonObject {
  availabilityZones?: string[];
  count?: number;
  enableAutoScaling?: boolean;
  enableNodePublicIP?: boolean;
  maxCount?: number;
  maxPods?: number;
  minCount?: number;
  nodeLabels?: Record<string, string>;
  nodeTaints?: string[];
  orchestratorVersion?: string;
  osDiskSizeGB?: number;
  osType?: string;
  provisioningState?: string;
  scaleSetEvictionPolicy?: string;
  scaleSetPriority?: string;
  tags?: Record<string, string>;
  type?: string;
  vmSize?: string;
  vnetSubnetID?: string;
}

/** Agent pool resource. */
export interface AgentPool extends SubResource {
  properties?: AgentPoolProperties;
}

/** Response of the list agent pools operation. */
export interface AgentPoolListResult {
  value?: AgentPool[];
  nextLink?: string;
}

/** A Kubernetes version available for an agent pool. */
export interface AgentPoolVersion {
  default?: boolean;
  isPreview?: boolean;
  kubernetesVersion?: string;
}

/** Properties listing the available agent pool versions. */
export interface AgentPoolAvailableVersionsProperties {
  agentPoolVersions?: AgentPoolVersion[];
}

/** The list of available versions for an agent pool. */
export interface AgentPoolAvailableVersions {
  id?: string;
  name?: string;
  type?: string;
  properties?: AgentPoolAvailableVersionsProperties;
}

/** One available upgrade for a pool. */
export interface PoolUpgrade {
  isPreview?: boolean;
  kubernetesVersion?: string;
}

/** Properties of an agent pool upgrade profile. */
export interface AgentPoolUpgradeProfileProperties {
  kubernetesVersion: string;
  osType: string;
  upgrades?: PoolUpgrade[];
}

/** The list of available upgrades for an agent pool. */
export interface AgentPoolUpgradeProfile {
  id?: string;
  name?: string;
  type?: string;
  properties: AgentPoolUpgradeProfileProperties;
}

/** AAD profile for a managed cluster. */
export interface ManagedClusterAADProfile {
  clientAppID: string;
  serverAppID: string;
  serverAppSecret?: string;
  tenantID?: string;
}

/** Access profile for the managed cluster API server. */
export interface ManagedClusterAPIServerAccessProfile {
  authorizedIPRanges?: string[];
  enablePrivateCluster?: boolean;
}

/** Add-on profile of a managed cluster. */
export interface ManagedClusterAddonProfile {
  config?: Record<string, string>;
  enabled: boolean;
  identity?: UserAssignedIdentity;
}

/** Agent pool profile of a managed cluster. */
export interface ManagedClusterAgentPoolProfile extends AgentPoolProperties {
  name: string;
}

/** Identity for the managed cluster. */
export interface ManagedClusterIdentity {
  principalId?: string;
  tenantId?: string;
  type?: string;
}

/** Service principal identity used by the cluster. */
export interface ManagedClusterServicePrincipalProfile {
  clientId: string;
  secret?: string;
}

/** Windows VM profile of the cluster. */
export interface ManagedClusterWindowsProfile {
  adminPassword?: string;
  adminUsername: string;
}

/** A reference to an Azure resource. */
export interface ResourceReference {
  id?: string;
}

/** Load balancer profile of a managed cluster. */
export interface ManagedClusterLoadBalancerProfile {
  allocatedOutboundPorts?: number;
  effectiveOutboundIPs?: ResourceReference[];
  idleTimeoutInMinutes?: number;
  managedOutboundIPs?: { count?: number };
  outboundIPPrefixes?: { publicIPPrefixes?: ResourceReference[] };
  outboundIPs?: { publicIPs?: ResourceReference[] };
}

/** Network profile of a container service cluster. */
export interface ContainerServiceNetworkProfile {
  dnsServiceIP?: string;
  dockerBridgeCidr?: string;
  loadBalancerProfile?: ManagedClusterLoadBalancerProfile;
  loadBalancerSku?: string;
  networkPlugin?: string;
  networkPolicy?: string;
  outboundType?: string;
  podCidr?: string;
  serviceCidr?: string;
}

/** SSH public key of an administrator. */
export interface ContainerServiceSshPublicKey {
  keyData: string;
}

/** SSH configuration for Linux VMs. */
export interface ContainerServiceSshConfiguration {
  publicKeys: ContainerServiceSshPublicKey[];
}

/** Linux VM profile of the cluster. */
export interface ContainerServiceLinuxProfile {
  adminUsername: string;
  ssh: ContainerServiceSshConfiguration;
}

/** User assigned identity information. */
export interface UserAssignedIdentity {
  clientId?: string;
  objectId?: string;
  resourceId?: string;
}

/** Properties of a managed cluster. */
export interface ManagedClusterProperties extends JsonObject {
  aadProfile?: ManagedClusterAADProfile;
  addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  agentPoolProfiles?: ManagedClusterAgentPoolProfile[];
  apiServerAccessProfile?: ManagedClusterAPIServerAccessProfile;
  diskEncryptionSetID?: string;
  dnsPrefix?: string;
  enablePodSecurityPolicy?: boolean;
  enableRBAC?: boolean;
  fqdn?: string;
  identityProfile?: Record<string, UserAssignedIdentity>;
  kubernetesVersion?: string;
  linuxProfile?: ContainerServiceLinuxProfile;
  maxAgentPools?: number;
  networkProfile?: ContainerServiceNetworkProfile;
  nodeResourceGroup?: string;
  privateFQDN?: string;
  provisioningState?: string;
  servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
  windowsProfile?: ManagedClusterWindowsProfile;
}

/** Managed cluster resource. */
export interface ManagedCluster extends ArmResource {
  identity?: ManagedClusterIdentity;
  properties?: ManagedClusterProperties;
}

/** Response of the list managed clusters operation. */
export interface ManagedClusterListResult {
  value?: ManagedCluster[];
  nextLink?: string;
}

/** Tags object used by patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** One upgrade entry of a pool upgrade profile. */
export interface ManagedClusterPoolUpgradeProfile {
  kubernetesVersion: string;
  name?: string;
  osType: string;
  upgrades?: PoolUpgrade[];
}

/** Control plane and agent pool upgrade profiles. */
export interface ManagedClusterUpgradeProfileProperties {
  agentPoolProfiles: ManagedClusterPoolUpgradeProfile[];
  controlPlaneProfile: ManagedClusterPoolUpgradeProfile;
}

/** The list of available upgrades for compute pools. */
export interface ManagedClusterUpgradeProfile {
  id?: string;
  name?: string;
  type?: string;
  properties: ManagedClusterUpgradeProfileProperties;
}

/** A credential result of a managed cluster. */
export interface CredentialResult {
  name?: string;
  value?: string;
}

/** The list of credential results. */
export interface CredentialResults {
  kubeconfigs?: CredentialResult[];
}

/** Display information of a container service operation. */
export interface OperationValueDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** One container service operation. */
export interface OperationValue {
  display?: OperationValueDisplay;
  name?: string;
  origin?: string;
}

/** Response of the list operations call. */
export interface OperationListResult {
  value?: OperationValue[];
}

/** The error body returned by ARM. */
export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

/** The error envelope returned by ARM. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Identifies a managed cluster. */
export interface ClusterRef {
  resourceGroupName: string;
  resourceName: string;
  subscriptionId?: string;
}

/** Identifies an agent pool inside a managed cluster. */
export interface AgentPoolRef extends ClusterRef {
  agentPoolName: string;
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
  if (raw.includes("..") || raw.includes("\\") || raw.includes("/")) {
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
 * Typed client for the Azure Container Service managed clusters API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const clusters = await client.managedClustersList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private clusterPath(ref: ClusterRef): string {
    const sub = encodeSegment(this.subscriptionOf(ref.subscriptionId));
    const rg = encodeSegment(ref.resourceGroupName);
    const name = encodeSegment(ref.resourceName);
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.ContainerService/managedClusters/${name}`;
  }

  private poolPath(ref: AgentPoolRef): string {
    return `${this.clusterPath(ref)}/agentPools/${encodeSegment(ref.agentPoolName)}`;
  }

  /** `GET /providers/Microsoft.ContainerService/operations` — list compute operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ContainerService/operations", undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`. */
  async managedClustersList(subscriptionId?: string, options: RequestOptions = {}): Promise<ManagedClusterListResult> {
    const sub = encodeSegment(this.subscriptionOf(subscriptionId));
    return this.request<ManagedClusterListResult>(
      "GET",
      `/subscriptions/${sub}/providers/Microsoft.ContainerService/managedClusters`,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`. */
  async managedClustersListByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    const sub = encodeSegment(this.subscriptionOf(subscriptionId));
    const rg = encodeSegment(resourceGroupName);
    return this.request<ManagedClusterListResult>(
      "GET",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.ContainerService/managedClusters`,
      undefined,
      options
    );
  }

  /** `DELETE .../managedClusters/{resourceName}` — delete a managed cluster. */
  async managedClustersDelete(ref: ClusterRef, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.clusterPath(ref), undefined, options);
  }

  /** `GET .../managedClusters/{resourceName}` — get a managed cluster. */
  async managedClustersGet(ref: ClusterRef, options: RequestOptions = {}): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("GET", this.clusterPath(ref), undefined, options);
  }

  /** `PATCH .../managedClusters/{resourceName}` — update managed cluster tags. */
  async managedClustersUpdateTags(
    ref: ClusterRef,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("PATCH", this.clusterPath(ref), body, options);
  }

  /** `PUT .../managedClusters/{resourceName}` — create or update a managed cluster. */
  async managedClustersCreateOrUpdate(
    ref: ClusterRef,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("PUT", this.clusterPath(ref), body, options);
  }

  /** `POST .../managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`. */
  async managedClustersGetAccessProfile(
    ref: ClusterRef,
    roleName: string,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    return this.request<ManagedClusterAccessProfile>(
      "POST",
      `${this.clusterPath(ref)}/accessProfiles/${encodeSegment(roleName)}/listCredential`,
      undefined,
      options
    );
  }

  /** `GET .../managedClusters/{resourceName}/agentPools` — list agent pools. */
  async agentPoolsList(ref: ClusterRef, options: RequestOptions = {}): Promise<AgentPoolListResult> {
    return this.request<AgentPoolListResult>("GET", `${this.clusterPath(ref)}/agentPools`, undefined, options);
  }

  /** `DELETE .../managedClusters/{resourceName}/agentPools/{agentPoolName}`. */
  async agentPoolsDelete(ref: AgentPoolRef, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.poolPath(ref), undefined, options);
  }

  /** `GET .../managedClusters/{resourceName}/agentPools/{agentPoolName}`. */
  async agentPoolsGet(ref: AgentPoolRef, options: RequestOptions = {}): Promise<AgentPool> {
    return this.request<AgentPool>("GET", this.poolPath(ref), undefined, options);
  }

  /** `PUT .../managedClusters/{resourceName}/agentPools/{agentPoolName}`. */
  async agentPoolsCreateOrUpdate(
    ref: AgentPoolRef,
    body: AgentPool,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.request<AgentPool>("PUT", this.poolPath(ref), body, options);
  }

  /** `GET .../agentPools/{agentPoolName}/upgradeProfiles/default`. */
  async agentPoolsGetUpgradeProfile(
    ref: AgentPoolRef,
    options: RequestOptions = {}
  ): Promise<AgentPoolUpgradeProfile> {
    return this.request<AgentPoolUpgradeProfile>(
      "GET",
      `${this.poolPath(ref)}/upgradeProfiles/default`,
      undefined,
      options
    );
  }

  /** `GET .../managedClusters/{resourceName}/availableAgentPoolVersions`. */
  async agentPoolsGetAvailableAgentPoolVersions(
    ref: ClusterRef,
    options: RequestOptions = {}
  ): Promise<AgentPoolAvailableVersions> {
    return this.request<AgentPoolAvailableVersions>(
      "GET",
      `${this.clusterPath(ref)}/availableAgentPoolVersions`,
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterAdminCredential`. */
  async managedClustersListClusterAdminCredentials(
    ref: ClusterRef,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.clusterPath(ref)}/listClusterAdminCredential`,
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterMonitoringUserCredential`. */
  async managedClustersListClusterMonitoringUserCredentials(
    ref: ClusterRef,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.clusterPath(ref)}/listClusterMonitoringUserCredential`,
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterUserCredential`. */
  async managedClustersListClusterUserCredentials(
    ref: ClusterRef,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.clusterPath(ref)}/listClusterUserCredential`,
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/resetAADProfile`. */
  async managedClustersResetAADProfile(
    ref: ClusterRef,
    body: ManagedClusterAADProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", `${this.clusterPath(ref)}/resetAADProfile`, body, options);
  }

  /** `POST .../managedClusters/{resourceName}/resetServicePrincipalProfile`. */
  async managedClustersResetServicePrincipalProfile(
    ref: ClusterRef,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", `${this.clusterPath(ref)}/resetServicePrincipalProfile`, body, options);
  }

  /** `POST .../managedClusters/{resourceName}/rotateClusterCertificates`. */
  async managedClustersRotateClusterCertificates(ref: ClusterRef, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.clusterPath(ref)}/rotateClusterCertificates`, undefined, options);
  }

  /** `GET .../managedClusters/{resourceName}/upgradeProfiles/default`. */
  async managedClustersGetUpgradeProfile(
    ref: ClusterRef,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.request<ManagedClusterUpgradeProfile>(
      "GET",
      `${this.clusterPath(ref)}/upgradeProfiles/default`,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
