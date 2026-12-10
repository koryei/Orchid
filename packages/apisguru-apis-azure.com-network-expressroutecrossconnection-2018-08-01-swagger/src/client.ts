/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection
 * REST APIs (`2018-08-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const RESOURCE_GROUP_CROSS_CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTION = `${RESOURCE_GROUP_CROSS_CONNECTIONS}/{crossConnectionName}`;
const PEERINGS = `${CROSS_CONNECTION}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SUBSCRIPTION_CROSS_CONNECTIONS,
    operationId: "ExpressRouteCrossConnections_List",
  },
  {
    method: "GET",
    path: RESOURCE_GROUP_CROSS_CONNECTIONS,
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  {
    method: "GET",
    path: CROSS_CONNECTION,
    operationId: "ExpressRouteCrossConnections_Get",
  },
  {
    method: "PATCH",
    path: CROSS_CONNECTION,
    operationId: "ExpressRouteCrossConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: CROSS_CONNECTION,
    operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: PEERINGS,
    operationId: "ExpressRouteCrossConnectionPeerings_List",
  },
  {
    method: "DELETE",
    path: PEERING,
    operationId: "ExpressRouteCrossConnectionPeerings_Delete",
  },
  {
    method: "GET",
    path: PEERING,
    operationId: "ExpressRouteCrossConnectionPeerings_Get",
  },
  {
    method: "PUT",
    path: PEERING,
    operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Key/value tags attached to an Azure resource. */
export type ResourceTags = Record<string, string>;

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Reference to an ExpressRoute circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** Peering state values accepted by the service. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Peering type values accepted by the service. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** Connectivity provider provisioning states. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Microsoft peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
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
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Response for the ListPeering API service call. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** Properties of ExpressRouteCrossConnection. */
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
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Response for the ListExpressRouteCrossConnection API service call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** The routes table summary associated with an ExpressRouteCrossConnection. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly asn?: number;
  readonly neighbor?: string;
  readonly stateOrPrefixesReceived?: string;
  readonly upDown?: string;
}

/** Response for the ListRoutesTableSummary call. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** One ARP table entry advertised on the circuit. */
export interface ExpressRouteCrossConnectionArpEntry {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ListArpTable call. */
export interface ExpressRouteCrossConnectionArpTable {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionArpEntry[];
}

/** One route table entry advertised on the circuit. */
export interface ExpressRouteCrossConnectionRouteTableEntry {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for the ListRoutesTable call. */
export interface ExpressRouteCrossConnectionRouteTable {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRouteTableEntry[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Status document returned while polling an Azure asynchronous operation. */
export interface AzureAsyncOperationStatus {
  readonly status?: "Accepted" | "Canceled" | "Failed" | "InProgress" | "Running" | "Succeeded";
  readonly error?: ErrorResponse;
  readonly id?: string;
  readonly name?: string;
  readonly startTime?: string;
  readonly endTime?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Options for polling an Azure long-running operation. */
export interface OperationWaitOptions extends RequestOptions {
  /** Maximum number of polls before giving up (default 20). */
  readonly maxPolls?: number;
  /** Delay between polls in milliseconds (default 0). */
  readonly pollIntervalMs?: number;
}

/** Parameters identifying one ExpressRouteCrossConnection. */
export interface CrossConnectionParams {
  readonly resourceGroupName: string;
  readonly crossConnectionName: string;
}

/** Parameters identifying one peering of an ExpressRouteCrossConnection. */
export interface PeeringParams extends CrossConnectionParams {
  readonly peeringName: string;
}

/** Parameters identifying one device-scoped peering operation. */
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

const DEFAULT_BASE_URL: string = "https://management.azure.com";
const DEFAULT_API_VERSION: string = "2018-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PENDING_OPERATION_STATES: ReadonlySet<string> = new Set(["Accepted", "InProgress", "Running"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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
 * Typed client for the Azure ExpressRouteCrossConnection REST APIs.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const crossConnections = await client.listCrossConnections();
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

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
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

  /** Resolve an absolute or root-relative link against the configured origin. */
  resolveUrl(link: string): URL {
    const base = new URL(this.baseUrl);
    const url = new URL(link, base.origin);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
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
      const provided = pathParams[key];
      const value = provided === undefined && key === "subscriptionId" ? this.subscriptionId : provided;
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

  /** `GET .../expressRouteCrossConnections` — all cross connections in a subscription. */
  async listCrossConnections(options: RequestOptions = {}): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      SUBSCRIPTION_CROSS_CONNECTIONS,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../expressRouteCrossConnections`. */
  async listCrossConnectionsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      RESOURCE_GROUP_CROSS_CONNECTIONS,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}`. */
  async getCrossConnection(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("GET", CROSS_CONNECTION, { ...params }, undefined, options);
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}` — update tags (long running). */
  async updateTags(
    params: CrossConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("PATCH", CROSS_CONNECTION, { ...params }, body, options);
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}` (long running). */
  async createOrUpdate(
    params: CrossConnectionParams,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>("PUT", CROSS_CONNECTION, { ...params }, body, options);
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings`. */
  async listPeerings(
    params: CrossConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.request<ExpressRouteCrossConnectionPeeringList>("GET", PEERINGS, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}`. */
  async getPeering(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>("GET", PEERING, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` (long running). */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>("PUT", PEERING, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}` (long running). */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PEERING, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` (long running). */
  async listArpTable(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionArpTable> {
    return this.request<ExpressRouteCrossConnectionArpTable>(
      "POST",
      `${PEERING}/arpTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` (long running). */
  async listRoutesTable(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionRouteTable> {
    return this.request<ExpressRouteCrossConnectionRouteTable>(
      "POST",
      `${PEERING}/routeTables/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` (long running). */
  async listRoutesTableSummary(
    params: PeeringDeviceParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCrossConnectionsRoutesTableSummaryListResult>(
      "POST",
      `${PEERING}/routeTablesSummary/{devicePath}`,
      { ...params },
      undefined,
      options
    );
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by a list operation. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const url = this.resolveUrl(nextLink);
    const response = await this.send("GET", url, undefined, options);
    const text = await response.text();
    const parsed = parseBody(text, response.ok, response.status);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for nextLink`, response.status, parsed);
    }
    return parsed as T;
  }

  /**
   * Poll an Azure asynchronous operation URL until it reaches a terminal state.
   * Bounded by `maxPolls` so a stuck operation can never hang the caller.
   */
  async waitForOperation(operationUrl: string, options: OperationWaitOptions = {}): Promise<AzureAsyncOperationStatus> {
    const url = this.resolveUrl(operationUrl);
    const maxPolls = options.maxPolls ?? 20;
    const interval = options.pollIntervalMs ?? 0;
    for (let poll = 0; poll < maxPolls; poll += 1) {
      const response = await this.send("GET", url, undefined, options);
      const text = await response.text();
      const parsed = parseBody(text, response.ok, response.status);
      if (!response.ok) {
        throw new ApiError(`HTTP ${response.status} for operation poll`, response.status, parsed);
      }
      const body: AzureAsyncOperationStatus = isRecord(parsed) ? parsed : {};
      const status = body.status;
      if (status !== undefined && PENDING_OPERATION_STATES.has(status)) {
        if (interval > 0) {
          await sleep(interval);
        }
        continue;
      }
      return body;
    }
    throw new Error(`Operation did not finish within ${maxPolls} polls`);
  }

  private async buildHeaders(hasBody: boolean): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    const token = typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private async send(method: string, url: URL, body: unknown, options: RequestOptions): Promise<Response> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders(payload !== undefined);
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await response.text();
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return response;
      } catch (error) {
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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
    const response = await this.send(method, url, body, options);
    const text = await response.text();
    const parsed = parseBody(text, response.ok, response.status);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
    }
    return parsed as T;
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
