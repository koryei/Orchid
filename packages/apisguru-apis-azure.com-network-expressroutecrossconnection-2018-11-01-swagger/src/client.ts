/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection REST API
 * (`apisguru-apis-azure.com-network-expressroutecrossconnection-2018-11-01-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API version of the ExpressRouteCrossConnection REST API. */
export const DEFAULT_API_VERSION = "2018-11-01";

/** Default API root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

const CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const RESOURCE_GROUP_CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTION = `${RESOURCE_GROUP_CROSS_CONNECTIONS}/{crossConnectionName}`;
const PEERINGS = `${CROSS_CONNECTION}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTE_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CROSS_CONNECTIONS, operationId: "ExpressRouteCrossConnections_List" },
  {
    method: "GET",
    path: RESOURCE_GROUP_CROSS_CONNECTIONS,
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  { method: "GET", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_Get" },
  { method: "PATCH", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_UpdateTags" },
  { method: "PUT", path: CROSS_CONNECTION, operationId: "ExpressRouteCrossConnections_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCrossConnectionPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate" },
  { method: "POST", path: ARP_TABLE, operationId: "ExpressRouteCrossConnections_ListArpTable" },
  { method: "POST", path: ROUTE_TABLE, operationId: "ExpressRouteCrossConnections_ListRoutesTable" },
  {
    method: "POST",
    path: ROUTE_TABLE_SUMMARY,
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path-template parameter value. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ExpressRouteCrossConnectionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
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

/** Metadata returned for an `202 Accepted` long-running operation response. */
export interface OperationAccepted {
  readonly accepted: true;
  readonly status: number;
  readonly location: string | undefined;
  readonly azureAsyncOperation: string | undefined;
  readonly retryAfterMs: number | undefined;
}

/** Narrow an unknown value to {@link OperationAccepted}. */
export function isOperationAccepted(value: unknown): value is OperationAccepted {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (value as { accepted?: unknown }).accepted === true;
}

/** Service provider provisioning states of a cross connection. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Peering types supported by ExpressRoute. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** Peering state values. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Reference to an ExpressRoute circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** Advertised public prefix state of a peering. */
export type AdvertisedPublicPrefixState =
  | "NotConfigured"
  | "Configuring"
  | "Configured"
  | "ValidationNeeded";

/** Microsoft peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: AdvertisedPublicPrefixState;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6PeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: ExpressRoutePeeringState;
}

/** Properties of an ExpressRouteCrossConnection peering. */
export interface ExpressRouteCrossConnectionPeeringProperties {
  readonly azureASN?: number;
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6PeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: ExpressRoutePeeringType;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: ExpressRoutePeeringState;
  readonly vlanId?: number;
}

/** Peering in an ExpressRoute Cross Connection resource. */
export interface ExpressRouteCrossConnectionPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Properties of an ExpressRouteCrossConnection resource. */
export interface ExpressRouteCrossConnectionProperties {
  readonly bandwidthInMbps?: number;
  readonly expressRouteCircuit?: ExpressRouteCircuitReference;
  readonly peeringLocation?: string;
  readonly peerings?: readonly ExpressRouteCrossConnectionPeering[];
  readonly primaryAzurePort?: string;
  readonly provisioningState?: string;
  readonly sTag?: number;
  readonly secondaryAzurePort?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProvisioningState?: ServiceProviderProvisioningState;
}

/** ExpressRouteCrossConnection resource. */
export interface ExpressRouteCrossConnection {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: ExpressRouteCrossConnectionProperties;
}

/** Response for the ListExpressRouteCrossConnection API service call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** Response listing the peerings of a cross connection. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly asn?: number;
  readonly neighbor?: string;
  readonly stateOrPrefixesReceived?: string;
  readonly upDown?: string;
}

/** Response for ListRoutesTableSummary of the Express Route Cross Connections. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** One ARP table entry of an ExpressRoute circuit. */
export interface ArpTableEntry {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable of the Express Route Circuits API. */
export interface ArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ArpTableEntry[];
}

/** One routes table entry of an ExpressRoute circuit. */
export interface RouteTableEntry {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for ListRoutesTable of the Express Route Circuits API. */
export interface RouteTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteTableEntry[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Parameters shared by every operation: the subscription id. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing one cross connection. */
export interface CrossConnectionParams extends ResourceGroupParams {
  crossConnectionName: string;
}

/** Parameters addressing one peering. */
export interface PeeringParams extends CrossConnectionParams {
  peeringName: string;
}

/** Parameters addressing a device path (primary/secondary) of a peering. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, PathValue | undefined>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const text = String(value);
    if (text === "." || text === ".." || text.includes("\\") || text.includes("\u0000")) {
      throw new Error(`Unsafe path parameter value for ${name}`);
    }
    return encodeURIComponent(text);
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

function acceptedFrom(response: Response): OperationAccepted {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  return {
    accepted: true,
    status: response.status,
    location: response.headers.get("Location") ?? undefined,
    azureAsyncOperation: response.headers.get("Azure-AsyncOperation") ?? undefined,
    retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined,
  };
}

/**
 * Typed client for the ExpressRouteCrossConnection REST API.
 *
 * @example
 * const client = new ExpressRouteCrossConnectionClient({ accessToken });
 * const connections = await client.listExpressRouteCrossConnections({ subscriptionId });
 */
export class ExpressRouteCrossConnectionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../expressRouteCrossConnections`. */
  async listExpressRouteCrossConnections(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.send<ExpressRouteCrossConnectionListResult>(
      "GET",
      CROSS_CONNECTIONS,
      { subscriptionId: params.subscriptionId },
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/...`. */
  async listExpressRouteCrossConnectionsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.send<ExpressRouteCrossConnectionListResult>(
      "GET",
      RESOURCE_GROUP_CROSS_CONNECTIONS,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}`. */
  async getExpressRouteCrossConnection(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.send<ExpressRouteCrossConnection>(
      "GET",
      CROSS_CONNECTION,
      this.crossConnectionPath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}` (long-running). */
  async updateExpressRouteCrossConnectionTags(
    params: CrossConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection | OperationAccepted> {
    return this.send<ExpressRouteCrossConnection | OperationAccepted>(
      "PATCH",
      CROSS_CONNECTION,
      this.crossConnectionPath(params),
      { "api-version": this.version(params.apiVersion) },
      body,
      options
    );
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}` (long-running). */
  async createOrUpdateExpressRouteCrossConnection(
    params: CrossConnectionParams,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection | OperationAccepted> {
    return this.send<ExpressRouteCrossConnection | OperationAccepted>(
      "PUT",
      CROSS_CONNECTION,
      this.crossConnectionPath(params),
      { "api-version": this.version(params.apiVersion) },
      body,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings`. */
  async listExpressRouteCrossConnectionPeerings(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.send<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      PEERINGS,
      this.crossConnectionPath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}` (long-running). */
  async deleteExpressRouteCrossConnectionPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<void | OperationAccepted> {
    return this.send<void | OperationAccepted>(
      "DELETE",
      PEERING,
      this.peeringPath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}`. */
  async getExpressRouteCrossConnectionPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.send<ExpressRouteCrossConnectionPeering>(
      "GET",
      PEERING,
      this.peeringPath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}` (long-running). */
  async createOrUpdateExpressRouteCrossConnectionPeering(
    params: PeeringParams,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering | OperationAccepted> {
    return this.send<ExpressRouteCrossConnectionPeering | OperationAccepted>(
      "PUT",
      PEERING,
      this.peeringPath(params),
      { "api-version": this.version(params.apiVersion) },
      body,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` (long-running). */
  async listExpressRouteCrossConnectionArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ArpTableListResult | OperationAccepted> {
    return this.send<ArpTableListResult | OperationAccepted>(
      "POST",
      ARP_TABLE,
      this.devicePath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` (long-running). */
  async listExpressRouteCrossConnectionRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult | OperationAccepted> {
    return this.send<RouteTableListResult | OperationAccepted>(
      "POST",
      ROUTE_TABLE,
      this.devicePath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` (long-running). */
  async listExpressRouteCrossConnectionRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult | OperationAccepted> {
    return this.send<ExpressRouteCrossConnectionsRoutesTableSummaryListResult | OperationAccepted>(
      "POST",
      ROUTE_TABLE_SUMMARY,
      this.devicePath(params),
      { "api-version": this.version(params.apiVersion) },
      undefined,
      options
    );
  }

  private version(apiVersion: string | undefined): string {
    return apiVersion ?? this.apiVersion;
  }

  private crossConnectionPath(params: CrossConnectionParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      crossConnectionName: params.crossConnectionName,
    };
  }

  private peeringPath(params: PeeringParams): Record<string, PathValue> {
    return { ...this.crossConnectionPath(params), peeringName: params.peeringName };
  }

  private devicePath(params: DevicePathParams): Record<string, PathValue> {
    return { ...this.peeringPath(params), devicePath: params.devicePath };
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, PathValue>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, pathParams), query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.status === 202) {
          return acceptedFrom(response) as T;
        }
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ExpressRouteCrossConnectionClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCrossConnectionClient {
  return new ExpressRouteCrossConnectionClient(options);
}
