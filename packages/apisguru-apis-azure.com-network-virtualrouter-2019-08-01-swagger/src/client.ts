/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Router API
 * (`apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters",
    operationId: "VirtualRouters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters",
    operationId: "VirtualRouters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
    operationId: "VirtualRouters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
    operationId: "VirtualRouters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
    operationId: "VirtualRouters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
    operationId: "VirtualRouters_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings",
    operationId: "VirtualRouterPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
    operationId: "VirtualRouterPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
    operationId: "VirtualRouterPeerings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
    operationId: "VirtualRouterPeerings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
    operationId: "VirtualRouterPeerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another ARM subresource. */
export interface SubResource {
  id?: string;
}

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Provisioning states reported by Azure. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Properties of a Virtual Router. */
export interface VirtualRouterPropertiesFormat {
  hostedGateway?: SubResource;
  hostedSubnet?: SubResource;
  peerings?: SubResource[];
  provisioningState?: ProvisioningState;
  virtualRouterAsn?: number;
  virtualRouterIps?: string[];
}

/** A Virtual Router resource. */
export interface VirtualRouter extends ArmResource {
  etag?: string;
  properties?: VirtualRouterPropertiesFormat;
}

/** A page of Virtual Routers. */
export interface VirtualRouterListResult {
  nextLink?: string;
  value?: VirtualRouter[];
}

/** Properties of a Virtual Router Peering. */
export interface VirtualRouterPeeringProperties {
  peerAsn?: number;
  peerIp?: string;
  provisioningState?: ProvisioningState;
}

/** A Virtual Router Peering resource. */
export interface VirtualRouterPeering {
  etag?: string;
  id?: string;
  name?: string;
  properties?: VirtualRouterPeeringProperties;
  type?: string;
}

/** A page of Virtual Router Peerings. */
export interface VirtualRouterPeeringListResult {
  nextLink?: string;
  value?: VirtualRouterPeering[];
}

/** Tags-only payload accepted by PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Error detail returned by ARM. */
export interface ArmErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

/** ARM error body. */
export interface ArmErrorBody {
  code?: string;
  details?: ArmErrorDetail[];
  innerError?: string;
  message?: string;
  target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `getVirtualRouter`. */
export interface GetVirtualRouterParams {
  subscriptionId?: string;
  resourceGroupName: string;
  virtualRouterName: string;
  expand?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Network Virtual Router API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const routers = await client.listVirtualRouters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private virtualRouterPath(
    subscriptionId: string | undefined,
    resourceGroupName: string,
    virtualRouterName: string
  ): string {
    const sub = this.subscriptionOf(subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.Network/virtualRouters/${encodeSegment(virtualRouterName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters`. */
  async listVirtualRouters(subscriptionId?: string, options: RequestOptions = {}): Promise<VirtualRouterListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/virtualRouters`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters`. */
  async listVirtualRoutersByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/Microsoft.Network/virtualRouters`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualRouters/{virtualRouterName}`. */
  async deleteVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.virtualRouterPath(subscriptionId, resourceGroupName, virtualRouterName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../virtualRouters/{virtualRouterName}`. */
  async getVirtualRouter(params: GetVirtualRouterParams, options: RequestOptions = {}): Promise<VirtualRouter> {
    return this.request<VirtualRouter>(
      "GET",
      this.virtualRouterPath(params.subscriptionId, params.resourceGroupName, params.virtualRouterName),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../virtualRouters/{virtualRouterName}`. */
  async updateVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    body: TagsObject,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouter> {
    return this.request<VirtualRouter>(
      "PATCH",
      this.virtualRouterPath(subscriptionId, resourceGroupName, virtualRouterName),
      {},
      body,
      options
    );
  }

  /** `PUT .../virtualRouters/{virtualRouterName}`. */
  async createOrUpdateVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    body: VirtualRouter,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouter> {
    return this.request<VirtualRouter>(
      "PUT",
      this.virtualRouterPath(subscriptionId, resourceGroupName, virtualRouterName),
      {},
      body,
      options
    );
  }

  /** `GET .../virtualRouters/{virtualRouterName}/peerings`. */
  async listPeerings(
    resourceGroupName: string,
    virtualRouterName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeeringListResult> {
    return this.request<VirtualRouterPeeringListResult>(
      "GET",
      `${this.virtualRouterPath(subscriptionId, resourceGroupName, virtualRouterName)}/peerings`,
      {},
      undefined,
      options
    );
  }

  private peeringPath(
    subscriptionId: string | undefined,
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string
  ): string {
    return `${this.virtualRouterPath(subscriptionId, resourceGroupName, virtualRouterName)}/peerings/${encodeSegment(
      peeringName
    )}`;
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async deletePeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.peeringPath(subscriptionId, resourceGroupName, virtualRouterName, peeringName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}`. */
  async getPeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeering> {
    return this.request<VirtualRouterPeering>(
      "GET",
      this.peeringPath(subscriptionId, resourceGroupName, virtualRouterName, peeringName),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../peerings/{peeringName}`. */
  async updatePeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    body: VirtualRouterPeering,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeering> {
    return this.request<VirtualRouterPeering>(
      "PATCH",
      this.peeringPath(subscriptionId, resourceGroupName, virtualRouterName, peeringName),
      {},
      body,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}`. */
  async createOrUpdatePeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    body: VirtualRouterPeering,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeering> {
    return this.request<VirtualRouterPeering>(
      "PUT",
      this.peeringPath(subscriptionId, resourceGroupName, virtualRouterName, peeringName),
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
