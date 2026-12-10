/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * Managed Clusters resource provider
 * (`apisguru-apis-azure.com-containerservices-managedclusters-2018-03-31-swagger`).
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

/** Operating system type of a node pool. */
export type OSType = "Linux" | "Windows";

/** Storage profile used by the node pool disks. */
export type ContainerServiceStorageProfile = "StorageAccount" | "ManagedDisks";

/** Kubernetes network plugin. */
export type NetworkPlugin = "azure" | "kubenet";

/** Kubernetes network policy. */
export type NetworkPolicy = "calico";

/** SSH public key used to authenticate against Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux-based VMs. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the managed cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Profile of the Kubernetes network configuration. */
export interface ContainerServiceNetworkProfile {
  readonly dnsServiceIP?: string;
  readonly dockerBridgeCidr?: string;
  readonly networkPlugin?: NetworkPlugin;
  readonly networkPolicy?: NetworkPolicy;
  readonly podCidr?: string;
  readonly serviceCidr?: string;
}

/** Agent pool profile of a managed cluster. */
export interface ManagedClusterAgentPoolProfile {
  readonly count?: number;
  readonly maxPods?: number;
  readonly name: string;
  readonly osDiskSizeGB?: number;
  readonly osType?: OSType;
  readonly storageProfile?: ContainerServiceStorageProfile;
  readonly vmSize: string;
  readonly vnetSubnetID?: string;
}

/** Kubernetes add-on profile. */
export interface ManagedClusterAddonProfile {
  readonly config?: Record<string, string>;
  readonly enabled: boolean;
}

/** AAD profile attributes for Azure Active Directory integration. */
export interface ManagedClusterAADProfile {
  readonly clientAppID: string;
  readonly serverAppID: string;
  readonly serverAppSecret?: string;
  readonly tenantID?: string;
}

/** Service principal identity used by the cluster to call Azure APIs. */
export interface ManagedClusterServicePrincipalProfile {
  readonly clientId: string;
  readonly secret?: string;
}

/** Properties of the managed cluster. */
export interface ManagedClusterProperties {
  readonly aadProfile?: ManagedClusterAADProfile;
  readonly addonProfiles?: Record<string, ManagedClusterAddonProfile>;
  readonly agentPoolProfiles?: readonly ManagedClusterAgentPoolProfile[];
  readonly dnsPrefix?: string;
  readonly enableRBAC?: boolean;
  readonly fqdn?: string;
  readonly kubernetesVersion?: string;
  readonly linuxProfile?: ContainerServiceLinuxProfile;
  readonly networkProfile?: ContainerServiceNetworkProfile;
  readonly nodeResourceGroup?: string;
  readonly provisioningState?: string;
  readonly servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Managed cluster resource. */
export interface ManagedCluster extends Resource {
  readonly properties?: ManagedClusterProperties;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** The response from the List Managed Clusters operation. */
export interface ManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedCluster[];
}

/** Display metadata of a compute operation. */
export interface OperationValueDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Properties of a compute operation value. */
export interface OperationValue {
  readonly display?: OperationValueDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The List Compute Operation operation response. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** Access profile for a managed cluster. */
export interface AccessProfile {
  readonly kubeConfig?: string;
}

/** Managed cluster access profile resource. */
export interface ManagedClusterAccessProfile extends Resource {
  readonly properties?: AccessProfile;
}

/** A single credential result. */
export interface CredentialResult {
  readonly name?: string;
  readonly value?: string;
}

/** The list of credential results. */
export interface CredentialResults {
  readonly kubeconfigs?: readonly CredentialResult[];
}

/** Upgrade profile of a single pool. */
export interface ManagedClusterPoolUpgradeProfile {
  readonly kubernetesVersion: string;
  readonly name?: string;
  readonly osType: OSType;
  readonly upgrades?: readonly string[];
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

/** Parameters accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Parameters accepted by subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by resource-group scoped collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters accepted by operations scoped to one managed cluster. */
export interface ManagedClusterParams extends ResourceGroupParams {
  resourceName: string;
}

/** Parameters accepted by the access profile credential operation. */
export interface AccessProfileParams extends ManagedClusterParams {
  roleName: string;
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
const DEFAULT_API_VERSION = "2018-03-31";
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
 * const clusters = await client.managedClustersList({ subscriptionId });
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

  /** `GET /providers/Microsoft.ContainerService/operations` — list compute operations. */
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

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedClusters` — list clusters in a subscription. */
  async managedClustersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.ContainerService/managedClusters";
    return this.request<ManagedClusterListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../managedClusters`. */
  async managedClustersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.request<ManagedClusterListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managedClusters/{resourceName}` — get a managed cluster. */
  async managedClustersGet(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedClusters/{resourceName}` — create or update a managed cluster. */
  async managedClustersCreateOrUpdate(
    params: ManagedClusterParams,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../managedClusters/{resourceName}` — update the tags of a managed cluster. */
  async managedClustersUpdateTags(
    params: ManagedClusterParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedClusters/{resourceName}` — delete a managed cluster. */
  async managedClustersDelete(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`. */
  async managedClustersGetAccessProfile(
    params: AccessProfileParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    const path = `${this.itemPath(params)}/accessProfiles/${encodeSegment(params.roleName, "roleName")}/listCredential`;
    return this.request<ManagedClusterAccessProfile>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterAdminCredential`. */
  async managedClustersListClusterAdminCredentials(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.itemPath(params)}/listClusterAdminCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/listClusterUserCredential`. */
  async managedClustersListClusterUserCredentials(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.request<CredentialResults>(
      "POST",
      `${this.itemPath(params)}/listClusterUserCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/resetAADProfile`. */
  async managedClustersResetAADProfile(
    params: ManagedClusterParams,
    body: ManagedClusterAADProfile,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "POST",
      `${this.itemPath(params)}/resetAADProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../managedClusters/{resourceName}/resetServicePrincipalProfile`. */
  async managedClustersResetServicePrincipalProfile(
    params: ManagedClusterParams,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>(
      "POST",
      `${this.itemPath(params)}/resetServicePrincipalProfile`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../managedClusters/{resourceName}/upgradeProfiles/default`. */
  async managedClustersGetUpgradeProfile(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.request<ManagedClusterUpgradeProfile>(
      "GET",
      `${this.itemPath(params)}/upgradeProfiles/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerService/managedClusters"
    );
  }

  private itemPath(params: ManagedClusterParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.resourceName, "resourceName")}`;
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
