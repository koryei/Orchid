/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Routers API
 * (`apisguru-apis-azure.com-network-virtualrouter-2019-09-01-swagger`).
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
    operationId: "VirtualRouterPeerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure networking resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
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

/** Properties of a virtual router. */
export interface VirtualRouterPropertiesFormat {
  hostedGateway?: SubResource;
  hostedSubnet?: SubResource;
  readonly peerings?: SubResource[];
  readonly provisioningState?: ProvisioningState;
  virtualRouterAsn?: number;
  virtualRouterIps?: string[];
}

/** Virtual Router resource. */
export interface VirtualRouter extends ArmResource {
  etag?: string;
  properties?: VirtualRouterPropertiesFormat;
}

/** Response for the ListVirtualRouters API call. */
export interface VirtualRouterListResult {
  nextLink?: string;
  value?: VirtualRouter[];
}

/** Properties of a virtual router peering. */
export interface VirtualRouterPeeringProperties {
  peerAsn?: number;
  peerIp?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Virtual Router Peering resource. */
export interface VirtualRouterPeering {
  etag?: string;
  id?: string;
  name?: string;
  properties?: VirtualRouterPeeringProperties;
  type?: string;
}

/** Response for the ListVirtualRouterPeerings API call. */
export interface VirtualRouterPeeringListResult {
  nextLink?: string;
  value?: VirtualRouterPeering[];
}

/** One detail entry of an ARM error response. */
export interface ArmErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  details?: ArmErrorDetails[];
  innerError?: string;
  message?: string;
  target?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-09-01`. */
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
const DEFAULT_API_VERSION = "2019-09-01";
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
 * Typed client for the Azure Network Virtual Routers API.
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

  private routerPath(resourceGroupName: string, subscriptionId: string, virtualRouterName?: string): string {
    const base = `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.Network/virtualRouters`;
    return virtualRouterName === undefined ? base : `${base}/${encodeSegment(virtualRouterName)}`;
  }

  private peeringPath(
    resourceGroupName: string,
    subscriptionId: string,
    virtualRouterName: string,
    peeringName?: string
  ): string {
    const base = `${this.routerPath(resourceGroupName, subscriptionId, virtualRouterName)}/peerings`;
    return peeringName === undefined ? base : `${base}/${encodeSegment(peeringName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters` — list all virtual routers. */
  async listVirtualRouters(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/virtualRouters`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters` — list by resource group. */
  async listVirtualRoutersByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterListResult>(
      "GET",
      this.routerPath(resourceGroupName, sub),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualRouters/{virtualRouterName}` — delete a virtual router. */
  async deleteVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      this.routerPath(resourceGroupName, sub, virtualRouterName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../virtualRouters/{virtualRouterName}` — get a virtual router, optionally expanding references. */
  async getVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    subscriptionId?: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouter> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouter>(
      "GET",
      this.routerPath(resourceGroupName, sub, virtualRouterName),
      { $expand: expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualRouters/{virtualRouterName}` — create or update a virtual router. */
  async createOrUpdateVirtualRouter(
    resourceGroupName: string,
    virtualRouterName: string,
    body: VirtualRouter,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouter> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouter>(
      "PUT",
      this.routerPath(resourceGroupName, sub, virtualRouterName),
      {},
      body,
      options
    );
  }

  /** `GET .../virtualRouters/{virtualRouterName}/peerings` — list peerings of a virtual router. */
  async listVirtualRouterPeerings(
    resourceGroupName: string,
    virtualRouterName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeeringListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterPeeringListResult>(
      "GET",
      this.peeringPath(resourceGroupName, sub, virtualRouterName),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualRouters/{virtualRouterName}/peerings/{peeringName}` — delete a peering. */
  async deleteVirtualRouterPeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      this.peeringPath(resourceGroupName, sub, virtualRouterName, peeringName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../virtualRouters/{virtualRouterName}/peerings/{peeringName}` — get a peering. */
  async getVirtualRouterPeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeering> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterPeering>(
      "GET",
      this.peeringPath(resourceGroupName, sub, virtualRouterName, peeringName),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../virtualRouters/{virtualRouterName}/peerings/{peeringName}` — create or update a peering. */
  async createOrUpdateVirtualRouterPeering(
    resourceGroupName: string,
    virtualRouterName: string,
    peeringName: string,
    body: VirtualRouterPeering,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<VirtualRouterPeering> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<VirtualRouterPeering>(
      "PUT",
      this.peeringPath(resourceGroupName, sub, virtualRouterName, peeringName),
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
