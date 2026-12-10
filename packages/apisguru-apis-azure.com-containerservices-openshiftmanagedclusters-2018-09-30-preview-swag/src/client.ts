/**
 * Zero-dependency TypeScript SDK for the Azure OpenShift Managed Clusters API
 * (`apisguru-apis-azure.com-containerservices-openshiftmanagedclusters-2018-09-30-preview-swag`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenShift Managed Clusters OpenAPI document. */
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

/** Operating system of a cluster VM. */
export type OSType = "Linux" | "Windows";

/** Role of an agent pool profile. */
export type OpenShiftAgentPoolProfileRole = "compute" | "infra";

/** Agent pool configuration of the OpenShift cluster VMs. */
export interface OpenShiftManagedClusterAgentPoolProfile {
  readonly count: number;
  readonly name: string;
  readonly osType?: OSType;
  readonly role?: OpenShiftAgentPoolProfileRole;
  readonly subnetCidr?: string;
  readonly vmSize: string;
}

/** OpenShift networking configuration. */
export interface NetworkProfile {
  readonly peerVnetId?: string;
  readonly vnetCidr?: string;
}

/** Base identity provider structure. */
export interface OpenShiftManagedClusterBaseIdentityProvider {
  readonly kind: string;
}

/** Identity provider definition used by the OpenShift cluster. */
export interface OpenShiftManagedClusterIdentityProvider {
  readonly name?: string;
  readonly provider?: OpenShiftManagedClusterBaseIdentityProvider;
}

/** Authentication profiles of the OpenShift cluster. */
export interface OpenShiftManagedClusterAuthProfile {
  readonly identityProviders?: readonly OpenShiftManagedClusterIdentityProvider[];
}

/** Master pool configuration. */
export interface OpenShiftManagedClusterMasterPoolProfile {
  readonly count: number;
  readonly name?: string;
  readonly osType?: OSType;
  readonly subnetCidr?: string;
  readonly vmSize: string;
}

/** OpenShift router profile. */
export interface OpenShiftRouterProfile {
  readonly fqdn?: string;
  readonly name?: string;
  readonly publicSubdomain?: string;
}

/** Properties of the OpenShift managed cluster. */
export interface OpenShiftManagedClusterProperties {
  readonly agentPoolProfiles?: readonly OpenShiftManagedClusterAgentPoolProfile[];
  readonly authProfile?: OpenShiftManagedClusterAuthProfile;
  readonly fqdn?: string;
  readonly masterPoolProfile?: OpenShiftManagedClusterMasterPoolProfile;
  readonly networkProfile?: NetworkProfile;
  readonly openShiftVersion: string;
  readonly provisioningState?: string;
  readonly publicHostname?: string;
  readonly routerProfiles?: readonly OpenShiftRouterProfile[];
}

/** Purchase context of a marketplace artifact. */
export interface PurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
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
  readonly tags?: Readonly<Record<string, string>>;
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

/** Constructor options for {@link OpenShiftManagedClustersClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-30-preview`. */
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
const DEFAULT_API_VERSION = "2018-09-30-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}";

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
  if (value === "." || value === "..") {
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
 * Typed client for the Azure OpenShift Managed Clusters management API.
 *
 * @example
 * const client = new OpenShiftManagedClustersClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.listByResourceGroup("sub", "rg1");
 */
export class OpenShiftManagedClustersClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters`. */
  async list(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      { subscriptionId }
    );
    return this.send<OpenShiftManagedClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      { subscriptionId, resourceGroupName }
    );
    return this.send<OpenShiftManagedClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../openShiftManagedClusters/{resourceName}`. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName });
    return this.send<OpenShiftManagedCluster>("GET", path, { signal: options.signal });
  }

  /** `PUT .../openShiftManagedClusters/{resourceName}` (long-running operation). */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: OpenShiftManagedCluster,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName });
    return this.send<OpenShiftManagedCluster>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../openShiftManagedClusters/{resourceName}` (long-running operation). */
  async updateTags(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<OpenShiftManagedCluster> {
    const path = fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName });
    return this.send<OpenShiftManagedCluster>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../openShiftManagedClusters/{resourceName}` (long-running operation). */
  async remove(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(CLUSTER_PATH, { subscriptionId, resourceGroupName, resourceName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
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

/** Convenience factory mirroring `new OpenShiftManagedClustersClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenShiftManagedClustersClient {
  return new OpenShiftManagedClustersClient(options);
}
