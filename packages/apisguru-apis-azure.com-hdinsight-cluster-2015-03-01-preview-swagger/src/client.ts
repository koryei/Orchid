/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Management API
 * (`apisguru-apis-azure.com-hdinsight-cluster-2015-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { ClusterParams, ClusterRoleParams, PathValue, QueryValue } from "./params";

export type { ClusterParams, ClusterRoleParams, PathValue, QueryValue };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTERS_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/clusters";
const CLUSTERS_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters";
const CLUSTER =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CLUSTERS_SUBSCRIPTION, operationId: "Clusters_List" },
  { method: "GET", path: CLUSTERS_RESOURCE_GROUP, operationId: "Clusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER, operationId: "Clusters_Create" },
  { method: "POST", path: `${CLUSTER}/getGatewaySettings`, operationId: "Clusters_GetGatewaySettings" },
  { method: "POST", path: `${CLUSTER}/roles/{roleName}/resize`, operationId: "Clusters_Resize" },
  { method: "POST", path: `${CLUSTER}/rotatediskencryptionkey`, operationId: "Clusters_RotateDiskEncryptionKey" },
  { method: "POST", path: `${CLUSTER}/updateGatewaySettings`, operationId: "Clusters_UpdateGatewaySettings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** The type of operating system installed on the cluster nodes. */
export type OsType = "Windows" | "Linux";

/** The pricing tier of the cluster. */
export type Tier = "Standard" | "Premium";

/** Provisioning state reported by the HDInsight resource provider. */
export type ProvisioningState = "InProgress" | "Failed" | "Succeeded" | "Canceled" | "Deleting";

/** The cluster definition (blueprint, component versions and configuration). */
export interface ClusterDefinition {
  readonly blueprint?: string;
  readonly componentVersion?: Record<string, string>;
  readonly configurations?: Record<string, unknown>;
  readonly kind?: string;
}

/** Hardware profile of a cluster role. */
export interface HardwareProfile {
  readonly vmSize?: string;
}

/** One SSH public key for the cluster nodes. */
export interface SshPublicKey {
  readonly certificateData?: string;
}

/** The list of SSH public keys. */
export interface SshProfile {
  readonly publicKeys?: readonly SshPublicKey[];
}

/** The ssh username, password and ssh public key. */
export interface LinuxOperatingSystemProfile {
  readonly password?: string;
  readonly sshProfile?: SshProfile;
  readonly username?: string;
}

/** The Linux operating system profile. */
export interface OsProfile {
  readonly linuxOperatingSystemProfile?: LinuxOperatingSystemProfile;
}

/** Data disk groups attached to a role. */
export interface DataDisksGroups {
  readonly diskSizeGB?: number;
  readonly disksPerNode?: number;
  readonly storageAccountType?: string;
}

/** Virtual network properties of a role. */
export interface VirtualNetworkProfile {
  readonly id?: string;
  readonly subnet?: string;
}

/** Load-based autoscale capacity. */
export interface AutoscaleCapacity {
  readonly maxInstanceCount?: number;
  readonly minInstanceCount?: number;
}

/** Time and capacity of a schedule-based autoscale rule. */
export interface AutoscaleTimeAndCapacity {
  readonly maxInstanceCount?: number;
  readonly minInstanceCount?: number;
  readonly time?: string;
}

/** One schedule-based autoscale rule. */
export interface AutoscaleSchedule {
  readonly days?: readonly string[];
  readonly timeAndCapacity?: AutoscaleTimeAndCapacity;
}

/** Schedule-based autoscale parameters. */
export interface AutoscaleRecurrence {
  readonly schedule?: readonly AutoscaleSchedule[];
  readonly timeZone?: string;
}

/** The autoscale request parameters. */
export interface Autoscale {
  readonly capacity?: AutoscaleCapacity;
  readonly recurrence?: AutoscaleRecurrence;
}

/** A script action attached to a role at creation time. */
export interface ScriptActionOnRole {
  readonly name: string;
  readonly uri: string;
  readonly parameters: string;
}

/** Describes a role on the cluster. */
export interface Role {
  readonly autoscale?: Autoscale;
  readonly dataDisksGroups?: readonly DataDisksGroups[];
  readonly hardwareProfile?: HardwareProfile;
  readonly minInstanceCount?: number;
  readonly name?: string;
  readonly osProfile?: OsProfile;
  readonly scriptActions?: readonly ScriptActionOnRole[];
  readonly targetInstanceCount?: number;
  readonly virtualNetworkProfile?: VirtualNetworkProfile;
}

/** Describes the compute profile. */
export interface ComputeProfile {
  readonly roles?: readonly Role[];
}

/** One storage account attached to the cluster. */
export interface StorageAccount {
  readonly container?: string;
  readonly fileSystem?: string;
  readonly isDefault?: boolean;
  readonly key?: string;
  readonly msiResourceId?: string;
  readonly name?: string;
  readonly resourceId?: string;
}

/** The storage profile. */
export interface StorageProfile {
  readonly storageaccounts?: readonly StorageAccount[];
}

/** AAD security group information for the Kafka REST proxy. */
export interface ClientGroupInfo {
  readonly groupId?: string;
  readonly groupName?: string;
}

/** Kafka REST proxy configuration. */
export interface KafkaRestProperties {
  readonly clientGroupInfo?: ClientGroupInfo;
}

/** Disk encryption properties. */
export interface DiskEncryptionProperties {
  readonly encryptionAlgorithm?: "RSA-OAEP" | "RSA-OAEP-256" | "RSA1_5";
  readonly keyName?: string;
  readonly keyVersion?: string;
  readonly msiResourceId?: string;
  readonly vaultUri?: string;
}

/** Security profile holding the SSH public key and domain settings. */
export interface SecurityProfile {
  readonly aaddsResourceId?: string;
  readonly clusterUsersGroupDNs?: readonly string[];
  readonly directoryType?: "ActiveDirectory";
  readonly domain?: string;
  readonly domainUserPassword?: string;
  readonly domainUsername?: string;
  readonly ldapsUrls?: readonly string[];
  readonly msiResourceId?: string;
  readonly organizationalUnitDN?: string;
}

/** Identity for the cluster. */
export interface ClusterIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly userAssignedIdentities?: Record<string, { clientId?: string; principalId?: string }>;
}

/** An error message associated with the cluster. */
export interface Errors {
  readonly code?: string;
  readonly message?: string;
}

/** Connectivity endpoint of the cluster. */
export interface ConnectivityEndpoint {
  readonly location?: string;
  readonly name?: string;
  readonly port?: number;
  readonly protocol?: string;
}

/** Quota properties for the cluster. */
export interface QuotaInfo {
  readonly coresUsed?: number;
}

/** The properties of a cluster as returned by GET. */
export interface ClusterGetProperties {
  readonly clusterDefinition: ClusterDefinition;
  readonly clusterState?: string;
  readonly clusterVersion?: string;
  readonly computeProfile?: ComputeProfile;
  readonly connectivityEndpoints?: readonly ConnectivityEndpoint[];
  readonly createdDate?: string;
  readonly diskEncryptionProperties?: DiskEncryptionProperties;
  readonly errors?: readonly Errors[];
  readonly kafkaRestProperties?: KafkaRestProperties;
  readonly osType?: OsType;
  readonly provisioningState?: ProvisioningState;
  readonly quotaInfo?: QuotaInfo;
  readonly securityProfile?: SecurityProfile;
  readonly tier?: Tier;
}

/** The HDInsight cluster resource. */
export interface Cluster {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly identity?: ClusterIdentity;
  readonly properties?: ClusterGetProperties;
}

/** The List Cluster operation response. */
export interface ClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cluster[];
}

/** The create cluster request properties. */
export interface ClusterCreateProperties {
  readonly clusterDefinition?: ClusterDefinition;
  readonly clusterVersion?: string;
  readonly computeProfile?: ComputeProfile;
  readonly diskEncryptionProperties?: DiskEncryptionProperties;
  readonly kafkaRestProperties?: KafkaRestProperties;
  readonly osType?: OsType;
  readonly securityProfile?: SecurityProfile;
  readonly storageProfile?: StorageProfile;
  readonly tier?: Tier;
}

/** The CreateCluster request parameters. */
export interface ClusterCreateParametersExtended {
  readonly identity?: ClusterIdentity;
  readonly location?: string;
  readonly properties?: ClusterCreateProperties;
  readonly tags?: Record<string, string>;
}

/** The PatchCluster request parameters. */
export interface ClusterPatchParameters {
  readonly tags?: Record<string, string> | null;
}

/** The Resize Cluster request parameters. */
export interface ClusterResizeParameters {
  readonly targetInstanceCount?: number;
}

/** The disk encryption rotation request parameters. */
export interface ClusterDiskEncryptionParameters {
  readonly keyName?: string;
  readonly keyVersion?: string;
  readonly vaultUri?: string;
}

/** The update gateway settings request parameters. */
export interface UpdateGatewaySettingsParameters {
  readonly "restAuthCredential.isEnabled"?: boolean;
  readonly "restAuthCredential.password"?: string;
  readonly "restAuthCredential.username"?: string;
}

/** Gateway settings of a cluster. */
export interface GatewaySettings {
  readonly "restAuthCredential.isEnabled"?: string;
  readonly "restAuthCredential.password"?: string;
  readonly "restAuthCredential.username"?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Bearer token, or a function returning one (called once per request). */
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
  readonly subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2015-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\u0000")) {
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
 * Typed client for the Azure HDInsight Management API.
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

  constructor(options: ClientOptions = {}) {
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

  /** Build an absolute URL for a known endpoint path template. */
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/clusters` */
  async listClusters(options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", CLUSTERS_SUBSCRIPTION, this.path(options), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters` */
  async listClustersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      CLUSTERS_RESOURCE_GROUP,
      this.path(options, { resourceGroupName }),
      undefined,
      options
    );
  }

  /** `GET .../clusters/{clusterName}` */
  async getCluster(params: ClusterParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER, this.path(options, clusterPath(params)), undefined, options);
  }

  /** `PUT .../clusters/{clusterName}` (long running operation). */
  async createCluster(
    params: ClusterParams,
    body: ClusterCreateParametersExtended,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER, this.path(options, clusterPath(params)), body, options);
  }

  /** `PATCH .../clusters/{clusterName}` */
  async updateCluster(
    params: ClusterParams,
    body: ClusterPatchParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER, this.path(options, clusterPath(params)), body, options);
  }

  /** `DELETE .../clusters/{clusterName}` (long running operation). */
  async deleteCluster(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CLUSTER, this.path(options, clusterPath(params)), undefined, options);
  }

  /** `POST .../clusters/{clusterName}/getGatewaySettings` */
  async getGatewaySettings(params: ClusterParams, options: RequestOptions = {}): Promise<GatewaySettings> {
    return this.request<GatewaySettings>(
      "POST",
      `${CLUSTER}/getGatewaySettings`,
      this.path(options, clusterPath(params)),
      undefined,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/roles/{roleName}/resize` (long running operation). */
  async resizeCluster(
    params: ClusterRoleParams,
    body: ClusterResizeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${CLUSTER}/roles/{roleName}/resize`,
      this.path(options, { ...clusterPath(params), roleName: params.roleName }),
      body,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/rotatediskencryptionkey` (long running operation). */
  async rotateDiskEncryptionKey(
    params: ClusterParams,
    body: ClusterDiskEncryptionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${CLUSTER}/rotatediskencryptionkey`,
      this.path(options, clusterPath(params)),
      body,
      options
    );
  }

  /** `POST .../clusters/{clusterName}/updateGatewaySettings` (long running operation). */
  async updateGatewaySettings(
    params: ClusterParams,
    body: UpdateGatewaySettingsParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${CLUSTER}/updateGatewaySettings`,
      this.path(options, clusterPath(params)),
      body,
      options
    );
  }

  private path(options: RequestOptions, params: Record<string, PathValue> = {}): Record<string, PathValue> {
    return { ...params, subscriptionId: options.subscriptionId ?? this.subscriptionId };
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

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => controller.abort(), this.timeoutMs);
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

function clusterPath(params: ClusterParams): Record<string, PathValue> {
  return { resourceGroupName: params.resourceGroupName, clusterName: params.clusterName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
