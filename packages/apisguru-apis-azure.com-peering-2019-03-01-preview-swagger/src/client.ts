/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management service
 * (`Microsoft.Peering`, API version `2019-03-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Peering OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Peering/operations", operationId: "Operations_List" },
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
    operationId: "Peerings_ListBySubscription",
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
];

/** Default API root (the first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query value for this surface. */
export const DEFAULT_API_VERSION = "2019-03-01-preview";

/** The kind of a peering. */
export const PEERING_KINDS = ["Direct", "Exchange"] as const;
/** BGP session states. */
export const SESSION_STATES = [
  "None",
  "Idle",
  "Connect",
  "Active",
  "OpenSent",
  "OpenConfirm",
  "Established",
  "PendingAdd",
  "PendingUpdate",
  "PendingRemove",
] as const;
/** Connection states of a peering connection. */
export const CONNECTION_STATES = [
  "None",
  "PendingApproval",
  "Approved",
  "ProvisioningStarted",
  "ProvisioningFailed",
  "ProvisioningCompleted",
  "Validating",
  "Active",
] as const;
/** Validation states of a peer ASN. */
export const VALIDATION_STATES = ["None", "Pending", "Approved", "Failed"] as const;
/** Provisioning states of a peering resource. */
export const PROVISIONING_STATES = ["Succeeded", "Updating", "Deleting", "Failed"] as const;
/** Peering SKU families. */
export const SKU_FAMILIES = ["Direct", "Exchange"] as const;
/** Peering SKU names. */
export const SKU_NAMES = [
  "Basic_Exchange_Free",
  "Basic_Direct_Free",
  "Premium_Direct_Free",
  "Premium_Exchange_Metered",
] as const;
/** Peering SKU sizes. */
export const SKU_SIZES = ["Free", "Metered", "Unlimited"] as const;
/** Peering SKU tiers. */
export const SKU_TIERS = ["Basic", "Premium"] as const;

/** The kind of a peering. */
export type PeeringKind = (typeof PEERING_KINDS)[number];
/** BGP session state. */
export type SessionState = (typeof SESSION_STATES)[number];
/** Connection state. */
export type ConnectionState = (typeof CONNECTION_STATES)[number];
/** Peer ASN validation state. */
export type ValidationState = (typeof VALIDATION_STATES)[number];
/** Provisioning state. */
export type ProvisioningState = (typeof PROVISIONING_STATES)[number];
/** SKU family. */
export type SkuFamily = (typeof SKU_FAMILIES)[number];
/** SKU name. */
export type SkuName = (typeof SKU_NAMES)[number];
/** SKU size. */
export type SkuSize = (typeof SKU_SIZES)[number];
/** SKU tier. */
export type SkuTier = (typeof SKU_TIERS)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The ARM resource class. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The sub resource. */
export interface SubResource {
  id?: string;
}

/** The resource tags. */
export interface ResourceTags {
  tags?: Record<string, string>;
}

/** The properties that define a BGP session. */
export interface BgpSession {
  maxPrefixesAdvertisedV4?: number;
  maxPrefixesAdvertisedV6?: number;
  md5AuthenticationKey?: string;
  readonly microsoftSessionIPv4Address?: string;
  readonly microsoftSessionIPv6Address?: string;
  peerSessionIPv4Address?: string;
  peerSessionIPv6Address?: string;
  sessionPrefixV4?: string;
  sessionPrefixV6?: string;
  readonly sessionStateV4?: SessionState;
  readonly sessionStateV6?: SessionState;
}

/** The contact information of the peer. */
export interface ContactInfo {
  emails?: string[];
  phone?: string[];
}

/** The properties that define a direct connection. */
export interface DirectConnection {
  bandwidthInMbps?: number;
  bgpSession?: BgpSession;
  readonly connectionState?: ConnectionState;
  peeringDBFacilityId?: number;
  provisionedBandwidthInMbps?: number;
}

/** The properties that define an exchange connection. */
export interface ExchangeConnection {
  bgpSession?: BgpSession;
  readonly connectionState?: ConnectionState;
  peeringDBFacilityId?: number;
}

/** The properties that define a direct peering facility. */
export interface DirectPeeringFacility {
  address?: string;
  peeringDBFacilityId?: number;
  peeringDBFacilityLink?: string;
}

/** The properties that define an exchange peering facility. */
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

/** The properties that define a peering bandwidth offer. */
export interface PeeringBandwidthOffer {
  offerName?: string;
  valueInMbps?: number;
}

/** The properties that define a direct peering. */
export interface PeeringPropertiesDirect {
  connections?: DirectConnection[];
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
  readonly provisioningState?: ProvisioningState;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  family?: SkuFamily;
  name?: SkuName;
  size?: SkuSize;
  tier?: SkuTier;
}

/** A peering resource: a set of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  kind: PeeringKind;
  location: string;
  properties?: PeeringProperties;
  sku: PeeringSku;
  tags?: Record<string, string>;
}

/** The paginated list of peerings. */
export interface PeeringListResult {
  nextLink?: string;
  value?: Peering[];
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

/** A peering location where connectivity can be established to the Microsoft Cloud Edge. */
export interface PeeringLocation extends Resource {
  kind?: PeeringKind;
  properties?: PeeringLocationProperties;
}

/** The paginated list of peering locations. */
export interface PeeringLocationListResult {
  nextLink?: string;
  value?: PeeringLocation[];
}

/** The properties that define a peer's ASN. */
export interface PeerAsnProperties {
  peerAsn?: number;
  peerContactInfo?: ContactInfo;
  peerName?: string;
  validationState?: ValidationState;
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  properties?: PeerAsnProperties;
}

/** The paginated list of peer ASNs. */
export interface PeerAsnListResult {
  nextLink?: string;
  value?: PeerAsn[];
}

/** The information related to an operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A peering API operation. */
export interface Operation {
  display?: OperationDisplayInfo;
  readonly isDataAction?: boolean;
  readonly name?: string;
}

/** The paginated list of peering API operations. */
export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01-preview`. */
  apiVersion?: string;
  /** Default subscription id for subscription-scoped operations. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

function fillPath(template: string, params: Record<string, QueryValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(String(value));
  });
}

function toQuery(entries: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = String(value);
  }
  return out;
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

/** `api-version` query parameter shared by every operation. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Subscription-scoped operations. */
export interface SubscriptionParam {
  subscriptionId?: string;
}

/** Parameters of `Operations_List`. */
export type OperationsListParams = ApiVersionParam;

/** Parameters of `LegacyPeerings_List`. */
export interface LegacyPeeringsListParams extends SubscriptionParam, ApiVersionParam {
  peeringLocation: string;
  kind: PeeringKind;
}

/** Parameters of `PeerAsns_ListBySubscription`. */
export type PeerAsnsListParams = SubscriptionParam & ApiVersionParam;

/** Parameters of the single peer ASN operations. */
export interface PeerAsnNameParams extends SubscriptionParam, ApiVersionParam {
  peerAsnName: string;
}

/** Parameters of `PeerAsns_CreateOrUpdate`. */
export interface PeerAsnsCreateOrUpdateParams extends PeerAsnNameParams {
  body: PeerAsn;
}

/** Parameters of `PeeringLocations_List`. */
export interface PeeringLocationsListParams extends SubscriptionParam, ApiVersionParam {
  kind: PeeringKind;
}

/** Parameters of `Peerings_ListBySubscription`. */
export type PeeringsListBySubscriptionParams = SubscriptionParam & ApiVersionParam;

/** Parameters of `Peerings_ListByResourceGroup`. */
export interface PeeringsListByResourceGroupParams extends SubscriptionParam, ApiVersionParam {
  resourceGroupName: string;
}

/** Parameters identifying a single peering resource. */
export interface PeeringNameParams extends SubscriptionParam, ApiVersionParam {
  resourceGroupName: string;
  peeringName: string;
}

/** Parameters of `Peerings_Update`. */
export interface PeeringsUpdateParams extends PeeringNameParams {
  body: ResourceTags;
}

/** Parameters of `Peerings_CreateOrUpdate`. */
export interface PeeringsCreateOrUpdateParams extends PeeringNameParams {
  body: Peering;
}

/**
 * Typed client for the Azure Peering Management service.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 * const peerings = await client.peeringsListBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    opts: { pathParams?: Record<string, QueryValue>; query?: Record<string, QueryValue> } = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const filled = fillPath(pathTemplate, opts.pathParams ?? {});
    const url = new URL(`${base.origin}${basePath}${filled}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(toQuery(opts.query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Lists all of the available API operations for peering resources. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Peering/operations",
      { query: { "api-version": params.apiVersion ?? this.apiVersion } },
      options
    );
  }

  /** Lists all legacy peerings under a subscription matching the kind and location. */
  async legacyPeeringsList(
    params: LegacyPeeringsListParams,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId },
        query: {
          peeringLocation: params.peeringLocation,
          kind: params.kind,
          "api-version": params.apiVersion ?? this.apiVersion,
        },
      },
      options
    );
  }

  /** Lists all of the peer ASNs under the given subscription. */
  async peerAsnsListBySubscription(
    params: PeerAsnsListParams = {},
    options: RequestOptions = {}
  ): Promise<PeerAsnListResult> {
    return this.request<PeerAsnListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Deletes an existing peer ASN with the specified name. */
  async peerAsnsDelete(params: PeerAsnNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, peerAsnName: params.peerAsnName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Gets the peer ASN with the specified name under the given subscription. */
  async peerAsnsGet(params: PeerAsnNameParams, options: RequestOptions = {}): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, peerAsnName: params.peerAsnName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Creates a new peer ASN or updates an existing one with the specified name. */
  async peerAsnsCreateOrUpdate(params: PeerAsnsCreateOrUpdateParams, options: RequestOptions = {}): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "PUT",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, peerAsnName: params.peerAsnName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  /** Lists all of the available peering locations for the specified kind of peering. */
  async peeringLocationsList(
    params: PeeringLocationsListParams,
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    return this.request<PeeringLocationListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId },
        query: { kind: params.kind, "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Lists all of the peerings under the given subscription. */
  async peeringsListBySubscription(
    params: PeeringsListBySubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Lists all of the peerings under the given subscription and resource group. */
  async peeringsListByResourceGroup(
    params: PeeringsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.request<PeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      {
        pathParams: {
          subscriptionId: params.subscriptionId ?? this.subscriptionId,
          resourceGroupName: params.resourceGroupName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Deletes an existing peering with the specified name. */
  async peeringsDelete(params: PeeringNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId ?? this.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          peeringName: params.peeringName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Gets an existing peering with the specified name. */
  async peeringsGet(params: PeeringNameParams, options: RequestOptions = {}): Promise<Peering> {
    return this.request<Peering>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId ?? this.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          peeringName: params.peeringName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Updates tags for a peering with the specified name. */
  async peeringsUpdate(params: PeeringsUpdateParams, options: RequestOptions = {}): Promise<Peering> {
    return this.request<Peering>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId ?? this.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          peeringName: params.peeringName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  /** Creates a new peering or updates an existing peering with the specified name. */
  async peeringsCreateOrUpdate(params: PeeringsCreateOrUpdateParams, options: RequestOptions = {}): Promise<Peering> {
    return this.request<Peering>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId ?? this.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          peeringName: params.peeringName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by a list operation. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const base = new URL(this.baseUrl);
    const url = new URL(nextLink, base);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.requestUrl<T>("GET", url, options);
  }

  private request<T>(
    method: string,
    pathTemplate: string,
    opts: { pathParams?: Record<string, QueryValue>; query?: Record<string, QueryValue>; body?: unknown },
    options: RequestOptions
  ): Promise<T> {
    return this.requestUrl<T>(method, this.buildUrl(pathTemplate, opts), options, opts.body);
  }

  private async requestUrl<T>(method: string, url: URL, options: RequestOptions, body?: unknown): Promise<T> {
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
