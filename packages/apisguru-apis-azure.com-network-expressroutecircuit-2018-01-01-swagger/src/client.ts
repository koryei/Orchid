/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit management
 * API (`apisguru-apis-azure.com-network-expressroutecircuit-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const CIRCUIT = `${RG}${NET}/expressRouteCircuits/{circuitName}`;
const AUTH = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEER = `${CIRCUIT}/peerings/{peeringName}`;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", `${SUB}${NET}/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${SUB}${NET}/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", `${RG}${NET}/expressRouteCircuits`, "ExpressRouteCircuits_List"],
  ["DELETE", CIRCUIT, "ExpressRouteCircuits_Delete"],
  ["GET", CIRCUIT, "ExpressRouteCircuits_Get"],
  ["PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", AUTH, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", AUTH, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", AUTH, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", PEER, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", PEER, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", PEER, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", `${PEER}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  ["POST", `${PEER}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", `${PEER}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${PEER}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${CIRCUIT}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure list envelope. */
export interface ListResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Common Azure resource envelope fields. */
export interface ArmResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags-only payload used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Authorization use status of an ExpressRoute circuit authorization. */
export type AuthorizationUseStatus = "Available" | "InUse";

/** Properties of an ExpressRoute circuit authorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: AuthorizationUseStatus;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** One advertised ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** One advertised route table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** One advertised route table summary entry. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Peering traffic statistics. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** BGP peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 specific peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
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
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium";
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Properties of an ExpressRoute circuit. */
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
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning";
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends ArmResource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for the ExpressRouteCircuits list API. */
export type ExpressRouteCircuitListResult = ListResult<ExpressRouteCircuit>;

/** Response for the authorizations list API. */
export type AuthorizationListResult = ListResult<ExpressRouteCircuitAuthorization>;

/** Response for the peerings list API. */
export type ExpressRouteCircuitPeeringListResult = ListResult<ExpressRouteCircuitPeering>;

/** Response for the ARP table API. */
export type ExpressRouteCircuitsArpTableListResult = ListResult<ExpressRouteCircuitArpTable>;

/** Response for the routes table API. */
export type ExpressRouteCircuitsRoutesTableListResult = ListResult<ExpressRouteCircuitRoutesTable>;

/** Response for the routes table summary API. */
export type ExpressRouteCircuitsRoutesTableSummaryListResult =
  ListResult<ExpressRouteCircuitRoutesTableSummary>;

/** Bandwidth offer of an ExpressRoute service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of an ExpressRoute service provider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** An ExpressRoute resource provider object. */
export interface ExpressRouteServiceProvider extends ArmResource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the service providers list API. */
export type ExpressRouteServiceProviderListResult = ListResult<ExpressRouteServiceProvider>;

/** Constructor options for {@link ExpressRouteCircuitClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Query options accepted by every operation. */
export interface CallOptions {
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Path parameters identifying an ExpressRoute circuit. */
export interface CircuitRef {
  subscriptionId: string;
  resourceGroupName: string;
  circuitName: string;
}

/** Path parameters identifying an ExpressRoute circuit authorization. */
export interface AuthorizationRef extends CircuitRef {
  authorizationName: string;
}

/** Path parameters identifying an ExpressRoute circuit peering. */
export interface PeeringRef extends CircuitRef {
  peeringName: string;
}

/** Path parameters identifying a peering table request. */
export interface PeeringTableRef extends PeeringRef {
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Percent-encode every `{param}` placeholder of a path template. */
function fill<T extends object>(template: string, params: T): string {
  const lookup = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = lookup[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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

/** Shared Azure Resource Manager transport (URL building, retries, timeouts). */
export class ArmClient {
  readonly baseUrl: string;
  protected readonly apiVersion: string;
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
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform one OpenAPI operation and parse its JSON response. */
  protected async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 2_000)
      : this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed client for the Azure ExpressRoute Circuit management API.
 *
 * @example
 * const client = new ExpressRouteCircuitClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll("sub-id");
 */
export class ExpressRouteCircuitClient extends ArmClient {
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  expressRouteCircuitsListAll(
    subscriptionId: string,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.call("GET", `${SUB}${NET}/expressRouteCircuits`, { subscriptionId }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  expressRouteServiceProvidersList(
    subscriptionId: string,
    o: CallOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.call("GET", `${SUB}${NET}/expressRouteServiceProviders`, { subscriptionId }, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  expressRouteCircuitsList(
    subscriptionId: string,
    resourceGroupName: string,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.call("GET", `${RG}${NET}/expressRouteCircuits`, { subscriptionId, resourceGroupName }, undefined, o);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsDelete(ref: CircuitRef, o: CallOptions = {}): Promise<void> {
    return this.call("DELETE", CIRCUIT, ref, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsGet(ref: CircuitRef, o: CallOptions = {}): Promise<ExpressRouteCircuit> {
    return this.call("GET", CIRCUIT, ref, undefined, o);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsUpdateTags(
    ref: CircuitRef,
    body: TagsObject,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.call("PATCH", CIRCUIT, ref, body, o);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsCreateOrUpdate(
    ref: CircuitRef,
    body: ExpressRouteCircuit,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.call("PUT", CIRCUIT, ref, body, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  expressRouteCircuitAuthorizationsList(
    ref: CircuitRef,
    o: CallOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.call("GET", `${CIRCUIT}/authorizations`, ref, undefined, o);
  }

  /** `DELETE .../authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsDelete(ref: AuthorizationRef, o: CallOptions = {}): Promise<void> {
    return this.call("DELETE", AUTH, ref, undefined, o);
  }

  /** `GET .../authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsGet(
    ref: AuthorizationRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.call("GET", AUTH, ref, undefined, o);
  }

  /** `PUT .../authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    ref: AuthorizationRef,
    body: ExpressRouteCircuitAuthorization,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.call("PUT", AUTH, ref, body, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  expressRouteCircuitPeeringsList(
    ref: CircuitRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.call("GET", `${CIRCUIT}/peerings`, ref, undefined, o);
  }

  /** `DELETE .../peerings/{peeringName}`. */
  expressRouteCircuitPeeringsDelete(ref: PeeringRef, o: CallOptions = {}): Promise<void> {
    return this.call("DELETE", PEER, ref, undefined, o);
  }

  /** `GET .../peerings/{peeringName}`. */
  expressRouteCircuitPeeringsGet(ref: PeeringRef, o: CallOptions = {}): Promise<ExpressRouteCircuitPeering> {
    return this.call("GET", PEER, ref, undefined, o);
  }

  /** `PUT .../peerings/{peeringName}`. */
  expressRouteCircuitPeeringsCreateOrUpdate(
    ref: PeeringRef,
    body: ExpressRouteCircuitPeering,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.call("PUT", PEER, ref, body, o);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  expressRouteCircuitsListArpTable(
    ref: PeeringTableRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.call("POST", `${PEER}/arpTables/{devicePath}`, ref, undefined, o);
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  expressRouteCircuitsListRoutesTable(
    ref: PeeringTableRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.call("POST", `${PEER}/routeTables/{devicePath}`, ref, undefined, o);
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  expressRouteCircuitsListRoutesTableSummary(
    ref: PeeringTableRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.call("POST", `${PEER}/routeTablesSummary/{devicePath}`, ref, undefined, o);
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  expressRouteCircuitsGetPeeringStats(
    ref: PeeringRef,
    o: CallOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.call("GET", `${PEER}/stats`, ref, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  expressRouteCircuitsGetStats(ref: CircuitRef, o: CallOptions = {}): Promise<ExpressRouteCircuitStats> {
    return this.call("GET", `${CIRCUIT}/stats`, ref, undefined, o);
  }

  private call<T>(method: string, template: string, params: object, body: unknown, o: CallOptions): Promise<T> {
    return this.send<T>(method, fill(template, params), { "api-version": o.apiVersion ?? this.apiVersion }, body, o);
  }
}

/** Stable path template constants for every operation. */
export const ENDPOINT_PATHS = {
  circuits: `${SUB}${NET}/expressRouteCircuits`,
  serviceProviders: `${SUB}${NET}/expressRouteServiceProviders`,
  resourceGroupCircuits: `${RG}${NET}/expressRouteCircuits`,
  circuit: CIRCUIT,
} as const;

/** Convenience factory mirroring `new ExpressRouteCircuitClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
