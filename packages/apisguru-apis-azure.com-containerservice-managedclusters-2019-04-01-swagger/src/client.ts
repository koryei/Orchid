/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters REST API (Microsoft.ContainerService, api-version 2019-04-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Tags = Record<string, string>;

export interface Resource {
  id?: string;
  location: string;
  name?: string;
  tags?: Tags;
  type?: string;
}

export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

export interface CloudError {
  error?: CloudErrorBody;
}

export interface OperationValueDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface OperationValue {
  display?: OperationValueDisplay;
  name?: string;
  origin?: string;
}

export interface OperationListResult {
  value?: OperationValue[];
}

export interface ManagedClusterAgentPoolProfileProperties {
  availabilityZones?: string[];
  count?: number;
  enableAutoScaling?: boolean;
  maxCount?: number;
  maxPods?: number;
  minCount?: number;
  orchestratorVersion?: string;
  osDiskSizeGB?: number;
  osType?: "Linux" | "Windows";
  provisioningState?: string;
  type?: "VirtualMachineScaleSets" | "AvailabilitySet";
  vmSize?: string;
  vnetSubnetID?: string;
}

export interface ManagedClusterAgentPoolProfile extends ManagedClusterAgentPoolProfileProperties {
  name: string;
}

export interface ManagedClusterAddonProfile {
  config?: Tags;
  enabled: boolean;
}

export interface ManagedClusterAADProfile {
  clientAppID: string;
  serverAppID: string;
  serverAppSecret?: string;
  tenantID?: string;
}

export interface ManagedClusterServicePrincipalProfile {
  clientId: string;
  secret?: string;
}

export interface ContainerServiceSshPublicKey {
  keyData: string;
}

export interface ContainerServiceSshConfiguration {
  publicKeys: ContainerServiceSshPublicKey[];
}

export interface ContainerServiceLinuxProfile {
  adminUsername: string;
  ssh: ContainerServiceSshConfiguration;
}

export interface ContainerServiceNetworkProfile {
  dnsServiceIP?: string;
  dockerBridgeCidr?: string;
  loadBalancerSku?: "standard" | "basic";
  networkPlugin?: "azure" | "kubenet";
  networkPolicy?: "calico" | "azure";
  podCidr?: string;
  serviceCidr?: string;
}

export interface ManagedClusterWindowsProfile {
  adminPassword?: string;
  adminUsername: string;
}

export interface ManagedClusterIdentity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned" | "None";
}

export interface ManagedClusterProperties {
  aadProfile?: ManagedClusterAADProfile;
  addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  agentPoolProfiles?: ManagedClusterAgentPoolProfile[];
  apiServerAuthorizedIPRanges?: string[];
  dnsPrefix?: string;
  enablePodSecurityPolicy?: boolean;
  enableRBAC?: boolean;
  fqdn?: string;
  kubernetesVersion?: string;
  linuxProfile?: ContainerServiceLinuxProfile;
  maxAgentPools?: number;
  networkProfile?: ContainerServiceNetworkProfile;
  nodeResourceGroup?: string;
  provisioningState?: string;
  servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
  windowsProfile?: ManagedClusterWindowsProfile;
}

export interface ManagedCluster extends Resource {
  identity?: ManagedClusterIdentity;
  properties?: ManagedClusterProperties;
}

export interface ManagedClusterListResult {
  nextLink?: string;
  value?: ManagedCluster[];
}

export interface AccessProfile {
  kubeConfig?: string;
}

export interface ManagedClusterAccessProfile extends Resource {
  properties?: AccessProfile;
}

export interface CredentialResult {
  name?: string;
  value?: string;
}

export interface CredentialResults {
  kubeconfigs?: CredentialResult[];
}

export interface AgentPool extends Resource {
  properties?: ManagedClusterAgentPoolProfileProperties;
}

export interface AgentPoolListResult {
  nextLink?: string;
  value?: AgentPool[];
}

export interface ManagedClusterPoolUpgradeProfile {
  kubernetesVersion: string;
  name?: string;
  osType: "Linux" | "Windows";
  upgrades?: { isPreview?: boolean; kubernetesVersion?: string }[];
}

export interface ManagedClusterUpgradeProfileProperties {
  agentPoolProfiles: ManagedClusterPoolUpgradeProfile[];
  controlPlaneProfile: ManagedClusterPoolUpgradeProfile;
}

export interface ManagedClusterUpgradeProfile {
  id?: string;
  name?: string;
  properties: ManagedClusterUpgradeProfileProperties;
  type?: string;
}

export interface TagsObject {
  tags?: Tags;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ManagedClusterScope extends ResourceGroupScope {
  resourceName: string;
}

export interface AgentPoolScope extends ManagedClusterScope {
  agentPoolName: string;
}

export interface AccessProfileScope extends ManagedClusterScope {
  roleName: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ContainerService/operations",
    operationId: "Operations_List",
  },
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
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
    operationId: "ManagedClusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
    operationId: "ManagedClusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
    operationId: "ManagedClusters_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
    operationId: "ManagedClusters_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
    operationId: "ManagedClusters_GetAccessProfile",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools",
    operationId: "AgentPools_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential",
    operationId: "ManagedClusters_ListClusterAdminCredentials",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential",
    operationId: "ManagedClusters_ListClusterUserCredentials",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile",
    operationId: "ManagedClusters_ResetAADProfile",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile",
    operationId: "ManagedClusters_ResetServicePrincipalProfile",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
    operationId: "ManagedClusters_GetUpgradeProfile",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";
const CLUSTER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ContainerServiceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private clusterPath(params: ManagedClusterScope, suffix = ""): string {
    return buildPath(`${CLUSTER_PREFIX}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      resourceName: requireValue("resourceName", params.resourceName),
    });
  }

  /** Gets a list of Container Service operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.ContainerService/operations");
  }

  /** Gets a list of managed clusters in the specified subscription. */
  async listManagedClusters(params: SubscriptionScope): Promise<ManagedClusterListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ManagedClusterListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters", {
        subscriptionId,
      })
    );
  }

  /** Lists managed clusters in the specified subscription and resource group. */
  async listManagedClustersByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ManagedClusterListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ManagedClusterListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
        { subscriptionId, resourceGroupName }
      )
    );
  }

  /** Gets the details of the managed cluster with a specified resource group and name. */
  async getManagedCluster(params: ManagedClusterScope): Promise<ManagedCluster | undefined> {
    return this.request<ManagedCluster | undefined>("GET", this.clusterPath(params));
  }

  /** Creates or updates a managed cluster. */
  async createOrUpdateManagedCluster(
    params: ManagedClusterScope & { body: ManagedCluster }
  ): Promise<ManagedCluster | undefined> {
    const path = this.clusterPath(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedCluster | undefined>("PUT", path, params.body);
  }

  /** Updates tags on a managed cluster. */
  async updateManagedClusterTags(
    params: ManagedClusterScope & { body: TagsObject }
  ): Promise<ManagedCluster | undefined> {
    const path = this.clusterPath(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedCluster | undefined>("PATCH", path, params.body);
  }

  /** Deletes the managed cluster with a specified resource group and name. */
  async deleteManagedCluster(params: ManagedClusterScope): Promise<void> {
    await this.request<undefined>("DELETE", this.clusterPath(params));
  }

  /** Gets the access profile for the specified role name of the managed cluster. */
  async getAccessProfile(params: AccessProfileScope): Promise<ManagedClusterAccessProfile | undefined> {
    const roleName = requireValue("roleName", params.roleName);
    return this.request<ManagedClusterAccessProfile | undefined>(
      "POST",
      this.clusterPath(params, `/accessProfiles/${sanitizePathParam(roleName)}/listCredential`)
    );
  }

  /** Gets a list of agent pools in the specified managed cluster. */
  async listAgentPools(params: ManagedClusterScope): Promise<AgentPoolListResult | undefined> {
    return this.request<AgentPoolListResult | undefined>("GET", this.clusterPath(params, "/agentPools"));
  }

  /** Gets the details of the agent pool by managed cluster and resource group. */
  async getAgentPool(params: AgentPoolScope): Promise<AgentPool | undefined> {
    const agentPoolName = requireValue("agentPoolName", params.agentPoolName);
    return this.request<AgentPool | undefined>(
      "GET",
      this.clusterPath(params, `/agentPools/${sanitizePathParam(agentPoolName)}`)
    );
  }

  /** Creates or updates an agent pool in the specified managed cluster. */
  async createOrUpdateAgentPool(params: AgentPoolScope & { body: AgentPool }): Promise<AgentPool | undefined> {
    const agentPoolName = requireValue("agentPoolName", params.agentPoolName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<AgentPool | undefined>(
      "PUT",
      this.clusterPath(params, `/agentPools/${sanitizePathParam(agentPoolName)}`),
      params.body
    );
  }

  /** Deletes the agent pool in the specified managed cluster. */
  async deleteAgentPool(params: AgentPoolScope): Promise<void> {
    const agentPoolName = requireValue("agentPoolName", params.agentPoolName);
    await this.request<undefined>(
      "DELETE",
      this.clusterPath(params, `/agentPools/${sanitizePathParam(agentPoolName)}`)
    );
  }

  /** Gets cluster admin credential of the managed cluster. */
  async listClusterAdminCredentials(params: ManagedClusterScope): Promise<CredentialResults | undefined> {
    return this.request<CredentialResults | undefined>(
      "POST",
      this.clusterPath(params, "/listClusterAdminCredential")
    );
  }

  /** Gets cluster user credential of the managed cluster. */
  async listClusterUserCredentials(params: ManagedClusterScope): Promise<CredentialResults | undefined> {
    return this.request<CredentialResults | undefined>(
      "POST",
      this.clusterPath(params, "/listClusterUserCredential")
    );
  }

  /** Updates the AAD profile for a managed cluster. */
  async resetAadProfile(params: ManagedClusterScope & { body: ManagedClusterAADProfile }): Promise<void> {
    const path = this.clusterPath(params, "/resetAADProfile");
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("POST", path, params.body);
  }

  /** Updates the service principal profile for a managed cluster. */
  async resetServicePrincipalProfile(
    params: ManagedClusterScope & { body: ManagedClusterServicePrincipalProfile }
  ): Promise<void> {
    const path = this.clusterPath(params, "/resetServicePrincipalProfile");
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("POST", path, params.body);
  }

  /** Gets the details of the upgrade profile for a managed cluster. */
  async getUpgradeProfile(params: ManagedClusterScope): Promise<ManagedClusterUpgradeProfile | undefined> {
    return this.request<ManagedClusterUpgradeProfile | undefined>(
      "GET",
      this.clusterPath(params, "/upgradeProfiles/default")
    );
  }
}

export function createClient(options: ClientOptions = {}): ContainerServiceClient {
  return new ContainerServiceClient(options);
}
