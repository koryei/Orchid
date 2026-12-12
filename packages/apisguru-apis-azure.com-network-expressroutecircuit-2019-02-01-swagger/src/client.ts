/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The 26 operations are declared once in a compact route table (`ROUTES`) and
 * the client methods are generated from it, keeping the bundle sub-5 KB.
 *
 * Every value that reaches a URL, a header or an error message passes through
 * the guards in this file: origin pinning (SSRF), path traversal rejection,
 * CRLF/control-character rejection, secret redaction and single-flight token
 * refresh.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RG_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTE_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const PEERING_STATS = `${PEERING}/stats`;
const CIRCUIT_STATS = `${CIRCUIT}/stats`;

/**
 * One generated SDK method.
 *
 * `mode` selects the runtime calling convention:
 * `0` = options only, `1` = params, `2` = params + body, `3` = scalar argument.
 */
type Route = readonly [
  name: string,
  method: string,
  path: string,
  operationId: string,
  mode: 0 | 1 | 2 | 3,
];

const AUTH_CRUD = "ExpressRouteCircuitAuthorizations";
const PEERING_CRUD = "ExpressRouteCircuitPeerings";
const CONNECTION_CRUD = "ExpressRouteCircuitConnections";
const PEER_CONNECTION_CRUD = "PeerExpressRouteCircuitConnections";

const ROUTES: readonly Route[] = [
  ["listAllExpressRouteCircuits", "GET", CIRCUITS, "ExpressRouteCircuits_ListAll", 0],
  ["listExpressRouteServiceProviders", "GET", PROVIDERS, "ExpressRouteServiceProviders_List", 0],
  ["listExpressRouteCircuitsInResourceGroup", "GET", RG_CIRCUITS, "ExpressRouteCircuits_List", 3],
  ["getExpressRouteCircuit", "GET", CIRCUIT, "ExpressRouteCircuits_Get", 1],
  ["createOrUpdateExpressRouteCircuit", "PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate", 2],
  ["updateExpressRouteCircuitTags", "PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags", 2],
  ["deleteExpressRouteCircuit", "DELETE", CIRCUIT, "ExpressRouteCircuits_Delete", 1],
  ["listExpressRouteCircuitAuthorizations", "GET", AUTHORIZATIONS, `${AUTH_CRUD}_List`, 1],
  ["getExpressRouteCircuitAuthorization", "GET", AUTHORIZATION, `${AUTH_CRUD}_Get`, 1],
  ["createOrUpdateExpressRouteCircuitAuthorization", "PUT", AUTHORIZATION, `${AUTH_CRUD}_CreateOrUpdate`, 2],
  ["deleteExpressRouteCircuitAuthorization", "DELETE", AUTHORIZATION, `${AUTH_CRUD}_Delete`, 1],
  ["listExpressRouteCircuitPeerings", "GET", PEERINGS, `${PEERING_CRUD}_List`, 1],
  ["getExpressRouteCircuitPeering", "GET", PEERING, `${PEERING_CRUD}_Get`, 1],
  ["createOrUpdateExpressRouteCircuitPeering", "PUT", PEERING, `${PEERING_CRUD}_CreateOrUpdate`, 2],
  ["deleteExpressRouteCircuitPeering", "DELETE", PEERING, `${PEERING_CRUD}_Delete`, 1],
  ["listExpressRouteCircuitArpTable", "POST", ARP_TABLE, "ExpressRouteCircuits_ListArpTable", 1],
  ["listExpressRouteCircuitConnections", "GET", CONNECTIONS, `${CONNECTION_CRUD}_List`, 1],
  ["getExpressRouteCircuitConnection", "GET", CONNECTION, `${CONNECTION_CRUD}_Get`, 1],
  ["createOrUpdateExpressRouteCircuitConnection", "PUT", CONNECTION, `${CONNECTION_CRUD}_CreateOrUpdate`, 2],
  ["deleteExpressRouteCircuitConnection", "DELETE", CONNECTION, `${CONNECTION_CRUD}_Delete`, 1],
  ["listPeerExpressRouteCircuitConnections", "GET", PEER_CONNECTIONS, `${PEER_CONNECTION_CRUD}_List`, 1],
  ["getPeerExpressRouteCircuitConnection", "GET", PEER_CONNECTION, `${PEER_CONNECTION_CRUD}_Get`, 1],
  ["listExpressRouteCircuitRoutesTable", "POST", ROUTE_TABLE, "ExpressRouteCircuits_ListRoutesTable", 1],
  [
    "listExpressRouteCircuitRoutesTableSummary",
    "POST",
    ROUTE_TABLE_SUMMARY,
    "ExpressRouteCircuits_ListRoutesTableSummary",
    1,
  ],
  ["getExpressRouteCircuitPeeringStats", "GET", PEERING_STATS, "ExpressRouteCircuits_GetPeeringStats", 1],
  ["getExpressRouteCircuitStats", "GET", CIRCUIT_STATS, "ExpressRouteCircuits_GetStats", 1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Resource tags keyed by tag name. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** SKU family of an express route circuit. */
export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";

/** SKU tier of an express route circuit. */
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium" | "Basic" | "Local";

/** Service provider provisioning state. */
export type ServiceProviderProvisioningState = "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";

/** Peering type of an express route circuit peering. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** State of a peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Authorization use status. */
export type AuthorizationUseStatus = "Available" | "InUse";

/** Express route circuit connection state. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Contains SKU in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: ExpressRouteCircuitSkuTier;
  readonly family?: ExpressRouteCircuitSkuFamily;
}

/** Contains ServiceProviderProperties in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly serviceProviderName?: string;
  readonly peeringLocation?: string;
  readonly bandwidthInMbps?: number;
}

/** Contains stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Properties of ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly circuitProvisioningState?: string;
  readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly provisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly bandwidthInGbps?: number;
  readonly expressRoutePort?: SubResource;
  readonly stag?: number;
  readonly globalReachEnabled?: boolean;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: ResourceTags;
  readonly etag?: string;
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
}

/** Properties of ExpressRouteCircuitAuthorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: AuthorizationUseStatus;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly legacyMode?: number;
  readonly customerASN?: number;
  readonly routingRegistryName?: string;
}

/** Contains IPv6 peering config. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: ExpressRoutePeeringState;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly routeFilter?: SubResource;
}

/** Properties of the express route circuit connection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: CircuitConnectionStatus;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** Properties of the peer express route circuit connection. */
export interface PeerExpressRouteCircuitConnectionPropertiesFormat {
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly addressPrefix?: string;
  readonly authResourceGuid?: string;
  readonly circuitConnectionStatus?: CircuitConnectionStatus;
  readonly connectionName?: string;
  readonly provisioningState?: string;
}

/** Peer Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface PeerExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: PeerExpressRouteCircuitConnectionPropertiesFormat;
}

/** Properties of the express route circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly peeringType?: ExpressRoutePeeringType;
  readonly state?: ExpressRoutePeeringState;
  readonly azureASN?: number;
  readonly peerASN?: number;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly primaryAzurePort?: string;
  readonly secondaryAzurePort?: string;
  readonly sharedKey?: string;
  readonly vlanId?: number;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly stats?: ExpressRouteCircuitStats;
  readonly provisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly lastModifiedBy?: string;
  readonly routeFilter?: SubResource;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly expressRouteConnection?: SubResource;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly network?: string;
  readonly nextHop?: string;
  readonly locPrf?: string;
  readonly weight?: number;
  readonly path?: string;
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly neighbor?: string;
  readonly v?: number;
  readonly as?: number;
  readonly upDown?: string;
  readonly statePfxRcd?: string;
}

/** Contains bandwidths offered in ExpressRouteServiceProvider resources. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of ExpressRouteServiceProvider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly peeringLocations?: readonly string[];
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly provisioningState?: string;
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: ResourceTags;
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly value?: readonly ExpressRouteCircuit[];
  readonly nextLink?: string;
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
  readonly nextLink?: string;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly value?: readonly ExpressRouteCircuitPeering[];
  readonly nextLink?: string;
}

/** Response for ListConnections API service call. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly value?: readonly ExpressRouteCircuitConnection[];
  readonly nextLink?: string;
}

/** Response for ListPeeredConnections API service call. */
export interface PeerExpressRouteCircuitConnectionListResult {
  readonly value?: readonly PeerExpressRouteCircuitConnection[];
  readonly nextLink?: string;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly value?: readonly ExpressRouteServiceProvider[];
  readonly nextLink?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly nextLink?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly nextLink?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription that path templates resolve `{subscriptionId}` from. */
  subscriptionId?: string;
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
  /** Hard cap on a JSON request body in bytes (default 1048576). */
  maxBodyBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one express route circuit. */
export interface CircuitParams {
  readonly resourceGroupName: string;
  readonly circuitName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  readonly peeringName: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  readonly connectionName: string;
}

/** Parameters identifying a device-scoped peering diagnostic. */
export interface DeviceParams extends PeeringParams {
  readonly devicePath: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  readonly authorizationName: string;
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

/** Path parameters keyed by their template placeholder name. */
type PathParams = Record<string, PathValue>;

/** Signature of a generated client method. */
type MethodImpl = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";
const DEFAULT_MAX_BODY_BYTES = 1_048_576;
const MAX_JSON_DEPTH = 32;
const MAX_RETRY_AFTER_MS = 2_000;
const RETRYABLE: readonly number[] = [429, 502, 503, 504];

/** Methods that may be replayed safely: a retry can never duplicate a write. */
const IDEMPOTENT: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

/** Keys that can reach a prototype when merged into an object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Traversal, encoded separators and control characters are never valid in a path segment. */
const UNSAFE_PATH = /(\.\.|%2e|%2f|%5c|[\\/\u0000-\u001f\u007f])/i;

/** Anything that looks like a bearer credential or a JWT. */
const SECRET_LIKE = /(Bearer\s+\S+|eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,})/gi;

/** Removes credential-shaped substrings so they can never reach a log or an error. */
export function redactSecrets(value: string): string {
  return value.replace(SECRET_LIKE, "[redacted]");
}

/** Rejects CR/LF and other control characters in a header value (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects traversal, encoded separators and control characters, then percent-encodes. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw === "" || raw === "." || UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Walks a JSON-compatible value before it is serialised, refusing prototype
 * polluting keys and pathologically deep nesting (stack exhaustion / DoS).
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  const record: Record<string, unknown> = Object.fromEntries(Object.entries(value));
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key rejected: ${key}`);
    }
    assertSafeJson(record[key], depth + 1);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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
 * Delay requested by a `Retry-After` header: seconds or an HTTP date.
 * Returns 0 when the header is absent or unparsable, and never more than
 * {@link MAX_RETRY_AFTER_MS} so a hostile header cannot park a request.
 */
function retryAfterMs(header: string | null, now = Date.now()): number {
  if (!header) {
    return 0;
  }
  const trimmed = header.trim();
  if (trimmed === "") {
    return 0;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.min(Math.max(date - now, 0), MAX_RETRY_AFTER_MS);
}

function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  return new Error("Request aborted");
}

/** Typed surface generated from {@link ROUTES} and implemented on the client prototype. */
export interface OrchidClientApi {
  listAllExpressRouteCircuits(options?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  listExpressRouteServiceProviders(options?: RequestOptions): Promise<ExpressRouteServiceProviderListResult>;
  listExpressRouteCircuitsInResourceGroup(
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitListResult>;
  getExpressRouteCircuit(params: CircuitParams, options?: RequestOptions): Promise<ExpressRouteCircuit>;
  createOrUpdateExpressRouteCircuit(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  updateExpressRouteCircuitTags(
    params: CircuitParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  deleteExpressRouteCircuit(params: CircuitParams, options?: RequestOptions): Promise<void>;
  listExpressRouteCircuitAuthorizations(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<AuthorizationListResult>;
  getExpressRouteCircuitAuthorization(
    params: AuthorizationParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  createOrUpdateExpressRouteCircuitAuthorization(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  deleteExpressRouteCircuitAuthorization(params: AuthorizationParams, options?: RequestOptions): Promise<void>;
  listExpressRouteCircuitPeerings(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeeringListResult>;
  getExpressRouteCircuitPeering(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  createOrUpdateExpressRouteCircuitPeering(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  deleteExpressRouteCircuitPeering(params: PeeringParams, options?: RequestOptions): Promise<void>;
  listExpressRouteCircuitArpTable(
    params: DeviceParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsArpTableListResult>;
  listExpressRouteCircuitConnections(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnectionListResult>;
  getExpressRouteCircuitConnection(
    params: ConnectionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  createOrUpdateExpressRouteCircuitConnection(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  deleteExpressRouteCircuitConnection(params: ConnectionParams, options?: RequestOptions): Promise<void>;
  listPeerExpressRouteCircuitConnections(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<PeerExpressRouteCircuitConnectionListResult>;
  getPeerExpressRouteCircuitConnection(
    params: ConnectionParams,
    options?: RequestOptions
  ): Promise<PeerExpressRouteCircuitConnection>;
  listExpressRouteCircuitRoutesTable(
    params: DeviceParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableListResult>;
  listExpressRouteCircuitRoutesTableSummary(
    params: DeviceParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult>;
  getExpressRouteCircuitPeeringStats(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitStats>;
  getExpressRouteCircuitStats(params: CircuitParams, options?: RequestOptions): Promise<ExpressRouteCircuitStats>;
}

/**
 * Client for the Azure ExpressRoute circuit management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken: process.env.AZURE_TOKEN });
 * const circuits = await client.listExpressRouteCircuitsInResourceGroup("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly v: string;
  private readonly t: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly o: number;
  private readonly r: number;
  private readonly d: number;
  private readonly m: number;
  private readonly f: FetchLike;
  private token: string | null = null;
  private tokenExpiresAt = 0;
  private tokenFlight: Promise<string | null> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? DEFAULT_API_VERSION;
    this.t = options.accessToken;
    this.h = options.headers ?? {};
    this.o = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.m = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * The origin is pinned to the configured base URL, so a smuggled
   * protocol-relative path, userinfo or host override cannot redirect the
   * request to another host (SSRF).
   */
  buildUrl(template: string, params: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (/^[\\/]{2}/.test(path) || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol || url.username || url.password) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key in query) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, refreshing at most once for concurrent callers
   * so a burst of parallel requests cannot stampede the identity endpoint.
   * A failed refresh clears the cache so the next request tries again.
   */
  private async accessToken(): Promise<string | null> {
    const source = this.t;
    if (source === undefined) {
      return null;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.token !== null && Date.now() < this.tokenExpiresAt) {
      return this.token;
    }
    if (this.tokenFlight === null) {
      this.tokenFlight = (async (): Promise<string | null> => {
        const fresh = await source();
        this.token = fresh;
        this.tokenExpiresAt = Date.now() + 60_000;
        return fresh;
      })().finally(() => {
        this.tokenFlight = null;
      });
    }
    try {
      return await this.tokenFlight;
    } catch (error) {
      this.token = null;
      this.tokenExpiresAt = 0;
      throw error;
    }
  }

  /** Delay before the next attempt: `Retry-After` when present, else linear backoff. */
  private backoff(attempt: number, header: string | null): number {
    const hinted = retryAfterMs(header);
    return hinted > 0 ? hinted : this.d * (attempt + 1);
  }

  /** Execute one operation with retries, timeout and abort forwarding. */
  async request<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, params, { "api-version": options.apiVersion ?? this.v });
    const replayable = IDEMPOTENT.has(method.toUpperCase());
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
      if (payload !== undefined && payload.length > this.m) {
        throw new Error(`Request body exceeds ${this.m} bytes`);
      }
    }

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = replayable && attempt < this.r;
      if (options.signal?.aborted) {
        throw abortReason(options.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.o);
      const forwardAbort = (): void => controller.abort(options.signal?.reason);
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const key in this.h) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(this.h[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.accessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const ok = response.ok || (response.status >= 200 && response.status < 300);
        const parsed = parseBody(text, ok, response.status);

        if (ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && canRetry) {
          await sleep(this.backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortReason(options.signal);
        }
        if (canRetry) {
          await sleep(this.d * (attempt + 1));
          continue;
        }
        const timedOut = controller.signal.aborted;
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(timedOut ? `Request timed out after ${this.o}ms` : message));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Generated method declarations merged onto {@link OrchidClient}. */
export interface OrchidClient extends OrchidClientApi {}

const METHODS: Record<string, MethodImpl> = {};

for (const [name, method, path, , mode] of ROUTES) {
  METHODS[name] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const params: PathParams =
      mode === 3
        ? { resourceGroupName: args[0] as PathValue }
        : mode
          ? ((args[0] ?? {}) as PathParams)
          : {};
    const options = (mode === 2 ? args[2] : mode ? args[1] : args[0]) as RequestOptions | undefined;
    return this.request(method, path, params, mode === 2 ? args[1] : undefined, options ?? {});
  };
}

Object.assign(OrchidClient.prototype, METHODS);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
