/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric resource provider
 * (`apisguru-apis-azure.com-servicefabric-2016-09-01-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.ServiceFabric/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
    operationId: "Clusters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
    operationId: "ClusterVersions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
    operationId: "ClusterVersions_ListByVersion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
    operationId: "ClusterVersions_ListByEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
    operationId: "ClusterVersions_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    operationId: "Clusters_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    operationId: "Clusters_ListByResourceGroup",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Cluster operating system. */
export type ClusterEnvironment = "Windows" | "Linux";

/** Provisioning state of a cluster resource. */
export type ProvisioningState = "Updating" | "Succeeded" | "Failed" | "Canceled";

/** Cluster reliability level. */
export type ReliabilityLevel = "Bronze" | "Silver" | "Gold" | "Platinum";

/** Cluster upgrade mode. */
export type UpgradeMode = "Automatic" | "Manual";

/** Node type durability level. */
export type DurabilityLevel = "Bronze" | "Silver" | "Gold";

/** The detail of the ServiceFabric runtime version result. */
export interface ClusterVersionDetails {
  readonly codeVersion?: string;
  readonly environment?: ClusterEnvironment;
  readonly supportExpiryUtc?: string;
}

/** Operation supported by ServiceFabric resource provider. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Available operation list result. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Result of the request to list ServiceFabric operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** The result of the ServiceFabric runtime versions. */
export interface ClusterCodeVersionsResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ClusterVersionDetails;
  readonly type?: string;
}

/** The list results of the ServiceFabric runtime versions. */
export interface ClusterCodeVersionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ClusterCodeVersionsResult[];
}

/** Port range details. */
export interface EndpointRangeDescription {
  readonly startPort: number;
  readonly endPort: number;
}

/** ServiceFabric setting property under a section. */
export interface SettingsParameterDescription {
  readonly name: string;
  readonly value: string;
}

/** ServiceFabric section settings. */
export interface SettingsSectionDescription {
  readonly name: string;
  readonly parameters: readonly SettingsParameterDescription[];
}

/** Certificate details. */
export interface CertificateDescription {
  readonly thumbprint: string;
  readonly thumbprintSecondary?: string;
  readonly x509StoreName?:
    | "AddressBook"
    | "AuthRoot"
    | "CertificateAuthority"
    | "Disallowed"
    | "My"
    | "Root"
    | "TrustedPeople"
    | "TrustedPublisher";
}

/** Client certificate details using common name. */
export interface ClientCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
  readonly isAdmin: boolean;
}

/** Client certificate details using thumbprint. */
export interface ClientCertificateThumbprint {
  readonly certificateThumbprint: string;
  readonly isAdmin: boolean;
}

/** Settings to enable AAD authentication on the cluster. */
export interface AzureActiveDirectory {
  readonly clientApplication?: string;
  readonly clusterApplication?: string;
  readonly tenantId?: string;
}

/** Diagnostics storage account configuration. */
export interface DiagnosticsStorageAccountConfig {
  readonly storageAccountName: string;
  readonly protectedAccountKeyName: string;
  readonly blobEndpoint: string;
  readonly queueEndpoint: string;
  readonly tableEndpoint: string;
}

/** Describes a node type in the cluster. */
export interface NodeTypeDescription {
  readonly name: string;
  readonly clientConnectionEndpointPort: number;
  readonly httpGatewayEndpointPort: number;
  readonly isPrimary: boolean;
  readonly vmInstanceCount: number;
  readonly applicationPorts?: EndpointRangeDescription;
  readonly ephemeralPorts?: EndpointRangeDescription;
  readonly durabilityLevel?: DurabilityLevel;
  readonly reverseProxyEndpointPort?: number;
  readonly placementProperties?: Record<string, string>;
  readonly capacities?: Record<string, string>;
}

/** Health policy used to evaluate cluster or node health. */
export interface ClusterHealthPolicy {
  readonly maxPercentUnhealthyNodes?: number;
  readonly maxPercentUnhealthyApplications?: number;
}

/** Delta health policy for the cluster. */
export interface ClusterUpgradeDeltaHealthPolicy {
  readonly maxPercentDeltaUnhealthyNodes: number;
  readonly maxPercentUpgradeDomainDeltaUnhealthyNodes: number;
  readonly maxPercentDeltaUnhealthyApplications: number;
}

/** Cluster upgrade policy. */
export interface ClusterUpgradePolicy {
  readonly upgradeReplicaSetCheckTimeout: string;
  readonly healthCheckWaitDuration: string;
  readonly healthCheckStableDuration: string;
  readonly healthCheckRetryTimeout: string;
  readonly upgradeTimeout: string;
  readonly upgradeDomainTimeout: string;
  readonly healthPolicy: ClusterHealthPolicy;
  readonly deltaHealthPolicy?: ClusterUpgradeDeltaHealthPolicy;
  readonly forceRestart?: boolean;
  readonly overrideUserUpgradePolicy?: boolean;
}

/** The cluster resource properties. */
export interface ClusterProperties {
  readonly availableClusterVersions?: readonly ClusterVersionDetails[];
  readonly azureActiveDirectory?: AzureActiveDirectory;
  readonly certificate?: CertificateDescription;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly clusterEndpoint?: string;
  readonly clusterId?: string;
  readonly clusterState?: string;
  readonly diagnosticsStorageAccountConfig?: DiagnosticsStorageAccountConfig;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly managementEndpoint: string;
  readonly nodeTypes: readonly NodeTypeDescription[];
  readonly provisioningState?: ProvisioningState;
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
  readonly vmImage?: string;
}

/** The cluster resource properties that can be updated. */
export interface ClusterPropertiesUpdateParameters {
  readonly certificate?: CertificateDescription;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly nodeTypes?: readonly NodeTypeDescription[];
  readonly reliabilityLevel?: "Bronze" | "Silver" | "Gold";
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
}

/** The cluster resource. */
export interface Cluster {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ClusterProperties;
}

/** Cluster update request. */
export interface ClusterUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: ClusterPropertiesUpdateParameters;
}

/** Cluster list results. */
export interface ClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cluster[];
}

/** The structure of the error. */
export interface ErrorModel {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one cluster resource. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly clusterName: string;
}

/** Parameters identifying one cluster version listing. */
export interface ClusterVersionParams {
  readonly location: string;
  readonly clusterVersion: string;
}

/** Parameters identifying one cluster environment listing. */
export interface EnvironmentParams {
  readonly location: string;
  readonly environment: ClusterEnvironment;
}

/** Parameters identifying one cluster version inside an environment. */
export interface EnvironmentVersionParams extends EnvironmentParams {
  readonly clusterVersion: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
const SF_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric";
const LOCATION_BASE = `${SF_BASE}/locations/{location}`;
const CLUSTER_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Service Fabric resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const clusters = await client.listClusters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceFabric/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ServiceFabric/operations", {}, undefined, options);
  }

  /** `GET .../Microsoft.ServiceFabric/clusters` — list clusters in the subscription. */
  async listClusters(options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", `${SF_BASE}/clusters`, {}, undefined, options);
  }

  /** `GET .../locations/{location}/clusterVersions` — cluster code versions by location. */
  async listClusterVersions(location: string, options: RequestOptions = {}): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>("GET", `${LOCATION_BASE}/clusterVersions`, { location }, undefined, options);
  }

  /** `GET .../locations/{location}/clusterVersions/{clusterVersion}` — versions by version. */
  async listClusterVersionsByVersion(
    params: ClusterVersionParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${LOCATION_BASE}/clusterVersions/{clusterVersion}`,
      { location: params.location, clusterVersion: params.clusterVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/environments/{environment}/clusterVersions`. */
  async listClusterVersionsByEnvironment(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      `${LOCATION_BASE}/environments/{environment}/clusterVersions`,
      { location: params.location, environment: params.environment },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environment}/clusterVersions/{clusterVersion}`. */
  async getClusterVersion(
    params: EnvironmentVersionParams,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsResult> {
    return this.request<ClusterCodeVersionsResult>(
      "GET",
      `${LOCATION_BASE}/environments/{environment}/clusterVersions/{clusterVersion}`,
      { location: params.location, environment: params.environment, clusterVersion: params.clusterVersion },
      undefined,
      options
    );
  }

  /** `GET .../clusters/{clusterName}` — get one cluster resource. */
  async getCluster(params: ClusterParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_BASE, { ...params }, undefined, options);
  }

  /** `PUT .../clusters/{clusterName}` — create a cluster resource (long running). */
  async createCluster(params: ClusterParams, body: Cluster, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_BASE, { ...params }, body, options);
  }

  /** `PATCH .../clusters/{clusterName}` — update cluster configuration (long running). */
  async updateCluster(
    params: ClusterParams,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_BASE, { ...params }, body, options);
  }

  /** `DELETE .../clusters/{clusterName}` — delete a cluster resource. */
  async deleteCluster(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CLUSTER_BASE, { ...params }, undefined, options);
  }

  /** `GET .../resourcegroups/{resourceGroupName}/.../clusters` — clusters in a resource group. */
  async listClustersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      { resourceGroupName },
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
