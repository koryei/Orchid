/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters API (`apisguru-apis-azure.com-containerservice-managedclusters-2019-02-01-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools",
    operationId: "AgentPools_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
    operationId: "AgentPools_CreateOrUpdate",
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

/** Tags attached to an Azure resource. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Generic Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** A managed Kubernetes cluster. */
export interface ManagedCluster extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Page of managed clusters. */
export interface ManagedClusterListResult {
  readonly value?: readonly ManagedCluster[];
  readonly nextLink?: string;
}

/** An agent pool belonging to a managed cluster. */
export interface AgentPool extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Page of agent pools. */
export interface AgentPoolListResult {
  readonly value?: readonly AgentPool[];
  readonly nextLink?: string;
}

/** One compute operation description. */
export interface OperationValue {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: Record<string, unknown>;
}

/** Page of compute operations. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** Azure AD integration attributes for a managed cluster. */
export interface ManagedClusterAADProfile {
  clientAppID: string;
  serverAppID: string;
  serverAppSecret?: string;
  tenantID?: string;
}

/** Service principal identity used by a managed cluster. */
export interface ManagedClusterServicePrincipalProfile {
  clientId: string;
  secret?: string;
}

/** Access profile payload returned for a role. */
export interface ManagedClusterAccessProfile extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** One kubeconfig entry. */
export interface CredentialResult {
  readonly name?: string;
  readonly value?: string;
}

/** Credential response for admin/user kubeconfigs. */
export interface CredentialResults {
  readonly kubeconfigs?: readonly CredentialResult[];
}

/** Upgrade profile of a managed cluster. */
export interface ManagedClusterUpgradeProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version query value (default `2019-02-01`). */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameter shared by every operation of this API. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for managed cluster operations. */
export interface ManagedClusterParams extends ResourceGroupParams {
  resourceName: string;
}

/** Path parameters for agent pool operations. */
export interface AgentPoolParams extends ResourceGroupParams {
  managedClusterName: string;
  agentPoolName: string;
}

/** Path parameters for the access profile credential operation. */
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
const DEFAULT_API_VERSION = "2019-02-01";
const CLUSTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER = `${CLUSTERS}/{resourceName}`;
const AGENT_POOLS = `${CLUSTERS}/{managedClusterName}/agentPools`;
const AGENT_POOL = `${AGENT_POOLS}/{agentPoolName}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * const client = new OrchidClient({ token, subscriptionId: "sub-1" });
 * const clusters = await client.listManagedClusters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ContainerService/operations` — list compute operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ContainerService/operations", {
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`. */
  async listManagedClusters(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      { subscriptionId: params.subscriptionId ?? this.subscriptionId }
    );
    return this.request<ManagedClusterListResult>("GET", path, { options });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`. */
  async listManagedClustersByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterListResult> {
    const path = fillPath(CLUSTERS, this.clusterPathParams(params));
    return this.request<ManagedClusterListResult>("GET", path, { options });
  }

  /** `GET .../managedClusters/{managedClusterName}/agentPools`. */
  async listAgentPools(
    params: ResourceGroupParams & { managedClusterName: string },
    options: RequestOptions = {}
  ): Promise<AgentPoolListResult> {
    const path = fillPath(AGENT_POOLS, {
      ...this.clusterPathParams(params),
      managedClusterName: params.managedClusterName,
    });
    return this.request<AgentPoolListResult>("GET", path, { options });
  }

  /** `GET .../managedClusters/{managedClusterName}/agentPools/{agentPoolName}`. */
  async getAgentPool(params: AgentPoolParams, options: RequestOptions = {}): Promise<AgentPool> {
    return this.request<AgentPool>("GET", fillPath(AGENT_POOL, this.agentPoolPathParams(params)), { options });
  }

  /** `PUT .../managedClusters/{managedClusterName}/agentPools/{agentPoolName}`. */
  async createOrUpdateAgentPool(
    params: AgentPoolParams,
    body: AgentPool,
    options: RequestOptions = {}
  ): Promise<AgentPool> {
    return this.request<AgentPool>("PUT", fillPath(AGENT_POOL, this.agentPoolPathParams(params)), {
      body,
      options,
    });
  }

  /** `DELETE .../managedClusters/{managedClusterName}/agentPools/{agentPoolName}`. */
  async deleteAgentPool(params: AgentPoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fillPath(AGENT_POOL, this.agentPoolPathParams(params)), {
      options,
    });
  }

  /** `GET .../managedClusters/{resourceName}`. */
  async getManagedCluster(params: ManagedClusterParams, options: RequestOptions = {}): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("GET", fillPath(CLUSTER, this.managedClusterPathParams(params)), {
      options,
    });
  }

  /** `PUT .../managedClusters/{resourceName}`. */
  async createOrUpdateManagedCluster(
    params: ManagedClusterParams,
    body: ManagedCluster,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("PUT", fillPath(CLUSTER, this.managedClusterPathParams(params)), {
      body,
      options,
    });
  }

  /** `PATCH .../managedClusters/{resourceName}`. */
  async updateManagedClusterTags(
    params: ManagedClusterParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ManagedCluster> {
    return this.request<ManagedCluster>("PATCH", fillPath(CLUSTER, this.managedClusterPathParams(params)), {
      body,
      options,
    });
  }

  /** `DELETE .../managedClusters/{resourceName}`. */
  async deleteManagedCluster(params: ManagedClusterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fillPath(CLUSTER, this.managedClusterPathParams(params)), {
      options,
    });
  }

  /** `POST .../managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`. */
  async getAccessProfile(
    params: AccessProfileParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterAccessProfile> {
    const path = fillPath(`${CLUSTER}/accessProfiles/{roleName}/listCredential`, {
      ...this.managedClusterPathParams(params),
      roleName: params.roleName,
    });
    return this.request<ManagedClusterAccessProfile>("POST", path, { options });
  }

  /** `POST .../managedClusters/{resourceName}/listClusterAdminCredential`. */
  async listClusterAdminCredentials(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    const path = fillPath(`${CLUSTER}/listClusterAdminCredential`, this.managedClusterPathParams(params));
    return this.request<CredentialResults>("POST", path, { options });
  }

  /** `POST .../managedClusters/{resourceName}/listClusterUserCredential`. */
  async listClusterUserCredentials(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<CredentialResults> {
    const path = fillPath(`${CLUSTER}/listClusterUserCredential`, this.managedClusterPathParams(params));
    return this.request<CredentialResults>("POST", path, { options });
  }

  /** `POST .../managedClusters/{resourceName}/resetAADProfile`. */
  async resetAADProfile(
    params: ManagedClusterParams,
    body: ManagedClusterAADProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", fillPath(`${CLUSTER}/resetAADProfile`, this.managedClusterPathParams(params)), {
      body,
      options,
    });
  }

  /** `POST .../managedClusters/{resourceName}/resetServicePrincipalProfile`. */
  async resetServicePrincipalProfile(
    params: ManagedClusterParams,
    body: ManagedClusterServicePrincipalProfile,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      fillPath(`${CLUSTER}/resetServicePrincipalProfile`, this.managedClusterPathParams(params)),
      { body, options }
    );
  }

  /** `GET .../managedClusters/{resourceName}/upgradeProfiles/default`. */
  async getUpgradeProfile(
    params: ManagedClusterParams,
    options: RequestOptions = {}
  ): Promise<ManagedClusterUpgradeProfile> {
    const path = fillPath(`${CLUSTER}/upgradeProfiles/default`, this.managedClusterPathParams(params));
    return this.request<ManagedClusterUpgradeProfile>("GET", path, { options });
  }

  private clusterPathParams(params: ResourceGroupParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    };
  }

  private managedClusterPathParams(params: ManagedClusterParams): Record<string, string | undefined> {
    return { ...this.clusterPathParams(params), resourceName: params.resourceName };
  }

  private agentPoolPathParams(params: AgentPoolParams): Record<string, string | undefined> {
    return {
      ...this.clusterPathParams(params),
      managedClusterName: params.managedClusterName,
      agentPoolName: params.agentPoolName,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; options?: RequestOptions }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
