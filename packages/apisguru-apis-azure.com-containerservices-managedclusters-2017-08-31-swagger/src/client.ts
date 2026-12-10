/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * Managed Clusters REST API (2017-08-31).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type OSType = "Linux" | "Windows";

export type ContainerServiceStorageProfile = "StorageAccount" | "ManagedDisks";

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface ContainerServiceAgentPoolProfile {
  count?: number;
  dnsPrefix?: string;
  fqdn?: string;
  name?: string;
  osDiskSizeGB?: number;
  osType?: OSType;
  ports?: number[];
  storageProfile?: ContainerServiceStorageProfile;
  vmSize?: string;
  vnetSubnetID?: string;
}

export interface ContainerServiceSshPublicKey {
  keyData?: string;
}

export interface ContainerServiceSshConfiguration {
  publicKeys?: ContainerServiceSshPublicKey[];
}

export interface ContainerServiceLinuxProfile {
  adminUsername?: string;
  ssh?: ContainerServiceSshConfiguration;
}

export interface KeyVaultSecretRef {
  secretName?: string;
  vaultID?: string;
  version?: string;
}

export interface ContainerServiceServicePrincipalProfile {
  clientId?: string;
  keyVaultSecretRef?: KeyVaultSecretRef;
  secret?: string;
}

export interface ManagedClusterProperties {
  agentPoolProfiles?: ContainerServiceAgentPoolProfile[];
  dnsPrefix?: string;
  fqdn?: string;
  kubernetesVersion?: string;
  linuxProfile?: ContainerServiceLinuxProfile;
  provisioningState?: string;
  servicePrincipalProfile?: ContainerServiceServicePrincipalProfile;
}

export interface ManagedCluster extends Resource {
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

export interface ManagedClusterPoolUpgradeProfile {
  kubernetesVersion?: string;
  name?: string;
  osType?: OSType;
  upgrades?: string[];
}

export interface ManagedClusterUpgradeProfileProperties {
  agentPoolProfiles?: ManagedClusterPoolUpgradeProfile[];
  controlPlaneProfile?: ManagedClusterPoolUpgradeProfile;
}

export interface ManagedClusterUpgradeProfile {
  id?: string;
  name?: string;
  properties?: ManagedClusterUpgradeProfileProperties;
  type?: string;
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

export interface AccessProfileScope extends ManagedClusterScope {
  roleName: string;
}

export interface CreateOrUpdateParams extends ManagedClusterScope {
  body: ManagedCluster;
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
    operationId: "ManagedClusters_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}",
    operationId: "ManagedClusters_GetAccessProfiles",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
    operationId: "ManagedClusters_GetAccessProfile",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
    operationId: "ManagedClusters_GetUpgradeProfile",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-31";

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

export class ManagedClustersClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Gets a list of managed clusters in the specified subscription. */
  async list(params: SubscriptionScope): Promise<ManagedClusterListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ManagedClusterListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Lists managed clusters in the specified subscription and resource group. */
  async listByResourceGroup(params: ResourceGroupScope): Promise<ManagedClusterListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ManagedClusterListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Deletes the managed cluster with a specified resource group and name. */
  async delete(params: ManagedClusterScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Gets the details of the managed cluster with a specified resource group and name. */
  async get(params: ManagedClusterScope): Promise<ManagedCluster | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<ManagedCluster | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Creates or updates a managed cluster with the specified configuration. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<ManagedCluster | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedCluster | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {},
      params.body
    );
  }

  /** Gets the access profile of a managed cluster (legacy, deprecated). */
  async getAccessProfiles(params: AccessProfileScope): Promise<ManagedClusterAccessProfile | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const roleName = requireValue("roleName", params.roleName);
    return this.request<ManagedClusterAccessProfile | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}",
        { subscriptionId, resourceGroupName, resourceName, roleName }
      ),
      {}
    );
  }

  /** Gets the accessProfile for the specified role name of the managed cluster. */
  async getAccessProfile(params: AccessProfileScope): Promise<ManagedClusterAccessProfile | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const roleName = requireValue("roleName", params.roleName);
    return this.request<ManagedClusterAccessProfile | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
        { subscriptionId, resourceGroupName, resourceName, roleName }
      ),
      {}
    );
  }

  /** Gets the upgrade profile of a managed cluster. */
  async getUpgradeProfile(params: ManagedClusterScope): Promise<ManagedClusterUpgradeProfile | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<ManagedClusterUpgradeProfile | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): ManagedClustersClient {
  return new ManagedClustersClient(options);
}
