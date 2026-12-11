/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit
 * Resource Provider (`apisguru-apis-azure.com-network-expressroutecircuit-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the {@link ROUTES} table; the endpoint
 * manifest and the client methods are both generated from it.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

type Params = Record<string, string | undefined>;

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const NETWORK = `${SUBSCRIPTION}/providers/Microsoft.Network`;
const CIRCUITS = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`;
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATION = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;
const CONNECTION = `${PEERING}/connections/{connectionName}`;

/** `[method, path, operationId, client method name]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string, string])[] = [
  ["GET", `${NETWORK}/expressRouteCircuits`, "ExpressRouteCircuits_ListAll", "expressRouteCircuitsListAll"],
  [
    "GET",
    `${NETWORK}/expressRouteServiceProviders`,
    "ExpressRouteServiceProviders_List",
    "expressRouteServiceProvidersList",
  ],
  ["GET", CIRCUITS, "ExpressRouteCircuits_List", "expressRouteCircuitsList"],
  ["DELETE", CIRCUIT, "ExpressRouteCircuits_Delete", "expressRouteCircuitsDelete"],
  ["GET", CIRCUIT, "ExpressRouteCircuits_Get", "expressRouteCircuitsGet"],
  ["PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags", "expressRouteCircuitsUpdateTags"],
  ["PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate", "expressRouteCircuitsCreateOrUpdate"],
  [
    "GET",
    `${CIRCUIT}/authorizations`,
    "ExpressRouteCircuitAuthorizations_List",
    "expressRouteCircuitAuthorizationsList",
  ],
  [
    "DELETE",
    AUTHORIZATION,
    "ExpressRouteCircuitAuthorizations_Delete",
    "expressRouteCircuitAuthorizationsDelete",
  ],
  ["GET", AUTHORIZATION, "ExpressRouteCircuitAuthorizations_Get", "expressRouteCircuitAuthorizationsGet"],
  [
    "PUT",
    AUTHORIZATION,
    "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
    "expressRouteCircuitAuthorizationsCreateOrUpdate",
  ],
  ["GET", `${CIRCUIT}/peerings`, "ExpressRouteCircuitPeerings_List", "expressRouteCircuitPeeringsList"],
  ["DELETE", PEERING, "ExpressRouteCircuitPeerings_Delete", "expressRouteCircuitPeeringsDelete"],
  ["GET", PEERING, "ExpressRouteCircuitPeerings_Get", "expressRouteCircuitPeeringsGet"],
  ["PUT", PEERING, "ExpressRouteCircuitPeerings_CreateOrUpdate", "expressRouteCircuitPeeringsCreateOrUpdate"],
  ["POST", `${PEERING}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable", "expressRouteCircuitsListArpTable"],
  ["GET", `${PEERING}/connections`, "ExpressRouteCircuitConnections_List", "expressRouteCircuitConnectionsList"],
  ["DELETE", CONNECTION, "ExpressRouteCircuitConnections_Delete", "expressRouteCircuitConnectionsDelete"],
  ["GET", CONNECTION, "ExpressRouteCircuitConnections_Get", "expressRouteCircuitConnectionsGet"],
  ["PUT", CONNECTION, "ExpressRouteCircuitConnections_CreateOrUpdate", "expressRouteCircuitConnectionsCreateOrUpdate"],
  [
    "GET",
    `${PEERING}/peerConnections`,
    "PeerExpressRouteCircuitConnections_List",
    "peerExpressRouteCircuitConnectionsList",
  ],
  [
    "GET",
    `${PEERING}/peerConnections/{connectionName}`,
    "PeerExpressRouteCircuitConnections_Get",
    "peerExpressRouteCircuitConnectionsGet",
  ],
  ["POST", `${PEERING}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable", "expressRouteCircuitsListRoutesTable"],
  [
    "POST",
    `${PEERING}/routeTablesSummary/{devicePath}`,
    "ExpressRouteCircuits_ListRoutesTableSummary",
    "expressRouteCircuitsListRoutesTableSummary",
  ],
  ["GET", `${PEERING}/stats`, "ExpressRouteCircuits_GetPeeringStats", "expressRouteCircuitsGetPeeringStats"],
  ["GET", `${CIRCUIT}/stats`, "ExpressRouteCircuits_GetStats", "expressRouteCircuitsGetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const CONTROL_CHARS = /[\r\n\u0000]/;
const OTHER_CONTROL_CHARS = /[\u0001-\u0008\u000b\u000c\u000e-\u001f]/;
const MAX_BODY_DEPTH = 64;
const MAX_QUERY_LENGTH = 8192;
const MAX_RETRY_AFTER_MS = 2_000;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const PATH_PARAM = /\{(\w+)\}/g;

/** Strip CRLF and other control characters, refusing header injection. */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (OTHER_CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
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
  if (CONTROL_CHARS.test(value) || isUnsafeSegment(value)) {
    throw new Error(`Unsafe value for path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Substitute every `{param}` of a route template with an encoded segment. */
function fill(template: string, params: Params): string {
  return template.replace(PATH_PARAM, (_match, key: string) => encodeSegment(params[key] ?? "", key));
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
  const out = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    if (!UNSAFE_KEYS.includes(key)) {
      out[key] = deepSafeClone((value as Record<string, unknown>)[key], depth + 1, budget);
    }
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
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (text.length > MAX_QUERY_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit Resource Provider.
 * One method per OpenAPI operation is installed on the prototype from
 * {@link ROUTES}; the declarations below describe their public signatures.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
 */
export interface OrchidClient {
  expressRouteCircuitsListAll(params: SubscriptionParams, options?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteServiceProviderListResult>;
  expressRouteCircuitsList(params: ResourceGroupParams, options?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  expressRouteCircuitsGet(params: CircuitParams, options?: RequestOptions): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsDelete(params: CircuitParams, options?: RequestOptions): Promise<undefined>;
  expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<AuthorizationListResult>;
  expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsDelete(params: AuthorizationParams, options?: RequestOptions): Promise<undefined>;
  expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeeringListResult>;
  expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsDelete(params: PeeringParams, options?: RequestOptions): Promise<undefined>;
  expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsArpTableListResult>;
  expressRouteCircuitConnectionsList(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnectionListResult>;
  expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsDelete(params: ConnectionParams, options?: RequestOptions): Promise<undefined>;
  peerExpressRouteCircuitConnectionsList(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<PeerExpressRouteCircuitConnectionListResult>;
  peerExpressRouteCircuitConnectionsGet(
    params: PeerConnectionParams,
    options?: RequestOptions
  ): Promise<PeerExpressRouteCircuitConnection>;
  expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableListResult>;
  expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult>;
  expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitStats>;
  expressRouteCircuitsGetStats(params: CircuitParams, options?: RequestOptions): Promise<ExpressRouteCircuitStats>;
}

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

  static {
    const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
    for (const [method, path, , name] of ROUTES) {
      proto[name] = function op(
        this: OrchidClient,
        params: Params,
        first?: unknown,
        second?: RequestOptions
      ): Promise<unknown> {
        const hasBody = method === "PUT" || method === "PATCH";
        return this.request(
          method,
          fill(path, params),
          { "api-version": params.apiVersion ?? this.apiVersion },
          hasBody ? first : undefined,
          (hasBody ? second : (first as RequestOptions | undefined)) ?? {}
        );
      };
    }
  }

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
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.includes(key) || value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, sanitizeQueryValue(value, key));
    }
    return url;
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
        const status = response.status;
        if (canRetry && (status === 429 || status === 502 || status === 503 || status === 504)) {
          const header = (response.headers.get("Retry-After") ?? "").trim();
          const retryAfter = /^\d+$/.test(header) ? Number(header) : 0;
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
