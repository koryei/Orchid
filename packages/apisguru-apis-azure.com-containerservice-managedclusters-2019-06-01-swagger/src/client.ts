/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * managedClusters resource provider (API version 2019-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input (path parameters, query values, headers, JSON bodies and
 * error text) passes through the hostile-input defences in `./security`.
 *
 * Every endpoint path is declared exactly once as a template and shared by the
 * `SDK_ENDPOINTS` manifest and the request methods (filled at call time), which
 * keeps the minified gzipped bundle below 5 KB.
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

const RP = "/providers/Microsoft.ContainerService/managedClusters";
const OPERATIONS = "/providers/Microsoft.ContainerService/operations";
const SUB_CLUSTERS = `/subscriptions/{subscriptionId}${RP}`;
const GROUP_CLUSTERS = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${RP}`;
const CLUSTER = `${GROUP_CLUSTERS}/{resourceName}`;
const POOLS = `${CLUSTER}/agentPools`;
const POOL = `${POOLS}/{agentPoolName}`;
const PROFILE = `${CLUSTER}/accessProfiles/{roleName}/listCredential`;
const ADMIN = `${CLUSTER}/listClusterAdminCredential`;
const USER = `${CLUSTER}/listClusterUserCredential`;
const AAD = `${CLUSTER}/resetAADProfile`;
const PRINCIPAL = `${CLUSTER}/resetServicePrincipalProfile`;
const CLUSTER_UPGRADE = `${CLUSTER}/upgradeProfiles/default`;
const POOL_UPGRADE = `${POOL}/upgradeProfiles/default`;
const POOL_VERSIONS = `${CLUSTER}/availableAgentPoolVersions`;

const OPS: readonly (readonly [string, string, string])[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", SUB_CLUSTERS, "ManagedClusters_List"],
  ["GET", GROUP_CLUSTERS, "ManagedClusters_ListByResourceGroup"],
  ["DELETE", CLUSTER, "ManagedClusters_Delete"],
  ["GET", CLUSTER, "ManagedClusters_Get"],
  ["PATCH", CLUSTER, "ManagedClusters_UpdateTags"],
  ["PUT", CLUSTER, "ManagedClusters_CreateOrUpdate"],
  ["POST", PROFILE, "ManagedClusters_GetAccessProfile"],
  ["GET", POOLS, "AgentPools_List"],
  ["DELETE", POOL, "AgentPools_Delete"],
  ["GET", POOL, "AgentPools_Get"],
  ["PUT", POOL, "AgentPools_CreateOrUpdate"],
  ["GET", POOL_UPGRADE, "AgentPools_GetUpgradeProfile"],
  ["GET", POOL_VERSIONS, "AgentPools_GetAvailableAgentPoolVersions"],
  ["POST", ADMIN, "ManagedClusters_ListClusterAdminCredentials"],
  ["POST", USER, "ManagedClusters_ListClusterUserCredentials"],
  ["POST", AAD, "ManagedClusters_ResetAADProfile"],
  ["POST", PRINCIPAL, "ManagedClusters_ResetServicePrincipalProfile"],
  ["GET", CLUSTER_UPGRADE, "ManagedClusters_GetUpgradeProfile"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
export interface ManagedClusterAgentPoolProfile
  extends ManagedClusterAgentPoolProfileProperties {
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
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(redactSecrets(message));
    this.name = "ApiError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE = [429, 502, 503, 504];
/** Hard ceiling for a server supplied `Retry-After`, in milliseconds. */
const MAX_RETRY_AFTER_MS = 2_000;

/** Fill a `{placeholder}` path template, validating every segment. */
function fill(template: string, values: object): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    assertSafePathSegment((values as Record<string, string>)[key] ?? "", key)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when the caller-supplied signal has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Parse a `Retry-After` header (delta-seconds *or* HTTP-date) into a bounded
 * delay. Returns `null` when the header is absent or unparseable so the caller
 * can fall back to exponential backoff.
 */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | null {
  if (raw === null) {
    return null;
  }
  const text = raw.trim();
  if (text.length === 0) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return seconds <= 0 ? 0 : Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const at = Date.parse(text);
  if (!Number.isFinite(at)) {
    return null;
  }
  return Math.min(Math.max(0, at - now), MAX_RETRY_AFTER_MS);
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
  private readonly provider: (() => Promise<string>) | undefined;
  private readonly custom: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pending: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const raw = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = raw.endsWith("/") ? raw.slice(0, -1) : raw;
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.provider = options.accessTokenProvider;
    this.custom = options.headers ?? {};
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
    let url: URL;
    try {
      url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.host !== new URL(this.baseUrl).host) {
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
    return this.send<OperationListResult>("GET", OPERATIONS, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedClusters`. */
  async managedClustersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.send<ManagedClusterListResult>("GET", SUB_CLUSTERS, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../managedClusters`. */
  async managedClustersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    return this.send<ManagedClusterListResult>("GET", GROUP_CLUSTERS, params, options);
  }

  /** `GET .../managedClusters/{resourceName}` — get a managed cluster. */
  async managedClustersGet(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>("GET", CLUSTER, params, options);
  }

  /** `PUT .../managedClusters/{resourceName}` — create or update a managed cluster. */
  async managedClustersCreateOrUpdate(
    params: ClusterParams,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>("PUT", CLUSTER, params, options, body);
  }

  /** `PATCH .../managedClusters/{resourceName}` — update managed cluster tags. */
  async managedClustersUpdateTags(
    params: ClusterParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.send<ManagedCluster>("PATCH", CLUSTER, params, options, body);
  }

  /** `DELETE .../managedClusters/{resourceName}` — delete a managed cluster. */
  async managedClustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", CLUSTER, params, options);
  }

  /** `POST .../accessProfiles/{roleName}/listCredential` — get an access profile. */
  async managedClustersGetAccessProfile(
    params: AccessProfileParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    return this.send<ManagedClusterAccessProfile>("POST", PROFILE, params, options);
  }

  /** `POST .../listClusterAdminCredential` — get cluster admin credentials. */
  async managedClustersListClusterAdminCredentials(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.send<CredentialResults>("POST", ADMIN, params, options);
  }

  /** `POST .../listClusterUserCredential` — get cluster user credentials. */
  async managedClustersListClusterUserCredentials(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    return this.send<CredentialResults>("POST", USER, params, options);
  }

  /** `POST .../resetAADProfile` — reset the AAD profile of a managed cluster. */
  async managedClustersResetAADProfile(
    params: ClusterParams,
    body: ManagedClusterAADProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("POST", AAD, params, options, body);
  }

  /** `POST .../resetServicePrincipalProfile` — reset the service principal profile. */
  async managedClustersResetServicePrincipalProfile(
    params: ClusterParams,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("POST", PRINCIPAL, params, options, body);
  }

  /** `GET .../upgradeProfiles/default` — get the managed cluster upgrade profile. */
  async managedClustersGetUpgradeProfile(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    return this.send<ManagedClusterUpgradeProfile>("GET", CLUSTER_UPGRADE, params, options);
  }

  /** `GET .../availableAgentPoolVersions` — supported agent pool versions. */
  async agentPoolsGetAvailableAgentPoolVersions(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<AgentPoolAvailableVersions> {
    return this.send<AgentPoolAvailableVersions>("GET", POOL_VERSIONS, params, options);
  }

  /** `GET .../agentPools` — list agent pools of a managed cluster. */
  async agentPoolsList(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<AgentPoolListResult> {
    return this.send<AgentPoolListResult>("GET", POOLS, params, options);
  }

  /** `GET .../agentPools/{agentPoolName}` — get an agent pool. */
  async agentPoolsGet(params: AgentPoolParams, options: RequestOptions = {}): Promise<AgentPool> {
    return this.send<AgentPool>("GET", POOL, params, options);
  }

  /** `PUT .../agentPools/{agentPoolName}` — create or update an agent pool. */
  async agentPoolsCreateOrUpdate(
    params: AgentPoolParams,
    body: AgentPool,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.send<AgentPool>("PUT", POOL, params, options, body);
  }

  /** `DELETE .../agentPools/{agentPoolName}` — delete an agent pool. */
  async agentPoolsDelete(params: AgentPoolParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", POOL, params, options);
  }

  /** `GET .../agentPools/{agentPoolName}/upgradeProfiles/default` — agent pool upgrade profile. */
  async agentPoolsGetUpgradeProfile(
    params: AgentPoolParams,
    options: RequestOptions = {}
  ): Promise<AgentPoolUpgradeProfile> {
    return this.send<AgentPoolUpgradeProfile>("GET", POOL_UPGRADE, params, options);
  }

  private async send<T>(
    method: string,
    template: string,
    params: { apiVersion?: string },
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const query = { "api-version": params.apiVersion ?? this.apiVersion };
    return this.request<T>(method, fill(template, params), query, body, options);
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into a single
   * in-flight promise so parallel requests can never race the OAuth endpoint.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.accessToken;
    }
    if (this.pending === null) {
      this.pending = this.provider().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  private buildHeaders(token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.custom)) {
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
    const caller = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(caller)) {
        throw new Error("Request aborted by the caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(await this.resolveToken());
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (attempt < this.maxRetries && RETRYABLE.includes(response.status)) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter ?? this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(caller)) {
          throw new Error(redactSecrets(error instanceof Error ? error.message : "Request aborted"));
        }
        if (attempt >= this.maxRetries) {
          throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
