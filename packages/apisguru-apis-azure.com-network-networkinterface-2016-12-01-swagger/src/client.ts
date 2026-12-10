/**
 * Zero-dependency TypeScript SDK for the Azure Network Interfaces API
 * (`apisguru-apis-azure.com-network-networkinterface-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NIC_COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const NIC_ITEM = `${NIC_COLLECTION}/{networkInterfaceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
    operationId: "NetworkInterfaces_ListAll",
  },
  { method: "GET", path: NIC_COLLECTION, operationId: "NetworkInterfaces_List" },
  { method: "DELETE", path: NIC_ITEM, operationId: "NetworkInterfaces_Delete" },
  { method: "GET", path: NIC_ITEM, operationId: "NetworkInterfaces_Get" },
  { method: "PUT", path: NIC_ITEM, operationId: "NetworkInterfaces_CreateOrUpdate" },
  {
    method: "POST",
    path: `${NIC_ITEM}/effectiveNetworkSecurityGroups`,
    operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
  },
  {
    method: "POST",
    path: `${NIC_ITEM}/effectiveRouteTable`,
    operationId: "NetworkInterfaces_GetEffectiveRouteTable",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Base shape shared by every Azure resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  readonly appliedDnsServers?: readonly string[];
  readonly dnsServers?: readonly string[];
  readonly internalDnsNameLabel?: string;
  readonly internalDomainNameSuffix?: string;
  readonly internalFqdn?: string;
}

/** Properties of an IP configuration. */
export interface IPConfigurationPropertiesFormat {
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** IP configuration of a network interface. */
export interface IPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: IPConfigurationPropertiesFormat;
}

/** Properties of a network interface IP configuration. */
export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  readonly applicationGatewayBackendAddressPools?: readonly SubResource[];
  readonly loadBalancerBackendAddressPools?: readonly SubResource[];
  readonly loadBalancerInboundNatRules?: readonly SubResource[];
  readonly primary?: boolean;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: "IPv4" | "IPv6";
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** IP configuration in a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

/** Network interface properties. */
export interface NetworkInterfacePropertiesFormat {
  readonly dnsSettings?: NetworkInterfaceDnsSettings;
  readonly enableAcceleratedNetworking?: boolean;
  readonly enableIPForwarding?: boolean;
  readonly ipConfigurations?: readonly NetworkInterfaceIPConfiguration[];
  readonly macAddress?: string;
  readonly networkSecurityGroup?: SubResource;
  readonly primary?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly virtualMachine?: SubResource;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends Resource {
  readonly etag?: string;
  readonly properties?: NetworkInterfacePropertiesFormat;
}

/** Response for the list network interface API call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Effective network security rule. */
export interface EffectiveNetworkSecurityRule {
  readonly access?: "Allow" | "Deny";
  readonly destinationAddressPrefix?: string;
  readonly destinationPortRange?: string;
  readonly direction?: "Inbound" | "Outbound";
  readonly expandedDestinationAddressPrefix?: readonly string[];
  readonly expandedSourceAddressPrefix?: readonly string[];
  readonly name?: string;
  readonly priority?: number;
  readonly protocol?: "Tcp" | "Udp" | "*";
  readonly sourceAddressPrefix?: string;
  readonly sourcePortRange?: string;
}

/** Effective network security group association. */
export interface EffectiveNetworkSecurityGroupAssociation {
  readonly networkInterface?: SubResource;
  readonly subnet?: SubResource;
}

/** Effective network security group. */
export interface EffectiveNetworkSecurityGroup {
  readonly association?: EffectiveNetworkSecurityGroupAssociation;
  readonly effectiveSecurityRules?: readonly EffectiveNetworkSecurityRule[];
  readonly networkSecurityGroup?: SubResource;
}

/** Response for the list effective network security groups API call. */
export interface EffectiveNetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly EffectiveNetworkSecurityGroup[];
}

/** Effective route. */
export interface EffectiveRoute {
  readonly addressPrefix?: readonly string[];
  readonly name?: string;
  readonly nextHopIpAddress?: readonly string[];
  readonly nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  readonly source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  readonly state?: "Active" | "Invalid";
}

/** Response for the list effective routes API call. */
export interface EffectiveRouteListResult {
  readonly nextLink?: string;
  readonly value?: readonly EffectiveRoute[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by the subscription-wide list operation. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-interface operations. */
export interface NetworkInterfaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  networkInterfaceName: string;
  apiVersion?: string;
}

/** Options accepted by `NetworkInterfaces_Get`. */
export interface GetParams extends NetworkInterfaceParams {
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Network Interfaces API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const nics = await client.networkInterfacesListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces` — all NICs in a subscription. */
  async networkInterfacesListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkInterfaces`;
    return this.request<NetworkInterfaceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces` — all NICs in a resource group. */
  async networkInterfacesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../networkInterfaces/{networkInterfaceName}` — delete a network interface. */
  async networkInterfacesDelete(
    params: NetworkInterfaceParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterface | undefined> {
    return this.request<NetworkInterface | undefined>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}` — get a network interface. */
  async networkInterfacesGet(params: GetParams, options: RequestOptions = {}): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkInterfaces/{networkInterfaceName}` — create or update a network interface. */
  async networkInterfacesCreateOrUpdate(
    params: NetworkInterfaceParams,
    body: NetworkInterface,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups` — NSGs applied to a NIC. */
  async networkInterfacesListEffectiveNetworkSecurityGroups(
    params: NetworkInterfaceParams,
    options: RequestOptions = {}
  ): Promise<EffectiveNetworkSecurityGroupListResult> {
    return this.request<EffectiveNetworkSecurityGroupListResult>(
      "POST",
      `${this.itemPath(params)}/effectiveNetworkSecurityGroups`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveRouteTable` — route tables applied to a NIC. */
  async networkInterfacesGetEffectiveRouteTable(
    params: NetworkInterfaceParams,
    options: RequestOptions = {}
  ): Promise<EffectiveRouteListResult> {
    return this.request<EffectiveRouteListResult>(
      "POST",
      `${this.itemPath(params)}/effectiveRouteTable`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkInterfaces"
    );
  }

  private itemPath(params: NetworkInterfaceParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.networkInterfaceName, "networkInterfaceName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
