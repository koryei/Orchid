/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuits API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-06-01-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags payload accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium";
}

/** Properties of an ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Bandwidths offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of a service provider. */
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

/** Properties of a circuit authorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse";
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Microsoft peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled";
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** Properties of an ExpressRouteCircuitConnection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection in a peering resource. */
export interface ExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one ExpressRoute circuit. */
export interface CircuitParams {
  readonly resourceGroupName: string;
  readonly circuitName: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  readonly authorizationName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  readonly peeringName: string;
}

/** Parameters identifying one peering sub-resource addressed by device path. */
export interface DevicePathParams extends PeeringParams {
  readonly devicePath: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  readonly connectionName: string;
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
const NETWORK = "Microsoft.Network";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const CIRCUIT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const PEERING_PATH = `${CIRCUIT_PATH}/peerings/{peeringName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Azure ExpressRoute Circuits API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const circuits = await client.listAllCircuits();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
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

  /** `GET .../providers/Microsoft.Network/expressRouteCircuits` — all circuits in a subscription. */
  async listAllCircuits(options: RequestOptions = {}): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>("GET", `${SUBSCRIPTION_PATH}/expressRouteCircuits`, {}, undefined, options);
  }

  /** `GET .../providers/Microsoft.Network/expressRouteServiceProviders` — all service providers. */
  async listServiceProviders(options: RequestOptions = {}): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/expressRouteServiceProviders`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../expressRouteCircuits` — circuits in a resource group. */
  async listCircuits(resourceGroupName: string, options: RequestOptions = {}): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}` — one circuit. */
  async getCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("GET", CIRCUIT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` — create or update one circuit (long running). */
  async createOrUpdateCircuit(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PUT", CIRCUIT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` — update circuit tags (long running). */
  async updateCircuitTags(
    params: CircuitParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PATCH", CIRCUIT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` — delete one circuit (long running). */
  async deleteCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CIRCUIT_PATH, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` — authorizations of a circuit. */
  async listAuthorizations(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>(
      "GET",
      `${CIRCUIT_PATH}/authorizations`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../authorizations/{authorizationName}` — one authorization. */
  async getAuthorization(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "GET",
      `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../authorizations/{authorizationName}` — create or update an authorization (long running). */
  async createOrUpdateAuthorization(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "PUT",
      `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../authorizations/{authorizationName}` — delete an authorization (long running). */
  async deleteAuthorization(params: AuthorizationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` — peerings of a circuit. */
  async listPeerings(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${CIRCUIT_PATH}/peerings`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` — one peering. */
  async getPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("GET", PEERING_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` — create or update a peering (long running). */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("PUT", PEERING_PATH, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}` — delete a peering (long running). */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PEERING_PATH, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` — advertised ARP table (long running). */
  async listArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${PEERING_PATH}/arpTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` — advertised route table (long running). */
  async listRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${PEERING_PATH}/routeTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` — route table summary (long running). */
  async listRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` — stats of one peering. */
  async getPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", `${PEERING_PATH}/stats`, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` — stats of one circuit. */
  async getCircuitStats(params: CircuitParams, options: RequestOptions = {}): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", `${CIRCUIT_PATH}/stats`, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` — one circuit connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "GET",
      `${PEERING_PATH}/connections/{connectionName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` — create or update a connection (long running). */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "PUT",
      `${PEERING_PATH}/connections/{connectionName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` — delete a connection (long running). */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${PEERING_PATH}/connections/{connectionName}`,
      { ...params },
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Azure resource provider namespace served by this SDK. */
export const RESOURCE_PROVIDER_NAMESPACE = NETWORK;
