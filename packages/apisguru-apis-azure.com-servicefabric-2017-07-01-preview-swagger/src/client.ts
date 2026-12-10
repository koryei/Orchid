/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric resource provider
 * API (`apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger`).
 *
 * Cluster and runtime-version management over Azure Resource Manager, using
 * only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Service Fabric OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabric/operations", operationId: "Operations_List" },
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
    operationId: "ClusterVersions_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
    operationId: "ClusterVersions_ListByEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
    operationId: "ClusterVersions_GetByEnvironment",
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

/** Port range used by a node type. */
export interface EndpointRangeDescription {
  readonly endPort: number;
  readonly startPort: number;
}

/** Certificate details for the cluster. */
export interface CertificateDescription {
  readonly thumbprint: string;
  readonly thumbprintSecondary?: string;
  readonly x509StoreName?: string;
}

/** Client certificate identified by common name. */
export interface ClientCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
  readonly isAdmin: boolean;
}

/** Client certificate identified by thumbprint. */
export interface ClientCertificateThumbprint {
  readonly certificateThumbprint: string;
  readonly isAdmin: boolean;
}

/** Diagnostics storage account configuration. */
export interface DiagnosticsStorageAccountConfig {
  readonly blobEndpoint: string;
  readonly protectedAccountKeyName: string;
  readonly queueEndpoint: string;
  readonly storageAccountName: string;
  readonly tableEndpoint: string;
}

/** One custom fabric setting parameter. */
export interface SettingsParameterDescription {
  readonly name: string;
  readonly value: string;
}

/** One custom fabric settings section. */
export interface SettingsSectionDescription {
  readonly name: string;
  readonly parameters: readonly SettingsParameterDescription[];
}

/** Node type of the cluster. */
export interface NodeTypeDescription {
  readonly applicationPorts?: EndpointRangeDescription;
  readonly capacities?: Readonly<Record<string, string>>;
  readonly clientConnectionEndpointPort: number;
  readonly durabilityLevel?: string;
  readonly ephemeralPorts?: EndpointRangeDescription;
  readonly httpGatewayEndpointPort: number;
  readonly isPrimary: boolean;
  readonly name: string;
  readonly placementProperties?: Readonly<Record<string, string>>;
  readonly reverseProxyEndpointPort?: number;
  readonly vmInstanceCount: number;
}

/** Cluster health policy. */
export interface ClusterHealthPolicy {
  readonly maxPercentUnhealthyApplications?: number;
  readonly maxPercentUnhealthyNodes?: number;
}

/** Cluster upgrade delta health policy. */
export interface ClusterUpgradeDeltaHealthPolicy {
  readonly maxPercentDeltaUnhealthyApplications: number;
  readonly maxPercentDeltaUnhealthyNodes: number;
  readonly maxPercentUpgradeDomainDeltaUnhealthyNodes: number;
}

/** Cluster upgrade policy. */
export interface ClusterUpgradePolicy {
  readonly deltaHealthPolicy?: ClusterUpgradeDeltaHealthPolicy;
  readonly forceRestart?: boolean;
  readonly healthCheckRetryTimeout: string;
  readonly healthCheckStableDuration: string;
  readonly healthCheckWaitDuration: string;
  readonly healthPolicy: ClusterHealthPolicy;
  readonly upgradeDomainTimeout: string;
  readonly upgradeReplicaSetCheckTimeout: string;
  readonly upgradeTimeout: string;
}

/** Azure Active Directory settings of the cluster. */
export interface AzureActiveDirectory {
  readonly clientApplication?: string;
  readonly clusterApplication?: string;
  readonly tenantId?: string;
}

/** Cluster version details. */
export interface ClusterVersionDetails {
  readonly codeVersion?: string;
  readonly environment?: string;
  readonly supportExpiryUtc?: string;
}

/** Cluster resource properties. */
export interface ClusterProperties {
  readonly addOnFeatures?: readonly string[];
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
  readonly provisioningState?: string;
  readonly reliabilityLevel?: string;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: string;
  readonly vmImage?: string;
}

/** Cluster resource. */
export interface Cluster {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: ClusterProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Cluster list result. */
export interface ClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cluster[];
}

/** Cluster properties accepted by a PATCH operation. */
export interface ClusterPropertiesUpdateParameters {
  readonly addOnFeatures?: readonly string[];
  readonly certificate?: CertificateDescription;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly nodeTypes?: readonly NodeTypeDescription[];
  readonly reliabilityLevel?: string;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: string;
}

/** Cluster update request body. */
export interface ClusterUpdateParameters {
  readonly properties?: ClusterPropertiesUpdateParameters;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Service Fabric runtime version result. */
export interface ClusterCodeVersionsResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ClusterVersionDetails;
  readonly type?: string;
}

/** Service Fabric runtime version list result. */
export interface ClusterCodeVersionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ClusterCodeVersionsResult[];
}

/** Display information of an operation. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Service Fabric resource provider operation. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Operation list result. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** Error payload returned by the resource provider. */
export interface ErrorModel {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link ServiceFabricClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-07-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2017-07-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Service Fabric resource provider API.
 *
 * @example
 * const client = new ServiceFabricClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listClusters(subscriptionId);
 */
export class ServiceFabricClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.ServiceFabric/operations` - lists all available resource provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ServiceFabric/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters` - lists every cluster of the subscription. */
  async listClusters(subscriptionId: string, options: RequestOptions = {}): Promise<ClusterListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters", {
      subscriptionId,
    });
    return this.send<ClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions`. */
  async listClusterVersions(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      { subscriptionId, location }
    );
    return this.send<ClusterCodeVersionsListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}`. */
  async getClusterVersion(
    subscriptionId: string,
    location: string,
    clusterVersion: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      { subscriptionId, location, clusterVersion }
    );
    return this.send<ClusterCodeVersionsListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions`. */
  async listClusterVersionsByEnvironment(
    subscriptionId: string,
    location: string,
    environment: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      { subscriptionId, location, environment }
    );
    return this.send<ClusterCodeVersionsListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`. */
  async getClusterVersionByEnvironment(
    subscriptionId: string,
    location: string,
    environment: string,
    clusterVersion: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      { subscriptionId, location, environment, clusterVersion }
    );
    return this.send<ClusterCodeVersionsListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`. */
  async deleteCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`. */
  async getCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`. */
  async updateCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`. */
  async createCluster(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`. */
  async listClustersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ClusterListResult>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ServiceFabricClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceFabricClient {
  return new ServiceFabricClient(options);
}
