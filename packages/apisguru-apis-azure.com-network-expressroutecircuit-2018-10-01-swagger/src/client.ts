/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute circuit management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger`).
 *
 * ExpressRoute circuits, authorizations, peerings, connections, ARP/route tables and
 * statistics, using only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUIT_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";

/** 100% of the operations defined in the ExpressRoute circuit OpenAPI document. */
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
  { method: "GET", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: `${CIRCUIT_BASE}/{circuitName}`, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: `${CIRCUIT_BASE}/{circuitName}`, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: `${CIRCUIT_BASE}/{circuitName}`, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: `${CIRCUIT_BASE}/{circuitName}`, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/authorizations`,
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings`,
    operationId: "ExpressRouteCircuitPeerings_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections`,
    operationId: "ExpressRouteCircuitConnections_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/stats`,
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  { method: "GET", path: `${CIRCUIT_BASE}/{circuitName}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** ExpressRouteCircuit SKU. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData" | string;
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic" | string;
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Stats associated with a circuit or peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Authorization properties. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse" | string;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Response for the authorization list operation. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Circuit properties. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly bandwidthInGbps?: number;
  readonly circuitProvisioningState?: string;
  readonly expressRoutePort?: SubResource;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning"
    | string;
  readonly stag?: number;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for the circuit list operation. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Bandwidths offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Service provider properties. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the service provider list operation. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** Peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled" | string;
}

/** Express Route Circuit Connection properties. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected" | string;
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection resource. */
export interface ExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** Response for the connection list operation. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitConnection[];
}

/** Peering properties. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly expressRouteConnection?: { readonly id?: string };
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering" | string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled" | string;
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

/** Response for the peering list operation. */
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

/** Response for ListArpTable. */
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

/** Response for ListRoutesTable. */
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

/** Response for ListRoutesTableSummary. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

/** Constructor options for {@link ExpressRouteCircuitClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure ExpressRoute circuit management API.
 *
 * @example
 * const client = new ExpressRouteCircuitClient({ token: process.env.AZURE_TOKEN });
 * const circuits = await client.listExpressRouteCircuits("subid", "rg1");
 */
export class ExpressRouteCircuitClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` - all circuits in a subscription. */
  async listAllExpressRouteCircuits(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits", {
      subscriptionId,
    });
    return this.send<ExpressRouteCircuitListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` - available providers. */
  async listExpressRouteServiceProviders(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders", {
      subscriptionId,
    });
    return this.send<ExpressRouteServiceProviderListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../expressRouteCircuits` - all circuits in a resource group. */
  async listExpressRouteCircuits(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = fillPath(CIRCUIT_BASE, { subscriptionId, resourceGroupName });
    return this.send<ExpressRouteCircuitListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` - deletes the circuit. */
  async deleteExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}`, { subscriptionId, resourceGroupName, circuitName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../expressRouteCircuits/{circuitName}` - gets the circuit. */
  async getExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}`, { subscriptionId, resourceGroupName, circuitName });
    return this.send<ExpressRouteCircuit>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` - updates the circuit tags. */
  async updateExpressRouteCircuitTags(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}`, { subscriptionId, resourceGroupName, circuitName });
    return this.send<ExpressRouteCircuit>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` - creates or updates the circuit. */
  async createOrUpdateExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}`, { subscriptionId, resourceGroupName, circuitName });
    return this.send<ExpressRouteCircuit>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` - all authorizations of a circuit. */
  async listExpressRouteCircuitAuthorizations(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/authorizations`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
    });
    return this.send<AuthorizationListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../authorizations/{authorizationName}` - deletes an authorization. */
  async deleteExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      authorizationName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../authorizations/{authorizationName}` - gets an authorization. */
  async getExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      authorizationName,
    });
    return this.send<ExpressRouteCircuitAuthorization>("GET", path, { signal: options.signal });
  }

  /** `PUT .../authorizations/{authorizationName}` - creates or updates an authorization. */
  async createOrUpdateExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      authorizationName,
    });
    return this.send<ExpressRouteCircuitAuthorization>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` - all peerings of a circuit. */
  async listExpressRouteCircuitPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
    });
    return this.send<ExpressRouteCircuitPeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../peerings/{peeringName}` - deletes a peering. */
  async deleteExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../peerings/{peeringName}` - gets a peering. */
  async getExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
    });
    return this.send<ExpressRouteCircuitPeering>("GET", path, { signal: options.signal });
  }

  /** `PUT .../peerings/{peeringName}` - creates or updates a peering. */
  async createOrUpdateExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
    });
    return this.send<ExpressRouteCircuitPeering>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` - advertised ARP table. */
  async listArpTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      devicePath,
    });
    return this.send<ExpressRouteCircuitsArpTableListResult>("POST", path, { signal: options.signal });
  }

  /** `GET .../peerings/{peeringName}/connections` - global reach connections. */
  async listExpressRouteCircuitConnections(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnectionListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
    });
    return this.send<ExpressRouteCircuitConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../connections/{connectionName}` - deletes a circuit connection. */
  async deleteExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      connectionName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../connections/{connectionName}` - gets a circuit connection. */
  async getExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      connectionName,
    });
    return this.send<ExpressRouteCircuitConnection>("GET", path, { signal: options.signal });
  }

  /** `PUT .../connections/{connectionName}` - creates or updates a circuit connection. */
  async createOrUpdateExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      connectionName,
    });
    return this.send<ExpressRouteCircuitConnection>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` - advertised routes table. */
  async listRoutesTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      devicePath,
    });
    return this.send<ExpressRouteCircuitsRoutesTableListResult>("POST", path, { signal: options.signal });
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` - routes table summary. */
  async listRoutesTableSummary(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
      devicePath,
    });
    return this.send<ExpressRouteCircuitsRoutesTableSummaryListResult>("POST", path, { signal: options.signal });
  }

  /** `GET .../peerings/{peeringName}/stats` - peering statistics. */
  async getPeeringStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/stats`, {
      subscriptionId,
      resourceGroupName,
      circuitName,
      peeringName,
    });
    return this.send<ExpressRouteCircuitStats>("GET", path, { signal: options.signal });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` - circuit statistics. */
  async getStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    const path = fillPath(`${CIRCUIT_BASE}/{circuitName}/stats`, { subscriptionId, resourceGroupName, circuitName });
    return this.send<ExpressRouteCircuitStats>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ExpressRouteCircuitClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
