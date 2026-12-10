/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Tap API
 * (`apisguru-apis-azure.com-network-virtualnetworktap-2019-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
    operationId: "VirtualNetworkTaps_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
    operationId: "VirtualNetworkTaps_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    operationId: "VirtualNetworkTaps_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Reference to an IP configuration of a network interface. */
export interface NetworkInterfaceIpConfiguration extends ArmResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

/** Tap configuration of a network interface. */
export interface NetworkInterfaceTapConfiguration extends ArmResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

/** Frontend IP configuration of a load balancer. */
export interface FrontendIpConfiguration extends ArmResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

/** Virtual Network Tap properties. */
export interface VirtualNetworkTapPropertiesFormat {
  destinationLoadBalancerFrontEndIPConfiguration?: FrontendIpConfiguration;
  destinationNetworkInterfaceIPConfiguration?: NetworkInterfaceIpConfiguration;
  destinationPort?: number;
  networkInterfaceTapConfigurations?: NetworkInterfaceTapConfiguration[];
  provisioningState?: string;
  resourceGuid?: string;
}

/** Virtual Network Tap resource. */
export interface VirtualNetworkTap extends ArmResource {
  etag?: string;
  properties?: VirtualNetworkTapPropertiesFormat;
}

/** Response for the ListVirtualNetworkTap API service call. */
export interface VirtualNetworkTapListResult {
  value?: VirtualNetworkTap[];
  nextLink?: string;
}

/** Tags object accepted by patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-04-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by resource-group-scoped operations. */
  resourceGroupName?: string;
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

/** Options accepted by `listAll`. */
export interface ListTapsParams {
  subscriptionId?: string;
}

/** Options accepted by `listByResourceGroup`. */
export interface ListTapsByResourceGroupParams {
  subscriptionId?: string;
  resourceGroupName?: string;
}

/** Options accepted by the tap-scoped operations. */
export interface TapParams {
  subscriptionId?: string;
  resourceGroupName?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Typed client for the Azure Virtual Network Tap API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const taps = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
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

  private resourceGroupOf(resourceGroupName: string | undefined): string {
    const resolved = resourceGroupName ?? this.resourceGroupName;
    if (!resolved) {
      throw new Error("Missing required path parameter: resourceGroupName");
    }
    return resolved;
  }

  private tapPath(subscriptionId: string | undefined, resourceGroupName: string | undefined, tapName: string): string {
    const sub = encodeSegment(this.subscriptionOf(subscriptionId));
    const group = encodeSegment(this.resourceGroupOf(resourceGroupName));
    return `/subscriptions/${sub}/resourceGroups/${group}/providers/Microsoft.Network/virtualNetworkTaps/${encodeSegment(
      tapName
    )}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps` — list all taps in a subscription. */
  async listAll(params: ListTapsParams = {}, options: RequestOptions = {}): Promise<VirtualNetworkTapListResult> {
    const sub = encodeSegment(this.subscriptionOf(params.subscriptionId));
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      `/subscriptions/${sub}/providers/Microsoft.Network/virtualNetworkTaps`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps` — list taps in a resource group. */
  async listByResourceGroup(
    params: ListTapsByResourceGroupParams = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTapListResult> {
    const sub = encodeSegment(this.subscriptionOf(params.subscriptionId));
    const group = encodeSegment(this.resourceGroupOf(params.resourceGroupName));
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      `/subscriptions/${sub}/resourceGroups/${group}/providers/Microsoft.Network/virtualNetworkTaps`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkTaps/{tapName}` — delete a virtual network tap. */
  async delete(tapName: string, params: TapParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.tapPath(params.subscriptionId, params.resourceGroupName, tapName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkTaps/{tapName}` — get a virtual network tap. */
  async get(tapName: string, params: TapParams = {}, options: RequestOptions = {}): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "GET",
      this.tapPath(params.subscriptionId, params.resourceGroupName, tapName),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../virtualNetworkTaps/{tapName}` — update the tags of a virtual network tap. */
  async updateTags(
    tapName: string,
    body: TagsObject,
    params: TapParams = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PATCH",
      this.tapPath(params.subscriptionId, params.resourceGroupName, tapName),
      {},
      body,
      options
    );
  }

  /** `PUT .../virtualNetworkTaps/{tapName}` — create or update a virtual network tap. */
  async createOrUpdate(
    tapName: string,
    body: VirtualNetworkTap,
    params: TapParams = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PUT",
      this.tapPath(params.subscriptionId, params.resourceGroupName, tapName),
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
