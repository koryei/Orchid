/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit
 * Resource Provider (`apisguru-apis-azure.com-network-expressroutecircuit-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;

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
  { method: "GET", path: CIRCUITS, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  {
    method: "PUT",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: `${PEERING}/arpTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "GET", path: CONNECTIONS, operationId: "ExpressRouteCircuitConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_CreateOrUpdate" },
  { method: "GET", path: PEER_CONNECTIONS, operationId: "PeerExpressRouteCircuitConnections_List" },
  { method: "GET", path: PEER_CONNECTION, operationId: "PeerExpressRouteCircuitConnections_Get" },
  { method: "POST", path: `${PEERING}/routeTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PEERING}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${CIRCUIT}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Peering type of an ExpressRoute circuit. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** Enabled/disabled state of a peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Service provider provisioning state. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Circuit connection status. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Stats associated with a peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic" | "Local";
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Peering configuration. */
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
  readonly routeFilter?: SubResource;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly authorizationKey?: string;
    readonly authorizationUseStatus?: "Available" | "InUse";
    readonly provisioningState?: ProvisioningState;
  };
  readonly type?: string;
}

/** Express Route Circuit Connection in a peering. */
export interface ExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authorizationKey?: string;
    readonly circuitConnectionStatus?: CircuitConnectionStatus;
    readonly expressRouteCircuitPeering?: SubResource;
    readonly peerExpressRouteCircuitPeering?: SubResource;
    readonly provisioningState?: ProvisioningState;
  };
  readonly type?: string;
}

/** Peer Express Route Circuit Connection in a peering. */
export interface PeerExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authResourceGuid?: string;
    readonly circuitConnectionStatus?: CircuitConnectionStatus;
    readonly connectionName?: string;
    readonly expressRouteCircuitPeering?: SubResource;
    readonly peerExpressRouteCircuitPeering?: SubResource;
    readonly provisioningState?: ProvisioningState;
  };
  readonly type?: string;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly azureASN?: number;
    readonly connections?: readonly ExpressRouteCircuitConnection[];
    readonly expressRouteConnection?: { readonly id?: string };
    readonly gatewayManagerEtag?: string;
    readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
    readonly lastModifiedBy?: string;
    readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
    readonly peerASN?: number;
    readonly peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
    readonly peeringType?: ExpressRoutePeeringType;
    readonly primaryAzurePort?: string;
    readonly primaryPeerAddressPrefix?: string;
    readonly provisioningState?: ProvisioningState;
    readonly routeFilter?: SubResource;
    readonly secondaryAzurePort?: string;
    readonly secondaryPeerAddressPrefix?: string;
    readonly sharedKey?: string;
    readonly state?: ExpressRoutePeeringState;
    readonly stats?: ExpressRouteCircuitStats;
    readonly vlanId?: number;
  };
  readonly type?: string;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: {
    readonly allowClassicOperations?: boolean;
    readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
    readonly bandwidthInGbps?: number;
    readonly circuitProvisioningState?: string;
    readonly expressRoutePort?: SubResource;
    readonly gatewayManagerEtag?: string;
    readonly globalReachEnabled?: boolean;
    readonly peerings?: readonly ExpressRouteCircuitPeering[];
    readonly provisioningState?: ProvisioningState;
    readonly serviceKey?: string;
    readonly serviceProviderNotes?: string;
    readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
    readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
    readonly stag?: number;
  };
  readonly sku?: ExpressRouteCircuitSku;
}

/** List of ExpressRoute circuits. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: {
    readonly bandwidthsOffered?: readonly { readonly offerName?: string; readonly valueInMbps?: number }[];
    readonly peeringLocations?: readonly string[];
    readonly provisioningState?: ProvisioningState;
  };
}

/** List of ExpressRoute service providers. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** List of circuit authorizations. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** List of circuit peerings. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** List of circuit connections. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitConnection[];
}

/** List of peered circuit connections. */
export interface PeerExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeerExpressRouteCircuitConnection[];
}

/** One entry of an ARP table. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ARP table operation. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One entry of a routes table. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for the routes table operation. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** One entry of a routes table summary. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Response for the routes table summary operation. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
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
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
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

/** Parameters identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying one ExpressRoute circuit. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Parameters identifying one peer circuit connection. */
export interface PeerConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Parameters identifying a device path under a peering. */
export interface DevicePathParams extends PeeringParams {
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

/** Error thrown when the per-attempt timeout aborts a request. */
export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Request timed out after ${ms}ms`);
    this.name = "TimeoutError";
  }
}

/** Error thrown when the caller's AbortSignal cancels a request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_BODY_DEPTH = 64;
const MAX_QUERY_LENGTH = 8192;
const MAX_RETRY_AFTER_MS = 2_000;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Strip CRLF and other control characters, refusing header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 && code !== 0x09) {
      throw new Error("Invalid control character in header value");
    }
  }
  return value;
}

/** Validate a header name so it cannot smuggle a second header or line. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Decode a value repeatedly until it is stable, to catch double encoding. */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** True when a single path segment would escape its position or inject a scheme. */
function isUnsafeSegment(value: string): boolean {
  const normalized = value.replace(/\\/g, "/").toLowerCase();
  if (normalized.includes("../") || normalized.includes("/..") || normalized === "..") {
    return true;
  }
  if (normalized.includes("%2e") || normalized.includes("%2f") || normalized.includes("%5c")) {
    return true;
  }
  const decoded = fullyDecode(value).replace(/\\/g, "/");
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\u0000")) {
    return true;
  }
  return /^[a-z][a-z0-9+.-]*:/i.test(decoded);
}

/** True when a full endpoint path contains dot-segments or backslashes. */
function hasDotSegments(path: string): boolean {
  const decoded = fullyDecode(path);
  if (decoded.includes("\\") || decoded.includes("\u0000")) {
    return true;
  }
  return /(^|\/)\.\.?(\/|$)/.test(decoded);
}

/** Encode one path segment, rejecting empty, traversal and control values. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n\u0000]/.test(value) || isUnsafeSegment(value)) {
    throw new Error(`Unsafe value for path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a JSON body, tolerating the empty payloads ARM returns for 204/202. */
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

/** Build a prototype-free plain object. */
function plainRecord(): Record<string, unknown> {
  return Object.create(null) as Record<string, unknown>;
}

/**
 * Deep clone a request payload as prototype-free data, bounded in depth and
 * node count so hostile (deeply nested) input cannot exhaust the stack.
 */
function deepSafeClone(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds maximum nesting depth");
  }
  budget.nodes += 1;
  if (budget.nodes > 200_000) {
    throw new Error("Request body exceeds maximum size");
  }
  if (value === null || typeof value !== "object") {
    return typeof value === "function" || typeof value === "symbol" ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => deepSafeClone(entry, depth + 1, budget));
  }
  const out = plainRecord();
  for (const key of Object.keys(value)) {
    if (POLLUTION_KEYS.has(key)) {
      continue;
    }
    out[key] = deepSafeClone((value as Record<string, unknown>)[key], depth + 1, budget);
  }
  return out;
}

/** Serialize a request body after sanitizing it against prototype pollution. */
function serializeBody(body: unknown): string {
  const text = JSON.stringify(deepSafeClone(body));
  return text === undefined ? "null" : text;
}

/** Validate a query value against control characters and size limits. */
function sanitizeQueryValue(value: QueryValue, key: string): string {
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (text.length > MAX_QUERY_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

function resourceGroupBase(params: ResourceGroupParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Network/expressRouteCircuits"
  );
}

function circuitPath(params: CircuitParams): string {
  return `${resourceGroupBase(params)}/${encodeSegment(params.circuitName, "circuitName")}`;
}

function peeringPath(params: PeeringParams): string {
  return `${circuitPath(params)}/peerings/${encodeSegment(params.peeringName, "peeringName")}`;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(base);
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken === undefined ? undefined : sanitizeHeaderValue(options.accessToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    if (path.startsWith("//")) {
      throw new Error("Protocol-relative path blocked");
    }
    if (hasDotSegments(path)) {
      throw new Error("Path traversal blocked");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query ?? {})) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      const value = (query ?? {})[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(value, key));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/expressRouteCircuits`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/expressRouteServiceProviders`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      resourceGroupBase(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "GET",
      circuitPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PUT",
      circuitPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>(
      "PATCH",
      circuitPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsDelete(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      circuitPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>(
      "GET",
      `${circuitPath(params)}/authorizations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "GET",
      this.authorizationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "PUT",
      this.authorizationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.authorizationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${circuitPath(params)}/peerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "GET",
      peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "PUT",
      peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${peeringPath(params)}/arpTables/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${peeringPath(params)}/routeTables/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${peeringPath(params)}/routeTablesSummary/${encodeSegment(params.devicePath, "devicePath")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${peeringPath(params)}/stats`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${circuitPath(params)}/stats`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections`. */
  async expressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnectionListResult> {
    return this.request<ExpressRouteCircuitConnectionListResult>(
      "GET",
      `${peeringPath(params)}/connections`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../connections/{connectionName}`. */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "GET",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../connections/{connectionName}`. */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request<ExpressRouteCircuitConnection>(
      "PUT",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../connections/{connectionName}`. */
  async expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/peerConnections`. */
  async peerExpressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnectionListResult> {
    return this.request<PeerExpressRouteCircuitConnectionListResult>(
      "GET",
      `${peeringPath(params)}/peerConnections`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerConnections/{connectionName}`. */
  async peerExpressRouteCircuitConnectionsGet(
    params: PeerConnectionParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnection> {
    return this.request<PeerExpressRouteCircuitConnection>(
      "GET",
      `${peeringPath(params)}/peerConnections/${encodeSegment(params.connectionName, "connectionName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private authorizationPath(params: AuthorizationParams): string {
    return `${circuitPath(params)}/authorizations/${encodeSegment(
      params.authorizationName,
      "authorizationName"
    )}`;
  }

  private connectionPath(params: ConnectionParams): string {
    return `${peeringPath(params)}/connections/${encodeSegment(params.connectionName, "connectionName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    const extraHeaders = Object.entries(this.headers).map(
      ([key, value]) => [sanitizeHeaderName(key), sanitizeHeaderValue(value)] as const
    );

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      if (options.signal?.aborted) {
        throw new AbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extraHeaders) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new AbortError();
        }
        const failure = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (canRetry) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw failure;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = (response.headers.get("Retry-After") ?? "0").trim();
    const retryAfter = /^\d+$/.test(header) ? Number(header) : 0;
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
