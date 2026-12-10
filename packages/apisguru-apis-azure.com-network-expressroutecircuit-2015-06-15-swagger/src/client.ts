/**
 * Zero-dependency TypeScript SDK for the Azure Network express route circuit
 * API (`apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RG_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: RG_CIRCUITS, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT}/arpTable`, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT}/routesTable`, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  { method: "GET", path: `${CIRCUIT}/stats`, operationId: "ExpressRouteCircuits_ListStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource fields shared by every Azure resource. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Azure resource manager sub-resource fields. */
export interface SubResource {
  readonly id?: string;
}

/** Contains SKU in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: "Standard" | "Premium";
  readonly family?: "UnlimitedData" | "MeteredData";
}

/** Properties of an ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly circuitProvisioningState?: string;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning";
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly provisioningState?: string;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends BaseResource {
  readonly etag?: string;
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
}

/** Contains ServiceProviderProperties in an ExpressRouteCircuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly serviceProviderName?: string;
  readonly peeringLocation?: string;
  readonly bandwidthInMbps?: number;
}

/** Authorization properties of an ExpressRouteCircuit. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse";
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly customerASN?: number;
  readonly routingRegistryName?: string;
}

/** Contains stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly bytesIn?: number;
  readonly bytesOut?: number;
}

/** Peering properties of an ExpressRouteCircuit. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
  readonly state?: "Disabled" | "Enabled";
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
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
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

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly nextLink?: string;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly addressPrefix?: string;
  readonly nextHopType: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  readonly nextHopIP?: string;
  readonly asPath?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly nextLink?: string;
}

/** Response for ListStats from Express Route Circuits Api service call. */
export interface ExpressRouteCircuitsStatsListResult {
  readonly value?: readonly ExpressRouteCircuitStats[];
  readonly nextLink?: string;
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
export interface ExpressRouteServiceProvider extends BaseResource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly value?: readonly ExpressRouteServiceProvider[];
  readonly nextLink?: string;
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

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Resource-group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Circuit-scoped parameters. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Authorization-scoped parameters. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Peering-scoped parameters. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Parameters accepted by the circuit create-or-update operation. */
export interface CircuitBodyParams extends CircuitParams {
  body: ExpressRouteCircuit;
}

/** Parameters accepted by the authorization create-or-update operation. */
export interface AuthorizationBodyParams extends AuthorizationParams {
  body: ExpressRouteCircuitAuthorization;
}

/** Parameters accepted by the peering create-or-update operation. */
export interface PeeringBodyParams extends PeeringParams {
  body: ExpressRouteCircuitPeering;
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Network express route circuit API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub-1" });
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
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/expressRouteCircuits";
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/expressRouteServiceProviders";
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = this.circuitsPath(params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsDelete(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    const path = this.circuitPath(params);
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const path = this.circuitPath(params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}` */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitBodyParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const path = this.circuitPath(params);
    return this.request(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/arpTable` */
  async expressRouteCircuitsListArpTable(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    const path = `${this.circuitPath(params)}/arpTable`;
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations` */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    const path = `${this.circuitPath(params)}/authorizations`;
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.authorizationPath(params);
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    const path = this.authorizationPath(params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationBodyParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    const path = this.authorizationPath(params);
    return this.request(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings` */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    const path = `${this.circuitPath(params)}/peerings`;
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    const path = this.peeringPath(params);
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    const path = this.peeringPath(params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringBodyParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    const path = this.peeringPath(params);
    return this.request(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/routesTable` */
  async expressRouteCircuitsListRoutesTable(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    const path = `${this.circuitPath(params)}/routesTable`;
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats` */
  async expressRouteCircuitsListStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsStatsListResult> {
    const path = `${this.circuitPath(params)}/stats`;
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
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
    return `${this.circuitPath(params)}/authorizations/${encodeSegment(
      params.authorizationName,
      "authorizationName"
    )}`;
  }

  private peeringPath(params: PeeringParams): string {
    return `${this.circuitPath(params)}/peerings/${encodeSegment(params.peeringName, "peeringName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
