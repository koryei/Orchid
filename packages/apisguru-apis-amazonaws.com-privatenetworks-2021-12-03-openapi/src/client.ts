/**
 * Zero-dependency TypeScript SDK for AWS Private 5G (API version 2021-12-03).
 *
 * Every operation is one row of a compact route table. The typed methods, the
 * `SDK_ENDPOINTS` manifest and the MCP tools are all derived from that table,
 * so adding an endpoint costs one short string and the minified bundle stays
 * small. Requests use only Web Standards: fetch, URL, URLSearchParams, Headers
 * and AbortController.
 *
 * Hostile input (origin overrides, path traversal, prototype pollution, CRLF
 * header injection, oversized payloads, credential leakage) is refused by the
 * helpers in `./security` before a request leaves the process.
 */
import {
  SecurityError,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  originOverrideReason,
  redactSecrets,
  sanitizeHeaders,
} from "./security";

export {
  SecurityError,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  createTokenRefresher,
  originOverrideReason,
  redactSecrets,
  sanitizeHeaders,
} from "./security";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** HTTP verbs used by this API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link PrivateNetworksClient}. */
export interface PrivateNetworksClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PrivateNetworksApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactSecrets(message));
    this.name = "PrivateNetworksApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://private-networks.${DEFAULT_REGION}.amazonaws.com`;
export const SIGNING_NAME = "private-networks";

/** Map of tag key to tag value. */
export interface TagMap {
  [key: string]: string;
}

/** Duration of a radio unit commitment period. */
export type CommitmentLength = "SIXTY_DAYS" | "ONE_YEAR" | "THREE_YEARS";

/** Kind of update requested for a network resource. */
export type UpdateType = "REPLACE" | "RETURN" | "COMMITMENT";

/** Reference point for an elevation measurement. */
export type ElevationReference = "AGL" | "AMSL";

/** Unit of an elevation measurement. */
export type ElevationUnit = "FEET";

/** Type of a network resource. */
export type NetworkResourceDefinitionType = "RADIO_UNIT" | "DEVICE_IDENTIFIER";

/** One option of a site plan. */
export interface NameValuePair {
  name: string;
  value?: string;
}

/** One resource definition of a site plan. */
export interface NetworkResourceDefinition {
  count: number;
  type: NetworkResourceDefinitionType;
  options?: NameValuePair[];
}

/** Plan of a network site. */
export interface SitePlan {
  options?: NameValuePair[];
  resourceDefinitions?: NetworkResourceDefinition[];
}

/** Duration and renewal status of a commitment period. */
export interface CommitmentConfiguration {
  automaticRenewal: boolean;
  commitmentLength: CommitmentLength;
}

/** Geographic position of a network resource. */
export interface Position {
  elevation?: number;
  elevationReference?: ElevationReference;
  elevationUnit?: ElevationUnit;
  latitude?: number;
  longitude?: number;
}

/** Postal address. */
export interface Address {
  city: string;
  country: string;
  name: string;
  postalCode: string;
  stateOrProvince: string;
  street1: string;
  company?: string;
  emailAddress?: string;
  phoneNumber?: string;
  street2?: string;
  street3?: string;
}

/** Shipment tracking information. */
export interface TrackingInformation {
  trackingNumber?: string;
}

/** Details of one network resource in an order. */
export interface OrderedResourceDefinition {
  count: number;
  type: NetworkResourceDefinitionType;
  commitmentConfiguration?: CommitmentConfiguration;
}

/** An order placed for network resources. */
export interface Order {
  acknowledgmentStatus?: "ACKNOWLEDGING" | "ACKNOWLEDGED" | "UNACKNOWLEDGED";
  createdAt?: string;
  networkArn?: string;
  networkSiteArn?: string;
  orderArn?: string;
  orderedResources?: OrderedResourceDefinition[];
  shippingAddress?: Address;
  trackingInformation?: TrackingInformation[];
}

/** Information about the commitment period of a radio unit. */
export interface CommitmentInformation {
  commitmentConfiguration: CommitmentConfiguration;
  expiresOn?: string;
  startAt?: string;
}

/** Information about a request to return a network resource. */
export interface ReturnInformation {
  replacementOrderArn?: string;
  returnReason?: string;
  shippingAddress?: Address;
  shippingLabel?: string;
}

/** A physical or logical resource in a network. */
export interface NetworkResource {
  attributes?: NameValuePair[];
  commitmentInformation?: CommitmentInformation;
  createdAt?: string;
  description?: string;
  health?: "INITIAL" | "HEALTHY" | "UNHEALTHY";
  model?: string;
  networkArn?: string;
  networkResourceArn?: string;
  networkSiteArn?: string;
  orderArn?: string;
  position?: Position;
  returnInformation?: ReturnInformation;
  serialNumber?: string;
  status?: string;
  statusReason?: string;
  type?: NetworkResourceDefinitionType;
  vendor?: string;
}

/** A subscriber device that can use a network. */
export interface DeviceIdentifier {
  createdAt?: string;
  deviceIdentifierArn?: string;
  iccid?: string;
  imsi?: string;
  networkArn?: string;
  orderArn?: string;
  status?: "ACTIVE" | "INACTIVE";
  trafficGroupArn?: string;
  vendor?: string;
}

/** A network. */
export interface Network {
  createdAt?: string;
  description?: string;
  networkArn?: string;
  networkName?: string;
  status?: string;
  statusReason?: string;
}

/** A network site. */
export interface NetworkSite {
  availabilityZone?: string;
  availabilityZoneId?: string;
  createdAt?: string;
  currentPlan?: SitePlan;
  description?: string;
  networkArn?: string;
  networkSiteArn?: string;
  networkSiteName?: string;
  pendingPlan?: SitePlan;
  status?: string;
  statusReason?: string;
}

/** Request of {@link PrivateNetworksClient.acknowledgeOrderReceipt}. */
export interface AcknowledgeOrderReceiptRequest extends JsonObject {
  orderArn: string;
}
/** Response of {@link PrivateNetworksClient.acknowledgeOrderReceipt}. */
export interface AcknowledgeOrderReceiptResponse extends JsonObject {
  order: Order;
}
/** Request of {@link PrivateNetworksClient.activateDeviceIdentifier}. */
export interface ActivateDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
  clientToken?: string;
}
/** Response of {@link PrivateNetworksClient.activateDeviceIdentifier}. */
export interface ActivateDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier: DeviceIdentifier;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.activateNetworkSite}. */
export interface ActivateNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  shippingAddress: Address;
  clientToken?: string;
  commitmentConfiguration?: CommitmentConfiguration;
}
/** Response of {@link PrivateNetworksClient.activateNetworkSite}. */
export interface ActivateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
}
/** Request of {@link PrivateNetworksClient.configureAccessPoint}. */
export interface ConfigureAccessPointRequest extends JsonObject {
  accessPointArn: string;
  cpiSecretKey?: string;
  cpiUserId?: string;
  cpiUserPassword?: string;
  cpiUsername?: string;
  position?: Position;
}
/** Response of {@link PrivateNetworksClient.configureAccessPoint}. */
export interface ConfigureAccessPointResponse extends JsonObject {
  accessPoint: NetworkResource;
}
/** Request of {@link PrivateNetworksClient.createNetwork}. */
export interface CreateNetworkRequest extends JsonObject {
  networkName: string;
  clientToken?: string;
  description?: string;
  tags?: TagMap;
}
/** Response of {@link PrivateNetworksClient.createNetwork}. */
export interface CreateNetworkResponse extends JsonObject {
  network: Network;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.createNetworkSite}. */
export interface CreateNetworkSiteRequest extends JsonObject {
  networkArn: string;
  networkSiteName: string;
  availabilityZone?: string;
  availabilityZoneId?: string;
  clientToken?: string;
  description?: string;
  pendingPlan?: SitePlan;
  tags?: TagMap;
}
/** Response of {@link PrivateNetworksClient.createNetworkSite}. */
export interface CreateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.deactivateDeviceIdentifier}. */
export interface DeactivateDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
  clientToken?: string;
}
/** Response of {@link PrivateNetworksClient.deactivateDeviceIdentifier}. */
export interface DeactivateDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier: DeviceIdentifier;
}
/** Request of {@link PrivateNetworksClient.deleteNetwork}. */
export interface DeleteNetworkRequest extends JsonObject {
  networkArn: string;
  clientToken?: string;
}
/** Response of {@link PrivateNetworksClient.deleteNetwork}. */
export interface DeleteNetworkResponse extends JsonObject {
  network: Network;
}
/** Request of {@link PrivateNetworksClient.deleteNetworkSite}. */
export interface DeleteNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  clientToken?: string;
}
/** Response of {@link PrivateNetworksClient.deleteNetworkSite}. */
export interface DeleteNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
}
/** Request of {@link PrivateNetworksClient.getNetwork}. */
export interface GetNetworkRequest extends JsonObject {
  networkArn: string;
}
/** Response of {@link PrivateNetworksClient.getNetwork}. */
export interface GetNetworkResponse extends JsonObject {
  network: Network;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.getNetworkSite}. */
export interface GetNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
}
/** Response of {@link PrivateNetworksClient.getNetworkSite}. */
export interface GetNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.getDeviceIdentifier}. */
export interface GetDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
}
/** Response of {@link PrivateNetworksClient.getDeviceIdentifier}. */
export interface GetDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier?: DeviceIdentifier;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.getNetworkResource}. */
export interface GetNetworkResourceRequest extends JsonObject {
  networkResourceArn: string;
}
/** Response of {@link PrivateNetworksClient.getNetworkResource}. */
export interface GetNetworkResourceResponse extends JsonObject {
  networkResource: NetworkResource;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.getOrder}. */
export interface GetOrderRequest extends JsonObject {
  orderArn: string;
}
/** Response of {@link PrivateNetworksClient.getOrder}. */
export interface GetOrderResponse extends JsonObject {
  order: Order;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.listDeviceIdentifiers}. */
export interface ListDeviceIdentifiersRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}
/** Response of {@link PrivateNetworksClient.listDeviceIdentifiers}. */
export interface ListDeviceIdentifiersResponse extends JsonObject {
  deviceIdentifiers?: DeviceIdentifier[];
  nextToken?: string;
}
/** Request of {@link PrivateNetworksClient.listNetworkResources}. */
export interface ListNetworkResourcesRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}
/** Response of {@link PrivateNetworksClient.listNetworkResources}. */
export interface ListNetworkResourcesResponse extends JsonObject {
  networkResources?: NetworkResource[];
  nextToken?: string;
}
/** Request of {@link PrivateNetworksClient.listNetworkSites}. */
export interface ListNetworkSitesRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}
/** Response of {@link PrivateNetworksClient.listNetworkSites}. */
export interface ListNetworkSitesResponse extends JsonObject {
  networkSites?: NetworkSite[];
  nextToken?: string;
}
/** Request of {@link PrivateNetworksClient.listNetworks}. */
export interface ListNetworksRequest extends JsonObject {
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}
/** Response of {@link PrivateNetworksClient.listNetworks}. */
export interface ListNetworksResponse extends JsonObject {
  networks?: Network[];
  nextToken?: string;
}
/** Request of {@link PrivateNetworksClient.listOrders}. */
export interface ListOrdersRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}
/** Response of {@link PrivateNetworksClient.listOrders}. */
export interface ListOrdersResponse extends JsonObject {
  nextToken?: string;
  orders?: Order[];
}
/** Request of {@link PrivateNetworksClient.listTagsForResource}. */
export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: string;
}
/** Response of {@link PrivateNetworksClient.listTagsForResource}. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.tagResource}. */
export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  tags: TagMap;
}
/** Response of {@link PrivateNetworksClient.tagResource}. */
export interface TagResourceResponse extends JsonObject {
  [key: string]: unknown;
}
/** Request of {@link PrivateNetworksClient.ping}. */
export interface PingRequest extends JsonObject {
  [key: string]: unknown;
}
/** Response of {@link PrivateNetworksClient.ping}. */
export interface PingResponse extends JsonObject {
  status?: string;
}
/** Request of {@link PrivateNetworksClient.startNetworkResourceUpdate}. */
export interface StartNetworkResourceUpdateRequest extends JsonObject {
  networkResourceArn: string;
  updateType: UpdateType;
  commitmentConfiguration?: CommitmentConfiguration;
  returnReason?: string;
  shippingAddress?: Address;
}
/** Response of {@link PrivateNetworksClient.startNetworkResourceUpdate}. */
export interface StartNetworkResourceUpdateResponse extends JsonObject {
  networkResource?: NetworkResource;
}
/** Request of {@link PrivateNetworksClient.untagResource}. */
export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}
/** Response of {@link PrivateNetworksClient.untagResource}. */
export interface UntagResourceResponse extends JsonObject {
  [key: string]: unknown;
}
/** Request of {@link PrivateNetworksClient.updateNetworkSite}. */
export interface UpdateNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  clientToken?: string;
  description?: string;
}
/** Response of {@link PrivateNetworksClient.updateNetworkSite}. */
export interface UpdateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}
/** Request of {@link PrivateNetworksClient.updateNetworkSitePlan}. */
export interface UpdateNetworkSitePlanRequest extends JsonObject {
  networkSiteArn: string;
  pendingPlan: SitePlan;
  clientToken?: string;
}

/**
 * Every operation of the OpenAPI document, in specification order.
 *
 * One row per operation: `METHOD path[?queryKey,queryKey] OperationId`.
 * Path parameters are the `{name}` segments of the path; a query key is sent
 * from the same input field when it is present. This table is the single
 * source of truth for the typed methods, {@link SDK_ENDPOINTS} and the tools
 * of the MCP server in `./mcp`.
 */
export const ROUTES: readonly string[] = [
  "POST /v1/orders/acknowledge AcknowledgeOrderReceipt",
  "POST /v1/device-identifiers/activate ActivateDeviceIdentifier",
  "POST /v1/network-sites/activate ActivateNetworkSite",
  "POST /v1/network-resources/configure ConfigureAccessPoint",
  "POST /v1/networks CreateNetwork",
  "POST /v1/network-sites CreateNetworkSite",
  "POST /v1/device-identifiers/deactivate DeactivateDeviceIdentifier",
  "DELETE /v1/networks/{networkArn}?clientToken DeleteNetwork",
  "GET /v1/networks/{networkArn} GetNetwork",
  "DELETE /v1/network-sites/{networkSiteArn}?clientToken DeleteNetworkSite",
  "GET /v1/network-sites/{networkSiteArn} GetNetworkSite",
  "GET /v1/device-identifiers/{deviceIdentifierArn} GetDeviceIdentifier",
  "GET /v1/network-resources/{networkResourceArn} GetNetworkResource",
  "GET /v1/orders/{orderArn} GetOrder",
  "POST /v1/device-identifiers/list?maxResults,startToken ListDeviceIdentifiers",
  "POST /v1/network-resources?maxResults,startToken ListNetworkResources",
  "POST /v1/network-sites/list?maxResults,startToken ListNetworkSites",
  "POST /v1/networks/list?maxResults,startToken ListNetworks",
  "POST /v1/orders/list?maxResults,startToken ListOrders",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "GET /ping Ping",
  "POST /v1/network-resources/update StartNetworkResourceUpdate",
  "DELETE /tags/{resourceArn}#tagKeys?tagKeys UntagResource",
  "PUT /v1/network-sites/site UpdateNetworkSite",
  "PUT /v1/network-sites/plan UpdateNetworkSitePlan",
];

/** One parsed row of {@link ROUTES}: verb, path, id, query keys, path params. */
export interface Route {
  readonly m: HttpMethod;
  readonly p: string;
  readonly id: string;
  readonly q: readonly string[];
  readonly ps: readonly string[];
}

/** Splits a compact route row into its executable descriptor. */
export function parseRoute(row: string): Route {
  const [m, target = "", id = ""] = row.split(" ") as [HttpMethod, string, string];
  const [p = "", query = ""] = target.split("?");
  return {
    m,
    p,
    id,
    q: query === "" ? [] : query.split(","),
    ps: (p.match(/\{[^}]+\}/g) ?? []).map((param) => param.slice(1, -1)),
  };
}

const routes: Route[] = ROUTES.map(parseRoute);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = routes.map((r) => ({
  method: r.m,
  path: r.p,
  operationId: r.id,
}));

/** Manifest of every operation, in specification order. */
export const OPERATIONS: EndpointSpec[] = SDK_ENDPOINTS;

/** Identifier of one operation. */
export type OperationId = EndpointSpec["operationId"];

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * traversal or backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const reason = originOverrideReason(relative);
  if (reason !== null) {
    throw new SecurityError(`Refusing to send a request to a foreign origin (${reason})`);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new SecurityError("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query value accepted by {@link appendQuery}. */
export type QueryValue = string | number | string[] | undefined;

/**
 * Appends query parameters to `path`, keeping any `#fragment` (used by the
 * `#tagKeys` operation selector) at the end of the URL.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    assertSafeQueryKey(key);
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, assertSafeQueryValue(key, item));
      }
    } else {
      search.append(key, assertSafeQueryValue(key, String(value)));
    }
  }
  const query = search.toString();
  if (query.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${query}${tail}`;
}

/** Substitutes `{name}` placeholders with percent-encoded path parameters. */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, String(value)));
  });
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record["code"] ?? record["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return redactSecrets(at < 0 ? raw : raw.slice(at + 1));
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Typed method surface derived from the route table. */
export interface PrivateNetworksClient {
  acknowledgeOrderReceipt(input: AcknowledgeOrderReceiptRequest, options?: RequestOptions): Promise<AcknowledgeOrderReceiptResponse>;
  activateDeviceIdentifier(input: ActivateDeviceIdentifierRequest, options?: RequestOptions): Promise<ActivateDeviceIdentifierResponse>;
  activateNetworkSite(input: ActivateNetworkSiteRequest, options?: RequestOptions): Promise<ActivateNetworkSiteResponse>;
  configureAccessPoint(input: ConfigureAccessPointRequest, options?: RequestOptions): Promise<ConfigureAccessPointResponse>;
  createNetwork(input: CreateNetworkRequest, options?: RequestOptions): Promise<CreateNetworkResponse>;
  createNetworkSite(input: CreateNetworkSiteRequest, options?: RequestOptions): Promise<CreateNetworkSiteResponse>;
  deactivateDeviceIdentifier(input: DeactivateDeviceIdentifierRequest, options?: RequestOptions): Promise<DeactivateDeviceIdentifierResponse>;
  deleteNetwork(input: DeleteNetworkRequest, options?: RequestOptions): Promise<DeleteNetworkResponse>;
  getNetwork(input: GetNetworkRequest, options?: RequestOptions): Promise<GetNetworkResponse>;
  deleteNetworkSite(input: DeleteNetworkSiteRequest, options?: RequestOptions): Promise<DeleteNetworkSiteResponse>;
  getNetworkSite(input: GetNetworkSiteRequest, options?: RequestOptions): Promise<GetNetworkSiteResponse>;
  getDeviceIdentifier(input: GetDeviceIdentifierRequest, options?: RequestOptions): Promise<GetDeviceIdentifierResponse>;
  getNetworkResource(input: GetNetworkResourceRequest, options?: RequestOptions): Promise<GetNetworkResourceResponse>;
  getOrder(input: GetOrderRequest, options?: RequestOptions): Promise<GetOrderResponse>;
  listDeviceIdentifiers(input: ListDeviceIdentifiersRequest, options?: RequestOptions): Promise<ListDeviceIdentifiersResponse>;
  listNetworkResources(input: ListNetworkResourcesRequest, options?: RequestOptions): Promise<ListNetworkResourcesResponse>;
  listNetworkSites(input: ListNetworkSitesRequest, options?: RequestOptions): Promise<ListNetworkSitesResponse>;
  listNetworks(input?: ListNetworksRequest, options?: RequestOptions): Promise<ListNetworksResponse>;
  listOrders(input: ListOrdersRequest, options?: RequestOptions): Promise<ListOrdersResponse>;
  listTagsForResource(input: ListTagsForResourceRequest, options?: RequestOptions): Promise<ListTagsForResourceResponse>;
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse>;
  ping(input?: PingRequest, options?: RequestOptions): Promise<PingResponse>;
  startNetworkResourceUpdate(input: StartNetworkResourceUpdateRequest, options?: RequestOptions): Promise<StartNetworkResourceUpdateResponse>;
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<UntagResourceResponse>;
  updateNetworkSite(input: UpdateNetworkSiteRequest, options?: RequestOptions): Promise<UpdateNetworkSiteResponse>;
  updateNetworkSitePlan(input: UpdateNetworkSitePlanRequest, options?: RequestOptions): Promise<UpdateNetworkSiteResponse>;
}

/**
 * Client for AWS Private 5G.
 *
 * Transport concerns (origin locking, header validation, payload limits,
 * timeouts, abort signals, retry with backoff) live in one place, and every
 * endpoint method is a thin wrapper around {@link request}.
 */
export class PrivateNetworksClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PrivateNetworksClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://private-networks.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Executes one route: path parameters, query keys, body, headers, timeout,
   * abort signal and retry. Validation failures reject the returned promise.
   */
  async request<T>(route: Route, input: JsonObject, options?: RequestOptions): Promise<T> {
    const query: Record<string, QueryValue> = {};
    for (const key of route.q) {
      const value = input[key];
      if (value !== undefined) {
        query[key] = Array.isArray(value) ? value.map(String) : String(value);
      }
    }
    const url = this.buildUrl(appendQuery(fillPath(route.p, input), query));
    const body =
      route.m === "POST" || route.m === "PUT"
        ? Object.fromEntries(
            Object.entries(input).filter(([key]) => !route.ps.includes(key) && !route.q.includes(key))
          )
        : undefined;
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const text = body === undefined ? undefined : JSON.stringify(body);
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const response = await this.fetchImpl(url, {
          method: route.m,
          headers: new Headers({ ...this.defaultHeaders, ...extraHeaders }),
          body: text,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new PrivateNetworksApiError(
          `HTTP ${response.status} for ${route.m} ${route.p}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof PrivateNetworksApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/**
 * Binds one method per route on the prototype, named after the operation id,
 * so the class body stays small and the route table stays the single source
 * of truth for the SDK surface.
 */
for (const route of routes) {
  Object.defineProperty(
    PrivateNetworksClient.prototype,
    route.id.charAt(0).toLowerCase() + route.id.slice(1),
    {
      value(this: PrivateNetworksClient, input: JsonObject = {}, options?: RequestOptions) {
        return this.request(route, input, options);
      },
      configurable: true,
      writable: true,
    }
  );
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PrivateNetworksClientConfig = {}
): PrivateNetworksClient {
  return new PrivateNetworksClient(config);
}
export type { TokenRefresher } from "./security";
