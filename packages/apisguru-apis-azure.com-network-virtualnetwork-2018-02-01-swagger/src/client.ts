/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Networks API
 * (2018-02-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Azure payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link VirtualNetworkClient}. */
export interface VirtualNetworkClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class VirtualNetworkApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VirtualNetworkApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-02-01";

const API_VERSION_QUERY = "api-version";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Common ARM resource envelope fields. */
export interface Resource extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject extends JsonObject {
  tags?: Record<string, string>;
}

/** Address space of a virtual network. */
export interface AddressSpace extends JsonObject {
  addressPrefixes?: string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions extends JsonObject {
  dnsServers?: string[];
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpointPropertiesFormat extends JsonObject {
  service?: string;
  locations?: string[];
  provisioningState?: string;
}

/** Navigation link to an external resource used by a subnet. */
export interface ResourceNavigationLink extends JsonObject {
  id?: string;
  name?: string;
  etag?: string;
  properties?: ResourceNavigationLinkFormat;
}

export interface ResourceNavigationLinkFormat extends JsonObject {
  linkedResourceType?: string;
  link?: string;
  provisioningState?: string;
}

export interface SubnetPropertiesFormat extends JsonObject {
  addressPrefix?: string;
  networkSecurityGroup?: JsonObject;
  routeTable?: JsonObject;
  serviceEndpoints?: ServiceEndpointPropertiesFormat[];
  resourceNavigationLinks?: ResourceNavigationLink[];
  ipConfigurations?: JsonObject[];
  provisioningState?: string;
}

export interface Subnet extends JsonObject {
  id?: string;
  name?: string;
  etag?: string;
  properties?: SubnetPropertiesFormat;
}

export interface SubnetListResult extends JsonObject {
  value?: Subnet[];
  nextLink?: string;
}

export interface VirtualNetworkPropertiesFormat extends JsonObject {
  addressSpace?: AddressSpace;
  dhcpOptions?: DhcpOptions;
  subnets?: Subnet[];
  virtualNetworkPeerings?: VirtualNetworkPeering[];
  enableDdosProtection?: boolean;
  enableVmProtection?: boolean;
  ddosProtectionPlan?: JsonObject;
  resourceGuid?: string;
  provisioningState?: string;
}

export interface VirtualNetwork extends Resource {
  etag?: string;
  properties?: VirtualNetworkPropertiesFormat;
}

export interface VirtualNetworkListResult extends JsonObject {
  value?: VirtualNetwork[];
  nextLink?: string;
}

export interface VirtualNetworkUsageName extends JsonObject {
  localizedValue?: string;
  value?: string;
}

export interface VirtualNetworkUsage extends JsonObject {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

export interface VirtualNetworkListUsageResult extends JsonObject {
  value?: VirtualNetworkUsage[];
  nextLink?: string;
}

export interface VirtualNetworkPeeringPropertiesFormat extends JsonObject {
  allowForwardedTraffic?: boolean;
  allowGatewayTransit?: boolean;
  allowVirtualNetworkAccess?: boolean;
  peeringState?: "Initiated" | "Connected" | "Disconnected";
  provisioningState?: string;
  remoteAddressSpace?: AddressSpace;
  remoteVirtualNetwork?: JsonObject;
  useRemoteGateways?: boolean;
}

export interface VirtualNetworkPeering extends JsonObject {
  id?: string;
  name?: string;
  etag?: string;
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

export interface VirtualNetworkPeeringListResult extends JsonObject {
  value?: VirtualNetworkPeering[];
  nextLink?: string;
}

/** Response of the IP address availability check. */
export interface IPAddressAvailabilityResult extends JsonObject {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Arguments shared by every subscription-scoped operation. */
export interface SubscriptionArgs {
  subscriptionId: string;
  apiVersion?: string;
}

/** Arguments shared by every resource-group-scoped operation. */
export interface ResourceGroupArgs extends SubscriptionArgs {
  resourceGroupName: string;
}

/** Arguments shared by every virtual-network-scoped operation. */
export interface VirtualNetworkArgs extends ResourceGroupArgs {
  virtualNetworkName: string;
}

/** Arguments for subnet-scoped operations. */
export interface SubnetArgs extends VirtualNetworkArgs {
  subnetName: string;
}

/** Arguments for peering-scoped operations. */
export interface PeeringArgs extends VirtualNetworkArgs {
  virtualNetworkPeeringName: string;
}

/** Arguments for the `$expand` query of GET operations. */
export interface ExpandArgs {
  expand?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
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
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Thin client for the Azure Network Virtual Networks API.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class VirtualNetworkClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: VirtualNetworkClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a path template plus query values against the configured base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, string | undefined> = {}
  ): string {
    const base = new URL(this.baseUrl);
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const value = pathParams[rawName];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${rawName}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const merged: Record<string, string | undefined> = { [API_VERSION_QUERY]: this.apiVersion };
    for (const [key, value] of Object.entries(query)) {
      merged[key] = value ?? merged[key];
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>,
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new VirtualNetworkApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof VirtualNetworkApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private versionQuery(apiVersion?: string): Record<string, string | undefined> {
    return apiVersion === undefined ? {} : { [API_VERSION_QUERY]: apiVersion };
  }

  /** `VirtualNetworks_ListAll` — gets all virtual networks in a subscription. */
  virtualNetworksListAll(
    args: SubscriptionArgs,
    options?: RequestOptions
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      { subscriptionId: args.subscriptionId },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworks_List` — gets all virtual networks in a resource group. */
  virtualNetworksList(
    args: ResourceGroupArgs,
    options?: RequestOptions
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      { subscriptionId: args.subscriptionId, resourceGroupName: args.resourceGroupName },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworks_Delete` — deletes the specified virtual network. */
  virtualNetworksDelete(args: VirtualNetworkArgs, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworks_Get` — gets the specified virtual network by resource group. */
  virtualNetworksGet(
    args: VirtualNetworkArgs & ExpandArgs,
    options?: RequestOptions
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      { ...this.versionQuery(args.apiVersion), $expand: args.expand },
      undefined,
      options
    );
  }

  /** `VirtualNetworks_UpdateTags` — updates a virtual network tags. */
  virtualNetworksUpdateTags(
    args: VirtualNetworkArgs & { body: TagsObject },
    options?: RequestOptions
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      args.body,
      options
    );
  }

  /** `VirtualNetworks_CreateOrUpdate` — creates or updates a virtual network. */
  virtualNetworksCreateOrUpdate(
    args: VirtualNetworkArgs & { body: VirtualNetwork },
    options?: RequestOptions
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      args.body,
      options
    );
  }

  /** `VirtualNetworks_CheckIPAddressAvailability` — checks whether a private IP is free. */
  virtualNetworksCheckIpAddressAvailability(
    args: VirtualNetworkArgs & { ipAddress?: string },
    options?: RequestOptions
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      { ...this.versionQuery(args.apiVersion), ipAddress: args.ipAddress },
      undefined,
      options
    );
  }

  /** `Subnets_List` — gets all subnets in a virtual network. */
  subnetsList(args: VirtualNetworkArgs, options?: RequestOptions): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `Subnets_Delete` — deletes the specified subnet. */
  subnetsDelete(args: SubnetArgs, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        subnetName: args.subnetName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `Subnets_Get` — gets the specified subnet by virtual network and resource group. */
  subnetsGet(args: SubnetArgs & ExpandArgs, options?: RequestOptions): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        subnetName: args.subnetName,
      },
      { ...this.versionQuery(args.apiVersion), $expand: args.expand },
      undefined,
      options
    );
  }

  /** `Subnets_CreateOrUpdate` — creates or updates a subnet in a virtual network. */
  subnetsCreateOrUpdate(
    args: SubnetArgs & { body: Subnet },
    options?: RequestOptions
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        subnetName: args.subnetName,
      },
      this.versionQuery(args.apiVersion),
      args.body,
      options
    );
  }

  /** `VirtualNetworks_ListUsage` — lists usage stats of a virtual network. */
  virtualNetworksListUsage(
    args: VirtualNetworkArgs,
    options?: RequestOptions
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworkPeerings_List` — gets all peerings in a virtual network. */
  virtualNetworkPeeringsList(
    args: VirtualNetworkArgs,
    options?: RequestOptions
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworkPeerings_Delete` — deletes the specified peering. */
  virtualNetworkPeeringsDelete(args: PeeringArgs, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        virtualNetworkPeeringName: args.virtualNetworkPeeringName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworkPeerings_Get` — gets the specified virtual network peering. */
  virtualNetworkPeeringsGet(
    args: PeeringArgs,
    options?: RequestOptions
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        virtualNetworkPeeringName: args.virtualNetworkPeeringName,
      },
      this.versionQuery(args.apiVersion),
      undefined,
      options
    );
  }

  /** `VirtualNetworkPeerings_CreateOrUpdate` — creates or updates a peering. */
  virtualNetworkPeeringsCreateOrUpdate(
    args: PeeringArgs & { body: VirtualNetworkPeering },
    options?: RequestOptions
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      {
        subscriptionId: args.subscriptionId,
        resourceGroupName: args.resourceGroupName,
        virtualNetworkName: args.virtualNetworkName,
        virtualNetworkPeeringName: args.virtualNetworkPeeringName,
      },
      this.versionQuery(args.apiVersion),
      args.body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: VirtualNetworkClientConfig = {}
): VirtualNetworkClient {
  return new VirtualNetworkClient(config);
}
