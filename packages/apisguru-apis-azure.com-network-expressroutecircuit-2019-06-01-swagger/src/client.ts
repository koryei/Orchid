/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit
 * resource provider (`apisguru-apis-azure.com-network-expressroutecircuit-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  MAX_RESPONSE_CHARS,
  assertSafeJsonValue,
  assertSafeParam,
  assertSafePath,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";
import { redactError } from "./redact";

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
  getToken(): Promise<string>;
  refresh(staleToken: string | undefined): Promise<string>;
}

/** Constructor options for {@link createTokenProvider}. */
export interface TokenProviderOptions {
  initialToken?: string;
  fetchToken: () => Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  tokenProvider?: TokenProvider;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

const BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const NETWORK = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const CIRCUITS = `${NETWORK}/expressRouteCircuits`;
const PROVIDERS = `${NETWORK}/expressRouteServiceProviders`;
const RG_CIRCUITS = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`;
const CIRCUIT = `${RG_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;

/** Compact route table: `[HTTP method, path template, OpenAPI operationId]`. */
const OPS: readonly (readonly [string, string, string])[] = [
  ["GET", CIRCUITS, "ExpressRouteCircuits_ListAll"],
  ["GET", PROVIDERS, "ExpressRouteServiceProviders_List"],
  ["GET", RG_CIRCUITS, "ExpressRouteCircuits_List"],
  ["DELETE", CIRCUIT, "ExpressRouteCircuits_Delete"],
  ["GET", CIRCUIT, "ExpressRouteCircuits_Get"],
  ["PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", AUTHORIZATIONS, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", `${AUTHORIZATIONS}/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", `${AUTHORIZATIONS}/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", `${AUTHORIZATIONS}/{authorizationName}`, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", PEERINGS, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", PEERING, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", PEERING, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", PEERING, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", `${PEERING}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  ["GET", CONNECTIONS, "ExpressRouteCircuitConnections_List"],
  ["DELETE", `${CONNECTIONS}/{connectionName}`, "ExpressRouteCircuitConnections_Delete"],
  ["GET", `${CONNECTIONS}/{connectionName}`, "ExpressRouteCircuitConnections_Get"],
  ["PUT", `${CONNECTIONS}/{connectionName}`, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  ["GET", PEER_CONNECTIONS, "PeerExpressRouteCircuitConnections_List"],
  ["GET", `${PEER_CONNECTIONS}/{connectionName}`, "PeerExpressRouteCircuitConnections_Get"],
  ["POST", `${PEERING}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", `${PEERING}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${PEERING}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${CIRCUIT}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function fillPath(template: string, values: object): string {
  const record = values as Record<string, string | undefined>;
  const filled = template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = record[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeParam(key, value));
  });
  return assertSafePath(filled);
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
  if (text.length > MAX_RESPONSE_CHARS) {
    throw new ApiError("Response body too large", status, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
  assertSafeJsonValue(parsed);
  return parsed;
}

/** Parses a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(value: string | null): number | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Exponential backoff that honours `Retry-After` and stays bounded. */
function delayFor(response: Response | null, attempt: number, baseDelayMs: number): number {
  const headerDelay = response === null ? null : parseRetryAfter(response.headers.get("Retry-After"));
  return Math.min(headerDelay ?? baseDelayMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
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
    const clear = (): void => {
      if (inFlight !== null && inFlight.promise === promise) {
        inFlight = null;
      }
    };
    const promise: Promise<string> = options.fetchToken().then((token: string) => {
      cached = token;
      clear();
      return token;
    }, (error: unknown) => {
      clear();
      throw error;
    });
    inFlight = { stale, promise };
    return promise;
  };

  return {
    getToken(): Promise<string> {
      return cached === undefined ? acquire(undefined) : Promise.resolve(cached);
    },
    refresh(staleToken: string | undefined): Promise<string> {
      if (cached !== undefined && cached !== staleToken) {
        return Promise.resolve(cached);
      }
      return acquire(staleToken);
    },
  };
}

/** Typed surface of {@link OrchidClient}: one method per OpenAPI operation. */
export interface OrchidClient {
  expressRouteCircuitsListAll(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitListResult>;
  expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteServiceProviderListResult>;
  expressRouteCircuitsList(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitListResult>;
  expressRouteCircuitsDelete(params: CircuitParams, options?: RequestOptions): Promise<undefined>;
  expressRouteCircuitsGet(params: CircuitParams, options?: RequestOptions): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<AuthorizationListResult>;
  expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options?: RequestOptions
  ): Promise<undefined>;
  expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeeringListResult>;
  expressRouteCircuitPeeringsDelete(params: PeeringParams, options?: RequestOptions): Promise<undefined>;
  expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsArpTableListResult>;
  expressRouteCircuitConnectionsList(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnectionListResult>;
  expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options?: RequestOptions
  ): Promise<undefined>;
  expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  peerExpressRouteCircuitConnectionsList(
    params: PeeringParams,
    options?: RequestOptions
  ): Promise<PeerExpressRouteCircuitConnectionListResult>;
  peerExpressRouteCircuitConnectionsGet(
    params: ConnectionParams,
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
  expressRouteCircuitsGetStats(
    params: CircuitParams,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitStats>;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit resource provider.
 *
 * Operation methods are installed from the compact route table, so the bundle
 * stays tiny while the merged interface above keeps every call fully typed.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Headers;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenProvider = options.tokenProvider;
    this.accessToken = options.accessToken;
    this.headers = new Headers();
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      this.headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const surface = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of OPS) {
      const hasBody = method === "PUT" || method === "PATCH";
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1).replace(/_/g, "");
      surface[name] = (params: object, body?: unknown, options?: RequestOptions): Promise<unknown> => {
        const callOptions = hasBody ? options : (body as RequestOptions | undefined);
        const apiVersion = (params as SubscriptionParams).apiVersion ?? this.apiVersion;
        return this.request(
          method,
          fillPath(path, params),
          { "api-version": assertSafeParam("apiVersion", apiVersion) },
          hasBody ? body : undefined,
          callOptions ?? {}
        );
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const normalised = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${assertSafePath(normalised)}`);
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

  private token(): Promise<string | undefined> {
    return this.tokenProvider === undefined
      ? Promise.resolve(this.accessToken)
      : this.tokenProvider.getToken();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let token = await this.token();
    let refreshed = false;
    let lastError: unknown = null;
    const secrets: (string | undefined)[] = [token, this.accessToken];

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
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          assertSafeJsonValue(body);
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed) {
          refreshed = true;
          token = await this.tokenProvider.refresh(token);
          secrets.push(token);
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
        throw lastError instanceof Error ? redactError(lastError, secrets) : lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? redactError(lastError, secrets) : new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
