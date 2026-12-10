/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks",
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks",
    operationId: "VirtualNetworks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets",
    operationId: "Subnets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** IP address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DNS servers configured for a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Properties of a virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly dhcpOptions?: DhcpOptions;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
}

/** A virtual network resource. */
export interface VirtualNetwork {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly etag?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  readonly value?: readonly VirtualNetwork[];
  readonly nextLink?: string;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly provisioningState?: string;
  readonly networkSecurityGroup?: { readonly id?: string };
  readonly routeTable?: { readonly id?: string };
}

/** A subnet resource. */
export interface Subnet {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  readonly value?: readonly Subnet[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** `api-version` query value (default `2015-06-15`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** Call options that also allow overriding the Azure subscription id. */
export interface SubscriptionRequestOptions extends RequestOptions {
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Network management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const networks = await client.listVirtualNetworks("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks` */
  async listAllVirtualNetworks(
    options: SubscriptionRequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const sub = this.resolveSubscription(options.subscriptionId);
    return this.request<VirtualNetworkListResult>(
      "GET",
      `/subscriptions/${requireSegment("subscriptionId", sub)}/providers/Microsoft.Network/virtualnetworks`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks` */
  async listVirtualNetworks(
    resourceGroupName: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const sub = this.resolveSubscription(options.subscriptionId);
    return this.request<VirtualNetworkListResult>(
      "GET",
      `/subscriptions/${requireSegment("subscriptionId", sub)}/resourceGroups/${requireSegment(
        "resourceGroupName",
        resourceGroupName
      )}/providers/Microsoft.Network/virtualnetworks`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` */
  async getVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    expand?: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      this.virtualNetworkPath(resourceGroupName, virtualNetworkName, options.subscriptionId),
      { $expand: expand },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` */
  async createOrUpdateVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    options: SubscriptionRequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      this.virtualNetworkPath(resourceGroupName, virtualNetworkName, options.subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` */
  async deleteVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.virtualNetworkPath(resourceGroupName, virtualNetworkName, options.subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets` */
  async listSubnets(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      `${this.subnetBasePath(resourceGroupName, virtualNetworkName, options.subscriptionId)}/subnets`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async getSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    expand?: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      this.subnetPath(resourceGroupName, virtualNetworkName, subnetName, options.subscriptionId),
      { $expand: expand },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async createOrUpdateSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    options: SubscriptionRequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      this.subnetPath(resourceGroupName, virtualNetworkName, subnetName, options.subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async deleteSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: SubscriptionRequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.subnetPath(resourceGroupName, virtualNetworkName, subnetName, options.subscriptionId),
      {},
      undefined,
      options
    );
  }

  private resolveSubscription(subscriptionId: string | undefined): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (value === undefined) {
      throw new Error("Missing required subscriptionId (pass it to the call or the constructor)");
    }
    return value;
  }

  private virtualNetworkPath(
    resourceGroupName: string,
    virtualNetworkName: string,
    subscriptionId: string | undefined
  ): string {
    const sub = this.resolveSubscription(subscriptionId);
    return `/subscriptions/${requireSegment("subscriptionId", sub)}/resourceGroups/${requireSegment(
      "resourceGroupName",
      resourceGroupName
    )}/providers/Microsoft.Network/virtualNetworks/${requireSegment("virtualNetworkName", virtualNetworkName)}`;
  }

  private subnetBasePath(
    resourceGroupName: string,
    virtualNetworkName: string,
    subscriptionId: string | undefined
  ): string {
    const sub = this.resolveSubscription(subscriptionId);
    return `/subscriptions/${requireSegment("subscriptionId", sub)}/resourceGroups/${requireSegment(
      "resourceGroupName",
      resourceGroupName
    )}/providers/Microsoft.Network/virtualnetworks/${requireSegment("virtualNetworkName", virtualNetworkName)}`;
  }

  private subnetPath(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    subscriptionId: string | undefined
  ): string {
    return `${this.subnetBasePath(resourceGroupName, virtualNetworkName, subscriptionId)}/subnets/${requireSegment(
      "subnetName",
      subnetName
    )}`;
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
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
