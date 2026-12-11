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

/** Placeholder form of the subscription-scoped path prefix. */
const S = "/subscriptions/{subscriptionId}";
/** Placeholder form of the resource-group-scoped prefix. */
const G = `${S}/resourceGroups/{resourceGroupName}`;
/** Placeholder form of the Microsoft.Network provider root. */
const N = `${G}/providers/Microsoft.Network`;
/** Placeholder form of one ExpressRoute circuit resource. */
const C = `${N}/expressRouteCircuits/{circuitName}`;
/** Placeholder form of one circuit authorization. */
const A = `${C}/authorizations/{authorizationName}`;
/** Placeholder form of one circuit peering. */
const PR = `${C}/peerings/{peeringName}`;
/** Placeholder form of one circuit peering connection. */
const CN = `${PR}/connections/{connectionName}`;

/**
 * Compact `[method, path template, operationId]` route table covering every
 * operation of the OpenAPI document. Method implementations, `SDK_ENDPOINTS`
 * and concrete URLs are all derived from this single source of truth.
 */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${S}/providers/Microsoft.Network/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${S}/providers/Microsoft.Network/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", `${N}/expressRouteCircuits`, "ExpressRouteCircuits_List"],
  ["DELETE", C, "ExpressRouteCircuits_Delete"],
  ["GET", C, "ExpressRouteCircuits_Get"],
  ["PATCH", C, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", C, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${C}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", A, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", A, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", A, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${C}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", PR, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", PR, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", PR, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", `${PR}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  ["DELETE", CN, "ExpressRouteCircuitConnections_Delete"],
  ["GET", CN, "ExpressRouteCircuitConnections_Get"],
  ["PUT", CN, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  ["POST", `${PR}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", `${PR}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${PR}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${C}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE = [429, 502, 503, 504];

/** Path parameters accepted by every operation. */
type AnyParams = CircuitParams &
  AuthorizationParams &
  ConnectionParams &
  DevicePathParams & {
    body?: unknown;
  };

/** Read and percent-encode one path parameter, labelled by its own field name. */
function pick(source: object, key: string): string {
  const value = (source as Record<string, unknown>)[key];
  return assertSafePathSegment(value === undefined ? "" : String(value), key);
}

/** Fill every `{name}` placeholder of a route template with an encoded value. */
function fill(template: string, params: AnyParams): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => pick(params, key));
}

/** Parse a URL and reject anything that is not plain HTTP(S). */
function httpUrl(raw: string): URL {
  const url = new URL(raw);
  if (!/^https?:$/.test(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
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
 * Every operation below is installed from the compact `ROUTES` table, so path
 * building, retries and body handling live in exactly one place.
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  declare expressRouteCircuitsListAll: (
    p: SubscriptionParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitListResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  declare expressRouteServiceProvidersList: (
    p: SubscriptionParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteServiceProviderListResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  declare expressRouteCircuitsList: (
    p: ResourceGroupParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitListResult>;
  /** `GET .../expressRouteCircuits/{circuitName}` */
  declare expressRouteCircuitsGet: (p: CircuitParams, o?: RequestOptions) => Promise<ExpressRouteCircuit>;
  /** `PUT .../expressRouteCircuits/{circuitName}` */
  declare expressRouteCircuitsCreateOrUpdate: (
    p: CreateOrUpdateParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuit>;
  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  declare expressRouteCircuitsUpdateTags: (
    p: UpdateTagsParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuit>;
  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  declare expressRouteCircuitsDelete: (p: CircuitParams, o?: RequestOptions) => Promise<void>;
  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  declare expressRouteCircuitAuthorizationsList: (
    p: CircuitParams,
    o?: RequestOptions
  ) => Promise<AuthorizationListResult>;
  /** `GET .../authorizations/{authorizationName}` */
  declare expressRouteCircuitAuthorizationsGet: (
    p: AuthorizationParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitAuthorization>;
  /** `PUT .../authorizations/{authorizationName}` */
  declare expressRouteCircuitAuthorizationsCreateOrUpdate: (
    p: AuthorizationCreateParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitAuthorization>;
  /** `DELETE .../authorizations/{authorizationName}` */
  declare expressRouteCircuitAuthorizationsDelete: (
    p: AuthorizationParams,
    o?: RequestOptions
  ) => Promise<void>;
  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  declare expressRouteCircuitPeeringsList: (
    p: CircuitParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitPeeringListResult>;
  /** `GET .../peerings/{peeringName}` */
  declare expressRouteCircuitPeeringsGet: (
    p: PeeringParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitPeering>;
  /** `PUT .../peerings/{peeringName}` */
  declare expressRouteCircuitPeeringsCreateOrUpdate: (
    p: PeeringCreateParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitPeering>;
  /** `DELETE .../peerings/{peeringName}` */
  declare expressRouteCircuitPeeringsDelete: (p: PeeringParams, o?: RequestOptions) => Promise<void>;
  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  declare expressRouteCircuitsListArpTable: (
    p: DevicePathParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitsArpTableListResult>;
  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  declare expressRouteCircuitsListRoutesTable: (
    p: DevicePathParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitsRoutesTableListResult>;
  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  declare expressRouteCircuitsListRoutesTableSummary: (
    p: DevicePathParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitsRoutesTableSummaryListResult>;
  /** `GET .../peerings/{peeringName}/stats` */
  declare expressRouteCircuitsGetPeeringStats: (
    p: PeeringParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitStats>;
  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  declare expressRouteCircuitsGetStats: (
    p: CircuitParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitStats>;
  /** `GET .../peerings/{peeringName}/connections/{connectionName}` */
  declare expressRouteCircuitConnectionsGet: (
    p: ConnectionParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitConnection>;
  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` */
  declare expressRouteCircuitConnectionsCreateOrUpdate: (
    p: ConnectionCreateParams,
    o?: RequestOptions
  ) => Promise<ExpressRouteCircuitConnection>;
  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` */
  declare expressRouteCircuitConnectionsDelete: (
    p: ConnectionParams,
    o?: RequestOptions
  ) => Promise<void>;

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
    const root = this.baseUrl.replace(/\/$/, "");
    const base = httpUrl(root);
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    const url = httpUrl(`${root}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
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

  /** Invoke one operation: resolve the `api-version` query, then dispatch. */
  op<T>(
    method: string,
    path: string,
    params: { apiVersion?: string },
    body: unknown,
    options: RequestOptions | undefined
  ): Promise<T> {
    return this.request<T>(
      method,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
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
}

/** Prototype view used to install the table-driven operation implementations. */
type Handler = (this: OrchidClient, p: AnyParams, o?: RequestOptions) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, Handler>;
for (const [method, template, operationId] of ROUTES) {
  const name = operationId
    .replace(/^./, (c) => c.toLowerCase())
    .replace(/_(\w)/g, (_m, c: string) => c.toUpperCase());
  proto[name] = function (this: OrchidClient, params: AnyParams, options?: RequestOptions) {
    const hasBody = method === "PUT" || method === "PATCH";
    return this.op(method, fill(template, params), params, hasBody ? params.body : undefined, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
