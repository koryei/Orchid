/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Network Management
 * API (virtual networks, subnets and virtual network peerings, api-version
 * 2018-06-01).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_List",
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    operationId: "Subnets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
    operationId: "VirtualNetworks_ListUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    operationId: "VirtualNetworkPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter value. */
export type PathValue = string | number;

/** Address space of a virtual network. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  dnsServers?: string[];
}

/** Subnet resource. */
export interface Subnet {
  id?: string;
  name?: string;
  etag?: string;
  properties?: Record<string, unknown>;
}

/** Virtual network peering resource. */
export interface VirtualNetworkPeering {
  id?: string;
  name?: string;
  etag?: string;
  properties?: Record<string, unknown>;
}

/** Virtual network resource. */
export interface VirtualNetwork {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Tags-only patch payload. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  value?: VirtualNetwork[];
  nextLink?: string;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  value?: Subnet[];
  nextLink?: string;
}

/** Paged list of virtual network peerings. */
export interface VirtualNetworkPeeringListResult {
  value?: VirtualNetworkPeering[];
  nextLink?: string;
}

/** Usage entry of a virtual network subnet. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: { localizedValue?: string; value?: string };
  unit?: string;
}

/** Paged list of virtual network usages. */
export interface VirtualNetworkListUsageResult {
  value?: VirtualNetworkUsage[];
  nextLink?: string;
}

/** Result of an IP address availability check. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (2018-06-01). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** `$expand` query value (GET virtual network / subnet). */
  expand?: string;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
  /** Additional request headers. */
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2018-06-01";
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

/** Internal request description. */
interface RequestInit2 {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const networks = await client.virtualNetworksListAll(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const raw = String(value);
      if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(raw);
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

  /** `GET` all virtual networks in a subscription (`VirtualNetworks_ListAll`). */
  async virtualNetworksListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      { pathParams: { subscriptionId }, options }
    );
  }

  /** `GET` all virtual networks in a resource group (`VirtualNetworks_List`). */
  async virtualNetworksList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      { pathParams: { subscriptionId, resourceGroupName }, options }
    );
  }

  /** `GET` one virtual network (`VirtualNetworks_Get`). */
  async virtualNetworksGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, options }
    );
  }

  /** `PUT` create or update a virtual network (`VirtualNetworks_CreateOrUpdate`). */
  async virtualNetworksCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, body, options }
    );
  }

  /** `PATCH` update virtual network tags (`VirtualNetworks_UpdateTags`). */
  async virtualNetworksUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, body, options }
    );
  }

  /** `DELETE` a virtual network (`VirtualNetworks_Delete`). */
  async virtualNetworksDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, options }
    );
  }

  /** `GET` private IP availability (`VirtualNetworks_CheckIPAddressAvailability`). */
  async virtualNetworksCheckIpAddressAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    ipAddress?: string,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      {
        pathParams: { subscriptionId, resourceGroupName, virtualNetworkName },
        query: { ipAddress },
        options,
      }
    );
  }

  /** `GET` subnet usage stats (`VirtualNetworks_ListUsage`). */
  async virtualNetworksListUsage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, options }
    );
  }

  /** `GET` all subnets in a virtual network (`Subnets_List`). */
  async subnetsList(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, options }
    );
  }

  /** `GET` one subnet (`Subnets_Get`). */
  async subnetsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }, options }
    );
  }

  /** `PUT` create or update a subnet (`Subnets_CreateOrUpdate`). */
  async subnetsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }, body, options }
    );
  }

  /** `DELETE` a subnet (`Subnets_Delete`). */
  async subnetsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }, options }
    );
  }

  /** `GET` all peerings in a virtual network (`VirtualNetworkPeerings_List`). */
  async virtualNetworkPeeringsList(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      { pathParams: { subscriptionId, resourceGroupName, virtualNetworkName }, options }
    );
  }

  /** `GET` one peering (`VirtualNetworkPeerings_Get`). */
  async virtualNetworkPeeringsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName },
        options,
      }
    );
  }

  /** `PUT` create or update a peering (`VirtualNetworkPeerings_CreateOrUpdate`). */
  async virtualNetworkPeeringsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName },
        body,
        options,
      }
    );
  }

  /** `DELETE` a peering (`VirtualNetworkPeerings_Delete`). */
  async virtualNetworkPeeringsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        pathParams: { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName },
        options,
      }
    );
  }

  private async request<T>(method: string, pathTemplate: string, init: RequestInit2): Promise<T> {
    const options = init.options ?? {};
    const query: Record<string, QueryValue> = {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...init.query,
    };
    if (options.expand !== undefined) {
      query["$expand"] = options.expand;
    }
    const url = this.buildUrl(pathTemplate, init.pathParams, query);
    const hasBody = init.body !== undefined;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        const bodyText = hasBody ? JSON.stringify(init.body) : undefined;
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
