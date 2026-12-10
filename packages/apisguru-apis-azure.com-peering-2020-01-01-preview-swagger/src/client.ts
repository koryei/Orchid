/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2020-01-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Peering/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
    operationId: "CheckServiceProviderAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
    operationId: "LegacyPeerings_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
    operationId: "PeerAsns_ListBySubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
    operationId: "PeeringLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceCountries",
    operationId: "PeeringServiceCountries_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
    operationId: "PeeringServiceLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
    operationId: "PeeringServiceProviders_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
    operationId: "PeeringServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
    operationId: "Peerings_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
    operationId: "PeeringServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
    operationId: "Prefixes_ListByPeeringService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "Prefixes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "Prefixes_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "Prefixes_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
    operationId: "Peerings_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns",
    operationId: "RegisteredAsns_ListByPeering",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
    operationId: "RegisteredAsns_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
    operationId: "RegisteredAsns_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
    operationId: "RegisteredAsns_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes",
    operationId: "RegisteredPrefixes_ListByPeering",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
    operationId: "RegisteredPrefixes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
    operationId: "RegisteredPrefixes_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
    operationId: "RegisteredPrefixes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Result of the service provider availability probe. */
export type ServiceProviderAvailability = "Available" | "Unavailable";

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** A referenced sub-resource. */
export interface SubResource {
  id?: string;
}

/** The ARM resource tags envelope. */
export interface ResourceTags {
  tags?: Record<string, string>;
}

/** The contact detail of a peer. */
export interface ContactDetail {
  email?: string;
  phone?: string;
  role?: string;
}

/** The properties that define a peer's ASN. */
export interface PeerAsnProperties {
  peerAsn?: number;
  peerContactDetail?: ContactDetail[];
  peerName?: string;
  validationState?: string;
  errorMessage?: string;
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends ArmResource {
  properties?: PeerAsnProperties;
}

/** A paginated list of peer ASNs. */
export interface PeerAsnListResult {
  value?: PeerAsn[];
  nextLink?: string;
}

/** The properties that define a BGP session. */
export interface BgpSession {
  maxPrefixesAdvertisedV4?: number;
  maxPrefixesAdvertisedV6?: number;
  md5AuthenticationKey?: string;
  microsoftSessionIPv4Address?: string;
  microsoftSessionIPv6Address?: string;
  peerSessionIPv4Address?: string;
  peerSessionIPv6Address?: string;
  sessionPrefixV4?: string;
  sessionPrefixV6?: string;
  sessionStateV4?: string;
  sessionStateV6?: string;
}

/** The properties that define a direct connection. */
export interface DirectConnection {
  bandwidthInMbps?: number;
  bgpSession?: BgpSession;
  connectionIdentifier?: string;
  connectionState?: string;
  errorMessage?: string;
  peeringDBFacilityId?: number;
  provisionedBandwidthInMbps?: number;
  sessionAddressProvider?: string;
  useForPeeringService?: boolean;
}

/** The properties that define an exchange connection. */
export interface ExchangeConnection {
  bgpSession?: BgpSession;
  connectionIdentifier?: string;
  connectionState?: string;
  errorMessage?: string;
  peeringDBFacilityId?: number;
}

/** The properties that define a direct peering. */
export interface PeeringPropertiesDirect {
  connections?: DirectConnection[];
  directPeeringType?: string;
  peerAsn?: SubResource;
  useForPeeringService?: boolean;
}

/** The properties that define an exchange peering. */
export interface PeeringPropertiesExchange {
  connections?: ExchangeConnection[];
  peerAsn?: SubResource;
}

/** The properties that define connectivity to the Microsoft Cloud Edge. */
export interface PeeringProperties {
  direct?: PeeringPropertiesDirect;
  exchange?: PeeringPropertiesExchange;
  peeringLocation?: string;
  provisioningState?: string;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  name?: string;
  family?: string;
  size?: string;
  tier?: string;
}

/** Peering is a logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends ArmResource {
  sku?: PeeringSku;
  kind?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: PeeringProperties;
}

/** A paginated list of peerings. */
export interface PeeringListResult {
  value?: Peering[];
  nextLink?: string;
}

/** A bandwidth offer available at a peering location. */
export interface PeeringBandwidthOffer {
  offerName?: string;
  valueInMbps?: number;
}

/** A direct peering facility. */
export interface DirectPeeringFacility {
  address?: string;
  directPeeringType?: string;
  peeringDBFacilityId?: number;
  peeringDBFacilityLink?: string;
}

/** An exchange peering facility. */
export interface ExchangePeeringFacility {
  bandwidthInMbps?: number;
  exchangeName?: string;
  facilityIPv4Prefix?: string;
  facilityIPv6Prefix?: string;
  microsoftIPv4Address?: string;
  microsoftIPv6Address?: string;
  peeringDBFacilityId?: number;
  peeringDBFacilityLink?: string;
}

/** The properties that define a direct peering location. */
export interface PeeringLocationPropertiesDirect {
  bandwidthOffers?: PeeringBandwidthOffer[];
  peeringFacilities?: DirectPeeringFacility[];
}

/** The properties that define an exchange peering location. */
export interface PeeringLocationPropertiesExchange {
  peeringFacilities?: ExchangePeeringFacility[];
}

/** The properties that define a peering location. */
export interface PeeringLocationProperties {
  azureRegion?: string;
  country?: string;
  direct?: PeeringLocationPropertiesDirect;
  exchange?: PeeringLocationPropertiesExchange;
  peeringLocation?: string;
}

/** Peering location is where connectivity could be established. */
export interface PeeringLocation extends ArmResource {
  kind?: string;
  properties?: PeeringLocationProperties;
}

/** A paginated list of peering locations. */
export interface PeeringLocationListResult {
  value?: PeeringLocation[];
  nextLink?: string;
}

/** The peering service country. */
export interface PeeringServiceCountry extends ArmResource {}

/** A paginated list of peering service countries. */
export interface PeeringServiceCountryListResult {
  value?: PeeringServiceCountry[];
  nextLink?: string;
}

/** The properties that define a peering service location. */
export interface PeeringServiceLocationProperties {
  azureRegion?: string;
  country?: string;
  state?: string;
}

/** The peering service location. */
export interface PeeringServiceLocation extends ArmResource {
  properties?: PeeringServiceLocationProperties;
}

/** A paginated list of peering service locations. */
export interface PeeringServiceLocationListResult {
  value?: PeeringServiceLocation[];
  nextLink?: string;
}

/** The properties that define connectivity to a peering service provider. */
export interface PeeringServiceProviderProperties {
  serviceProviderName?: string;
}

/** A peering service provider. */
export interface PeeringServiceProvider extends ArmResource {
  properties?: PeeringServiceProviderProperties;
}

/** A paginated list of peering service providers. */
export interface PeeringServiceProviderListResult {
  value?: PeeringServiceProvider[];
  nextLink?: string;
}

/** The SKU that defines the type of the peering service. */
export interface PeeringServiceSku {
  name?: string;
}

/** The properties that define connectivity to the peering service. */
export interface PeeringServiceProperties {
  peeringServiceLocation?: string;
  peeringServiceProvider?: string;
  provisioningState?: string;
}

/** Peering Service. */
export interface PeeringService extends ArmResource {
  location?: string;
  properties?: PeeringServiceProperties;
  sku?: PeeringServiceSku;
  tags?: Record<string, string>;
}

/** A paginated list of peering services. */
export interface PeeringServiceListResult {
  value?: PeeringService[];
  nextLink?: string;
}

/** An event associated with a peering service prefix. */
export interface PeeringServicePrefixEvent {
  eventDescription?: string;
  eventLevel?: string;
  eventSummary?: string;
  eventTimestamp?: string;
  eventType?: string;
}

/** The peering service prefix properties. */
export interface PeeringServicePrefixProperties {
  errorMessage?: string;
  events?: PeeringServicePrefixEvent[];
  learnedType?: string;
  peeringServicePrefixKey?: string;
  prefix?: string;
  prefixValidationState?: string;
  provisioningState?: string;
}

/** The peering service prefix class. */
export interface PeeringServicePrefix extends ArmResource {
  properties?: PeeringServicePrefixProperties;
}

/** A paginated list of peering service prefixes. */
export interface PeeringServicePrefixListResult {
  value?: PeeringServicePrefix[];
  nextLink?: string;
}

/** The properties that define a registered ASN. */
export interface PeeringRegisteredAsnProperties {
  asn?: number;
  peeringServicePrefixKey?: string;
  provisioningState?: string;
}

/** The customer's ASN registered by the peering service provider. */
export interface PeeringRegisteredAsn extends ArmResource {
  properties?: PeeringRegisteredAsnProperties;
}

/** A paginated list of peering registered ASNs. */
export interface PeeringRegisteredAsnListResult {
  value?: PeeringRegisteredAsn[];
  nextLink?: string;
}

/** The properties that define a registered prefix. */
export interface PeeringRegisteredPrefixProperties {
  errorMessage?: string;
  peeringServicePrefixKey?: string;
  prefix?: string;
  prefixValidationState?: string;
  provisioningState?: string;
}

/** The customer's prefix registered by the peering service provider. */
export interface PeeringRegisteredPrefix extends ArmResource {
  properties?: PeeringRegisteredPrefixProperties;
}

/** A paginated list of peering registered prefixes. */
export interface PeeringRegisteredPrefixListResult {
  value?: PeeringRegisteredPrefix[];
  nextLink?: string;
}

/** The display information of an operation. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** The peering API operation. */
export interface Operation {
  display?: OperationDisplayInfo;
  isDataAction?: boolean;
  name?: string;
}

/** A paginated list of peering API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** The error body returned for failed requests. */
export interface ErrorResponseBody {
  code?: string;
  message?: string;
}

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by {@link OrchidClient.listLegacyPeerings}. */
export interface ListLegacyPeeringsParams {
  peeringLocation: string;
  kind: string;
  asn?: number;
  subscriptionId?: string;
}

/** Options accepted by {@link OrchidClient.listPeeringLocations}. */
export interface ListPeeringLocationsParams {
  kind: string;
  directPeeringType?: string;
  subscriptionId?: string;
}

/** Options accepted by {@link OrchidClient.listPeeringServiceLocations}. */
export interface ListPeeringServiceLocationsParams {
  country?: string;
  subscriptionId?: string;
}

/** Options accepted by the prefix read operations. */
export interface PrefixReadParams {
  expand?: string;
  subscriptionId?: string;
}

/** Body of the service provider availability probe. */
export interface CheckServiceProviderAvailabilityInput {
  peeringServiceLocation?: string;
  peeringServiceProvider?: string;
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
const DEFAULT_API_VERSION = "2020-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const peerings = await client.listPeeringsBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subOf(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return encodeSegment(resolved);
  }

  /** `/subscriptions/{sub}[/resourceGroups/{rg}]/providers/Microsoft.Peering` */
  private scopePath(resourceGroupName?: string, subscriptionId?: string): string {
    const sub = this.subOf(subscriptionId);
    if (resourceGroupName === undefined) {
      return `/subscriptions/${sub}/providers/Microsoft.Peering`;
    }
    return `/subscriptions/${sub}/resourceGroups/${encodeSegment(resourceGroupName)}/providers/Microsoft.Peering`;
  }

  /** `GET /providers/Microsoft.Peering/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Peering/operations", {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability` */
  async checkServiceProviderAvailability(
    body: CheckServiceProviderAvailabilityInput,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ServiceProviderAvailability> {
    return this.request<ServiceProviderAvailability>(
      "POST",
      `${this.scopePath(undefined, subscriptionId)}/CheckServiceProviderAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings` */
  async listLegacyPeerings(
    params: ListLegacyPeeringsParams,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      `${this.scopePath(undefined, params.subscriptionId)}/legacyPeerings`,
      { peeringLocation: params.peeringLocation, kind: params.kind, asn: params.asn },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns` */
  async listPeerAsns(subscriptionId?: string, options: RequestOptions = {}): Promise<PeerAsnListResult> {
    return this.request<PeerAsnListResult>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peerAsns`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async deletePeerAsn(peerAsnName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(undefined, subscriptionId)}/peerAsns/${encodeSegment(peerAsnName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async getPeerAsn(peerAsnName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peerAsns/${encodeSegment(peerAsnName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async createOrUpdatePeerAsn(
    peerAsnName: string,
    body: PeerAsn,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "PUT",
      `${this.scopePath(undefined, subscriptionId)}/peerAsns/${encodeSegment(peerAsnName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations` */
  async listPeeringLocations(
    params: ListPeeringLocationsParams,
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    return this.request<PeeringLocationListResult>(
      "GET",
      `${this.scopePath(undefined, params.subscriptionId)}/peeringLocations`,
      { kind: params.kind, directPeeringType: params.directPeeringType },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceCountries` */
  async listPeeringServiceCountries(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceCountryListResult> {
    return this.request<PeeringServiceCountryListResult>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peeringServiceCountries`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations` */
  async listPeeringServiceLocations(
    params: ListPeeringServiceLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<PeeringServiceLocationListResult> {
    return this.request<PeeringServiceLocationListResult>(
      "GET",
      `${this.scopePath(undefined, params.subscriptionId)}/peeringServiceLocations`,
      { country: params.country },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders` */
  async listPeeringServiceProviders(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceProviderListResult> {
    return this.request<PeeringServiceProviderListResult>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peeringServiceProviders`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices` */
  async listPeeringServices(subscriptionId?: string, options: RequestOptions = {}): Promise<PeeringServiceListResult> {
    return this.request<PeeringServiceListResult>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peeringServices`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings` */
  async listPeeringsBySubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      `${this.scopePath(undefined, subscriptionId)}/peerings`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices` */
  async listPeeringServicesByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    return this.request<PeeringServiceListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async deletePeeringService(
    resourceGroupName: string,
    peeringServiceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(peeringServiceName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async getPeeringService(
    resourceGroupName: string,
    peeringServiceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.request<PeeringService>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(peeringServiceName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async updatePeeringService(
    resourceGroupName: string,
    peeringServiceName: string,
    body: ResourceTags,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.request<PeeringService>(
      "PATCH",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(peeringServiceName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async createOrUpdatePeeringService(
    resourceGroupName: string,
    peeringServiceName: string,
    body: PeeringService,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.request<PeeringService>(
      "PUT",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(peeringServiceName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes` */
  async listPrefixesByPeeringService(
    resourceGroupName: string,
    peeringServiceName: string,
    params: PrefixReadParams = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefixListResult> {
    return this.request<PeeringServicePrefixListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, params.subscriptionId)}/peeringServices/${encodeSegment(
        peeringServiceName
      )}/prefixes`,
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async deletePrefix(
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(
        peeringServiceName
      )}/prefixes/${encodeSegment(prefixName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async getPrefix(
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    params: PrefixReadParams = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.request<PeeringServicePrefix>(
      "GET",
      `${this.scopePath(resourceGroupName, params.subscriptionId)}/peeringServices/${encodeSegment(
        peeringServiceName
      )}/prefixes/${encodeSegment(prefixName)}`,
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async createOrUpdatePrefix(
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    body: PeeringServicePrefix,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.request<PeeringServicePrefix>(
      "PUT",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peeringServices/${encodeSegment(
        peeringServiceName
      )}/prefixes/${encodeSegment(prefixName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings` */
  async listPeeringsByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async deletePeering(
    resourceGroupName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async getPeering(
    resourceGroupName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.request<Peering>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async updatePeering(
    resourceGroupName: string,
    peeringName: string,
    body: ResourceTags,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.request<Peering>(
      "PATCH",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async createOrUpdatePeering(
    resourceGroupName: string,
    peeringName: string,
    body: Peering,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.request<Peering>(
      "PUT",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns` */
  async listRegisteredAsnsByPeering(
    resourceGroupName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredAsnListResult> {
    return this.request<PeeringRegisteredAsnListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}/registeredAsns`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}` */
  async deleteRegisteredAsn(
    resourceGroupName: string,
    peeringName: string,
    registeredAsnName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredAsns/${encodeSegment(registeredAsnName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}` */
  async getRegisteredAsn(
    resourceGroupName: string,
    peeringName: string,
    registeredAsnName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredAsn> {
    return this.request<PeeringRegisteredAsn>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredAsns/${encodeSegment(registeredAsnName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}` */
  async createOrUpdateRegisteredAsn(
    resourceGroupName: string,
    peeringName: string,
    registeredAsnName: string,
    body: PeeringRegisteredAsn,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredAsn> {
    return this.request<PeeringRegisteredAsn>(
      "PUT",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredAsns/${encodeSegment(registeredAsnName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes` */
  async listRegisteredPrefixesByPeering(
    resourceGroupName: string,
    peeringName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredPrefixListResult> {
    return this.request<PeeringRegisteredPrefixListResult>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(peeringName)}/registeredPrefixes`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}` */
  async deleteRegisteredPrefix(
    resourceGroupName: string,
    peeringName: string,
    registeredPrefixName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredPrefixes/${encodeSegment(registeredPrefixName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}` */
  async getRegisteredPrefix(
    resourceGroupName: string,
    peeringName: string,
    registeredPrefixName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredPrefix> {
    return this.request<PeeringRegisteredPrefix>(
      "GET",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredPrefixes/${encodeSegment(registeredPrefixName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}` */
  async createOrUpdateRegisteredPrefix(
    resourceGroupName: string,
    peeringName: string,
    registeredPrefixName: string,
    body: PeeringRegisteredPrefix,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PeeringRegisteredPrefix> {
    return this.request<PeeringRegisteredPrefix>(
      "PUT",
      `${this.scopePath(resourceGroupName, subscriptionId)}/peerings/${encodeSegment(
        peeringName
      )}/registeredPrefixes/${encodeSegment(registeredPrefixName)}`,
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("The operation was aborted");
      }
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
        if (attempt < this.maxRetries && !options.signal?.aborted) {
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
