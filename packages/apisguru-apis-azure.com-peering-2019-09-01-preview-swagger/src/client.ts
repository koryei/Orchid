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

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const MGMT = `${SUBSCRIPTION}/providers/Microsoft.Peering`;
const RES = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering`;
const OPERATIONS = "/providers/Microsoft.Peering/operations";
const PEER_ASN = `${MGMT}/peerAsns/{peerAsnName}`;
const SERVICE = `${RES}/peeringServices/{peeringServiceName}`;
const PREFIX = `${SERVICE}/prefixes/{prefixName}`;
const PEERING = `${RES}/peerings/{peeringName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["POST", `${MGMT}/CheckServiceProviderAvailability`, "CheckServiceProviderAvailability"],
  ["GET", `${MGMT}/legacyPeerings`, "LegacyPeerings_List"],
  ["GET", `${MGMT}/peerAsns`, "PeerAsns_ListBySubscription"],
  ["DELETE", PEER_ASN, "PeerAsns_Delete"],
  ["GET", PEER_ASN, "PeerAsns_Get"],
  ["PUT", PEER_ASN, "PeerAsns_CreateOrUpdate"],
  ["GET", `${MGMT}/peeringLocations`, "PeeringLocations_List"],
  ["GET", `${MGMT}/peeringServiceLocations`, "PeeringServiceLocations_List"],
  ["GET", `${MGMT}/peeringServiceProviders`, "PeeringServiceProviders_List"],
  ["GET", `${MGMT}/peeringServices`, "PeeringServices_ListBySubscription"],
  ["GET", `${MGMT}/peerings`, "Peerings_ListBySubscription"],
  ["GET", `${RES}/peeringServices`, "PeeringServices_ListByResourceGroup"],
  ["DELETE", SERVICE, "PeeringServices_Delete"],
  ["GET", SERVICE, "PeeringServices_Get"],
  ["PATCH", SERVICE, "PeeringServices_Update"],
  ["PUT", SERVICE, "PeeringServices_CreateOrUpdate"],
  ["GET", `${SERVICE}/prefixes`, "Prefixes_ListByPeeringService"],
  ["DELETE", PREFIX, "Prefixes_Delete"],
  ["GET", PREFIX, "Prefixes_Get"],
  ["PUT", PREFIX, "Prefixes_CreateOrUpdate"],
  ["GET", `${RES}/peerings`, "Peerings_ListByResourceGroup"],
  ["DELETE", PEERING, "Peerings_Delete"],
  ["GET", PEERING, "Peerings_Get"],
  ["PATCH", PEERING, "Peerings_Update"],
  ["PUT", PEERING, "Peerings_CreateOrUpdate"],
];

/** 100% of the operations defined in the PeeringManagementClient OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/**
 * OAuth2 credential source. `token` is called on every request that needs a
 * bearer token; the SDK coalesces concurrent calls into a single in-flight
 * refresh (single-flight), so a rotated token is fetched exactly once.
 */
export interface TokenProvider {
  token(): string | Promise<string>;
}

/** Constructor options for {@link PeeringClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** OAuth2 credential source with single-flight refresh, takes precedence over `token`. */
  tokenProvider?: TokenProvider;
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
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(value: string | null): number {
  if (value === null || value.length === 0) {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const at = Date.parse(value);
  if (!Number.isNaN(at)) {
    const delta = at - Date.now();
    return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : 0;
  }
  return 0;
}

function fillPath(template: string, params: readonly string[]): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[index];
    index += 1;
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return assertSafePathParam(key, value);
  });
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
  private readonly config: ClientOptions;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.config = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeaderName(name);
      sanitizeHeaderValue(name, value);
    }
    if (options.token !== undefined) {
      sanitizeHeaderValue("Authorization", options.token);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    assertSameOrigin(base, url);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into one
   * in-flight promise so a rotating OAuth2 token is fetched exactly once.
   */
  private async currentToken(): Promise<string | undefined> {
    const provider = this.config.tokenProvider;
    if (provider === undefined) {
      return this.config.token;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => provider.token())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** `GET /providers/Microsoft.Peering/operations` - list every peering REST operation. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call("GET", OPERATIONS, [], options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability`. */
  checkServiceProviderAvailability(
    subscriptionId: string,
    body: CheckServiceProviderAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<ServiceProviderAvailability> {
    return this.call("POST", `${MGMT}/CheckServiceProviderAvailability`, [subscriptionId], options, undefined, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings`. */
  listLegacyPeerings(
    subscriptionId: string,
    params: { peeringLocation: string; kind: string },
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.call("GET", `${MGMT}/legacyPeerings`, [subscriptionId], options, params);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns`. */
  listPeerAsnsBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<PeerAsnListResult> {
    return this.call("GET", `${MGMT}/peerAsns`, [subscriptionId], options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  deletePeerAsn(subscriptionId: string, peerAsnName: string, options: RequestOptions = {}): Promise<void> {
    return this.callVoid("DELETE", PEER_ASN, [subscriptionId, peerAsnName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  getPeerAsn(subscriptionId: string, peerAsnName: string, options: RequestOptions = {}): Promise<PeerAsn> {
    return this.call("GET", PEER_ASN, [subscriptionId, peerAsnName], options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  createOrUpdatePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    body: PeerAsn,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    return this.call("PUT", PEER_ASN, [subscriptionId, peerAsnName], options, undefined, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations`. */
  listPeeringLocations(
    subscriptionId: string,
    params: { kind: string; directPeeringType?: string },
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    return this.call("GET", `${MGMT}/peeringLocations`, [subscriptionId], options, params);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations`. */
  listPeeringServiceLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceLocationListResult> {
    return this.call("GET", `${MGMT}/peeringServiceLocations`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders`. */
  listPeeringServiceProviders(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceProviderListResult> {
    return this.call("GET", `${MGMT}/peeringServiceProviders`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices`. */
  listPeeringServicesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    return this.call("GET", `${MGMT}/peeringServices`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings`. */
  listPeeringsBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<PeeringListResult> {
    return this.call("GET", `${MGMT}/peerings`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices`. */
  listPeeringServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    return this.call("GET", `${RES}/peeringServices`, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  deletePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.callVoid("DELETE", SERVICE, [subscriptionId, resourceGroupName, peeringServiceName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  getPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.call("GET", SERVICE, [subscriptionId, resourceGroupName, peeringServiceName], options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  updatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.call(
      "PATCH",
      SERVICE,
      [subscriptionId, resourceGroupName, peeringServiceName],
      options,
      undefined,
      body
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`. */
  createOrUpdatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: PeeringService,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.call("PUT", SERVICE, [subscriptionId, resourceGroupName, peeringServiceName], options, undefined, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes`. */
  listPrefixesByPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    params: { "$expand"?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefixListResult> {
    return this.call("GET", `${SERVICE}/prefixes`, [subscriptionId, resourceGroupName, peeringServiceName], options, {
      "$expand": params["$expand"],
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  deletePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.callVoid("DELETE", PREFIX, [subscriptionId, resourceGroupName, peeringServiceName, prefixName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  getPrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    params: { "$expand"?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.call(
      "GET",
      PREFIX,
      [subscriptionId, resourceGroupName, peeringServiceName, prefixName],
      options,
      { "$expand": params["$expand"] }
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`. */
  createOrUpdatePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    body: PeeringServicePrefix,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.call(
      "PUT",
      PREFIX,
      [subscriptionId, resourceGroupName, peeringServiceName, prefixName],
      options,
      undefined,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings`. */
  listPeeringsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    return this.call("GET", `${RES}/peerings`, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  deletePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.callVoid("DELETE", PEERING, [subscriptionId, resourceGroupName, peeringName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  getPeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.call("GET", PEERING, [subscriptionId, resourceGroupName, peeringName], options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  updatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.call("PATCH", PEERING, [subscriptionId, resourceGroupName, peeringName], options, undefined, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  createOrUpdatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: Peering,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.call("PUT", PEERING, [subscriptionId, resourceGroupName, peeringName], options, undefined, body);
  }

  private async callVoid(
    method: string,
    template: string,
    params: readonly string[],
    options: RequestOptions
  ): Promise<void> {
    await this.call(method, template, params, options);
  }

  private async call<T>(
    method: string,
    template: string,
    params: readonly string[],
    options: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const bodyText = body === undefined ? undefined : serializeRequestBody(body);
    const {
      headers: extra,
      fetch: fetchImpl = globalThis.fetch,
      maxRetries = 2,
      baseDelayMs = 50,
      timeoutMs = 15000,
    } = this.config;
    const signal: AbortSignal | undefined = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (signal !== undefined && signal.aborted) {
        throw new Error(`Request aborted before dispatch: ${method} ${path}`);
      }
      const token = await this.currentToken();
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(extra ?? {})) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", token)}`);
        }

        const response = await fetchImpl(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BODY_BYTES) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        const data = parseBody(text, response.ok);
        if (response.ok) {
          return data as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter > 0 ? retryAfter : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(redactSecret(`HTTP ${response.status} for ${method} ${path}`, token), response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal !== undefined && signal.aborted) {
          throw new Error(redactSecret(`Request aborted: ${method} ${path}`, token));
        }
        if (timedOut) {
          if (attempt < maxRetries) {
            await sleep(baseDelayMs * (attempt + 1));
            continue;
          }
          throw new Error(redactSecret(`Request timed out after ${timeoutMs}ms: ${method} ${path}`, token));
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecret(error.message, token)) : error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new PeeringClient(options)`. */
export function createClient(options: ClientOptions = {}): PeeringClient {
  return new PeeringClient(options);
}
