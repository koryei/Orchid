/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters management plane
 * (`apisguru-apis-azure.com-containerservice-managedclusters-2018-08-01-preview-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link ManagedClustersClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2018-08-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters carrying the subscription identifier. */
export interface SubscriptionParams extends CommonParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Parameters addressing one managed cluster resource. */
export interface ClusterParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the managed cluster resource. */
  resourceName: string;
}

/** Cloud error body returned by Azure. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error response from the Container service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Describes the properties of a Compute Operation value display. */
export interface OperationValueDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** Describes the properties of a Compute Operation value. */
export interface OperationValue {
  readonly origin?: string;
  readonly name?: string;
  readonly display?: OperationValueDisplay;
}

/** The List Compute Operation operation response. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** AgentPoolType represents types of an agent pool. */
export type AgentPoolType = "VirtualMachineScaleSets" | "AvailabilitySet";

/** OsType to be used to specify os type. */
export type OSType = "Linux" | "Windows";

/** Contains information about SSH certificate public key data. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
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

/** Profile of network configuration. */
export interface ContainerServiceNetworkProfile {
  readonly networkPlugin?: "azure" | "kubenet";
  readonly networkPolicy?: "calico";
  readonly podCidr?: string;
  readonly serviceCidr?: string;
  readonly dnsServiceIP?: string;
  readonly dockerBridgeCidr?: string;
}

/** AADProfile specifies attributes for Azure Active Directory integration. */
export interface ManagedClusterAADProfile {
  readonly clientAppID: string;
  readonly serverAppID: string;
  readonly serverAppSecret?: string;
  readonly tenantID?: string;
}

/** Information about a service principal identity for the cluster. */
export interface ManagedClusterServicePrincipalProfile {
  readonly clientId: string;
  readonly secret?: string;
}

/** A Kubernetes add-on profile for a managed cluster. */
export interface ManagedClusterAddonProfile {
  readonly enabled: boolean;
  readonly config?: Record<string, string>;
}

/** Profile for the container service agent pool. */
export interface ManagedClusterAgentPoolProfile {
  readonly name: string;
  readonly count: number;
  readonly vmSize: string;
  readonly osDiskSizeGB?: number;
  readonly vnetSubnetID?: string;
  readonly maxPods?: number;
  readonly osType?: OSType;
  readonly maxCount?: number;
  readonly minCount?: number;
  readonly enableAutoScaling?: boolean;
  readonly type?: AgentPoolType;
}

/** Properties of the managed cluster. */
export interface ManagedClusterProperties {
  readonly provisioningState?: string;
  readonly kubernetesVersion?: string;
  readonly dnsPrefix?: string;
  readonly fqdn?: string;
  readonly agentPoolProfiles?: readonly ManagedClusterAgentPoolProfile[];
  readonly linuxProfile?: ContainerServiceLinuxProfile;
  readonly servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
  readonly addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  readonly nodeResourceGroup?: string;
  readonly enableRBAC?: boolean;
  readonly networkProfile?: ContainerServiceNetworkProfile;
  readonly aadProfile?: ManagedClusterAADProfile;
}

/** Managed cluster. */
export interface ManagedCluster extends Resource {
  readonly properties?: ManagedClusterProperties;
}

/** The response from the List Managed Clusters operation. */
export interface ManagedClusterListResult {
  readonly value?: readonly ManagedCluster[];
  readonly nextLink?: string;
}

/** Profile for enabling a user to access a managed cluster. */
export interface AccessProfile {
  readonly kubeConfig?: string;
}

/** Managed cluster Access Profile. */
export interface ManagedClusterAccessProfile extends Resource {
  readonly properties?: AccessProfile;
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

/** The list of available upgrade versions. */
export interface ManagedClusterPoolUpgradeProfile {
  readonly kubernetesVersion: string;
  readonly name?: string;
  readonly osType: OSType;
  readonly upgrades?: readonly string[];
}

/** Control plane and agent pool upgrade profiles. */
export interface ManagedClusterUpgradeProfileProperties {
  readonly controlPlaneProfile: ManagedClusterPoolUpgradeProfile;
  readonly agentPoolProfiles: readonly ManagedClusterPoolUpgradeProfile[];
}

/** The list of available upgrades for compute pools. */
export interface ManagedClusterUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: ManagedClusterUpgradeProfileProperties;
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
const DEFAULT_API_VERSION = "2018-08-01-preview";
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Container Service managed clusters API.
 *
 * @example
 * const client = new ManagedClustersClient({ accessToken: token });
 * const clusters = await client.listManagedClusters({ subscriptionId: "sub" });
 */
export class ManagedClustersClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /providers/Microsoft.ContainerService/operations` — gets a list of compute operations. */
  async listOperations(params: CommonParams = {}): Promise<OperationListResult> {
    return this.json<OperationListResult>("GET", "/providers/Microsoft.ContainerService/operations", params);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters` — lists managed clusters in the subscription. */
  async listManagedClusters(params: SubscriptionParams): Promise<ManagedClusterListResult> {
    return this.json<ManagedClusterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerService/managedClusters`,
      params
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters` — lists managed clusters in a resource group. */
  async listManagedClustersByResourceGroup(params: ClusterListParams): Promise<ManagedClusterListResult> {
    return this.json<ManagedClusterListResult>("GET", `${this.groupPath(params)}/managedClusters`, params);
  }

  /** `GET .../managedClusters/{resourceName}` — gets a managed cluster. */
  async getManagedCluster(params: ClusterParams): Promise<ManagedCluster> {
    return this.json<ManagedCluster>("GET", this.clusterPath(params), params);
  }

  /** `PUT .../managedClusters/{resourceName}` — creates or updates a managed cluster. */
  async createOrUpdateManagedCluster(
    params: ClusterParams & { body: ManagedCluster }
  ): Promise<ManagedCluster> {
    return this.json<ManagedCluster>("PUT", this.clusterPath(params), params, params.body);
  }

  /** `PATCH .../managedClusters/{resourceName}` — updates tags on a managed cluster. */
  async updateManagedClusterTags(params: ClusterParams & { body: TagsObject }): Promise<ManagedCluster> {
    return this.json<ManagedCluster>("PATCH", this.clusterPath(params), params, params.body);
  }

  /** `DELETE .../managedClusters/{resourceName}` — deletes a managed cluster. */
  async deleteManagedCluster(params: ClusterParams): Promise<ManagedCluster | undefined> {
    return this.json<ManagedCluster | undefined>("DELETE", this.clusterPath(params), params);
  }

  /** `POST .../managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential` — gets an access profile. */
  async getAccessProfile(params: ClusterParams & { roleName: string }): Promise<ManagedClusterAccessProfile> {
    const role = encodeSegment(params.roleName, "roleName");
    return this.json<ManagedClusterAccessProfile>(
      "POST",
      `${this.clusterPath(params)}/accessProfiles/${role}/listCredential`,
      params
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterAdminCredential` — gets cluster admin credentials. */
  async listClusterAdminCredentials(params: ClusterParams): Promise<CredentialResults> {
    return this.json<CredentialResults>(
      "POST",
      `${this.clusterPath(params)}/listClusterAdminCredential`,
      params
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterUserCredential` — gets cluster user credentials. */
  async listClusterUserCredentials(params: ClusterParams): Promise<CredentialResults> {
    return this.json<CredentialResults>(
      "POST",
      `${this.clusterPath(params)}/listClusterUserCredential`,
      params
    );
  }

  /** `POST .../managedClusters/{resourceName}/resetAADProfile` — resets the AAD profile. */
  async resetAadProfile(
    params: ClusterParams & { body: ManagedClusterAADProfile }
  ): Promise<ManagedCluster | undefined> {
    return this.json<ManagedCluster | undefined>(
      "POST",
      `${this.clusterPath(params)}/resetAADProfile`,
      params,
      params.body
    );
  }

  /** `POST .../managedClusters/{resourceName}/resetServicePrincipalProfile` — resets the service principal profile. */
  async resetServicePrincipalProfile(
    params: ClusterParams & { body: ManagedClusterServicePrincipalProfile }
  ): Promise<ManagedCluster | undefined> {
    return this.json<ManagedCluster | undefined>(
      "POST",
      `${this.clusterPath(params)}/resetServicePrincipalProfile`,
      params,
      params.body
    );
  }

  /** `GET .../managedClusters/{resourceName}/upgradeProfiles/default` — gets the upgrade profile. */
  async getUpgradeProfile(params: ClusterParams): Promise<ManagedClusterUpgradeProfile> {
    return this.json<ManagedClusterUpgradeProfile>(
      "GET",
      `${this.clusterPath(params)}/upgradeProfiles/default`,
      params
    );
  }

  private groupPath(params: ClusterListParams): string {
    const subscription = encodeSegment(params.subscriptionId, "subscriptionId");
    const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.ContainerService`;
  }

  private clusterPath(params: ClusterParams): string {
    const name = encodeSegment(params.resourceName, "resourceName");
    return `${this.groupPath(params)}/managedClusters/${name}`;
  }

  private async json<T>(
    method: string,
    path: string,
    params: CommonParams,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, params, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    params: CommonParams,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Parameters addressing a resource group collection. */
export interface ClusterListParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Convenience factory mirroring `new ManagedClustersClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagedClustersClient {
  return new ManagedClustersClient(options);
}
