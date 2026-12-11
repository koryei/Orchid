/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit
 * resource provider (`apisguru-apis-azure.com-network-expressroutecircuit-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT_PATH = `${RG_CIRCUITS_PATH}/{circuitName}`;
const AUTHORIZATIONS_PATH = `${CIRCUIT_PATH}/authorizations`;
const AUTHORIZATION_PATH = `${AUTHORIZATIONS_PATH}/{authorizationName}`;
const PEERINGS_PATH = `${CIRCUIT_PATH}/peerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{peeringName}`;
const CONNECTIONS_PATH = `${PEERING_PATH}/connections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;
const PEER_CONNECTIONS_PATH = `${PEERING_PATH}/peerConnections`;
const PEER_CONNECTION_PATH = `${PEER_CONNECTIONS_PATH}/{connectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CIRCUITS_PATH, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: PROVIDERS_PATH, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: RG_CIRCUITS_PATH, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT_PATH, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT_PATH, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT_PATH, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT_PATH, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: AUTHORIZATIONS_PATH, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION_PATH, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION_PATH, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION_PATH, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: PEERINGS_PATH, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING_PATH, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING_PATH, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING_PATH, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: `${PEERING_PATH}/arpTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "GET", path: CONNECTIONS_PATH, operationId: "ExpressRouteCircuitConnections_List" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "ExpressRouteCircuitConnections_Get" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "ExpressRouteCircuitConnections_CreateOrUpdate" },
  { method: "GET", path: PEER_CONNECTIONS_PATH, operationId: "PeerExpressRouteCircuitConnections_List" },
  { method: "GET", path: PEER_CONNECTION_PATH, operationId: "PeerExpressRouteCircuitConnections_Get" },
  { method: "POST", path: `${PEERING_PATH}/routeTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  {
    method: "POST",
    path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PEERING_PATH}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${CIRCUIT_PATH}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
  readonly [key: string]: unknown;
}

/** Common Azure resource envelope fields. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Contains stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
  readonly [key: string]: unknown;
}

/** Contains SKU in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: string;
  readonly name?: string;
  readonly tier?: string;
  readonly [key: string]: unknown;
}

/** Contains ServiceProviderProperties in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
  readonly [key: string]: unknown;
}

/** Properties of ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly bandwidthInGbps?: number;
  readonly circuitProvisioningState?: string;
  readonly expressRoutePort?: SubResource;
  readonly gatewayManagerEtag?: string;
  readonly globalReachEnabled?: boolean;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?: string;
  readonly stag?: number;
  readonly [key: string]: unknown;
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
  readonly [key: string]: unknown;
}

/** Properties of ExpressRouteCircuitAuthorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: string;
  readonly provisioningState?: string;
  readonly [key: string]: unknown;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
  readonly [key: string]: unknown;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
  readonly [key: string]: unknown;
}

/** Contains IPv6 peering config. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: SubResource;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: string;
  readonly [key: string]: unknown;
}

/** Properties of the express route circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly expressRouteConnection?: { readonly id?: string };
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
  readonly peeringType?: string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly routeFilter?: SubResource;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: string;
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
  readonly [key: string]: unknown;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
  readonly [key: string]: unknown;
}

/** Properties of the express route circuit connection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: string;
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
  readonly [key: string]: unknown;
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Response for ListConnections API service call. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitConnection[];
  readonly [key: string]: unknown;
}

/** Properties of the peer express route circuit connection. */
export interface PeerExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authResourceGuid?: string;
  readonly circuitConnectionStatus?: string;
  readonly connectionName?: string;
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
  readonly [key: string]: unknown;
}

/** Peer Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface PeerExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PeerExpressRouteCircuitConnectionPropertiesFormat;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Response for ListPeeredConnections API service call. */
export interface PeerExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeerExpressRouteCircuitConnection[];
  readonly [key: string]: unknown;
}

/** Contains bandwidths offered in ExpressRouteServiceProvider resources. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
  readonly [key: string]: unknown;
}

/** Properties of ExpressRouteServiceProvider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
  readonly [key: string]: unknown;
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
  readonly [key: string]: unknown;
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
  readonly [key: string]: unknown;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly [key: string]: unknown;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
  readonly [key: string]: unknown;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly [key: string]: unknown;
}

/** Route table summary entry of an ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
  readonly [key: string]: unknown;
}

/** Response for ListRoutesTableSummary associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
  readonly [key: string]: unknown;
}

/** Supplies and refreshes bearer tokens for {@link OrchidClient}. */
export interface TokenProvider {
  /** Returns the cached token, fetching one when nothing is cached yet. */
  getToken(): Promise<string>;
  /**
   * Refreshes the token that produced a 401. Concurrent callers holding the
   * same stale token share one in-flight refresh (single-flight mutex).
   */
  refresh(staleToken: string | undefined): Promise<string>;
}

/** Constructor options for {@link createTokenProvider}. */
export interface TokenProviderOptions {
  /** Token cached before any refresh happens. */
  initialToken?: string;
  /** Fetches a brand new token (for example from an OAuth token endpoint). */
  fetchToken: () => Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Token provider that refreshes once on a 401 (takes precedence over `accessToken`). */
  tokenProvider?: TokenProvider;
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

/** Parameters shared by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying one express route circuit. */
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

/** Parameters identifying one peering device path. */
export interface DevicePathParams extends PeeringParams {
  devicePath: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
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

/** Error thrown when an attempt exceeded `timeoutMs` or the caller aborted. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new TimeoutError("Request aborted during backoff"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new TimeoutError("Request aborted during backoff"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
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

/** Parses a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - Date.now());
}

/** Exponential backoff that honours `Retry-After` and stays bounded. */
function delayFor(response: Response | null, attempt: number, baseDelayMs: number): number {
  const headerDelay = response === null ? null : parseRetryAfter(response.headers.get("Retry-After"));
  const delay = headerDelay === null ? baseDelayMs * 2 ** attempt : headerDelay;
  return Math.min(delay, MAX_RETRY_DELAY_MS);
}

/**
 * Builds a single-flight OAuth token provider.
 *
 * Concurrent `refresh()` calls that observed the same stale token await one
 * shared network round-trip instead of stampeding the token endpoint.
 */
export function createTokenProvider(options: TokenProviderOptions): TokenProvider {
  let cached: string | undefined = options.initialToken;
  let inFlight: { readonly stale: string | undefined; readonly promise: Promise<string> } | null = null;

  const acquire = (stale: string | undefined): Promise<string> => {
    if (inFlight !== null && inFlight.stale === stale) {
      return inFlight.promise;
    }
    const promise: Promise<string> = options.fetchToken().then(
      (token: string) => {
        cached = token;
        if (inFlight !== null && inFlight.promise === promise) {
          inFlight = null;
        }
        return token;
      },
      (error: unknown) => {
        if (inFlight !== null && inFlight.promise === promise) {
          inFlight = null;
        }
        throw error;
      }
    );
    inFlight = { stale, promise };
    return promise;
  };

  return {
    getToken(): Promise<string> {
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      return acquire(undefined);
    },
    refresh(staleToken: string | undefined): Promise<string> {
      if (cached !== undefined && cached !== staleToken) {
        return Promise.resolve(cached);
      }
      return acquire(staleToken);
    },
  };
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.send<ExpressRouteCircuitListResult>(
      "GET",
      fillPath(CIRCUITS_PATH, { subscriptionId: params.subscriptionId }),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.send<ExpressRouteServiceProviderListResult>(
      "GET",
      fillPath(PROVIDERS_PATH, { subscriptionId: params.subscriptionId }),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.send<ExpressRouteCircuitListResult>(
      "GET",
      this.circuitPath(RG_CIRCUITS_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsDelete(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.send<undefined>("DELETE", this.circuitPath(CIRCUIT_PATH, params), params.apiVersion, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "GET",
      this.circuitPath(CIRCUIT_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` — updates the tags of a circuit. */
  async expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "PATCH",
      this.circuitPath(CIRCUIT_PATH, params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` — creates or updates a circuit. */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "PUT",
      this.circuitPath(CIRCUIT_PATH, params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.send<AuthorizationListResult>(
      "GET",
      this.circuitPath(AUTHORIZATIONS_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.send<undefined>(
      "DELETE",
      this.authorizationPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "GET",
      this.authorizationPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "PUT",
      this.authorizationPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.send<ExpressRouteCircuitPeeringListResult>(
      "GET",
      this.peeringPath(PEERINGS_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.send<undefined>("DELETE", this.peeringPath(PEERING_PATH, params), params.apiVersion, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "GET",
      this.peeringPath(PEERING_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "PUT",
      this.peeringPath(PEERING_PATH, params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.send<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      this.devicePath(`${PEERING_PATH}/arpTables/{devicePath}`, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections` */
  async expressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnectionListResult> {
    return this.send<ExpressRouteCircuitConnectionListResult>(
      "GET",
      this.peeringPath(CONNECTIONS_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.send<undefined>(
      "DELETE",
      this.connectionPath(CONNECTION_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.send<ExpressRouteCircuitConnection>(
      "GET",
      this.connectionPath(CONNECTION_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.send<ExpressRouteCircuitConnection>(
      "PUT",
      this.connectionPath(CONNECTION_PATH, params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/peerConnections` */
  async peerExpressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnectionListResult> {
    return this.send<PeerExpressRouteCircuitConnectionListResult>(
      "GET",
      this.peeringPath(PEER_CONNECTIONS_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/peerConnections/{connectionName}` */
  async peerExpressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnection> {
    return this.send<PeerExpressRouteCircuitConnection>(
      "GET",
      this.connectionPath(PEER_CONNECTION_PATH, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      this.devicePath(`${PEERING_PATH}/routeTables/{devicePath}`, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      this.devicePath(`${PEERING_PATH}/routeTablesSummary/{devicePath}`, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      this.peeringPath(`${PEERING_PATH}/stats`, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      this.circuitPath(`${CIRCUIT_PATH}/stats`, params),
      params.apiVersion,
      undefined,
      options
    );
  }

  private circuitPath(template: string, params: ResourceGroupParams & { circuitName?: string }): string {
    return fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
    });
  }

  private authorizationPath(params: AuthorizationParams): string {
    return fillPath(AUTHORIZATION_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
      authorizationName: params.authorizationName,
    });
  }

  private peeringPath(template: string, params: CircuitParams & { peeringName?: string }): string {
    return fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
      peeringName: params.peeringName,
    });
  }

  private devicePath(template: string, params: DevicePathParams): string {
    return fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
      peeringName: params.peeringName,
      devicePath: params.devicePath,
    });
  }

  private connectionPath(template: string, params: ConnectionParams): string {
    return fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
      peeringName: params.peeringName,
      connectionName: params.connectionName,
    });
  }

  private send<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      method,
      path,
      { "api-version": apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider !== undefined) {
      return this.tokenProvider.getToken();
    }
    return Promise.resolve(this.accessToken);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let token = await this.resolveToken();
    let refreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new TimeoutError(`Request aborted: ${method} ${path}`);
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
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed) {
          refreshed = true;
          token = await this.tokenProvider.refresh(token);
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(delayFor(response, attempt, this.baseDelayMs), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new TimeoutError(`Request aborted: ${method} ${path}`);
        }
        lastError = timedOut
          ? new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`)
          : error;
        if (attempt < this.maxRetries) {
          await sleep(delayFor(null, attempt, this.baseDelayMs), options.signal);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
