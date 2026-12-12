/**
 * Request engine and typed method surface of the Azure Network Management SDK
 * (2017-03-01). Every untrusted value (origin, path parameter, query value,
 * header, JSON body) is validated before it reaches `fetch`, so origin
 * overrides, path traversal, prototype pollution, CRLF injection and payload
 * bombs are refused with a {@link SecurityError}.
 */
import {
  ApiError,
  SecurityError,
  TokenRefresher,
  assertPayloadSize,
  fetchWithRetry,
  isForbiddenKey,
  isPrivateHost,
  normalizeHost,
  parseBody,
  requireSegment,
  sanitizeHeader,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathSegment,
  sanitizeQueryValue,
  validateOrigin,
  validatePath,
} from "./transport";
import type {
  ClientOptions,
  FetchLike,
  IPAddressAvailabilityResult,
  QueryValue,
  RequestOptions,
  Subnet,
  SubnetListResult,
  VirtualNetwork,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
} from "./types";

export * from "./transport";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

/** Collection path shared by every virtual network operation. */
const VNETS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
/** Path of one virtual network. */
const VNET = `${VNETS}/{virtualNetworkName}`;

/** Path parameters, plus the optional query values each operation accepts. */
export interface VnetParams {
  virtualNetworkName: string;
  resourceGroupName?: string;
  subscriptionId?: string;
  expand?: string;
}

/** Path parameters plus the resource body for create/update operations. */
export interface VnetBodyParams {
  virtualNetworkName: string;
  body: VirtualNetwork;
  resourceGroupName?: string;
  subscriptionId?: string;
}

/** Path parameters of a subnet operation. */
export interface SubnetParams {
  virtualNetworkName: string;
  subnetName: string;
  resourceGroupName?: string;
  subscriptionId?: string;
}

/** Path parameters plus the subnet body. */
export interface SubnetBodyParams extends SubnetParams {
  body: Subnet;
}

/** Path parameters of a peering operation. */
export interface PeeringParams {
  virtualNetworkName: string;
  virtualNetworkPeeringName: string;
  resourceGroupName?: string;
  subscriptionId?: string;
}

/** Path parameters plus the peering body. */
export interface PeeringBodyParams extends PeeringParams {
  body: VirtualNetworkPeering;
}

/** Typed client for the Azure Network Management API (2017-03-01). */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly auth: TokenRefresher;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.resourceGroupName = options.resourceGroupName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.auth = new TokenRefresher(options.accessToken, options.refreshToken);
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template, refusing traversal payloads. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return sanitizePathSegment(value, name);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const safePath = validatePath(path);
    const rawBase = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const base = validateOrigin(rawBase);
    const relative = safePath.startsWith("/") ? safePath : `/${safePath}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError("ssrf", `Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin) {
      throw new SecurityError("ssrf", "URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("ssrf", "Rejected credentials embedded in URL");
    }
    const host = normalizeHost(url.hostname);
    if (isPrivateHost(host) && !isPrivateHost(normalizeHost(baseUrl.hostname))) {
      throw new SecurityError("ssrf", "Rejected request to a private network address");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) {
        throw new SecurityError("prototype-pollution", `Rejected dangerous query parameter: ${key}`);
      }
      const sanitized = sanitizeQueryValue(value, key);
      if (sanitized !== null) {
        url.searchParams.set(key, sanitized);
      }
    }
    return url;
  }

  private subscription(params: { subscriptionId?: string }): string {
    return requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
  }

  private group(params: { resourceGroupName?: string }): string {
    return requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
  }

  private resourceParams(params: {
    subscriptionId?: string;
    resourceGroupName?: string;
    virtualNetworkName: string;
  }): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: this.group(params),
      virtualNetworkName: params.virtualNetworkName,
    };
  }

  private vnetPath(params: VnetParams): string {
    return this.expandPath(VNET, this.resourceParams(params));
  }

  private subnetPath(params: SubnetParams): string {
    return this.expandPath(`${VNET}/subnets/{subnetName}`, {
      ...this.resourceParams(params),
      subnetName: params.subnetName,
    });
  }

  private peeringPath(params: PeeringParams): string {
    return this.expandPath(`${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, {
      ...this.resourceParams(params),
      virtualNetworkPeeringName: params.virtualNetworkPeeringName,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async listAllVirtualNetworks(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
        subscriptionId: this.subscription(params),
      }),
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async listVirtualNetworks(
    params: { resourceGroupName?: string; subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath(VNETS, {
        subscriptionId: this.subscription(params),
        resourceGroupName: this.group(params),
      }),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async getVirtualNetwork(params: VnetParams, options: RequestOptions = {}): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("GET", this.vnetPath(params), { "$expand": params.expand }, options);
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async createOrUpdateVirtualNetwork(params: VnetBodyParams, options: RequestOptions = {}): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PUT", this.vnetPath(params), {}, options, params.body);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  async deleteVirtualNetwork(params: VnetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", this.vnetPath(params), {}, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async checkIpAddressAvailability(
    params: VnetParams & { ipAddress?: string },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      this.expandPath(`${VNET}/CheckIPAddressAvailability`, this.resourceParams(params)),
      { ipAddress: params.ipAddress },
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async listSubnets(params: VnetParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      this.expandPath(`${VNET}/subnets`, this.resourceParams(params)),
      {},
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async getSubnet(params: SubnetParams & { expand?: string }, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>("GET", this.subnetPath(params), { "$expand": params.expand }, options);
  }

  /** `PUT .../subnets/{subnetName}`. */
  async createOrUpdateSubnet(params: SubnetBodyParams, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>("PUT", this.subnetPath(params), {}, options, params.body);
  }

  /** `DELETE .../subnets/{subnetName}`. */
  async deleteSubnet(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", this.subnetPath(params), {}, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async listUsage(params: VnetParams, options: RequestOptions = {}): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      this.expandPath(`${VNET}/usages`, this.resourceParams(params)),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings`. */
  async listPeerings(params: VnetParams, options: RequestOptions = {}): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      this.expandPath(`${VNET}/virtualNetworkPeerings`, this.resourceParams(params)),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async getPeering(params: PeeringParams, options: RequestOptions = {}): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>("GET", this.peeringPath(params), {}, options);
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async createOrUpdatePeering(
    params: PeeringBodyParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>("PUT", this.peeringPath(params), {}, options, params.body);
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", this.peeringPath(params), {}, options);
  }

  /** Send one request, decoding the body and mapping failures to {@link ApiError}. */
  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeader(key, "header name"), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(sanitizeJson(body));
      assertPayloadSize(payload);
    }
    const controller = new AbortController();
    const response = await fetchWithRetry({
      method,
      url,
      headers,
      payload,
      signal: options.signal ?? controller.signal,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetchFn: this.fetchFn,
      auth: this.auth,
      path,
    });
    const parsed = parseBody(await response.text(), response.ok);
    if (response.ok) {
      return parsed as T;
    }
    if (response.status === 401) {
      throw new ApiError(`HTTP 401 for ${method} ${path}: authentication failed`, 401, parsed);
    }
    throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
