/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit Network API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTES_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTES_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const PEERING_STATS = `${PEERING}/stats`;
const CIRCUIT_STATS = `${CIRCUIT}/stats`;
const SUBSCRIPTION_CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const SERVICE_PROVIDERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: SERVICE_PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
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
  { method: "POST", path: ARP_TABLE, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "DELETE", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "ExpressRouteCircuitConnections_CreateOrUpdate" },
  { method: "POST", path: ROUTES_TABLE, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  {
    method: "POST",
    path: ROUTES_TABLE_SUMMARY,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: PEERING_STATS, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: CIRCUIT_STATS, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags as accepted by Azure Resource Manager. */
export type Tags = Record<string, string>;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic";
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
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
    | "Deprovisioning";
  readonly stag?: number;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitProperties;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly authorizationKey?: string;
    readonly authorizationUseStatus?: "Available" | "InUse";
    readonly provisioningState?: string;
  };
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringProperties;
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringProperties {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly expressRouteConnection?: SubResource;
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

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?:
    | "NotConfigured"
    | "Configuring"
    | "Configured"
    | "ValidationNeeded";
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration of a circuit peering. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: SubResource;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authorizationKey?: string;
    readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
    readonly expressRouteCircuitPeering?: SubResource;
    readonly peerExpressRouteCircuitPeering?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Stats associated with a peering or a circuit. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: {
    readonly bandwidthsOffered?: readonly { offerName?: string; valueInMbps?: number }[];
    readonly peeringLocations?: readonly string[];
    readonly provisioningState?: string;
  };
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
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

/** ARP table entry of an ExpressRoute circuit. */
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

/** Routes table entry of an ExpressRoute circuit. */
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

/** Routes table summary entry of an ExpressRoute circuit. */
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

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Async bearer-token provider used for OAuth refresh. Concurrent requests share a
   * single in-flight refresh (single-flight), so a token is never refreshed twice at once.
   */
  getAccessToken?: () => Promise<string>;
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

/** Query options accepted by every operation. */
export interface QueryParams {
  apiVersion?: string;
}

/** Path parameters of subscription-scoped operations. */
export interface SubscriptionParams extends QueryParams {
  subscriptionId: string;
}

/** Path parameters of resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying one ExpressRoute circuit. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Path parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Path parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Path parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Path parameters identifying a peering device endpoint. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;

const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const PARAMETER_NAME = /^[A-Za-z0-9_-]+$/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF = /[\r\n]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  // Raw traversal sequences are refused before encoding; encoded input is
  // double-encoded below, so "%2e%2e" can never arrive as ".." on the wire.
  if (value.includes("..")) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function assertSafeBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Credentials in base URL are not allowed");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return parsed;
}

function assertCleanKey(key: string, where: string): void {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected in ${where}: ${key}`);
  }
}

/**
 * Deep-scan a value for prototype-pollution keys, cycles and pathological nesting
 * before it is serialized or merged into anything.
 */
export function assertSafePayload(value: unknown, where = "payload"): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    if (node === null || typeof node !== "object") {
      return;
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting too deep in ${where}`);
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload too large in ${where}`);
    }
    if (seen.has(node)) {
      throw new Error(`Cyclic payload rejected in ${where}`);
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      assertCleanKey(key, where);
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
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
 * Typed client for the Azure ExpressRoute Circuit Network API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be a single-slash absolute path");
    }
    if (/[\\\u0000-\u001f\u007f]/.test(path) || path.includes("..")) {
      throw new Error("Illegal characters in endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = assertSafeBaseUrl(base);
    const url = new URL(`${origin.origin}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertCleanKey(key, "query parameters");
      if (!PARAMETER_NAME.test(key)) {
        throw new Error(`Invalid query parameter name: ${key.slice(0, 64)}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/expressRouteCircuits`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/expressRouteServiceProviders`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request("GET", this.circuitsPath(params), this.query(params), undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("GET", this.circuitPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("PUT", this.circuitPath(params), this.query(params), body, options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("PATCH", this.circuitPath(params), this.query(params), body, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsDelete(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", this.circuitPath(params), this.query(params), undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request("GET", `${this.circuitPath(params)}/stats`, this.query(params), undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    const path = `${this.circuitPath(params)}/authorizations`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  /** `GET .../authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request("GET", this.authorizationPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request("PUT", this.authorizationPath(params), this.query(params), body, options);
  }

  /** `DELETE .../authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.authorizationPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    const path = `${this.circuitPath(params)}/peerings`;
    return this.request("GET", path, this.query(params), undefined, options);
  }

  /** `GET .../peerings/{peeringName}` */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("GET", this.peeringPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("PUT", this.peeringPath(params), this.query(params), body, options);
  }

  /** `DELETE .../peerings/{peeringName}` */
  async expressRouteCircuitPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", this.peeringPath(params), this.query(params), undefined, options);
  }

  /** `GET .../peerings/{peeringName}/stats` */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request("GET", `${this.peeringPath(params)}/stats`, this.query(params), undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    const path = `${this.peeringPath(params)}/arpTables/${encodeSegment(params.devicePath, "devicePath")}`;
    return this.request("POST", path, this.query(params), undefined, options);
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    const path = `${this.peeringPath(params)}/routeTables/${encodeSegment(params.devicePath, "devicePath")}`;
    return this.request("POST", path, this.query(params), undefined, options);
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    const path = `${this.peeringPath(params)}/routeTablesSummary/${encodeSegment(params.devicePath, "devicePath")}`;
    return this.request("POST", path, this.query(params), undefined, options);
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request("GET", this.connectionPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request("PUT", this.connectionPath(params), this.query(params), body, options);
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.connectionPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  private query(params: QueryParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private circuitsPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/expressRouteCircuits"
    );
  }

  private circuitPath(params: CircuitParams): string {
    return `${this.circuitsPath(params)}/${encodeSegment(params.circuitName, "circuitName")}`;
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

  /** Remove every known secret from a string before it can reach an error message. */
  private redact(text: string, secret: string | undefined): string {
    if (secret === undefined || secret.length === 0) {
      return text;
    }
    return text.split(secret).join("[REDACTED]");
  }

  /** Resolve the bearer token, coalescing concurrent OAuth refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.getAccessToken === undefined) {
      return undefined;
    }
    if (this.refresh === null) {
      this.refresh = this.getAccessToken().finally(() => {
        this.refresh = null;
      });
    }
    return this.refresh;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafePayload(body, "request body");
    }
    for (const name of Object.keys(this.headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(this.headers[name] ?? "");
    }
    let bearer: string | undefined = this.accessToken;
    if (bearer === undefined) {
      bearer = await this.resolveToken();
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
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
          this.redact(`HTTP ${response.status} for ${method} ${path}`, bearer),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "request failed";
        lastError = new Error(this.redact(message, bearer));
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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
