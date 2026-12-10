/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * OpenShift Managed Clusters API (`2019-09-30-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController` — no runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The collection path shared by the list, create and by-resource-group operations. */
export const OPENSHIFT_MANAGED_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";

/** The item path shared by the get, put, patch and delete operations. */
export const OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}";

/** 100% of the (METHOD, path) operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPENSHIFT_MANAGED_CLUSTERS_PATH, operationId: "OpenShiftManagedClusters_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
    operationId: "OpenShiftManagedClusters_ListByResourceGroup",
  },
  { method: "DELETE", path: OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH, operationId: "OpenShiftManagedClusters_Delete" },
  { method: "GET", path: OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH, operationId: "OpenShiftManagedClusters_Get" },
  { method: "PATCH", path: OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH, operationId: "OpenShiftManagedClusters_UpdateTags" },
  { method: "PUT", path: OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH, operationId: "OpenShiftManagedClusters_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Purchase context for marketplace-backed resources. */
export interface PurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** Agent (worker) pool profile of an OpenShift cluster. */
export interface AgentPoolProfile {
  readonly name: string;
  readonly count: number;
  readonly vmSize: string;
  readonly osType?: string;
  readonly role?: string;
  readonly subnetCidr?: string;
}

/** Master pool profile of an OpenShift cluster. */
export interface MasterPoolProfile {
  readonly count: number;
  readonly vmSize: string;
  readonly name?: string;
  readonly osType?: string;
  readonly subnetCidr?: string;
}

/** Identity provider entry (for example the AAD provider). */
export interface IdentityProvider {
  readonly name?: string;
  readonly provider?: {
    readonly kind: string;
    readonly clientId?: string;
    readonly tenantId?: string;
    readonly customerAdminGroupId?: string;
    readonly secret?: string;
  };
}

/** Authentication profile of the cluster. */
export interface AuthProfile {
  readonly identityProviders?: readonly IdentityProvider[];
}

/** Log Analytics monitoring configuration. */
export interface MonitorProfile {
  readonly enabled?: boolean;
  readonly workspaceResourceID?: string;
}

/** OpenShift networking configuration. */
export interface NetworkProfile {
  readonly vnetCidr?: string;
  readonly vnetId?: string;
  readonly peerVnetId?: string;
}

/** OpenShift router profile. */
export interface RouterProfile {
  readonly name?: string;
  readonly fqdn?: string;
  readonly publicSubdomain?: string;
}

/** Mutable properties accepted when creating or updating a cluster. */
export interface OpenShiftManagedClusterProperties {
  readonly openShiftVersion: string;
  readonly agentPoolProfiles?: readonly AgentPoolProfile[];
  readonly authProfile?: AuthProfile;
  readonly masterPoolProfile?: MasterPoolProfile;
  readonly monitorProfile?: MonitorProfile;
  readonly networkProfile?: NetworkProfile;
  readonly routerProfiles?: readonly RouterProfile[];
}

/** Request body accepted by `PUT` (create or update). */
export interface OpenShiftManagedClusterInput {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly plan?: PurchasePlan;
  readonly properties: OpenShiftManagedClusterProperties;
}

/** A managed OpenShift cluster as returned by the service. */
export interface OpenShiftManagedCluster {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly plan?: PurchasePlan;
  readonly properties?: OpenShiftManagedClusterProperties & {
    readonly provisioningState?: string;
    readonly clusterVersion?: string;
    readonly fqdn?: string;
    readonly publicHostname?: string;
  };
}

/** Paged list response. */
export interface OpenShiftManagedClusterListResult {
  readonly value?: readonly OpenShiftManagedCluster[];
  readonly nextLink?: string;
}

/** Error body returned by the resource provider. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by the resource provider. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Result of a long-running delete. */
export interface DeleteResult {
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-09-30-preview`. */
  apiVersion?: string;
  /** Static bearer token (Azure AD access token). */
  accessToken?: string;
  /** Async bearer-token provider; concurrent calls share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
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
const DEFAULT_API_VERSION = "2019-09-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly data: unknown;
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

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Container Service OpenShift Managed Clusters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const clusters = await client.listOpenShiftManagedClusters("sub-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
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

  /** `GET` the subscription-wide collection of OpenShift managed clusters. */
  async listOpenShiftManagedClusters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedClusterListResult> {
    const path = OPENSHIFT_MANAGED_CLUSTERS_PATH.replace("{subscriptionId}", encodePathSegment(subscriptionId));
    const result = await this.send("GET", path, undefined, options);
    return asListResult(result.data);
  }

  /** `GET` the collection scoped to one resource group. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedClusterListResult> {
    const path = `/subscriptions/${encodePathSegment(subscriptionId)}/resourceGroups/${encodePathSegment(
      resourceGroupName
    )}/providers/Microsoft.ContainerService/openShiftManagedClusters`;
    const result = await this.send("GET", path, undefined, options);
    return asListResult(result.data);
  }

  /** `GET` a single OpenShift managed cluster. */
  async getOpenShiftManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = this.itemPath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.send("GET", path, undefined, options);
    return asCluster(result.data);
  }

  /** `PUT` create or update an OpenShift managed cluster. */
  async createOrUpdateOpenShiftManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: OpenShiftManagedClusterInput,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = this.itemPath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.send("PUT", path, body, options);
    return asCluster(result.data);
  }

  /** `PATCH` update only the tags of an OpenShift managed cluster. */
  async updateOpenShiftManagedClusterTags(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    tags: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = this.itemPath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.send("PATCH", path, { tags }, options);
    return asCluster(result.data);
  }

  /** `DELETE` an OpenShift managed cluster (long-running operation). */
  async deleteOpenShiftManagedCluster(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<DeleteResult> {
    const path = this.itemPath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.send("DELETE", path, undefined, options);
    return { status: result.status };
  }

  /** Follow `nextLink` pagination until the collection is exhausted. */
  async listAllOpenShiftManagedClusters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<readonly OpenShiftManagedCluster[]> {
    const collected: OpenShiftManagedCluster[] = [];
    let page = await this.listOpenShiftManagedClusters(subscriptionId, options);
    let guard = 0;
    while (page.nextLink !== undefined && guard < 100) {
      guard += 1;
      for (const cluster of page.value ?? []) {
        collected.push(cluster);
      }
      const next = new URL(page.nextLink);
      if (next.origin !== new URL(this.baseUrl).origin) {
        throw new Error("nextLink origin mismatch (SSRF blocked)");
      }
      const result = await this.sendRaw("GET", next, undefined, options);
      page = asListResult(result.data);
    }
    for (const cluster of page.value ?? []) {
      collected.push(cluster);
    }
    return collected;
  }

  private itemPath(subscriptionId: string, resourceGroupName: string, resourceName: string): string {
    return OPENSHIFT_MANAGED_CLUSTER_ITEM_PATH.replace("{subscriptionId}", encodePathSegment(subscriptionId))
      .replace("{resourceGroupName}", encodePathSegment(resourceGroupName))
      .replace("{resourceName}", encodePathSegment(resourceName));
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.tokenPromise === null) {
      const pending = this.tokenProvider();
      this.tokenPromise = pending;
      pending.catch(() => undefined).finally(() => {
        this.tokenPromise = null;
      });
    }
    return this.tokenPromise;
  }

  private async send(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    return this.sendRaw(method, url, body, options);
  }

  private async sendRaw(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResult> {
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
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function asListResult(data: unknown): OpenShiftManagedClusterListResult {
  if (data === undefined || data === null) {
    return {};
  }
  if (typeof data !== "object") {
    throw new ApiError("Unexpected list payload", 200, data);
  }
  return data as OpenShiftManagedClusterListResult;
}

function asCluster(data: unknown): OpenShiftManagedCluster {
  if (data === undefined || data === null) {
    return {};
  }
  if (typeof data !== "object") {
    throw new ApiError("Unexpected cluster payload", 200, data);
  }
  return data as OpenShiftManagedCluster;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
