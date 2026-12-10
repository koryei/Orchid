/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CIRCUIT = `${NETWORK}/expressRouteCircuits/{circuitName}`;
const AUTHORIZATION = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;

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
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT}/authorizations`, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT}/peerings`, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** A tagged Azure resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** The current provisioning state of an ExpressRoute resource. */
export type ProvisioningState = "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";

/** Authorization use status. */
export type AuthorizationUseStatus = "Available" | "InUse";

/** SKU family of an ExpressRoute circuit. */
export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";

/** SKU tier of an ExpressRoute circuit. */
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium";

/** Peering type of an ExpressRoute circuit peering. */
export type ExpressRouteCircuitPeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** Advertised public prefix validation state. */
export type AdvertisedPublicPrefixState = "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";

/** Peering state. */
export type ExpressRouteCircuitPeeringState = "Disabled" | "Enabled";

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

/** Properties of an ExpressRouteCircuit authorization. */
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
  readonly advertisedPublicPrefixesState?: AdvertisedPublicPrefixState;
  readonly customerASN?: number;
  readonly routingRegistryName?: string;
}

/** Contains stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Properties of an ExpressRouteCircuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly peeringType?: ExpressRouteCircuitPeeringType;
  readonly state?: ExpressRouteCircuitPeeringState;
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
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Properties of ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly circuitProvisioningState?: string;
  readonly serviceProviderProvisioningState?: ProvisioningState;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly provisioningState?: string;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceKey?: string;
  readonly gatewayManagerEtag?: string;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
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
  readonly tags?: Record<string, string>;
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly value?: readonly ExpressRouteServiceProvider[];
  readonly nextLink?: string;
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
  readonly value?: readonly ExpressRouteCircuitArpTable[];
  readonly nextLink?: string;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly network?: string;
  readonly nextHop?: string;
  readonly locPrf?: string;
  readonly weight?: number;
  readonly path?: string;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
  readonly nextLink?: string;
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly neighbor?: string;
  readonly v?: number;
  readonly as?: number;
  readonly upDown?: string;
  readonly statePfxRcd?: string;
}

/** Response for ListRoutesTableSummary associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id injected into every `{subscriptionId}` path parameter. */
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one ExpressRoute circuit. */
export interface CircuitParams {
  readonly resourceGroupName: string;
  readonly circuitName: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  readonly authorizationName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  readonly peeringName: string;
}

/** Parameters identifying a peering table query. */
export interface PeeringDeviceParams extends PeeringParams {
  readonly devicePath: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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

/**
 * Typed client for the Azure ExpressRoute Circuit API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const circuits = await client.listAllCircuits();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../Microsoft.Network/expressRouteCircuits` — all circuits in the subscription. */
  async listAllCircuits(options: RequestOptions = {}): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      {},
      undefined,
      options
    );
  }

  /** `GET .../Microsoft.Network/expressRouteServiceProviders` — available service providers. */
  async listServiceProviders(options: RequestOptions = {}): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../expressRouteCircuits` — circuits in a group. */
  async listCircuits(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `${NETWORK}/expressRouteCircuits`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}` — one circuit. */
  async getCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("GET", CIRCUIT, { ...params }, undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` — create or update (long running). */
  async createOrUpdateCircuit(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PUT", CIRCUIT, { ...params }, body, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` — delete (long running). */
  async deleteCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CIRCUIT, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` — all authorizations. */
  async listAuthorizations(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>("GET", `${CIRCUIT}/authorizations`, { ...params }, undefined, options);
  }

  /** `GET .../authorizations/{authorizationName}` — one authorization. */
  async getAuthorization(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>("GET", AUTHORIZATION, { ...params }, undefined, options);
  }

  /** `PUT .../authorizations/{authorizationName}` — create or update (long running). */
  async createOrUpdateAuthorization(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>("PUT", AUTHORIZATION, { ...params }, body, options);
  }

  /** `DELETE .../authorizations/{authorizationName}` — delete (long running). */
  async deleteAuthorization(params: AuthorizationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", AUTHORIZATION, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` — all peerings. */
  async listPeerings(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${CIRCUIT}/peerings`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` — one peering. */
  async getPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("GET", PEERING, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` — create or update (long running). */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("PUT", PEERING, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}` — delete (long running). */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PEERING, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` — advertised ARP table (long running). */
  async listArpTable(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${PEERING}/arpTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` — advertised routes table (long running). */
  async listRoutesTable(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${PEERING}/routeTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` — routes table summary (long running). */
  async listRoutesTableSummary(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING}/routeTablesSummary/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` — stats of one peering. */
  async getPeeringStats(params: PeeringParams, options: RequestOptions = {}): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", `${PEERING}/stats`, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` — stats of one circuit. */
  async getCircuitStats(params: CircuitParams, options: RequestOptions = {}): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>("GET", `${CIRCUIT}/stats`, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
