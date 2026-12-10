/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2017-09-01-swagger`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CIRCUIT_BASE = `${GROUP_BASE}/expressRouteCircuits/{circuitName}`;
const AUTH_BASE = `${CIRCUIT_BASE}/authorizations/{authorizationName}`;
const PEERING_BASE = `${CIRCUIT_BASE}/peerings/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB_BASE}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_ListAll" },
  {
    method: "GET",
    path: `${SUB_BASE}/expressRouteServiceProviders`,
    operationId: "ExpressRouteServiceProviders_List",
  },
  { method: "GET", path: `${GROUP_BASE}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT_BASE}/authorizations`, operationId: "ExpressRouteCircuitAuthorizations_List" },
  {
    method: "DELETE",
    path: AUTH_BASE,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  { method: "GET", path: AUTH_BASE, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTH_BASE, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT_BASE}/peerings`, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING_BASE, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING_BASE, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING_BASE, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PEERING_BASE}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING_BASE}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PEERING_BASE}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${CIRCUIT_BASE}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Resource tags map. */
export type TagsObject = Record<string, string>;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: TagsObject;
  readonly type?: string;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData" | string;
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | string;
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Authorization properties. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse" | string;
  readonly provisioningState?: string;
}

/** An authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled" | string;
}

/** Peering statistics payload. */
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
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering" | string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled" | string;
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
}

/** A peering in an ExpressRoute circuit. */
export interface ExpressRouteCircuitPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Circuit properties. */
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
  readonly serviceProviderProvisioningState?: string;
}

/** An ExpressRoute circuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** List of circuits. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** List of authorizations. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** List of peerings. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** One ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** ARP table response. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One routes table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Routes table response. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** One routes table summary entry. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Routes table summary response. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

/** Bandwidths offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Service provider properties. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** An ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** List of service providers. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** Tags object accepted by the PATCH operation. */
export interface PatchTagsObject {
  readonly tags?: TagsObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + circuit scoped parameters. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Circuit + authorization scoped parameters. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Circuit + peering scoped parameters. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Peering + device path scoped parameters. */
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
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure ExpressRoute Circuit management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const circuits = await client.expressRouteCircuitsListAll(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET .../providers/Microsoft.Network/expressRouteCircuits` — all circuits in a subscription. */
  async expressRouteCircuitsListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `${SUB_BASE}/expressRouteCircuits`,
      { subscriptionId },
      options
    );
  }

  /** `GET .../providers/Microsoft.Network/expressRouteServiceProviders` — available providers. */
  async expressRouteServiceProvidersList(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.request<ExpressRouteServiceProviderListResult>(
      "GET",
      `${SUB_BASE}/expressRouteServiceProviders`,
      { subscriptionId },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../expressRouteCircuits` — circuits in a group. */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request<ExpressRouteCircuitListResult>(
      "GET",
      `${GROUP_BASE}/expressRouteCircuits`,
      this.groupPath(params),
      options
    );
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` — delete a circuit. */
  async expressRouteCircuitsDelete(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CIRCUIT_BASE, this.circuitPath(params), options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` — get a circuit. */
  async expressRouteCircuitsGet(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("GET", CIRCUIT_BASE, this.circuitPath(params), options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` — update circuit tags. */
  async expressRouteCircuitsUpdateTags(
    params: CircuitParams,
    body: PatchTagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PATCH", CIRCUIT_BASE, this.circuitPath(params), options, body);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` — create or update a circuit. */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request<ExpressRouteCircuit>("PUT", CIRCUIT_BASE, this.circuitPath(params), options, body);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` — list authorizations. */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request<AuthorizationListResult>(
      "GET",
      `${CIRCUIT_BASE}/authorizations`,
      this.circuitPath(params),
      options
    );
  }

  /** `DELETE .../authorizations/{authorizationName}` — delete an authorization. */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", AUTH_BASE, this.authorizationPath(params), options);
  }

  /** `GET .../authorizations/{authorizationName}` — get an authorization. */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "GET",
      AUTH_BASE,
      this.authorizationPath(params),
      options
    );
  }

  /** `PUT .../authorizations/{authorizationName}` — create or update an authorization. */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request<ExpressRouteCircuitAuthorization>(
      "PUT",
      AUTH_BASE,
      this.authorizationPath(params),
      options,
      body
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` — list peerings. */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${CIRCUIT_BASE}/peerings`,
      this.circuitPath(params),
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}` — delete a peering. */
  async expressRouteCircuitPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PEERING_BASE, this.peeringPath(params), options);
  }

  /** `GET .../peerings/{peeringName}` — get a peering. */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>("GET", PEERING_BASE, this.peeringPath(params), options);
  }

  /** `PUT .../peerings/{peeringName}` — create or update a peering. */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request<ExpressRouteCircuitPeering>(
      "PUT",
      PEERING_BASE,
      this.peeringPath(params),
      options,
      body
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` — advertised ARP table. */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request<ExpressRouteCircuitsArpTableListResult>(
      "POST",
      `${PEERING_BASE}/arpTables/{devicePath}`,
      this.devicePath(params),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` — advertised routes table. */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult>(
      "POST",
      `${PEERING_BASE}/routeTables/{devicePath}`,
      this.devicePath(params),
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` — routes table summary. */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
      this.devicePath(params),
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` — peering statistics. */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${PEERING_BASE}/stats`,
      this.peeringPath(params),
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` — circuit statistics. */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request<ExpressRouteCircuitStats>(
      "GET",
      `${CIRCUIT_BASE}/stats`,
      this.circuitPath(params),
      options
    );
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private circuitPath(params: CircuitParams): Record<string, PathValue> {
    return { ...this.groupPath(params), circuitName: params.circuitName };
  }

  private authorizationPath(params: AuthorizationParams): Record<string, PathValue> {
    return { ...this.circuitPath(params), authorizationName: params.authorizationName };
  }

  private peeringPath(params: PeeringParams): Record<string, PathValue> {
    return { ...this.circuitPath(params), peeringName: params.peeringName };
  }

  private devicePath(params: DevicePathParams): Record<string, PathValue> {
    return { ...this.peeringPath(params), devicePath: params.devicePath };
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
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
