/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2019-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (path parameters, headers, request bodies, response
 * payloads, base URLs) is validated by the hardening primitives in
 * `./security` before it can reach the transport.
 */

import {
  MAX_RESPONSE_BODY_BYTES,
  assertSafeHeaderName,
  assertSafePathParam,
  assertSameOrigin,
  inspectParsedPayload,
  redactSecret,
  sanitizeHeaderValue,
  serializeRequestBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the PeeringManagementClient OpenAPI document. */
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The ARM resource class shared by every Peering resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The sub resource. */
export interface SubResource {
  readonly id?: string;
}

/** The resource tags request body. */
export interface ResourceTags {
  readonly tags?: Readonly<Record<string, string>>;
}

/** The information related to an operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The peering API operation. */
export interface Operation {
  readonly display?: OperationDisplayInfo;
  readonly isDataAction?: boolean;
  readonly name?: string;
}

/** The paginated list of peering API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** The contact information of the peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** The properties that define a peer's ASN. */
export interface PeerAsnProperties {
  readonly errorMessage?: string;
  readonly peerAsn?: number;
  readonly peerContactInfo?: ContactInfo;
  readonly peerName?: string;
  readonly validationState?: string;
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** The paginated list of peer ASNs. */
export interface PeerAsnListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeerAsn[];
}

/** The properties that define a BGP session. */
export interface BgpSession {
  readonly maxPrefixesAdvertisedV4?: number;
  readonly maxPrefixesAdvertisedV6?: number;
  readonly md5AuthenticationKey?: string;
  readonly microsoftSessionIPv4Address?: string;
  readonly microsoftSessionIPv6Address?: string;
  readonly peerSessionIPv4Address?: string;
  readonly peerSessionIPv6Address?: string;
  readonly sessionPrefixV4?: string;
  readonly sessionPrefixV6?: string;
  readonly sessionStateV4?: string;
  readonly sessionStateV6?: string;
}

/** The properties that define a direct connection. */
export interface DirectConnection {
  readonly bandwidthInMbps?: number;
  readonly bgpSession?: BgpSession;
  readonly connectionIdentifier?: string;
  readonly connectionState?: string;
  readonly errorMessage?: string;
  readonly peeringDBFacilityId?: number;
  readonly provisionedBandwidthInMbps?: number;
  readonly sessionAddressProvider?: string;
  readonly useForPeeringService?: boolean;
}

/** The properties that define an exchange connection. */
export interface ExchangeConnection {
  readonly bgpSession?: BgpSession;
  readonly connectionIdentifier?: string;
  readonly connectionState?: string;
  readonly errorMessage?: string;
  readonly peeringDBFacilityId?: number;
}

/** The properties that define a direct peering. */
export interface PeeringPropertiesDirect {
  readonly connections?: readonly DirectConnection[];
  readonly directPeeringType?: string;
  readonly peerAsn?: SubResource;
  readonly useForPeeringService?: boolean;
}

/** The properties that define an exchange peering. */
export interface PeeringPropertiesExchange {
  readonly connections?: readonly ExchangeConnection[];
  readonly peerAsn?: SubResource;
}

/** The properties that define connectivity to the Microsoft Cloud Edge. */
export interface PeeringProperties {
  readonly direct?: PeeringPropertiesDirect;
  readonly exchange?: PeeringPropertiesExchange;
  readonly peeringLocation?: string;
  readonly provisioningState?: string;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Peering is a logical representation of a set of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: PeeringProperties;
  readonly sku?: PeeringSku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The paginated list of peerings. */
export interface PeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly Peering[];
}

/** The properties that define a peering bandwidth offer. */
export interface PeeringBandwidthOffer {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** The properties that define a direct peering facility. */
export interface DirectPeeringFacility {
  readonly address?: string;
  readonly directPeeringType?: string;
  readonly peeringDBFacilityId?: number;
  readonly peeringDBFacilityLink?: string;
}

/** The properties that define an exchange peering facility. */
export interface ExchangePeeringFacility {
  readonly bandwidthInMbps?: number;
  readonly exchangeName?: string;
  readonly facilityIPv4Prefix?: string;
  readonly facilityIPv6Prefix?: string;
  readonly microsoftIPv4Address?: string;
  readonly microsoftIPv6Address?: string;
  readonly peeringDBFacilityId?: number;
  readonly peeringDBFacilityLink?: string;
}

/** The properties that define a direct peering location. */
export interface PeeringLocationPropertiesDirect {
  readonly bandwidthOffers?: readonly PeeringBandwidthOffer[];
  readonly peeringFacilities?: readonly DirectPeeringFacility[];
}

/** The properties that define an exchange peering location. */
export interface PeeringLocationPropertiesExchange {
  readonly peeringFacilities?: readonly ExchangePeeringFacility[];
}

/** The properties that define a peering location. */
export interface PeeringLocationProperties {
  readonly azureRegion?: string;
  readonly country?: string;
  readonly direct?: PeeringLocationPropertiesDirect;
  readonly exchange?: PeeringLocationPropertiesExchange;
  readonly peeringLocation?: string;
}

/** Peering location is where connectivity could be established to the Microsoft Cloud Edge. */
export interface PeeringLocation extends Resource {
  readonly kind?: string;
  readonly properties?: PeeringLocationProperties;
}

/** The paginated list of peering locations. */
export interface PeeringLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringLocation[];
}

/** The properties that define connectivity to the Peering Service Location. */
export interface PeeringServiceLocationProperties {
  readonly azureRegion?: string;
  readonly country?: string;
  readonly state?: string;
}

/** The peering service location. */
export interface PeeringServiceLocation extends Resource {
  readonly properties?: PeeringServiceLocationProperties;
}

/** The paginated list of peering service locations. */
export interface PeeringServiceLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringServiceLocation[];
}

/** The properties that define connectivity to the Peering Service Provider. */
export interface PeeringServiceProviderProperties {
  readonly serviceProviderName?: string;
}

/** PeeringService provider. */
export interface PeeringServiceProvider extends Resource {
  readonly properties?: PeeringServiceProviderProperties;
}

/** The paginated list of peering service providers. */
export interface PeeringServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringServiceProvider[];
}

/** The properties that define connectivity to the Peering Service. */
export interface PeeringServiceProperties {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
  readonly provisioningState?: string;
}

/** Peering Service. */
export interface PeeringService extends Resource {
  readonly location?: string;
  readonly properties?: PeeringServiceProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The paginated list of peering services. */
export interface PeeringServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringService[];
}

/** The details of the event associated with a prefix. */
export interface PeeringServicePrefixEvent {
  readonly eventDescription?: string;
  readonly eventLevel?: string;
  readonly eventSummary?: string;
  readonly eventTimestamp?: string;
  readonly eventType?: string;
}

/** The peering service prefix properties class. */
export interface PeeringServicePrefixProperties {
  readonly errorMessage?: string;
  readonly events?: readonly PeeringServicePrefixEvent[];
  readonly learnedType?: string;
  readonly prefix?: string;
  readonly prefixValidationState?: string;
  readonly provisioningState?: string;
}

/** The peering service prefix class. */
export interface PeeringServicePrefix extends Resource {
  readonly properties?: PeeringServicePrefixProperties;
}

/** The paginated list of peering service prefixes. */
export interface PeeringServicePrefixListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringServicePrefix[];
}

/** Class for CheckServiceProviderAvailabilityInput. */
export interface CheckServiceProviderAvailabilityInput {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
}

/** Availability answer returned by the check operation. */
export type ServiceProviderAvailability = "Available" | "Unavailable";

/** Constructor options for {@link PeeringClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-09-01-preview`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters of a single operation. */
type PathParams = Readonly<Record<string, string>>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: PathParams): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return assertSafePathParam(key, value);
    })
    .replace(/\/{2,}/g, "/");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  inspectParsedPayload(parsed);
  return parsed;
}

/**
 * Typed client for the Azure Peering management API.
 *
 * @example
 * const client = new PeeringClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class PeeringClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.headers)) {
      assertSafeHeaderName(name);
      sanitizeHeaderValue(name, value);
    }
    if (this.token !== undefined) {
      sanitizeHeaderValue("Authorization", this.token);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(base, url);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Peering/operations` - list every peering REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Peering/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability`. */
  async checkServiceProviderAvailability(
    subscriptionId: string,
    body: CheckServiceProviderAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<ServiceProviderAvailability> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
      { subscriptionId }
    );
    return this.send<ServiceProviderAvailability>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings`. */
  async listLegacyPeerings(
    subscriptionId: string,
    params: { peeringLocation: string; kind: string },
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings", {
      subscriptionId,
    });
    return this.send<PeeringListResult>("GET", path, {
      query: { peeringLocation: params.peeringLocation, kind: params.kind },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns`. */
  async listPeerAsnsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeerAsnListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns", {
      subscriptionId,
    });
    return this.send<PeerAsnListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async deletePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      { subscriptionId, peerAsnName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async getPeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      { subscriptionId, peerAsnName }
    );
    return this.send<PeerAsn>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async createOrUpdatePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    body: PeerAsn,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      { subscriptionId, peerAsnName }
    );
    return this.send<PeerAsn>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations`. */
  async listPeeringLocations(
    subscriptionId: string,
    params: { kind: string; directPeeringType?: string },
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations", {
      subscriptionId,
    });
    return this.send<PeeringLocationListResult>("GET", path, {
      query: { kind: params.kind, directPeeringType: params.directPeeringType },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations`. */
  async listPeeringServiceLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceLocationListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
      { subscriptionId }
    );
    return this.send<PeeringServiceLocationListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders`. */
  async listPeeringServiceProviders(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceProviderListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
      { subscriptionId }
    );
    return this.send<PeeringServiceProviderListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices`. */
  async listPeeringServicesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
      { subscriptionId }
    );
    return this.send<PeeringServiceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings`. */
  async listPeeringsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings", {
      subscriptionId,
    });
    return this.send<PeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices`. */
  async listPeeringServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PeeringServiceListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  async deletePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      { subscriptionId, resourceGroupName, peeringServiceName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  async getPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      { subscriptionId, resourceGroupName, peeringServiceName }
    );
    return this.send<PeeringService>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  async updatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      { subscriptionId, resourceGroupName, peeringServiceName }
    );
    return this.send<PeeringService>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  async createOrUpdatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: PeeringService,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      { subscriptionId, resourceGroupName, peeringServiceName }
    );
    return this.send<PeeringService>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes`. */
  async listPrefixesByPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    params: { "$expand"?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefixListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
      { subscriptionId, resourceGroupName, peeringServiceName }
    );
    return this.send<PeeringServicePrefixListResult>("GET", path, {
      query: { "$expand": params["$expand"] },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  async deletePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      { subscriptionId, resourceGroupName, peeringServiceName, prefixName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  async getPrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    params: { "$expand"?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      { subscriptionId, resourceGroupName, peeringServiceName, prefixName }
    );
    return this.send<PeeringServicePrefix>("GET", path, {
      query: { "$expand": params["$expand"] },
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  async createOrUpdatePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    body: PeeringServicePrefix,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      { subscriptionId, resourceGroupName, peeringServiceName, prefixName }
    );
    return this.send<PeeringServicePrefix>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings`. */
  async listPeeringsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async deletePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      { subscriptionId, resourceGroupName, peeringName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async getPeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      { subscriptionId, resourceGroupName, peeringName }
    );
    return this.send<Peering>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async updatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      { subscriptionId, resourceGroupName, peeringName }
    );
    return this.send<Peering>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async createOrUpdatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: Peering,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      { subscriptionId, resourceGroupName, peeringName }
    );
    return this.send<Peering>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : serializeRequestBody(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BODY_BYTES) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecret(`HTTP ${response.status} for ${method} ${path}`, this.token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecret(error.message, this.token));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecret(lastError.message, this.token));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new PeeringClient(options)`. */
export function createClient(options: ClientOptions = {}): PeeringClient {
  return new PeeringClient(options);
}
