/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_PROVIDERS = `${SUBSCRIPTIONS}/providers/Microsoft.Network`;
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network`;
const SUBSCRIPTION_CIRCUITS = `${SUBSCRIPTION_PROVIDERS}/expressRouteCircuits`;
const GROUP_CIRCUITS = `${RESOURCE_GROUPS}/expressRouteCircuits`;
const CIRCUIT = `${GROUP_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PROVIDERS}/expressRouteServiceProviders`,
    operationId: "ExpressRouteServiceProviders_List",
  },
  { method: "GET", path: GROUP_CIRCUITS, operationId: "ExpressRouteCircuits_List" },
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

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter map used to expand `{name}` placeholders. */
export type PathParams = Record<string, string | undefined>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used by every path template. */
  subscriptionId?: string;
  /** `api-version` query value (default `2016-12-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  /** Overrides the client subscription id for this call. */
  subscriptionId?: string;
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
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

/** Common ARM resource envelope fields. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";
export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium";
export type ExpressRouteCircuitPeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
export type ExpressRouteCircuitPeeringState = "Disabled" | "Enabled";
export type AuthorizationUseStatus = "Available" | "InUse";
export type AdvertisedPublicPrefixState = "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";

/** Stats associated with a circuit or peering. */
export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  name?: string;
  tier?: ExpressRouteCircuitSkuTier;
  family?: ExpressRouteCircuitSkuFamily;
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  serviceProviderName?: string;
  peeringLocation?: string;
  bandwidthInMbps?: number;
}

/** Peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  advertisedPublicPrefixes?: string[];
  advertisedPublicPrefixesState?: AdvertisedPublicPrefixState;
  customerASN?: number;
  routingRegistryName?: string;
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  peeringType?: ExpressRouteCircuitPeeringType;
  state?: ExpressRouteCircuitPeeringState;
  azureASN?: number;
  peerASN?: number;
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  primaryAzurePort?: string;
  secondaryAzurePort?: string;
  sharedKey?: string;
  vlanId?: number;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  stats?: ExpressRouteCircuitStats;
  provisioningState?: string;
  gatewayManagerEtag?: string;
  lastModifiedBy?: string;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends Resource {
  etag?: string;
  properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Properties of a circuit authorization. */
export interface AuthorizationPropertiesFormat {
  authorizationKey?: string;
  authorizationUseStatus?: AuthorizationUseStatus;
  provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization extends Resource {
  etag?: string;
  properties?: AuthorizationPropertiesFormat;
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  allowClassicOperations?: boolean;
  circuitProvisioningState?: string;
  serviceProviderProvisioningState?: ServiceProviderProvisioningState;
  authorizations?: ExpressRouteCircuitAuthorization[];
  peerings?: ExpressRouteCircuitPeering[];
  serviceKey?: string;
  serviceProviderNotes?: string;
  serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  provisioningState?: string;
  gatewayManagerEtag?: string;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  etag?: string;
  sku?: ExpressRouteCircuitSku;
  properties?: ExpressRouteCircuitPropertiesFormat;
}

/** Response for the ListExpressRouteCircuit API call. */
export interface ExpressRouteCircuitListResult {
  value?: ExpressRouteCircuit[];
  nextLink?: string;
}

/** Response for the ListAuthorizations API call. */
export interface AuthorizationListResult {
  value?: ExpressRouteCircuitAuthorization[];
  nextLink?: string;
}

/** Response for the ListPeering API call. */
export interface ExpressRouteCircuitPeeringListResult {
  value?: ExpressRouteCircuitPeering[];
  nextLink?: string;
}

/** ARP table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

/** Response for the ListArpTable API call. */
export interface ExpressRouteCircuitsArpTableListResult {
  value?: ExpressRouteCircuitArpTable[];
  nextLink?: string;
}

/** Routes table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTable {
  network?: string;
  nextHop?: string;
  locPrf?: string;
  weight?: number;
  path?: string;
}

/** Response for the ListRoutesTable API call. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  value?: ExpressRouteCircuitRoutesTable[];
  nextLink?: string;
}

/** Routes table summary entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  neighbor?: string;
  v?: number;
  as?: number;
  upDown?: string;
  statePfxRcd?: string;
}

/** Response for the ListRoutesTableSummary API call. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  value?: ExpressRouteCircuitRoutesTableSummary[];
  nextLink?: string;
}

/** Bandwidth offered by an ExpressRoute service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  offerName?: string;
  valueInMbps?: number;
}

/** Properties of an ExpressRoute service provider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  peeringLocations?: string[];
  bandwidthsOffered?: ExpressRouteServiceProviderBandwidthsOffered[];
  provisioningState?: string;
}

/** ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API call. */
export interface ExpressRouteServiceProviderListResult {
  value?: ExpressRouteServiceProvider[];
  nextLink?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function headerValue(value: string): string {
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

function expand(template: string, params: PathParams): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function decodeBody(text: string, ok: boolean): unknown {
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
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const circuits = await client.listExpressRouteCircuits("my-resource-group");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a templated endpoint path, blocking origin escapes. */
  buildUrl(template: string, params: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${expand(template, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  listAllExpressRouteCircuits(options: RequestOptions = {}): Promise<ExpressRouteCircuitListResult> {
    return this.send<ExpressRouteCircuitListResult>("GET", SUBSCRIPTION_CIRCUITS, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  listExpressRouteServiceProviders(options: RequestOptions = {}): Promise<ExpressRouteServiceProviderListResult> {
    return this.send<ExpressRouteServiceProviderListResult>(
      "GET",
      `${SUBSCRIPTION_PROVIDERS}/expressRouteServiceProviders`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  listExpressRouteCircuits(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.send<ExpressRouteCircuitListResult>("GET", GROUP_CIRCUITS, { resourceGroupName }, undefined, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  deleteExpressRouteCircuit(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", CIRCUIT, { resourceGroupName, circuitName }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  getExpressRouteCircuit(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "GET",
      CIRCUIT,
      { resourceGroupName, circuitName },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  createOrUpdateExpressRouteCircuit(
    resourceGroupName: string,
    circuitName: string,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>(
      "PUT",
      CIRCUIT,
      { resourceGroupName, circuitName },
      body,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  listAuthorizations(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.send<AuthorizationListResult>(
      "GET",
      AUTHORIZATIONS,
      { resourceGroupName, circuitName },
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  deleteAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      AUTHORIZATION,
      { resourceGroupName, circuitName, authorizationName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  getAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "GET",
      AUTHORIZATION,
      { resourceGroupName, circuitName, authorizationName },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}` */
  createOrUpdateAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>(
      "PUT",
      AUTHORIZATION,
      { resourceGroupName, circuitName, authorizationName },
      body,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  listPeerings(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.send<ExpressRouteCircuitPeeringListResult>(
      "GET",
      PEERINGS,
      { resourceGroupName, circuitName },
      undefined,
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  deletePeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      PEERING,
      { resourceGroupName, circuitName, peeringName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  getPeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "GET",
      PEERING,
      { resourceGroupName, circuitName, peeringName },
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/peerings/{peeringName}` */
  createOrUpdatePeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>(
      "PUT",
      PEERING,
      { resourceGroupName, circuitName, peeringName },
      body,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  listArpTable(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.send<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${PEERING}/arpTables/{devicePath}`,
      { resourceGroupName, circuitName, peeringName, devicePath },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  listRoutesTable(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${PEERING}/routeTables/{devicePath}`,
      { resourceGroupName, circuitName, peeringName, devicePath },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  listRoutesTableSummary(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.send<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING}/routeTablesSummary/{devicePath}`,
      { resourceGroupName, circuitName, peeringName, devicePath },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` */
  getPeeringStats(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      `${PEERING}/stats`,
      { resourceGroupName, circuitName, peeringName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  getStats(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>(
      "GET",
      `${CIRCUIT}/stats`,
      { resourceGroupName, circuitName },
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(
      template,
      { subscriptionId: options.subscriptionId ?? this.subscriptionId, ...params },
      { "api-version": options.apiVersion ?? this.apiVersion }
    );
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", headerValue(`Bearer ${this.token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
