/**
 * Zero-dependency TypeScript SDK for the Azure Container Service OpenShift
 * managed clusters management API
 * (`apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-04-30-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters",
    operationId: "OpenShiftManagedClusters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
    operationId: "OpenShiftManagedClusters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    operationId: "OpenShiftManagedClusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    operationId: "OpenShiftManagedClusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    operationId: "OpenShiftManagedClusters_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    operationId: "OpenShiftManagedClusters_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Operating system type of a cluster node. */
export type OSType = "Linux" | "Windows";

/** Role of an OpenShift agent pool. */
export type OpenShiftAgentPoolProfileRole = "compute" | "infra";

/** Size of the OpenShift VMs. */
export type OpenShiftContainerServiceVMSize = string;

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Used for establishing the purchase context of any 3rd Party artifact. */
export interface PurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** Represents the OpenShift networking configuration. */
export interface NetworkProfile {
  readonly peerVnetId?: string;
  readonly vnetCidr?: string;
  readonly vnetId?: string;
}

/** Defines the configuration of the OpenShift cluster VMs. */
export interface OpenShiftManagedClusterAgentPoolProfile {
  readonly count: number;
  readonly name: string;
  readonly osType?: OSType;
  readonly role?: OpenShiftAgentPoolProfileRole;
  readonly subnetCidr?: string;
  readonly vmSize: OpenShiftContainerServiceVMSize;
}

/** OpenShiftManagedClusterMasterPoolProfile contains configuration for OpenShift master VMs. */
export interface OpenShiftManagedClusterMasterPoolProfile {
  readonly count: number;
  readonly name?: string;
  readonly osType?: OSType;
  readonly subnetCidr?: string;
  readonly vmSize: OpenShiftContainerServiceVMSize;
}

/** Structure for any identity provider. */
export interface OpenShiftManagedClusterBaseIdentityProvider {
  readonly kind: string;
}

/** Defines the Identity provider for MS AAD. */
export interface OpenShiftManagedClusterAADIdentityProvider extends OpenShiftManagedClusterBaseIdentityProvider {
  readonly clientId?: string;
  readonly customerAdminGroupId?: string;
  readonly secret?: string;
  readonly tenantId?: string;
}

/** Defines the configuration of an identity provider. */
export interface OpenShiftManagedClusterIdentityProvider {
  readonly name?: string;
  readonly provider?: OpenShiftManagedClusterBaseIdentityProvider;
}

/** Defines all possible authentication profiles for the OpenShift cluster. */
export interface OpenShiftManagedClusterAuthProfile {
  readonly identityProviders?: readonly OpenShiftManagedClusterIdentityProvider[];
}

/** Represents an OpenShift router. */
export interface OpenShiftRouterProfile {
  readonly fqdn?: string;
  readonly name?: string;
  readonly publicSubdomain?: string;
}

/** Properties of the OpenShift managed cluster. */
export interface OpenShiftManagedClusterProperties {
  readonly agentPoolProfiles?: readonly OpenShiftManagedClusterAgentPoolProfile[];
  readonly authProfile?: OpenShiftManagedClusterAuthProfile;
  readonly clusterVersion?: string;
  readonly fqdn?: string;
  readonly masterPoolProfile?: OpenShiftManagedClusterMasterPoolProfile;
  readonly networkProfile?: NetworkProfile;
  readonly openShiftVersion: string;
  readonly provisioningState?: string;
  readonly publicHostname?: string;
  readonly routerProfiles?: readonly OpenShiftRouterProfile[];
}

/** OpenShift managed cluster. */
export interface OpenShiftManagedCluster extends Resource {
  readonly plan?: PurchasePlan;
  readonly properties?: OpenShiftManagedClusterProperties;
}

/** The response from the List OpenShift Managed Clusters operation. */
export interface OpenShiftManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly OpenShiftManagedCluster[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Parameters identifying one OpenShift managed cluster. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly resourceName: string;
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
const DEFAULT_API_VERSION = "2019-04-30";
const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const CLUSTER_PATH = `${GROUP_PATH}/{resourceName}`;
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
 * Typed client for the Azure Container Service OpenShift managed clusters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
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

  /** `GET .../openShiftManagedClusters` — list OpenShift managed clusters in the subscription. */
  async listClusters(options: RequestOptions = {}): Promise<OpenShiftManagedClusterListResult> {
    return this.request<OpenShiftManagedClusterListResult>(
      "GET",
      PROVIDER_PATH,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../openShiftManagedClusters` — list clusters in a resource group. */
  async listClustersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedClusterListResult> {
    return this.request<OpenShiftManagedClusterListResult>(
      "GET",
      GROUP_PATH,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../openShiftManagedClusters/{resourceName}` — get one OpenShift managed cluster. */
  async getCluster(params: ClusterParams, options: RequestOptions = {}): Promise<OpenShiftManagedCluster> {
    return this.request<OpenShiftManagedCluster>(
      "GET",
      CLUSTER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../openShiftManagedClusters/{resourceName}` — create or update a cluster (long running). */
  async createOrUpdateCluster(
    params: ClusterParams,
    body: OpenShiftManagedCluster,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    return this.request<OpenShiftManagedCluster>(
      "PUT",
      CLUSTER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../openShiftManagedClusters/{resourceName}` — update cluster tags (long running). */
  async updateClusterTags(
    params: ClusterParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    return this.request<OpenShiftManagedCluster>(
      "PATCH",
      CLUSTER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../openShiftManagedClusters/{resourceName}` — delete a cluster (long running). */
  async deleteCluster(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      CLUSTER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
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
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
