/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2017-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_CIRCUITS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const SERVICE_PROVIDERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: SERVICE_PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: CIRCUITS, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: `${PEERING}/arpTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListArpTable" },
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Azure API version query value (default `2017-08-01`). */
  apiVersion?: string;
  /** Azure Active Directory bearer token. */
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

/** Scope of a subscription-wide operation. */
export interface SubscriptionScope {
  readonly subscriptionId?: string;
}

/** Scope of a resource-group operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of a single express route circuit operation. */
export interface CircuitScope extends ResourceGroupScope {
  readonly circuitName: string;
}

/** Scope of a single authorization operation. */
export interface AuthorizationScope extends CircuitScope {
  readonly authorizationName: string;
}

/** Scope of a single peering operation. */
export interface PeeringScope extends CircuitScope {
  readonly peeringName: string;
}

/** Scope of a peering device operation. */
export interface DeviceScope extends PeeringScope {
  readonly devicePath: string;
}

/** Result of a long-running operation that returned 200/202/204. */
export interface LroResult<T> {
  readonly status: number;
  readonly value?: T;
  readonly pollUrl?: string;
}

/** Generic Azure list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Common Azure resource fields. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly etag?: string;
}

/** Circuit SKU. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: "Standard" | "Premium";
  readonly family?: "UnlimitedData" | "MeteredData";
}

/** Circuit properties. */
export interface ExpressRouteCircuitProperties {
  readonly allowClassicOperations?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
}

/** Express route circuit resource. */
export interface ExpressRouteCircuit extends AzureResource {
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitProperties;
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Authorization properties. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse";
  readonly provisioningState?: string;
}

/** Authorization in an express route circuit. */
export interface ExpressRouteCircuitAuthorization extends AzureResource {
  readonly properties?: AuthorizationPropertiesFormat;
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
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Circuit statistics. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Peering properties. */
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

/** Peering in an express route circuit. */
export interface ExpressRouteCircuitPeering extends AzureResource {
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** ARP table row. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Routes table row. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Routes table summary row. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Express route service provider. */
export interface ExpressRouteServiceProvider extends AzureResource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Service provider properties. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** Bandwidth offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Express route circuit list result. */
export type ExpressRouteCircuitListResult = ListResult<ExpressRouteCircuit>;
/** Service provider list result. */
export type ExpressRouteServiceProviderListResult = ListResult<ExpressRouteServiceProvider>;
/** Authorization list result. */
export type AuthorizationListResult = ListResult<ExpressRouteCircuitAuthorization>;
/** Peering list result. */
export type ExpressRouteCircuitPeeringListResult = ListResult<ExpressRouteCircuitPeering>;
/** ARP table list result. */
export type ExpressRouteCircuitsArpTableListResult = ListResult<ExpressRouteCircuitArpTable>;
/** Routes table list result. */
export type ExpressRouteCircuitsRoutesTableListResult = ListResult<ExpressRouteCircuitRoutesTable>;
/** Routes table summary list result. */
export type ExpressRouteCircuitsRoutesTableSummaryListResult = ListResult<ExpressRouteCircuitRoutesTableSummary>;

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
const DEFAULT_API_VERSION = "2017-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fill(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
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
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, string | number | undefined>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsListAll(
    params: SubscriptionScope = {},
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = fill(SUBSCRIPTION_CIRCUITS, { subscriptionId: this.subscription(params) });
    return this.request<ExpressRouteCircuitListResult>("GET", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  async expressRouteServiceProvidersList(
    params: SubscriptionScope = {},
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    const path = fill(SERVICE_PROVIDERS, { subscriptionId: this.subscription(params) });
    return this.request<ExpressRouteServiceProviderListResult>("GET", path, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsList(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    const path = fill(CIRCUITS, {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<ExpressRouteCircuitListResult>("GET", path, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsGet(
    params: CircuitScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("GET", this.circuitPath(params), options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitScope & { readonly body: ExpressRouteCircuit },
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuit>> {
    return this.requestLro<ExpressRouteCircuit>("PUT", this.circuitPath(params), options, params.body);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsDelete(
    params: CircuitScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuit>> {
    return this.requestLro<ExpressRouteCircuit>("DELETE", this.circuitPath(params), options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitScope,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    const path = fill(AUTHORIZATIONS, this.circuitParams(params));
    return this.request<AuthorizationListResult>("GET", path, options);
  }

  /** `GET .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>("GET", this.authorizationPath(params), options);
  }

  /** `PUT .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationScope & { readonly body: ExpressRouteCircuitAuthorization },
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitAuthorization>> {
    return this.requestLro<ExpressRouteCircuitAuthorization>(
      "PUT",
      this.authorizationPath(params),
      options,
      params.body
    );
  }

  /** `DELETE .../authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitAuthorization>> {
    return this.requestLro<ExpressRouteCircuitAuthorization>(
      "DELETE",
      this.authorizationPath(params),
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  async expressRouteCircuitPeeringsList(
    params: CircuitScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    const path = fill(PEERINGS, this.circuitParams(params));
    return this.request<ExpressRouteCircuitPeeringListResult>("GET", path, options);
  }

  /** `GET .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsGet(
    params: PeeringScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("GET", this.peeringPath(params), options);
  }

  /** `PUT .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringScope & { readonly body: ExpressRouteCircuitPeering },
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitPeering>> {
    return this.requestLro<ExpressRouteCircuitPeering>(
      "PUT",
      this.peeringPath(params),
      options,
      params.body
    );
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsDelete(
    params: PeeringScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitPeering>> {
    return this.requestLro<ExpressRouteCircuitPeering>("DELETE", this.peeringPath(params), options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  async expressRouteCircuitsListArpTable(
    params: DeviceScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitsArpTableListResult>> {
    return this.requestLro<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      this.devicePath(params, "arpTables"),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  async expressRouteCircuitsListRoutesTable(
    params: DeviceScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitsRoutesTableListResult>> {
    return this.requestLro<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      this.devicePath(params, "routeTables"),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DeviceScope,
    options: RequestOptions = {}
  ): Promise<LroResult<ExpressRouteCircuitsRoutesTableSummaryListResult>> {
    return this.requestLro<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      this.devicePath(params, "routeTablesSummary"),
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    const path = `${fill(PEERING, this.peeringParams(params))}/stats`;
    return this.request<ExpressRouteCircuitStats>("GET", path, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  async expressRouteCircuitsGetStats(
    params: CircuitScope,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    const path = `${fill(CIRCUIT, this.circuitParams(params))}/stats`;
    return this.request<ExpressRouteCircuitStats>("GET", path, options);
  }

  private subscription(params: SubscriptionScope): string {
    const id = params.subscriptionId ?? this.subscriptionId;
    if (!id) {
      throw new Error("subscriptionId is required (pass it per call or to the constructor)");
    }
    return id;
  }

  private circuitParams(params: CircuitScope): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
    };
  }

  private peeringParams(params: PeeringScope): Record<string, string> {
    return { ...this.circuitParams(params), peeringName: params.peeringName };
  }

  private circuitPath(params: CircuitScope): string {
    return fill(CIRCUIT, this.circuitParams(params));
  }

  private authorizationPath(params: AuthorizationScope): string {
    return fill(AUTHORIZATION, {
      ...this.circuitParams(params),
      authorizationName: params.authorizationName,
    });
  }

  private peeringPath(params: PeeringScope): string {
    return fill(PEERING, this.peeringParams(params));
  }

  private devicePath(params: DeviceScope, table: string): string {
    const base = fill(PEERING, this.peeringParams(params));
    return `${base}/${table}/${encodeURIComponent(params.devicePath)}`;
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (this.accessToken) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    return headers;
  }

  private async send(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(body !== undefined),
          signal: controller.signal,
        };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await response.text();
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return response;
      } catch (error) {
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

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, options, body);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async requestLro<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<LroResult<T>> {
    const response = await this.send(method, path, options, body);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    const pollUrl =
      response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location") ?? undefined;
    const value = parsed === undefined ? undefined : (parsed as T);
    return pollUrl === undefined
      ? { status: response.status, value }
      : { status: response.status, value, pollUrl };
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
