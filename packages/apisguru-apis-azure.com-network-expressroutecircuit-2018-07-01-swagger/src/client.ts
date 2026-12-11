/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit Resource
 * Provider (`apisguru-apis-azure.com-network-expressroutecircuit-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  assertSafeQueryValue,
  findUnsafeJson,
  sanitizeJsonPayload,
} from "./security";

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
    operationId: "ExpressRouteServiceProviders_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
    operationId: "ExpressRouteCircuitPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
    operationId: "ExpressRouteCircuits_GetStats",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with unknown, but indexable, values. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Resource tags map for PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Common Azure resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** SKU family of an ExpressRoute circuit. */
export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";

/** SKU tier of an ExpressRoute circuit. */
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium";

/** Contains SKU in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: ExpressRouteCircuitSkuFamily;
  readonly name?: string;
  readonly tier?: ExpressRouteCircuitSkuTier;
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Service provider provisioning state. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Authorization use status. */
export type AuthorizationUseStatus = "Available" | "InUse";

/** Authorization properties of an ExpressRoute circuit. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: AuthorizationUseStatus;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization extends Resource {
  readonly etag?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Peering type of an ExpressRoute circuit peering. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** State of an ExpressRoute circuit peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Advertised public prefix state of a peering. */
export type ExpressRouteCircuitPeeringAdvertisedPublicPrefixState =
  | "NotConfigured"
  | "Configuring"
  | "Configured"
  | "ValidationNeeded";

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: ExpressRouteCircuitPeeringAdvertisedPublicPrefixState;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: ExpressRoutePeeringState;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Circuit connection status. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Properties of an ExpressRoute circuit connection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: CircuitConnectionStatus;
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** Stats associated with a peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: ExpressRoutePeeringType;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: ExpressRoutePeeringState;
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Properties of ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for the ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Response for ListRoutesTableSummary associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

/** Contains bandwidths offered in ExpressRouteServiceProvider resources. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of ExpressRouteServiceProvider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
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

/** Options accepted by subscription-scoped list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by ExpressRoute circuit resource operations. */
export interface CircuitParams {
  subscriptionId: string;
  resourceGroupName: string;
  circuitName: string;
  apiVersion?: string;
}

/** Options accepted by ExpressRoute circuit authorization operations. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Options accepted by ExpressRoute circuit peering operations. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Options accepted by ARP/route-table operations (adds `devicePath`). */
export interface DevicePathParams extends PeeringParams {
  devicePath: string;
}

/** Options accepted by ExpressRoute circuit connection operations. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Options accepted by `ExpressRouteCircuits_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends CircuitParams {
  body: ExpressRouteCircuit;
}

/** Options accepted by `ExpressRouteCircuits_UpdateTags`. */
export interface UpdateTagsParams extends CircuitParams {
  body: TagsObject;
}

/** Options accepted by `ExpressRouteCircuitAuthorizations_CreateOrUpdate`. */
export interface AuthorizationCreateParams extends AuthorizationParams {
  body: ExpressRouteCircuitAuthorization;
}

/** Options accepted by `ExpressRouteCircuitPeerings_CreateOrUpdate`. */
export interface PeeringCreateParams extends PeeringParams {
  body: ExpressRouteCircuitPeering;
}

/** Options accepted by `ExpressRouteCircuitConnections_CreateOrUpdate`. */
export interface ConnectionCreateParams extends ConnectionParams {
  body: ExpressRouteCircuitConnection;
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(value: string, label: string): string {
  return assertSafePathSegment(value, label);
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
 * Typed client for the Azure ExpressRoute Circuit Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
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
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.host !== baseUrl.host || url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Network/expressRouteCircuits",
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Network/expressRouteServiceProviders",
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `${this.groupPath(params)}/expressRouteCircuits`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "GET",
      this.circuitPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PUT",
      this.circuitPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PATCH",
      this.circuitPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsDelete(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.circuitPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>(
      "GET",
      `${this.circuitPath(params)}/authorizations`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "GET",
      this.authorizationPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationCreateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "PUT",
      this.authorizationPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.authorizationPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${this.circuitPath(params)}/peerings`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "GET",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringCreateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "PUT",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${this.peeringPath(params)}/arpTables/${encodeSegment(params.devicePath, "devicePath")}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${this.peeringPath(params)}/routeTables/${encodeSegment(params.devicePath, "devicePath")}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${this.peeringPath(params)}/routeTablesSummary/${encodeSegment(params.devicePath, "devicePath")}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats` */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${this.peeringPath(params)}/stats`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${this.circuitPath(params)}/stats`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "GET",
      this.connectionPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionCreateParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "PUT",
      this.connectionPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.connectionPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network"
    );
  }

  private circuitPath(params: CircuitParams): string {
    return `${this.groupPath(params)}/expressRouteCircuits/${encodeSegment(params.circuitName, "circuitName")}`;
  }

  private authorizationPath(params: AuthorizationParams): string {
    return `${this.circuitPath(params)}/authorizations/${encodeSegment(params.authorizationName, "authorizationName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return `${this.circuitPath(params)}/peerings/${encodeSegment(params.peeringName, "peeringName")}`;
  }

  private connectionPath(params: ConnectionParams): string {
    return `${this.peeringPath(params)}/connections/${encodeSegment(params.connectionName, "connectionName")}`;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.accessToken)}`);
    }
    return headers;
  }

  private serializeBody(body: unknown): string {
    const problem = findUnsafeJson(body);
    if (problem !== null) {
      throw new Error(`Unsafe request payload: ${problem}`);
    }
    return JSON.stringify(sanitizeJsonPayload(body));
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const serializedBody = body === undefined ? undefined : this.serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serializedBody;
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
