/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters API (`2019-10-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const CLUSTERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const GROUP_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/{resourceName}`;
const AGENT_POOLS_PATH = `${CLUSTER_PATH}/agentPools`;
const AGENT_POOL_PATH = `${AGENT_POOLS_PATH}/{agentPoolName}`;
const AGENT_POOL_UPGRADE_PATH = `${AGENT_POOL_PATH}/upgradeProfiles/default`;
const ACCESS_PROFILE_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`;
const AVAILABLE_VERSIONS_PATH = `${CLUSTER_PATH}/availableAgentPoolVersions`;
const ADMIN_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterAdminCredential`;
const MONITORING_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterMonitoringUserCredential`;
const USER_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterUserCredential`;
const RESET_AAD_PATH = `${CLUSTER_PATH}/resetAADProfile`;
const RESET_SP_PATH = `${CLUSTER_PATH}/resetServicePrincipalProfile`;
const ROTATE_CERTIFICATES_PATH = `${CLUSTER_PATH}/rotateClusterCertificates`;
const CLUSTER_UPGRADE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: CLUSTERS_PATH, operationId: "ManagedClusters_List" },
  { method: "GET", path: GROUP_CLUSTERS_PATH, operationId: "ManagedClusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER_PATH, operationId: "ManagedClusters_Delete" },
  { method: "GET", path: CLUSTER_PATH, operationId: "ManagedClusters_Get" },
  { method: "PATCH", path: CLUSTER_PATH, operationId: "ManagedClusters_UpdateTags" },
  { method: "PUT", path: CLUSTER_PATH, operationId: "ManagedClusters_CreateOrUpdate" },
  { method: "POST", path: ACCESS_PROFILE_PATH, operationId: "ManagedClusters_GetAccessProfile" },
  { method: "GET", path: AGENT_POOLS_PATH, operationId: "AgentPools_List" },
  { method: "DELETE", path: AGENT_POOL_PATH, operationId: "AgentPools_Delete" },
  { method: "GET", path: AGENT_POOL_PATH, operationId: "AgentPools_Get" },
  { method: "PUT", path: AGENT_POOL_PATH, operationId: "AgentPools_CreateOrUpdate" },
  { method: "GET", path: AGENT_POOL_UPGRADE_PATH, operationId: "AgentPools_GetUpgradeProfile" },
  { method: "GET", path: AVAILABLE_VERSIONS_PATH, operationId: "AgentPools_GetAvailableAgentPoolVersions" },
  { method: "POST", path: ADMIN_CREDENTIAL_PATH, operationId: "ManagedClusters_ListClusterAdminCredentials" },
  { method: "POST", path: MONITORING_CREDENTIAL_PATH, operationId: "ManagedClusters_ListClusterMonitoringUserCredentials" },
  { method: "POST", path: USER_CREDENTIAL_PATH, operationId: "ManagedClusters_ListClusterUserCredentials" },
  { method: "POST", path: RESET_AAD_PATH, operationId: "ManagedClusters_ResetAADProfile" },
  { method: "POST", path: RESET_SP_PATH, operationId: "ManagedClusters_ResetServicePrincipalProfile" },
  { method: "POST", path: ROTATE_CERTIFICATES_PATH, operationId: "ManagedClusters_RotateClusterCertificates" },
  { method: "GET", path: CLUSTER_UPGRADE_PATH, operationId: "ManagedClusters_GetUpgradeProfile" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Loosely typed JSON object used for forward-compatible payloads. */
export type JsonObject = Record<string, unknown>;

/** An Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Azure error body. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: readonly CloudErrorBody[];
}

/** Azure error envelope. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** An operation returned by `Operations_List`. */
export interface OperationValue {
  readonly name?: string;
  readonly origin?: string;
  display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Response of `Operations_List`. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** Agent pool profile embedded in a managed cluster. */
export interface ManagedClusterAgentPoolProfile {
  name?: string;
  count?: number;
  vmSize?: string;
  osType?: string;
  orchestratorVersion?: string;
  maxPods?: number;
  minCount?: number;
  maxCount?: number;
  enableAutoScaling?: boolean;
  enableNodePublicIP?: boolean;
  nodeTaints?: readonly string[];
  availabilityZones?: readonly string[];
  readonly provisioningState?: string;
  [key: string]: unknown;
}

/** AAD integration settings for a managed cluster. */
export interface ManagedClusterAadProfile {
  clientAppID?: string;
  serverAppID?: string;
  serverAppSecret?: string;
  tenantID?: string;
  [key: string]: unknown;
}

/** Service principal identity used by a managed cluster. */
export interface ManagedClusterServicePrincipalProfile {
  clientId?: string;
  secret?: string;
  [key: string]: unknown;
}

/** Properties of a managed cluster. */
export interface ManagedClusterProperties {
  dnsPrefix?: string;
  kubernetesVersion?: string;
  enableRBAC?: boolean;
  enablePodSecurityPolicy?: boolean;
  nodeResourceGroup?: string;
  agentPoolProfiles?: readonly ManagedClusterAgentPoolProfile[];
  aadProfile?: ManagedClusterAadProfile;
  servicePrincipalProfile?: ManagedClusterServicePrincipalProfile;
  readonly fqdn?: string;
  readonly privateFQDN?: string;
  readonly provisioningState?: string;
  readonly maxAgentPools?: number;
  [key: string]: unknown;
}

/** A managed cluster. */
export interface ManagedCluster extends Resource {
  properties?: ManagedClusterProperties;
  identity?: JsonObject;
}

/** Response of the managed cluster list operations. */
export interface ManagedClusterListResult {
  value?: readonly ManagedCluster[];
  readonly nextLink?: string;
}

/** Access profile payload. */
export interface ManagedClusterAccessProfile extends Resource {
  properties?: { kubeConfig?: string };
}

/** Properties of an agent pool. */
export interface AgentPoolProperties {
  count?: number;
  vmSize?: string;
  osType?: string;
  orchestratorVersion?: string;
  maxPods?: number;
  minCount?: number;
  maxCount?: number;
  enableAutoScaling?: boolean;
  scaleSetPriority?: string;
  scaleSetEvictionPolicy?: string;
  nodeTaints?: readonly string[];
  readonly provisioningState?: string;
  [key: string]: unknown;
}

/** An agent pool. */
export interface AgentPool {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: AgentPoolProperties;
  [key: string]: unknown;
}

/** Response of `AgentPools_List`. */
export interface AgentPoolListResult {
  value?: readonly AgentPool[];
  readonly nextLink?: string;
}

/** Upgrade profile of an agent pool. */
export interface AgentPoolUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    kubernetesVersion?: string;
    osType?: string;
    upgrades?: readonly { kubernetesVersion?: string; isPreview?: boolean }[];
  };
}

/** Available Kubernetes versions for an agent pool. */
export interface AgentPoolAvailableVersions {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    agentPoolVersions?: readonly {
      kubernetesVersion?: string;
      isPreview?: boolean;
      default?: boolean;
    }[];
  };
}

/** A kubeconfig credential entry. */
export interface CredentialResult {
  readonly name?: string;
  readonly value?: string;
}

/** Response of the credential operations. */
export interface CredentialResults {
  readonly kubeconfigs?: readonly CredentialResult[];
}

/** Upgrade profile of a managed cluster. */
export interface ManagedClusterUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    controlPlaneProfile?: JsonObject;
    agentPoolProfiles?: readonly JsonObject[];
  };
}

/** Tags object accepted by `ManagedClusters_UpdateTags`. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter (default `2019-10-01`). */
  apiVersion?: string;
  /** Optional OAuth2 bearer token sent in the `Authorization` header. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2019-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const clusters = await client.listManagedClusters("subid1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): URL {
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

  /** `Operations_List` — list container service operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", OPERATIONS_PATH, options);
  }

  /** `ManagedClusters_List` — list managed clusters in a subscription. */
  listManagedClusters(subscriptionId: string, options: RequestOptions = {}): Promise<ManagedClusterListResult> {
    return this.send<ManagedClusterListResult>("GET", fillPath(CLUSTERS_PATH, { subscriptionId }), options);
  }

  /** `ManagedClusters_ListByResourceGroup` — list managed clusters in a resource group. */
  listManagedClustersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.send<ManagedClusterListResult>(
      "GET",
      fillPath(GROUP_CLUSTERS_PATH, { subscriptionId, resourceGroupName }),
      options
    );
  }

  /** `ManagedClusters_Get` — get one managed cluster. */
  getManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>(
      "GET",
      fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_CreateOrUpdate` — create or update a managed cluster. */
  createOrUpdateManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>(
      "PUT",
      fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options,
      body
    );
  }

  /** `ManagedClusters_UpdateTags` — update the tags of a managed cluster. */
  updateManagedClusterTags(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>(
      "PATCH",
      fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options,
      body
    );
  }

  /** `ManagedClusters_Delete` — delete a managed cluster. */
  deleteManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_GetAccessProfile` — get the access profile for a role. */
  getAccessProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    roleName: string,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    return this.send<ManagedClusterAccessProfile>(
      "POST",
      fillPath(ACCESS_PROFILE_PATH, { subscriptionId, resourceGroupName, resourceName, roleName }),
      options
    );
  }

  /** `AgentPools_List` — list agent pools of a managed cluster. */
  listAgentPools(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<AgentPoolListResult> {
    return this.send<AgentPoolListResult>(
      "GET",
      fillPath(AGENT_POOLS_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `AgentPools_Get` — get one agent pool. */
  getAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.send<AgentPool>(
      "GET",
      fillPath(AGENT_POOL_PATH, { subscriptionId, resourceGroupName, resourceName, agentPoolName }),
      options
    );
  }

  /** `AgentPools_CreateOrUpdate` — create or update an agent pool. */
  createOrUpdateAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    body: AgentPool,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.send<AgentPool>(
      "PUT",
      fillPath(AGENT_POOL_PATH, { subscriptionId, resourceGroupName, resourceName, agentPoolName }),
      options,
      body
    );
  }

  /** `AgentPools_Delete` — delete an agent pool. */
  deleteAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      fillPath(AGENT_POOL_PATH, { subscriptionId, resourceGroupName, resourceName, agentPoolName }),
      options
    );
  }

  /** `AgentPools_GetUpgradeProfile` — upgrade profile of an agent pool. */
  getAgentPoolUpgradeProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<AgentPoolUpgradeProfile> {
    return this.send<AgentPoolUpgradeProfile>(
      "GET",
      fillPath(AGENT_POOL_UPGRADE_PATH, { subscriptionId, resourceGroupName, resourceName, agentPoolName }),
      options
    );
  }

  /** `AgentPools_GetAvailableAgentPoolVersions` — supported versions for agent pools. */
  getAvailableAgentPoolVersions(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<AgentPoolAvailableVersions> {
    return this.send<AgentPoolAvailableVersions>(
      "GET",
      fillPath(AVAILABLE_VERSIONS_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_ListClusterAdminCredentials` — cluster admin credentials. */
  listClusterAdminCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.send<CredentialResults>(
      "POST",
      fillPath(ADMIN_CREDENTIAL_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_ListClusterMonitoringUserCredentials` — monitoring user credentials. */
  listClusterMonitoringUserCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.send<CredentialResults>(
      "POST",
      fillPath(MONITORING_CREDENTIAL_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_ListClusterUserCredentials` — cluster user credentials. */
  listClusterUserCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.send<CredentialResults>(
      "POST",
      fillPath(USER_CREDENTIAL_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_ResetAADProfile` — reset the AAD profile of a managed cluster. */
  resetAadProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ManagedClusterAadProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      fillPath(RESET_AAD_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options,
      body
    );
  }

  /** `ManagedClusters_ResetServicePrincipalProfile` — reset the service principal profile. */
  resetServicePrincipalProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      fillPath(RESET_SP_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options,
      body
    );
  }

  /** `ManagedClusters_RotateClusterCertificates` — rotate cluster certificates. */
  rotateClusterCertificates(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      fillPath(ROTATE_CERTIFICATES_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  /** `ManagedClusters_GetUpgradeProfile` — upgrade profile of a managed cluster. */
  getManagedClusterUpgradeProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.send<ManagedClusterUpgradeProfile>(
      "GET",
      fillPath(CLUSTER_UPGRADE_PATH, { subscriptionId, resourceGroupName, resourceName }),
      options
    );
  }

  private async send<T>(method: string, path: string, options: RequestOptions, body?: unknown): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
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
