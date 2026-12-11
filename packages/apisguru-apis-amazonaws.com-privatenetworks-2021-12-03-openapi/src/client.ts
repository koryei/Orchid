/**
 * Zero-dependency TypeScript SDK for AWS Private 5G (API version 2021-12-03).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a REST call against
 * `https://private-networks.<region>.amazonaws.com`.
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

export interface AcknowledgeOrderReceiptRequest extends JsonObject {
  orderArn: string;
}

export interface AcknowledgeOrderReceiptResponse extends JsonObject {
  order: Order;
}

export interface ActivateDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
  clientToken?: string;
}

export interface ActivateDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier: DeviceIdentifier;
  tags?: TagMap;
}

export interface ActivateNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  shippingAddress: Address;
  clientToken?: string;
  commitmentConfiguration?: CommitmentConfiguration;
}

export interface ActivateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
}

export interface ConfigureAccessPointRequest extends JsonObject {
  accessPointArn: string;
  cpiSecretKey?: string;
  cpiUserId?: string;
  cpiUserPassword?: string;
  cpiUsername?: string;
  position?: Position;
}

export interface ConfigureAccessPointResponse extends JsonObject {
  accessPoint: NetworkResource;
}

export interface CreateNetworkRequest extends JsonObject {
  networkName: string;
  clientToken?: string;
  description?: string;
  tags?: TagMap;
}

export interface CreateNetworkResponse extends JsonObject {
  network: Network;
  tags?: TagMap;
}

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

export interface CreateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}

export interface DeactivateDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
  clientToken?: string;
}

export interface DeactivateDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier: DeviceIdentifier;
}

export interface DeleteNetworkRequest extends JsonObject {
  networkArn: string;
  clientToken?: string;
}

export interface DeleteNetworkResponse extends JsonObject {
  network: Network;
}

export interface DeleteNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  clientToken?: string;
}

export interface DeleteNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
}

export interface GetNetworkRequest extends JsonObject {
  networkArn: string;
}

export interface GetNetworkResponse extends JsonObject {
  network: Network;
  tags?: TagMap;
}

export interface GetNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
}

export interface GetNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}

export interface GetDeviceIdentifierRequest extends JsonObject {
  deviceIdentifierArn: string;
}

export interface GetDeviceIdentifierResponse extends JsonObject {
  deviceIdentifier?: DeviceIdentifier;
  tags?: TagMap;
}

export interface GetNetworkResourceRequest extends JsonObject {
  networkResourceArn: string;
}

export interface GetNetworkResourceResponse extends JsonObject {
  networkResource: NetworkResource;
  tags?: TagMap;
}

export interface GetOrderRequest extends JsonObject {
  orderArn: string;
}

export interface GetOrderResponse extends JsonObject {
  order: Order;
  tags?: TagMap;
}

export interface ListDeviceIdentifiersRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}

export interface ListDeviceIdentifiersResponse extends JsonObject {
  deviceIdentifiers?: DeviceIdentifier[];
  nextToken?: string;
}

export interface ListNetworkResourcesRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}

export interface ListNetworkResourcesResponse extends JsonObject {
  networkResources?: NetworkResource[];
  nextToken?: string;
}

export interface ListNetworkSitesRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}

export interface ListNetworkSitesResponse extends JsonObject {
  networkSites?: NetworkSite[];
  nextToken?: string;
}

export interface ListNetworksRequest extends JsonObject {
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}

export interface ListNetworksResponse extends JsonObject {
  networks?: Network[];
  nextToken?: string;
}

export interface ListOrdersRequest extends JsonObject {
  networkArn: string;
  filters?: Record<string, string[]>;
  maxResults?: number;
  startToken?: string;
}

export interface ListOrdersResponse extends JsonObject {
  nextToken?: string;
  orders?: Order[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  tags: TagMap;
}

export interface TagResourceResponse extends JsonObject {
  [key: string]: unknown;
}

export interface PingRequest extends JsonObject {
  [key: string]: unknown;
}

export interface PingResponse extends JsonObject {
  status?: string;
}

export interface StartNetworkResourceUpdateRequest extends JsonObject {
  networkResourceArn: string;
  updateType: UpdateType;
  commitmentConfiguration?: CommitmentConfiguration;
  returnReason?: string;
  shippingAddress?: Address;
}

export interface StartNetworkResourceUpdateResponse extends JsonObject {
  networkResource?: NetworkResource;
}

export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {
  [key: string]: unknown;
}

export interface UpdateNetworkSiteRequest extends JsonObject {
  networkSiteArn: string;
  clientToken?: string;
  description?: string;
}

export interface UpdateNetworkSiteResponse extends JsonObject {
  networkSite?: NetworkSite;
  tags?: TagMap;
}

export interface UpdateNetworkSitePlanRequest extends JsonObject {
  networkSiteArn: string;
  pendingPlan: SitePlan;
  clientToken?: string;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATIONS = [
  { operationId: "AcknowledgeOrderReceipt", method: "POST", path: "/v1/orders/acknowledge" },
  { operationId: "ActivateDeviceIdentifier", method: "POST", path: "/v1/device-identifiers/activate" },
  { operationId: "ActivateNetworkSite", method: "POST", path: "/v1/network-sites/activate" },
  { operationId: "ConfigureAccessPoint", method: "POST", path: "/v1/network-resources/configure" },
  { operationId: "CreateNetwork", method: "POST", path: "/v1/networks" },
  { operationId: "CreateNetworkSite", method: "POST", path: "/v1/network-sites" },
  { operationId: "DeactivateDeviceIdentifier", method: "POST", path: "/v1/device-identifiers/deactivate" },
  { operationId: "DeleteNetwork", method: "DELETE", path: "/v1/networks/{networkArn}" },
  { operationId: "GetNetwork", method: "GET", path: "/v1/networks/{networkArn}" },
  { operationId: "DeleteNetworkSite", method: "DELETE", path: "/v1/network-sites/{networkSiteArn}" },
  { operationId: "GetNetworkSite", method: "GET", path: "/v1/network-sites/{networkSiteArn}" },
  { operationId: "GetDeviceIdentifier", method: "GET", path: "/v1/device-identifiers/{deviceIdentifierArn}" },
  { operationId: "GetNetworkResource", method: "GET", path: "/v1/network-resources/{networkResourceArn}" },
  { operationId: "GetOrder", method: "GET", path: "/v1/orders/{orderArn}" },
  { operationId: "ListDeviceIdentifiers", method: "POST", path: "/v1/device-identifiers/list" },
  { operationId: "ListNetworkResources", method: "POST", path: "/v1/network-resources" },
  { operationId: "ListNetworkSites", method: "POST", path: "/v1/network-sites/list" },
  { operationId: "ListNetworks", method: "POST", path: "/v1/networks/list" },
  { operationId: "ListOrders", method: "POST", path: "/v1/orders/list" },
  { operationId: "ListTagsForResource", method: "GET", path: "/tags/{resourceArn}" },
  { operationId: "TagResource", method: "POST", path: "/tags/{resourceArn}" },
  { operationId: "Ping", method: "GET", path: "/ping" },
  { operationId: "StartNetworkResourceUpdate", method: "POST", path: "/v1/network-resources/update" },
  { operationId: "UntagResource", method: "DELETE", path: "/tags/{resourceArn}#tagKeys" },
  { operationId: "UpdateNetworkSite", method: "PUT", path: "/v1/network-sites/site" },
  { operationId: "UpdateNetworkSitePlan", method: "PUT", path: "/v1/network-sites/plan" },
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATIONS)[number]["operationId"];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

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
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

interface SendParams {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Client for AWS Private 5G.
 *
 * Transport concerns (origin locking, header validation, payload limits,
 * timeouts, abort signals, retry with backoff) live in one place so each
 * endpoint method stays a thin wrapper.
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
    const custom = sanitizeHeaders(config.headers ?? {});
    this.defaultHeaders = { "Content-Type": "application/json", Accept: "application/json", ...custom };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    params: SendParams = {}
  ): Promise<T> {
    const filled = fillPath(pathTemplate, params.pathParams ?? {});
    const path = appendQuery(filled, params.query ?? {});
    const url = this.buildUrl(path);
    if (params.body !== undefined) {
      assertSafeJson(params.body);
    }
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    const extraHeaders = sanitizeHeaders(params.options?.headers ?? {});
    const external = params.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PrivateNetworksApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PrivateNetworksApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Acknowledges that the specified network order was received. */
  acknowledgeOrderReceipt(
    body: AcknowledgeOrderReceiptRequest,
    options?: RequestOptions
  ): Promise<AcknowledgeOrderReceiptResponse> {
    return this.send<AcknowledgeOrderReceiptResponse>("POST", "/v1/orders/acknowledge", {
      body,
      options,
    });
  }

  /** Activates the specified device identifier. */
  activateDeviceIdentifier(
    body: ActivateDeviceIdentifierRequest,
    options?: RequestOptions
  ): Promise<ActivateDeviceIdentifierResponse> {
    return this.send<ActivateDeviceIdentifierResponse>(
      "POST",
      "/v1/device-identifiers/activate",
      { body, options }
    );
  }

  /** Activates the specified network site. */
  activateNetworkSite(
    body: ActivateNetworkSiteRequest,
    options?: RequestOptions
  ): Promise<ActivateNetworkSiteResponse> {
    return this.send<ActivateNetworkSiteResponse>("POST", "/v1/network-sites/activate", {
      body,
      options,
    });
  }

  /** Configures the specified network resource. */
  configureAccessPoint(
    body: ConfigureAccessPointRequest,
    options?: RequestOptions
  ): Promise<ConfigureAccessPointResponse> {
    return this.send<ConfigureAccessPointResponse>(
      "POST",
      "/v1/network-resources/configure",
      { body, options }
    );
  }

  /** Creates a network. */
  createNetwork(
    body: CreateNetworkRequest,
    options?: RequestOptions
  ): Promise<CreateNetworkResponse> {
    return this.send<CreateNetworkResponse>("POST", "/v1/networks", { body, options });
  }

  /** Creates a network site. */
  createNetworkSite(
    body: CreateNetworkSiteRequest,
    options?: RequestOptions
  ): Promise<CreateNetworkSiteResponse> {
    return this.send<CreateNetworkSiteResponse>("POST", "/v1/network-sites", { body, options });
  }

  /** Deactivates the specified device identifier. */
  deactivateDeviceIdentifier(
    body: DeactivateDeviceIdentifierRequest,
    options?: RequestOptions
  ): Promise<DeactivateDeviceIdentifierResponse> {
    return this.send<DeactivateDeviceIdentifierResponse>(
      "POST",
      "/v1/device-identifiers/deactivate",
      { body, options }
    );
  }

  /** Deletes the specified network. */
  deleteNetwork(
    params: DeleteNetworkRequest,
    options?: RequestOptions
  ): Promise<DeleteNetworkResponse> {
    const { networkArn, clientToken } = params;
    return this.send<DeleteNetworkResponse>("DELETE", "/v1/networks/{networkArn}", {
      pathParams: { networkArn },
      query: { clientToken },
      options,
    });
  }

  /** Gets the specified network. */
  getNetwork(params: GetNetworkRequest, options?: RequestOptions): Promise<GetNetworkResponse> {
    return this.send<GetNetworkResponse>("GET", "/v1/networks/{networkArn}", {
      pathParams: { networkArn: params.networkArn },
      options,
    });
  }

  /** Deletes the specified network site. */
  deleteNetworkSite(
    params: DeleteNetworkSiteRequest,
    options?: RequestOptions
  ): Promise<DeleteNetworkSiteResponse> {
    const { networkSiteArn, clientToken } = params;
    return this.send<DeleteNetworkSiteResponse>("DELETE", "/v1/network-sites/{networkSiteArn}", {
      pathParams: { networkSiteArn },
      query: { clientToken },
      options,
    });
  }

  /** Gets the specified network site. */
  getNetworkSite(
    params: GetNetworkSiteRequest,
    options?: RequestOptions
  ): Promise<GetNetworkSiteResponse> {
    return this.send<GetNetworkSiteResponse>("GET", "/v1/network-sites/{networkSiteArn}", {
      pathParams: { networkSiteArn: params.networkSiteArn },
      options,
    });
  }

  /** Gets the specified device identifier. */
  getDeviceIdentifier(
    params: GetDeviceIdentifierRequest,
    options?: RequestOptions
  ): Promise<GetDeviceIdentifierResponse> {
    return this.send<GetDeviceIdentifierResponse>(
      "GET",
      "/v1/device-identifiers/{deviceIdentifierArn}",
      { pathParams: { deviceIdentifierArn: params.deviceIdentifierArn }, options }
    );
  }

  /** Gets the specified network resource. */
  getNetworkResource(
    params: GetNetworkResourceRequest,
    options?: RequestOptions
  ): Promise<GetNetworkResourceResponse> {
    return this.send<GetNetworkResourceResponse>(
      "GET",
      "/v1/network-resources/{networkResourceArn}",
      { pathParams: { networkResourceArn: params.networkResourceArn }, options }
    );
  }

  /** Gets the specified order. */
  getOrder(params: GetOrderRequest, options?: RequestOptions): Promise<GetOrderResponse> {
    return this.send<GetOrderResponse>("GET", "/v1/orders/{orderArn}", {
      pathParams: { orderArn: params.orderArn },
      options,
    });
  }

  /** Lists device identifiers matching the given filters. */
  listDeviceIdentifiers(
    body: ListDeviceIdentifiersRequest,
    options?: RequestOptions
  ): Promise<ListDeviceIdentifiersResponse> {
    const { maxResults, startToken } = body;
    return this.send<ListDeviceIdentifiersResponse>("POST", "/v1/device-identifiers/list", {
      query: { maxResults, startToken },
      body,
      options,
    });
  }

  /** Lists network resources matching the given filters. */
  listNetworkResources(
    body: ListNetworkResourcesRequest,
    options?: RequestOptions
  ): Promise<ListNetworkResourcesResponse> {
    const { maxResults, startToken } = body;
    return this.send<ListNetworkResourcesResponse>("POST", "/v1/network-resources", {
      query: { maxResults, startToken },
      body,
      options,
    });
  }

  /** Lists network sites matching the given filters. */
  listNetworkSites(
    body: ListNetworkSitesRequest,
    options?: RequestOptions
  ): Promise<ListNetworkSitesResponse> {
    const { maxResults, startToken } = body;
    return this.send<ListNetworkSitesResponse>("POST", "/v1/network-sites/list", {
      query: { maxResults, startToken },
      body,
      options,
    });
  }

  /** Lists networks matching the given filters. */
  listNetworks(
    body: ListNetworksRequest = {},
    options?: RequestOptions
  ): Promise<ListNetworksResponse> {
    const { maxResults, startToken } = body;
    return this.send<ListNetworksResponse>("POST", "/v1/networks/list", {
      query: { maxResults, startToken },
      body,
      options,
    });
  }

  /** Lists orders matching the given filters. */
  listOrders(body: ListOrdersRequest, options?: RequestOptions): Promise<ListOrdersResponse> {
    const { maxResults, startToken } = body;
    return this.send<ListOrdersResponse>("POST", "/v1/orders/list", {
      query: { maxResults, startToken },
      body,
      options,
    });
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    params: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.send<ListTagsForResourceResponse>("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: params.resourceArn },
      options,
    });
  }

  /** Adds tags to the specified resource. */
  tagResource(
    params: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.send<TagResourceResponse>("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: params.resourceArn },
      body: { tags: params.tags },
      options,
    });
  }

  /** Checks the health of the service. */
  ping(params: PingRequest = {}, options?: RequestOptions): Promise<PingResponse> {
    const body = Object.keys(params).length > 0 ? params : undefined;
    return this.send<PingResponse>("GET", "/ping", { body, options });
  }

  /** Updates or returns a network resource, or changes its commitment. */
  startNetworkResourceUpdate(
    body: StartNetworkResourceUpdateRequest,
    options?: RequestOptions
  ): Promise<StartNetworkResourceUpdateResponse> {
    return this.send<StartNetworkResourceUpdateResponse>(
      "POST",
      "/v1/network-resources/update",
      { body, options }
    );
  }

  /** Removes tags from the specified resource. */
  untagResource(
    params: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.send<UntagResourceResponse>("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: params.resourceArn },
      query: { tagKeys: params.tagKeys },
      options,
    });
  }

  /** Updates the specified network site. */
  updateNetworkSite(
    body: UpdateNetworkSiteRequest,
    options?: RequestOptions
  ): Promise<UpdateNetworkSiteResponse> {
    return this.send<UpdateNetworkSiteResponse>("PUT", "/v1/network-sites/site", {
      body,
      options,
    });
  }

  /** Updates the specified network site plan. */
  updateNetworkSitePlan(
    body: UpdateNetworkSitePlanRequest,
    options?: RequestOptions
  ): Promise<UpdateNetworkSiteResponse> {
    return this.send<UpdateNetworkSiteResponse>("PUT", "/v1/network-sites/plan", {
      body,
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PrivateNetworksClientConfig = {}
): PrivateNetworksClient {
  return new PrivateNetworksClient(config);
}
export type { TokenRefresher } from "./security";

