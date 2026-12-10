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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
    operationId: "ExpressRouteCircuitPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
    operationId: "ExpressRouteCircuits_GetStats",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Response for the authorizations list API. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Response for the peerings list API. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** Response for the ARP table API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** Response for the routes table API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** Response for the routes table summary API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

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
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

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

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

  /** Perform one OpenAPI operation and parse its JSON response. */
  protected async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}";
const NETWORK_PROVIDER = "/providers/Microsoft.Network";
const CIRCUITS_PATH = `${SUBSCRIPTION_ROOT}${NETWORK_PROVIDER}/expressRouteCircuits`;
const SERVICE_PROVIDERS_PATH = `${SUBSCRIPTION_ROOT}${NETWORK_PROVIDER}/expressRouteServiceProviders`;
const RG_CIRCUITS_PATH = `${SUBSCRIPTION_ROOT}/resourceGroups/{resourceGroupName}${NETWORK_PROVIDER}/expressRouteCircuits`;
const CIRCUIT_PATH = `${RG_CIRCUITS_PATH}/{circuitName}`;

/**
 * Typed client for the Azure ExpressRoute Circuit management API.
 *
 * @example
 * const client = new ExpressRouteCircuitClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll("sub-id");
 */
export class ExpressRouteCircuitClient extends ArmClient {
  private query(options: CallOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  private requestOptions(options: CallOptions): RequestOptions {
    return options.signal === undefined ? {} : { signal: options.signal };
  }

  private circuit(ref: CircuitRef): string {
    return (
      `/subscriptions/${encodeSegment(ref.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(ref.resourceGroupName, "resourceGroupName")}` +
      `${NETWORK_PROVIDER}/expressRouteCircuits/${encodeSegment(ref.circuitName, "circuitName")}`
    );
  }

  private subscription(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  expressRouteCircuitsListAll(
    subscriptionId: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.send<ExpressRouteCircuitListResult>(
      "GET",
      `${this.subscription(subscriptionId)}${NETWORK_PROVIDER}/expressRouteCircuits`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  expressRouteServiceProvidersList(
    subscriptionId: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.send<ExpressRouteServiceProviderListResult>(
      "GET",
      `${this.subscription(subscriptionId)}${NETWORK_PROVIDER}/expressRouteServiceProviders`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  expressRouteCircuitsList(
    subscriptionId: string,
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path =
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      `${NETWORK_PROVIDER}/expressRouteCircuits`;
    return this.send<ExpressRouteCircuitListResult>(
      "GET",
      path,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsDelete(ref: CircuitRef, options: CallOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      this.circuit(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsGet(ref: CircuitRef, options: CallOptions = {}): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "GET",
      this.circuit(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsUpdateTags(
    ref: CircuitRef,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "PATCH",
      this.circuit(ref),
      this.query(options),
      body,
      this.requestOptions(options)
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  expressRouteCircuitsCreateOrUpdate(
    ref: CircuitRef,
    body: ExpressRouteCircuit,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "PUT",
      this.circuit(ref),
      this.query(options),
      body,
      this.requestOptions(options)
    );
  }

  private authorizations(ref: CircuitRef): string {
    return `${this.circuit(ref)}/authorizations`;
  }

  private authorization(ref: AuthorizationRef): string {
    return `${this.authorizations(ref)}/${encodeSegment(ref.authorizationName, "authorizationName")}`;
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  expressRouteCircuitAuthorizationsList(
    ref: CircuitRef,
    options: CallOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.send<AuthorizationListResult>(
      "GET",
      this.authorizations(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsDelete(
    ref: AuthorizationRef,
    options: CallOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      this.authorization(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsGet(
    ref: AuthorizationRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "GET",
      this.authorization(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    ref: AuthorizationRef,
    body: ExpressRouteCircuitAuthorization,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "PUT",
      this.authorization(ref),
      this.query(options),
      body,
      this.requestOptions(options)
    );
  }

  private peerings(ref: CircuitRef): string {
    return `${this.circuit(ref)}/peerings`;
  }

  private peering(ref: PeeringRef): string {
    return `${this.peerings(ref)}/${encodeSegment(ref.peeringName, "peeringName")}`;
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  expressRouteCircuitPeeringsList(
    ref: CircuitRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.send<ExpressRouteCircuitPeeringListResult>(
      "GET",
      this.peerings(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  expressRouteCircuitPeeringsDelete(ref: PeeringRef, options: CallOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      this.peering(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  expressRouteCircuitPeeringsGet(
    ref: PeeringRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "GET",
      this.peering(ref),
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  expressRouteCircuitPeeringsCreateOrUpdate(
    ref: PeeringRef,
    body: ExpressRouteCircuitPeering,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "PUT",
      this.peering(ref),
      this.query(options),
      body,
      this.requestOptions(options)
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  expressRouteCircuitsListArpTable(
    ref: PeeringTableRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.send<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${this.peering(ref)}/arpTables/${encodeSegment(ref.devicePath, "devicePath")}`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  expressRouteCircuitsListRoutesTable(
    ref: PeeringTableRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${this.peering(ref)}/routeTables/${encodeSegment(ref.devicePath, "devicePath")}`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  expressRouteCircuitsListRoutesTableSummary(
    ref: PeeringTableRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${this.peering(ref)}/routeTablesSummary/${encodeSegment(ref.devicePath, "devicePath")}`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  expressRouteCircuitsGetPeeringStats(
    ref: PeeringRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      `${this.peering(ref)}/stats`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  expressRouteCircuitsGetStats(
    ref: CircuitRef,
    options: CallOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      `${this.circuit(ref)}/stats`,
      this.query(options),
      undefined,
      this.requestOptions(options)
    );
  }
}

/** Stable path template constants for every operation. */
export const ENDPOINT_PATHS = {
  circuits: CIRCUITS_PATH,
  serviceProviders: SERVICE_PROVIDERS_PATH,
  resourceGroupCircuits: RG_CIRCUITS_PATH,
  circuit: CIRCUIT_PATH,
} as const;

/** Convenience factory mirroring `new ExpressRouteCircuitClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
