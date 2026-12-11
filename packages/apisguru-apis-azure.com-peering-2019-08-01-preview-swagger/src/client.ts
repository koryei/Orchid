/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2019-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertHeaderName,
  encodePayload,
  headerValue,
  redactSecret,
  scrubSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.Peering";
const RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering";
const PEERING_SERVICE = `${RESOURCE_GROUP}/peeringServices/{peeringServiceName}`;
const PREFIXES = `${PEERING_SERVICE}/prefixes`;
const PREFIX = `${PREFIXES}/{prefixName}`;
const PEERING = `${RESOURCE_GROUP}/peerings/{peeringName}`;
const PEER_ASN = `${PROVIDER}/peerAsns/{peerAsnName}`;
const OPERATIONS = "/providers/Microsoft.Peering/operations";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  {
    method: "POST",
    path: `${PROVIDER}/CheckServiceProviderAvailability`,
    operationId: "CheckServiceProviderAvailability",
  },
  { method: "GET", path: `${PROVIDER}/legacyPeerings`, operationId: "LegacyPeerings_List" },
  { method: "GET", path: `${PROVIDER}/peerAsns`, operationId: "PeerAsns_ListBySubscription" },
  { method: "DELETE", path: PEER_ASN, operationId: "PeerAsns_Delete" },
  { method: "GET", path: PEER_ASN, operationId: "PeerAsns_Get" },
  { method: "PUT", path: PEER_ASN, operationId: "PeerAsns_CreateOrUpdate" },
  { method: "GET", path: `${PROVIDER}/peeringLocations`, operationId: "PeeringLocations_List" },
  {
    method: "GET",
    path: `${PROVIDER}/peeringServiceLocations`,
    operationId: "PeeringServiceLocations_List",
  },
  {
    method: "GET",
    path: `${PROVIDER}/peeringServiceProviders`,
    operationId: "PeeringServiceProviders_List",
  },
  {
    method: "GET",
    path: `${PROVIDER}/peeringServices`,
    operationId: "PeeringServices_ListBySubscription",
  },
  { method: "GET", path: `${PROVIDER}/peerings`, operationId: "Peerings_ListBySubscription" },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}/peeringServices`,
    operationId: "PeeringServices_ListByResourceGroup",
  },
  { method: "DELETE", path: PEERING_SERVICE, operationId: "PeeringServices_Delete" },
  { method: "GET", path: PEERING_SERVICE, operationId: "PeeringServices_Get" },
  { method: "PATCH", path: PEERING_SERVICE, operationId: "PeeringServices_Update" },
  { method: "PUT", path: PEERING_SERVICE, operationId: "PeeringServices_CreateOrUpdate" },
  { method: "GET", path: PREFIXES, operationId: "Prefixes_ListByPeeringService" },
  { method: "DELETE", path: PREFIX, operationId: "PeeringServicePrefixes_Delete" },
  { method: "GET", path: PREFIX, operationId: "PeeringServicePrefixes_Get" },
  { method: "PUT", path: PREFIX, operationId: "PeeringServicePrefixes_CreateOrUpdate" },
  { method: "GET", path: `${RESOURCE_GROUP}/peerings`, operationId: "Peerings_ListByResourceGroup" },
  { method: "DELETE", path: PEERING, operationId: "Peerings_Delete" },
  { method: "GET", path: PEERING, operationId: "Peerings_Get" },
  { method: "PATCH", path: PEERING, operationId: "Peerings_Update" },
  { method: "PUT", path: PEERING, operationId: "Peerings_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of query-string parameters. */
export type QueryRecord = Record<string, QueryValue>;

/** JSON scalar or composite value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** JSON object with arbitrary members. */
export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

/** Provisioning state of a Peering resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Validation state of a peer ASN. */
export type ValidationState = "None" | "Pending" | "Approved" | "Failed";

/** Kind of a peering. */
export type PeeringKind = "Direct" | "Exchange";

/** Base Azure Resource Manager resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource tags payload. */
export interface ResourceTags {
  readonly tags?: Record<string, string>;
}

/** Contact information of a peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** Properties that define a peer ASN. */
export interface PeerAsnProperties {
  readonly peerAsn?: number;
  readonly peerName?: string;
  readonly peerContactInfo?: ContactInfo;
  readonly validationState?: ValidationState;
}

/** Essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** Paginated list of peer ASNs. */
export interface PeerAsnListResult {
  readonly value?: readonly PeerAsn[];
  readonly nextLink?: string;
}

/** Information related to an operation. */
export interface OperationDisplayInfo {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** A Peering API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplayInfo;
  readonly isDataAction?: boolean;
}

/** Paginated list of Peering API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Input for the service provider availability check. */
export interface CheckServiceProviderAvailabilityInput {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
}

/** SKU that defines tier and kind of a peering. */
export interface PeeringSku {
  readonly name?: string;
  readonly family?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Properties that define connectivity to the Microsoft Cloud Edge. */
export interface PeeringProperties {
  readonly peeringLocation?: string;
  readonly provisioningState?: ProvisioningState;
  readonly direct?: JsonObject;
  readonly exchange?: JsonObject;
}

/** Logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: PeeringKind;
  readonly location?: string;
  readonly sku?: PeeringSku;
  readonly tags?: Record<string, string>;
  readonly properties?: PeeringProperties;
}

/** Paginated list of peerings. */
export interface PeeringListResult {
  readonly value?: readonly Peering[];
  readonly nextLink?: string;
}

/** Properties that define connectivity to the Peering Service. */
export interface PeeringServiceProperties {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Peering Service resource. */
export interface PeeringService extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: PeeringServiceProperties;
}

/** Paginated list of peering services. */
export interface PeeringServiceListResult {
  readonly value?: readonly PeeringService[];
  readonly nextLink?: string;
}

/** Properties of a peering service prefix. */
export interface PeeringServicePrefixProperties {
  readonly prefix?: string;
  readonly learnedType?: string;
  readonly prefixValidationState?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Peering service prefix resource. */
export interface PeeringServicePrefix extends Resource {
  readonly properties?: PeeringServicePrefixProperties;
}

/** Paginated list of peering service prefixes. */
export interface PeeringServicePrefixListResult {
  readonly value?: readonly PeeringServicePrefix[];
  readonly nextLink?: string;
}

/** Peering service location resource. */
export interface PeeringServiceLocation extends Resource {
  readonly properties?: {
    readonly azureRegion?: string;
    readonly country?: string;
    readonly state?: string;
  };
}

/** Paginated list of peering service locations. */
export interface PeeringServiceLocationListResult {
  readonly value?: readonly PeeringServiceLocation[];
  readonly nextLink?: string;
}

/** Peering service provider resource. */
export interface PeeringServiceProvider extends Resource {
  readonly properties?: { readonly serviceProviderName?: string };
}

/** Paginated list of peering service providers. */
export interface PeeringServiceProviderListResult {
  readonly value?: readonly PeeringServiceProvider[];
  readonly nextLink?: string;
}

/** Peering location resource. */
export interface PeeringLocation extends Resource {
  readonly kind?: PeeringKind;
  readonly properties?: JsonObject;
}

/** Paginated list of peering locations. */
export interface PeeringLocationListResult {
  readonly value?: readonly PeeringLocation[];
  readonly nextLink?: string;
}

/** Error detail returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Response envelope carrying the parsed body and the `ETag` header. */
export interface EntityResponse<T> {
  readonly etag: string | null;
  readonly value: T;
}

/** Query parameters of `LegacyPeerings_List`. */
export interface LegacyPeeringsQuery {
  readonly peeringLocation: string;
  readonly kind: PeeringKind;
}

/** Query parameters of `PeeringLocations_List`. */
export interface PeeringLocationsQuery {
  readonly kind: PeeringKind;
  readonly directPeeringType?: "Edge" | "Transit" | "Cdn" | "Internal";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** Default `api-version` query value (default `2019-08-01-preview`). */
  readonly apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  readonly maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Raw response returned by the transport layer. */
export interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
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
const DEFAULT_API_VERSION = "2019-08-01-preview";
const PARAM_PATTERN = /\{([^{}]+)\}/g;
const UNSAFE_SEGMENT = /[/\\?#\s%]|[\u0000-\u001f\u007f]/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || UNSAFE_SEGMENT.test(value)) {
    throw new Error(`Invalid ${label}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("%")) {
    throw new Error(`Invalid ${label}`);
  }
  return encoded;
}

function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(PARAM_PATTERN, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return segment(value, name);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a JSON body; an empty body yields `undefined` (covers 204 responses). */
function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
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

/** Milliseconds requested by a `Retry-After` header (delta seconds or HTTP date). */
function retryAfterMs(header: string | null): number | undefined {
  if (header === null || header.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : undefined;
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(date - Date.now(), 0);
}

interface CallInit {
  readonly query?: QueryRecord;
  readonly body?: unknown;
  readonly headers?: Record<string, QueryValue>;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const asns = await client.listPeerAsns(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        if (/[\r\n\u0000]/.test(key)) {
          throw new Error("Invalid query parameter name");
        }
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Peering/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    const raw = await this.call("GET", OPERATIONS, { options });
    return (raw.body ?? {}) as OperationListResult;
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability` */
  async checkServiceProviderAvailability(
    subscriptionId: string,
    input: CheckServiceProviderAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = fill(`${PROVIDER}/CheckServiceProviderAvailability`, { subscriptionId });
    const raw = await this.call("POST", path, { body: input, options });
    return typeof raw.body === "string" ? raw.body : "";
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings` */
  async listLegacyPeerings(
    subscriptionId: string,
    query: LegacyPeeringsQuery,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fill(`${PROVIDER}/legacyPeerings`, { subscriptionId });
    const raw = await this.call("GET", path, {
      query: { peeringLocation: query.peeringLocation, kind: query.kind },
      options,
    });
    return (raw.body ?? {}) as PeeringListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns` */
  async listPeerAsns(subscriptionId: string, options: RequestOptions = {}): Promise<PeerAsnListResult> {
    const raw = await this.call("GET", fill(`${PROVIDER}/peerAsns`, { subscriptionId }), { options });
    return (raw.body ?? {}) as PeerAsnListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async getPeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = fill(PEER_ASN, { subscriptionId, peerAsnName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeerAsn;
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async createOrUpdatePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    body: PeerAsn,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = fill(PEER_ASN, { subscriptionId, peerAsnName });
    const raw = await this.call("PUT", path, { body, options });
    return (raw.body ?? {}) as PeerAsn;
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}` */
  async deletePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", fill(PEER_ASN, { subscriptionId, peerAsnName }), { options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations` */
  async listPeeringLocations(
    subscriptionId: string,
    query: PeeringLocationsQuery,
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    const path = fill(`${PROVIDER}/peeringLocations`, { subscriptionId });
    const raw = await this.call("GET", path, {
      query: { kind: query.kind, directPeeringType: query.directPeeringType },
      options,
    });
    return (raw.body ?? {}) as PeeringLocationListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations` */
  async listPeeringServiceLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceLocationListResult> {
    const path = fill(`${PROVIDER}/peeringServiceLocations`, { subscriptionId });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServiceLocationListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders` */
  async listPeeringServiceProviders(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceProviderListResult> {
    const path = fill(`${PROVIDER}/peeringServiceProviders`, { subscriptionId });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServiceProviderListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices` */
  async listPeeringServices(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    const path = fill(`${PROVIDER}/peeringServices`, { subscriptionId });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServiceListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings` */
  async listPeerings(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fill(`${PROVIDER}/peerings`, { subscriptionId });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices` */
  async listPeeringServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringServiceListResult> {
    const path = fill(`${RESOURCE_GROUP}/peeringServices`, { subscriptionId, resourceGroupName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServiceListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async getPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fill(PEERING_SERVICE, { subscriptionId, resourceGroupName, peeringServiceName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringService;
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async createOrUpdatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: PeeringService,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fill(PEERING_SERVICE, { subscriptionId, resourceGroupName, peeringServiceName });
    const raw = await this.call("PUT", path, { body, options });
    return (raw.body ?? {}) as PeeringService;
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async updatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    const path = fill(PEERING_SERVICE, { subscriptionId, resourceGroupName, peeringServiceName });
    const raw = await this.call("PATCH", path, { body, options });
    return (raw.body ?? {}) as PeeringService;
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}` */
  async deletePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fill(PEERING_SERVICE, { subscriptionId, resourceGroupName, peeringServiceName });
    await this.call("DELETE", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes` */
  async listPrefixes(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefixListResult> {
    const path = fill(PREFIXES, { subscriptionId, resourceGroupName, peeringServiceName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServicePrefixListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async getPrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    const path = fill(PREFIX, { subscriptionId, resourceGroupName, peeringServiceName, prefixName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringServicePrefix;
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async createOrUpdatePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    body: PeeringServicePrefix,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    const path = fill(PREFIX, { subscriptionId, resourceGroupName, peeringServiceName, prefixName });
    const raw = await this.call("PUT", path, { body, options });
    return (raw.body ?? {}) as PeeringServicePrefix;
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}` */
  async deletePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fill(PREFIX, { subscriptionId, resourceGroupName, peeringServiceName, prefixName });
    await this.call("DELETE", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings` */
  async listPeeringsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = fill(`${RESOURCE_GROUP}/peerings`, { subscriptionId, resourceGroupName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as PeeringListResult;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async getPeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fill(PEERING, { subscriptionId, resourceGroupName, peeringName });
    const raw = await this.call("GET", path, { options });
    return (raw.body ?? {}) as Peering;
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async createOrUpdatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: Peering,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fill(PEERING, { subscriptionId, resourceGroupName, peeringName });
    const raw = await this.call("PUT", path, { body, options });
    return (raw.body ?? {}) as Peering;
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async updatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: ResourceTags,
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = fill(PEERING, { subscriptionId, resourceGroupName, peeringName });
    const raw = await this.call("PATCH", path, { body, options });
    return (raw.body ?? {}) as Peering;
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}` */
  async deletePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", fill(PEERING, { subscriptionId, resourceGroupName, peeringName }), {
      options,
    });
  }

  /** Strip the configured credential from any text that may reach a log or error. */
  private redact(text: string): string {
    return scrubSecrets(redactSecret(text, this.accessToken));
  }

  /**
   * Execute one request with retries.
   *
   * Retries cover 429/502/503/504 and network failures; a server supplied
   * `Retry-After` wins over the exponential backoff, and an abort requested by
   * the caller is never retried.
   */
  private async call(method: string, path: string, init: CallInit = {}): Promise<RawResponse> {
    const options = init.options ?? {};
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...init.query,
    });
    const payload = encodePayload(init.body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let timedOut = false;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          if (value !== undefined && value !== null && value !== "") {
            headers.set(assertHeaderName(key), headerValue(String(value)));
          }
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
        const retryAfter = retryAfterMs(response.headers.get("Retry-After"));
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(retryAfter, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
          throw error;
        }
        timedOut = controller.signal.aborted;
        if (attempt >= this.maxRetries) {
          if (timedOut && !(error instanceof Error && error.message.includes("timed out"))) {
            throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
          }
          throw error;
        }
        await sleep(this.delay(undefined, attempt));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Backoff for one attempt: server hint first, then capped exponential growth. */
  private delay(retryAfter: number | undefined, attempt: number): number {
    if (retryAfter !== undefined) {
      return Math.min(retryAfter, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
