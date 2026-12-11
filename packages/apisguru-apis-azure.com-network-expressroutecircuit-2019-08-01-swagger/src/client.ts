/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Network
 * ExpressRouteCircuit resource provider (api-version 2019-08-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_CIRCUITS_SUB =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const P_PROVIDERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const P_CIRCUITS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const P_CIRCUIT = `${P_CIRCUITS_RG}/{circuitName}`;
const P_AUTHORIZATIONS = `${P_CIRCUIT}/authorizations`;
const P_AUTHORIZATION = `${P_AUTHORIZATIONS}/{authorizationName}`;
const P_PEERINGS = `${P_CIRCUIT}/peerings`;
const P_PEERING = `${P_PEERINGS}/{peeringName}`;
const P_ARP_TABLE = `${P_PEERING}/arpTables/{devicePath}`;
const P_CONNECTIONS = `${P_PEERING}/connections`;
const P_CONNECTION = `${P_CONNECTIONS}/{connectionName}`;
const P_PEER_CONNECTIONS = `${P_PEERING}/peerConnections`;
const P_PEER_CONNECTION = `${P_PEER_CONNECTIONS}/{connectionName}`;
const P_ROUTES_TABLE = `${P_PEERING}/routeTables/{devicePath}`;
const P_ROUTES_TABLE_SUMMARY = `${P_PEERING}/routeTablesSummary/{devicePath}`;
const P_PEERING_STATS = `${P_PEERING}/stats`;
const P_CIRCUIT_STATS = `${P_CIRCUIT}/stats`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_CIRCUITS_SUB, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: P_PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: P_CIRCUITS_RG, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: P_CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: P_CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: P_CIRCUIT, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: P_CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: P_AUTHORIZATIONS, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: P_AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: P_AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  {
    method: "PUT",
    path: P_AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  { method: "GET", path: P_PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: P_PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: P_PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: P_PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: P_ARP_TABLE, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "GET", path: P_CONNECTIONS, operationId: "ExpressRouteCircuitConnections_List" },
  { method: "DELETE", path: P_CONNECTION, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: P_CONNECTION, operationId: "ExpressRouteCircuitConnections_Get" },
  { method: "PUT", path: P_CONNECTION, operationId: "ExpressRouteCircuitConnections_CreateOrUpdate" },
  {
    method: "GET",
    path: P_PEER_CONNECTIONS,
    operationId: "PeerExpressRouteCircuitConnections_List",
  },
  { method: "GET", path: P_PEER_CONNECTION, operationId: "PeerExpressRouteCircuitConnections_Get" },
  { method: "POST", path: P_ROUTES_TABLE, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  {
    method: "POST",
    path: P_ROUTES_TABLE_SUMMARY,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: P_PEERING_STATS, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: P_CIRCUIT_STATS, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state reported by Azure Resource Manager. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Service provider provisioning state of a circuit. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Peering type of an ExpressRoute circuit peering. */
export type ExpressRoutePeeringType =
  | "AzurePublicPeering"
  | "AzurePrivatePeering"
  | "MicrosoftPeering";

/** Enabled/disabled state of an ExpressRoute peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Express Route Circuit connection state. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  name?: string;
  tier?: "Standard" | "Premium" | "Basic" | "Local";
  family?: "UnlimitedData" | "MeteredData";
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    authorizationKey?: string;
    authorizationUseStatus?: "Available" | "InUse";
    provisioningState?: ProvisioningState;
  };
}

/** Peering configuration of a Microsoft peering. */
export interface ExpressRouteCircuitPeeringConfig {
  advertisedPublicPrefixes?: readonly string[];
  advertisedCommunities?: readonly string[];
  advertisedPublicPrefixesState?:
    | "NotConfigured"
    | "Configuring"
    | "Configured"
    | "ValidationNeeded";
  customerASN?: number;
  legacyMode?: number;
  routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  routeFilter?: SubResource;
  state?: "Disabled" | "Enabled";
}

/** Statistics associated with a peering. */
export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringProperties {
  azureASN?: number;
  peerASN?: number;
  peeringType?: ExpressRoutePeeringType;
  state?: ExpressRoutePeeringState;
  vlanId?: number;
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  primaryAzurePort?: string;
  secondaryAzurePort?: string;
  sharedKey?: string;
  gatewayManagerEtag?: string;
  lastModifiedBy?: string;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  expressRouteConnection?: SubResource;
  routeFilter?: SubResource;
  stats?: ExpressRouteCircuitStats;
  provisioningState?: ProvisioningState;
  connections?: readonly ExpressRouteCircuitConnection[];
  peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
}

/** Peering in an ExpressRoute circuit. */
export interface ExpressRouteCircuitPeering extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: ExpressRouteCircuitPeeringProperties;
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
  allowClassicOperations?: boolean;
  circuitProvisioningState?: string;
  serviceKey?: string;
  serviceProviderNotes?: string;
  serviceProviderProvisioningState?: ServiceProviderProvisioningState;
  serviceProviderProperties?: {
    peeringLocation?: string;
    serviceProviderName?: string;
    bandwidthInMbps?: number;
  };
  expressRoutePort?: SubResource;
  bandwidthInGbps?: number;
  globalReachEnabled?: boolean;
  gatewayManagerEtag?: string;
  stag?: number;
  peerings?: readonly ExpressRouteCircuitPeering[];
  authorizations?: readonly ExpressRouteCircuitAuthorization[];
  provisioningState?: ProvisioningState;
}

/** ExpressRoute circuit resource. */
export interface ExpressRouteCircuit extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  sku?: ExpressRouteCircuitSku;
  properties?: ExpressRouteCircuitProperties;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: {
    peeringLocations?: readonly string[];
    bandwidthsOffered?: readonly { offerName?: string; valueInMbps?: number }[];
    provisioningState?: ProvisioningState;
  };
}

/** Express Route Circuit Connection resource. */
export interface ExpressRouteCircuitConnection extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    authorizationKey?: string;
    circuitConnectionStatus?: CircuitConnectionStatus;
    expressRouteCircuitPeering?: SubResource;
    peerExpressRouteCircuitPeering?: SubResource;
    provisioningState?: ProvisioningState;
  };
}

/** Peer Express Route Circuit Connection resource. */
export interface PeerExpressRouteCircuitConnection extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    authResourceGuid?: string;
    circuitConnectionStatus?: CircuitConnectionStatus;
    connectionName?: string;
    expressRouteCircuitPeering?: SubResource;
    peerExpressRouteCircuitPeering?: SubResource;
    provisioningState?: ProvisioningState;
  };
}

/** One ARP table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

/** One routes table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTable {
  network?: string;
  nextHop?: string;
  path?: string;
  weight?: number;
  locPrf?: string;
}

/** One routes table summary entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  neighbor?: string;
  v?: number;
  as?: number;
  upDown?: string;
  statePfxRcd?: string;
}

/** Azure list envelope with an optional continuation link. */
export interface ListResult<T> {
  value?: readonly T[];
  nextLink?: string;
}

/** ARP table list envelope. */
export type ExpressRouteArpTableListResult = ListResult<ExpressRouteCircuitArpTable>;

/** Routes table list envelope. */
export type ExpressRouteRoutesTableListResult = ListResult<ExpressRouteCircuitRoutesTable>;

/** Routes table summary list envelope. */
export type ExpressRouteRoutesTableSummaryListResult =
  ListResult<ExpressRouteCircuitRoutesTableSummary>;

/** Tags object accepted by patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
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

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Client API version query parameter, defaults to the client version. */
  apiVersion?: string;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parameters accepted by subscription-scoped operations. */
export interface SubscriptionCall extends CallOptions {
  subscriptionId: string;
}

/** Parameters accepted by resource-group-scoped operations. */
export interface ResourceGroupCall extends SubscriptionCall {
  resourceGroupName: string;
}

/** Parameters accepted by circuit-scoped operations. */
export interface CircuitCall extends ResourceGroupCall {
  circuitName: string;
}

/** Parameters accepted by circuit authorization operations. */
export interface AuthorizationCall extends CircuitCall {
  authorizationName: string;
}

/** Parameters accepted by circuit peering operations. */
export interface PeeringCall extends CircuitCall {
  peeringName: string;
}

/** Parameters accepted by circuit connection operations. */
export interface ConnectionCall extends PeeringCall {
  connectionName: string;
}

/** Parameters accepted by device-path operations. */
export interface DeviceCall extends PeeringCall {
  devicePath: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);
const DANGEROUS_PATH_SEGMENTS = new Set<string>([".", ".."]);
const MAX_ERROR_BODY_CHARS = 4096;
const MAX_POLLUTION_DEPTH = 64;

/** Reject CR/LF and NUL in a header name or value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate one path parameter against traversal and origin-override payloads. */
export function sanitizePathParam(name: string, raw: string): string {
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${name}`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("://") || decoded.startsWith("//") || decoded.startsWith("\\\\")) {
    throw new Error(`Origin override rejected in path parameter: ${name}`);
  }
  for (const segment of decoded.split(/[\\/]+/)) {
    if (DANGEROUS_PATH_SEGMENTS.has(segment)) {
      throw new Error(`Path traversal rejected in path parameter: ${name}`);
    }
  }
  return encodeURIComponent(raw);
}

/** Reject prototype-polluting keys anywhere inside a value. */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_POLLUTION_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution rejected: ${key}`);
    }
    assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
  }
}

function fillPath(template: string, params: object): string {
  const record = params as Record<string, unknown>;
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = record[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return sanitizePathParam(name, String(value));
  });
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
      throw new ApiError("Malformed JSON response", 200, text.slice(0, MAX_ERROR_BODY_CHARS));
    }
    return text.slice(0, MAX_ERROR_BODY_CHARS);
  }
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: sub });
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
    const extraHeaders = options.headers ?? {};
    for (const [key, value] of Object.entries(extraHeaders)) {
      sanitizeHeaderValue(key);
      sanitizeHeaderValue(value);
    }
    this.headers = extraHeaders;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseOrigin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution rejected: ${key}`);
      }
      if (/[\r\n]/.test(key)) {
        throw new Error("Invalid CRLF sequence in query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsListAll(
    params: SubscriptionCall
  ): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request<ListResult<ExpressRouteCircuit>>(
      "GET",
      fillPath(P_CIRCUITS_SUB, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async expressRouteServiceProvidersList(
    params: SubscriptionCall
  ): Promise<ListResult<ExpressRouteServiceProvider>> {
    return this.request<ListResult<ExpressRouteServiceProvider>>(
      "GET",
      fillPath(P_PROVIDERS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsList(
    params: ResourceGroupCall
  ): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request<ListResult<ExpressRouteCircuit>>(
      "GET",
      fillPath(P_CIRCUITS_RG, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsDelete(params: CircuitCall): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(P_CIRCUIT, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsGet(params: CircuitCall): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "GET",
      fillPath(P_CIRCUIT, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsUpdateTags(
    params: CircuitCall,
    body: TagsObject
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PATCH",
      fillPath(P_CIRCUIT, params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitCall,
    body: ExpressRouteCircuit
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PUT",
      fillPath(P_CIRCUIT, params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations` */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitCall
  ): Promise<ListResult<ExpressRouteCircuitAuthorization>> {
    return this.request<ListResult<ExpressRouteCircuitAuthorization>>(
      "GET",
      fillPath(P_AUTHORIZATIONS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsDelete(params: AuthorizationCall): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(P_AUTHORIZATION, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationCall
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "GET",
      fillPath(P_AUTHORIZATION, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationCall,
    body: ExpressRouteCircuitAuthorization
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "PUT",
      fillPath(P_AUTHORIZATION, params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings` */
  async expressRouteCircuitPeeringsList(
    params: CircuitCall
  ): Promise<ListResult<ExpressRouteCircuitPeering>> {
    return this.request<ListResult<ExpressRouteCircuitPeering>>(
      "GET",
      fillPath(P_PEERINGS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsDelete(params: PeeringCall): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(P_PEERING, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsGet(params: PeeringCall): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "GET",
      fillPath(P_PEERING, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringCall,
    body: ExpressRouteCircuitPeering
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "PUT",
      fillPath(P_PEERING, params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}` */
  async expressRouteCircuitsListArpTable(
    params: DeviceCall
  ): Promise<ExpressRouteArpTableListResult> {
    return this.request<ExpressRouteArpTableListResult>(
      "POST",
      fillPath(P_ARP_TABLE, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections` */
  async expressRouteCircuitConnectionsList(
    params: PeeringCall
  ): Promise<ListResult<ExpressRouteCircuitConnection>> {
    return this.request<ListResult<ExpressRouteCircuitConnection>>(
      "GET",
      fillPath(P_CONNECTIONS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsDelete(params: ConnectionCall): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(P_CONNECTION, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionCall
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "GET",
      fillPath(P_CONNECTION, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionCall,
    body: ExpressRouteCircuitConnection
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "PUT",
      fillPath(P_CONNECTION, params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/peerConnections` */
  async peerExpressRouteCircuitConnectionsList(
    params: PeeringCall
  ): Promise<ListResult<PeerExpressRouteCircuitConnection>> {
    return this.request<ListResult<PeerExpressRouteCircuitConnection>>(
      "GET",
      fillPath(P_PEER_CONNECTIONS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/peerConnections/{connectionName}` */
  async peerExpressRouteCircuitConnectionsGet(
    params: ConnectionCall
  ): Promise<PeerExpressRouteCircuitConnection> {
    return this.request<PeerExpressRouteCircuitConnection>(
      "GET",
      fillPath(P_PEER_CONNECTION, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}` */
  async expressRouteCircuitsListRoutesTable(
    params: DeviceCall
  ): Promise<ExpressRouteRoutesTableListResult> {
    return this.request<ExpressRouteRoutesTableListResult>(
      "POST",
      fillPath(P_ROUTES_TABLE, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DeviceCall
  ): Promise<ExpressRouteRoutesTableSummaryListResult> {
    return this.request<ExpressRouteRoutesTableSummaryListResult>(
      "POST",
      fillPath(P_ROUTES_TABLE_SUMMARY, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats` */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringCall
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      fillPath(P_PEERING_STATS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats` */
  async expressRouteCircuitsGetStats(params: CircuitCall): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      fillPath(P_CIRCUIT_STATS, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  private query(params: CallOptions): Record<string, QueryValue> {
    const apiVersion = params.apiVersion ?? this.apiVersion;
    if (/[\r\n]/.test(apiVersion)) {
      throw new Error("Invalid CRLF sequence in api-version");
    }
    return { "api-version": apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertNoPrototypePollution(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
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
        signal?.removeEventListener("abort", forwardAbort);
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
