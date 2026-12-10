/**
 * Zero-dependency TypeScript SDK for the Azure Container Service managed
 * clusters API (`apisguru-apis-azure.com-containerservice-managedclusters-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "/providers/Microsoft.ContainerService";
const CLUSTERS = `${RESOURCE_GROUP}${PROVIDER}/managedClusters`;
const CLUSTER = `${CLUSTERS}/{resourceName}`;
const AGENT_POOL = `${CLUSTER}/agentPools/{agentPoolName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION}${PROVIDER}/managedClusters`, operationId: "ManagedClusters_List" },
  {
    method: "GET",
    path: CLUSTERS,
    operationId: "ManagedClusters_ListByResourceGroup",
  },
  { method: "DELETE", path: CLUSTER, operationId: "ManagedClusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "ManagedClusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "ManagedClusters_UpdateTags" },
  { method: "PUT", path: CLUSTER, operationId: "ManagedClusters_CreateOrUpdate" },
  {
    method: "POST",
    path: `${CLUSTER}/accessProfiles/{roleName}/listCredential`,
    operationId: "ManagedClusters_GetAccessProfile",
  },
  { method: "GET", path: `${CLUSTER}/agentPools`, operationId: "AgentPools_List" },
  { method: "DELETE", path: AGENT_POOL, operationId: "AgentPools_Delete" },
  { method: "GET", path: AGENT_POOL, operationId: "AgentPools_Get" },
  { method: "PUT", path: AGENT_POOL, operationId: "AgentPools_CreateOrUpdate" },
  {
    method: "GET",
    path: `${AGENT_POOL}/upgradeProfiles/default`,
    operationId: "AgentPools_GetUpgradeProfile",
  },
  {
    method: "GET",
    path: `${CLUSTER}/availableAgentPoolVersions`,
    operationId: "AgentPools_GetAvailableAgentPoolVersions",
  },
  {
    method: "POST",
    path: `${CLUSTER}/listClusterAdminCredential`,
    operationId: "ManagedClusters_ListClusterAdminCredentials",
  },
  {
    method: "POST",
    path: `${CLUSTER}/listClusterMonitoringUserCredential`,
    operationId: "ManagedClusters_ListClusterMonitoringUserCredentials",
  },
  {
    method: "POST",
    path: `${CLUSTER}/listClusterUserCredential`,
    operationId: "ManagedClusters_ListClusterUserCredentials",
  },
  { method: "POST", path: `${CLUSTER}/resetAADProfile`, operationId: "ManagedClusters_ResetAADProfile" },
  {
    method: "POST",
    path: `${CLUSTER}/resetServicePrincipalProfile`,
    operationId: "ManagedClusters_ResetServicePrincipalProfile",
  },
  {
    method: "POST",
    path: `${CLUSTER}/rotateClusterCertificates`,
    operationId: "ManagedClusters_RotateClusterCertificates",
  },
  {
    method: "GET",
    path: `${CLUSTER}/upgradeProfiles/default`,
    operationId: "ManagedClusters_GetUpgradeProfile",
  },
];

/** A decoded JSON object returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-01`. */
  apiVersion?: string;
  /** Bearer token forwarded as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Container Service managed clusters API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listManagedClusters("subid1");
 */
export class OrchidClient {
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
    if (path.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new Error("Invalid path segment (traversal blocked)");
    }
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

  /** `GET /providers/Microsoft.ContainerService/operations` — list container service operations. */
  listOperations(options: RequestOptions = {}): Promise<JsonObject> {
    return this.send("GET", `${PROVIDER}/operations`, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedClusters` — list clusters in a subscription. */
  listManagedClusters(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send(
      "GET",
      `${SUBSCRIPTION}${PROVIDER}/managedClusters`,
      { subscriptionId },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../managedClusters` — list clusters in a resource group. */
  listManagedClustersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", CLUSTERS, { subscriptionId, resourceGroupName }, options);
  }

  /** `GET .../managedClusters/{resourceName}` — get one managed cluster. */
  getManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", CLUSTER, { subscriptionId, resourceGroupName, resourceName }, options);
  }

  /** `PUT .../managedClusters/{resourceName}` — create or update a managed cluster. */
  createOrUpdateManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "PUT",
      CLUSTER,
      { subscriptionId, resourceGroupName, resourceName },
      options,
      {},
      body
    );
  }

  /** `PATCH .../managedClusters/{resourceName}` — update the tags of a managed cluster. */
  updateManagedClusterTags(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "PATCH",
      CLUSTER,
      { subscriptionId, resourceGroupName, resourceName },
      options,
      {},
      body
    );
  }

  /** `DELETE .../managedClusters/{resourceName}` — delete a managed cluster. */
  deleteManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.send(
      "DELETE",
      CLUSTER,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `POST .../accessProfiles/{roleName}/listCredential` — get an access profile for a role. */
  getAccessProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    roleName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "POST",
      `${CLUSTER}/accessProfiles/{roleName}/listCredential`,
      { subscriptionId, resourceGroupName, resourceName, roleName },
      options
    );
  }

  /** `GET .../agentPools` — list agent pools of a managed cluster. */
  listAgentPools(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "GET",
      `${CLUSTER}/agentPools`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `GET .../agentPools/{agentPoolName}` — get one agent pool. */
  getAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "GET",
      AGENT_POOL,
      { subscriptionId, resourceGroupName, resourceName, agentPoolName },
      options
    );
  }

  /** `PUT .../agentPools/{agentPoolName}` — create or update an agent pool. */
  createOrUpdateAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "PUT",
      AGENT_POOL,
      { subscriptionId, resourceGroupName, resourceName, agentPoolName },
      options,
      {},
      body
    );
  }

  /** `DELETE .../agentPools/{agentPoolName}` — delete an agent pool. */
  deleteAgentPool(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.send(
      "DELETE",
      AGENT_POOL,
      { subscriptionId, resourceGroupName, resourceName, agentPoolName },
      options
    );
  }

  /** `GET .../agentPools/{agentPoolName}/upgradeProfiles/default` — agent pool upgrade profile. */
  getAgentPoolUpgradeProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    agentPoolName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "GET",
      `${AGENT_POOL}/upgradeProfiles/default`,
      { subscriptionId, resourceGroupName, resourceName, agentPoolName },
      options
    );
  }

  /** `GET .../availableAgentPoolVersions` — supported versions for the agent pool. */
  getAvailableAgentPoolVersions(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "GET",
      `${CLUSTER}/availableAgentPoolVersions`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `POST .../listClusterAdminCredential` — cluster admin credentials. */
  listClusterAdminCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "POST",
      `${CLUSTER}/listClusterAdminCredential`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `POST .../listClusterMonitoringUserCredential` — cluster monitoring user credentials. */
  listClusterMonitoringUserCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "POST",
      `${CLUSTER}/listClusterMonitoringUserCredential`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `POST .../listClusterUserCredential` — cluster user credentials. */
  listClusterUserCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "POST",
      `${CLUSTER}/listClusterUserCredential`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `POST .../resetAADProfile` — reset the AAD profile of a managed cluster. */
  resetAadProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.send(
      "POST",
      `${CLUSTER}/resetAADProfile`,
      { subscriptionId, resourceGroupName, resourceName },
      options,
      {},
      body
    );
  }

  /** `POST .../resetServicePrincipalProfile` — reset the service principal profile. */
  resetServicePrincipalProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.send(
      "POST",
      `${CLUSTER}/resetServicePrincipalProfile`,
      { subscriptionId, resourceGroupName, resourceName },
      options,
      {},
      body
    );
  }

  /** `POST .../rotateClusterCertificates` — rotate the certificates of a managed cluster. */
  rotateClusterCertificates(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.send(
      "POST",
      `${CLUSTER}/rotateClusterCertificates`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  /** `GET .../upgradeProfiles/default` — managed cluster upgrade profile. */
  getManagedClusterUpgradeProfile(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send(
      "GET",
      `${CLUSTER}/upgradeProfiles/default`,
      { subscriptionId, resourceGroupName, resourceName },
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    options: RequestOptions,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
