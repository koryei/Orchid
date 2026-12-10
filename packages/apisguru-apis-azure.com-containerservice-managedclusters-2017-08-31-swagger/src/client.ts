/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters API (`apisguru-apis-azure.com-containerservice-managedclusters-2017-08-31-swagger`).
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
const ACCESS_PROFILE_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}`;
const ACCESS_PROFILE_CREDENTIAL_PATH = `${ACCESS_PROFILE_PATH}/listCredential`;
const UPGRADE_PROFILE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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
  { method: "PUT", path: CLUSTER_PATH, operationId: "ManagedClusters_CreateOrUpdate" },
  { method: "GET", path: ACCESS_PROFILE_PATH, operationId: "ManagedClusters_GetAccessProfiles" },
  { method: "POST", path: ACCESS_PROFILE_CREDENTIAL_PATH, operationId: "ManagedClusters_GetAccessProfile" },
  { method: "GET", path: UPGRADE_PROFILE_PATH, operationId: "ManagedClusters_GetUpgradeProfile" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by managed cluster resources. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Operating system type of an agent pool. */
export type OSType = "Linux" | "Windows";

/** Storage profile of an agent pool. */
export type ContainerServiceStorageProfile = "StorageAccount" | "ManagedDisks";

/** SSH public key used to authenticate against Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux-based VMs. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the container service cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Reference to a secret stored in Azure Key Vault. */
export interface KeyVaultSecretRef {
  readonly secretName: string;
  readonly vaultID: string;
  readonly version?: string;
}

/** Service principal identity used by the cluster. */
export interface ContainerServiceServicePrincipalProfile {
  readonly clientId: string;
  readonly keyVaultSecretRef?: KeyVaultSecretRef;
  readonly secret?: string;
}

/** Profile for the container service agent pool. */
export interface ContainerServiceAgentPoolProfile {
  readonly count?: number;
  readonly dnsPrefix?: string;
  readonly fqdn?: string;
  readonly name: string;
  readonly osDiskSizeGB?: number;
  readonly osType?: OSType;
  readonly ports?: readonly number[];
  readonly storageProfile?: ContainerServiceStorageProfile;
  readonly vmSize: string;
  readonly vnetSubnetID?: string;
}

/** Profile for diagnostics on the container service VMs. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Properties of a managed cluster. */
export interface ManagedClusterProperties {
  readonly agentPoolProfiles?: readonly ContainerServiceAgentPoolProfile[];
  readonly dnsPrefix?: string;
  readonly fqdn?: string;
  readonly kubernetesVersion?: string;
  readonly linuxProfile?: ContainerServiceLinuxProfile;
  readonly provisioningState?: string;
  readonly servicePrincipalProfile?: ContainerServiceServicePrincipalProfile;
}

/** Managed cluster resource. */
export interface ManagedCluster extends Resource {
  readonly properties?: ManagedClusterProperties;
}

/** The response from the List Managed Clusters operation. */
export interface ManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedCluster[];
}

/** Profile for enabling a user to access a managed cluster. */
export interface AccessProfile {
  readonly kubeConfig?: string;
}

/** Managed cluster access profile resource. */
export interface ManagedClusterAccessProfile extends Resource {
  readonly properties?: AccessProfile;
}

/** Available upgrade versions of one pool. */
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
const DEFAULT_API_VERSION = "2017-08-31";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const LRO_STATUS = new Set<number>([202]);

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
  /** Retries for 429/5xx and network failures (default 2). */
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
  /** Microsoft Azure subscription identifier. */
  subscriptionId: string;
}

/** Parameters addressing a managed cluster inside a resource group. */
export interface ManagedClusterParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the managed cluster resource. */
  resourceName: string;
}

/** Parameters of `ManagedClusters_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends ManagedClusterParams {
  /** The managed cluster definition to create or update. */
  body: ManagedCluster;
}

/** Parameters of the access profile operations. */
export interface AccessProfileParams extends ManagedClusterParams {
  /** The name of the role for the managed cluster access profile. */
  roleName: string;
}

/**
 * Typed client for the Azure Container Service managed clusters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.listManagedClusters({ subscriptionId: subId });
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

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedClusters`. */
  async listManagedClusters(params: SubscriptionParams): Promise<ManagedClusterListResult> {
    return this.json<ManagedClusterListResult>(
      "GET",
      this.subscriptionPath(params),
      params,
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/.../managedClusters`. */
  async listManagedClustersByResourceGroup(
    params: Omit<ManagedClusterParams, "resourceName">
  ): Promise<ManagedClusterListResult> {
    return this.json<ManagedClusterListResult>(
      "GET",
      this.resourceGroupPath(params),
      params,
      undefined,
      params.signal
    );
  }

  /** `GET .../managedClusters/{resourceName}` — gets a managed cluster. */
  async getManagedCluster(params: ManagedClusterParams): Promise<ManagedCluster> {
    return this.json<ManagedCluster>(
      "GET",
      this.clusterPath(params),
      params,
      undefined,
      params.signal
    );
  }

  /** `PUT .../managedClusters/{resourceName}` — creates or updates a managed cluster. */
  async createOrUpdateManagedCluster(params: CreateOrUpdateParams): Promise<ManagedCluster> {
    return this.json<ManagedCluster>(
      "PUT",
      this.clusterPath(params),
      params,
      params.body,
      params.signal
    );
  }

  /** `DELETE .../managedClusters/{resourceName}` — deletes a managed cluster. */
  async deleteManagedCluster(params: ManagedClusterParams): Promise<void> {
    const response = await this.send(
      "DELETE",
      this.clusterPath(params),
      this.query(params),
      undefined,
      params.signal
    );
    if (!LRO_STATUS.has(response.status) && response.status !== 204) {
      await response.text();
    }
  }

  /** `GET .../accessProfiles/{roleName}` — gets an access profile (deprecated). */
  async getAccessProfiles(params: AccessProfileParams): Promise<ManagedClusterAccessProfile> {
    return this.json<ManagedClusterAccessProfile>(
      "GET",
      this.accessProfilePath(params),
      params,
      undefined,
      params.signal
    );
  }

  /** `POST .../accessProfiles/{roleName}/listCredential` — lists the cluster credentials. */
  async getAccessProfile(params: AccessProfileParams): Promise<ManagedClusterAccessProfile> {
    return this.json<ManagedClusterAccessProfile>(
      "POST",
      `${this.accessProfilePath(params)}/listCredential`,
      params,
      undefined,
      params.signal
    );
  }

  /** `GET .../upgradeProfiles/default` — gets the upgrade profile of a managed cluster. */
  async getUpgradeProfile(params: ManagedClusterParams): Promise<ManagedClusterUpgradeProfile> {
    return this.json<ManagedClusterUpgradeProfile>(
      "GET",
      `${this.clusterPath(params)}/upgradeProfiles/default`,
      params,
      undefined,
      params.signal
    );
  }

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerService/managedClusters`;
  }

  private resourceGroupPath(params: Omit<ManagedClusterParams, "resourceName">): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.ContainerService/managedClusters`;
  }

  private clusterPath(params: ManagedClusterParams): string {
    return `${this.resourceGroupPath(params)}/${encodeSegment(params.resourceName, "resourceName")}`;
  }

  private accessProfilePath(params: AccessProfileParams): string {
    return `${this.clusterPath(params)}/accessProfiles/${encodeSegment(params.roleName, "roleName")}`;
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async json<T>(
    method: string,
    path: string,
    params: CommonParams,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, this.query(params), body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
