/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection
 * REST API (`apisguru-apis-azure.com-network-expressroutecrossconnection-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const CROSS_CONNECTIONS_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`;
const CROSS_CONNECTION_PATH = `${CROSS_CONNECTIONS_PATH}/{crossConnectionName}`;
const PEERING_PATH = `${CROSS_CONNECTION_PATH}/peerings/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SUBSCRIPTION_PATH + "/providers/Microsoft.Network/expressRouteCrossConnections",
    operationId: "ExpressRouteCrossConnections_List",
  },
  {
    method: "GET",
    path: CROSS_CONNECTIONS_PATH,
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  { method: "GET", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_Get" },
  { method: "PATCH", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_UpdateTags" },
  { method: "PUT", path: CROSS_CONNECTION_PATH, operationId: "ExpressRouteCrossConnections_CreateOrUpdate" },
  { method: "GET", path: `${CROSS_CONNECTION_PATH}/peerings`, operationId: "ExpressRouteCrossConnectionPeerings_List" },
  { method: "DELETE", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_Delete" },
  { method: "GET", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_Get" },
  { method: "PUT", path: PEERING_PATH, operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PEERING_PATH}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING_PATH}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags map. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Reference to an ExpressRoute circuit. */
export interface ExpressRouteCircuitReference {
  readonly id?: string;
}

/** ExpressRoute peering configuration block. */
export interface MicrosoftPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6PeeringConfig {
  readonly microsoftPeeringConfig?: MicrosoftPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: { readonly id?: string };
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: string;
}

/** Properties of an ExpressRoute cross connection peering. */
export interface ExpressRouteCrossConnectionPeeringProperties {
  readonly azureASN?: number;
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6PeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: MicrosoftPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: string;
  readonly vlanId?: number;
}

/** Peering in an ExpressRoute cross connection resource. */
export interface ExpressRouteCrossConnectionPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCrossConnectionPeeringProperties;
}

/** Properties of an ExpressRoute cross connection. */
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
  readonly serviceProviderProvisioningState?: string;
}

/** ExpressRoute cross connection resource. */
export interface ExpressRouteCrossConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly properties?: ExpressRouteCrossConnectionProperties;
}

/** Response for the ListExpressRouteCrossConnection API call. */
export interface ExpressRouteCrossConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnection[];
}

/** Response for the ListPeering API call. */
export interface ExpressRouteCrossConnectionPeeringList {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionPeering[];
}

/** One ARP table entry. */
export interface ArpTableEntry {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ListArpTable API call. */
export interface ExpressRouteCrossConnectionsArpTable {
  readonly nextLink?: string;
  readonly value?: readonly ArpTableEntry[];
}

/** One route table entry. */
export interface RouteTableEntry {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for the ListRoutesTable API call. */
export interface ExpressRouteCrossConnectionsRouteTable {
  readonly nextLink?: string;
  readonly value?: readonly RouteTableEntry[];
}

/** One route table summary entry. */
export interface ExpressRouteCrossConnectionRoutesTableSummary {
  readonly asn?: number;
  readonly neighbor?: string;
  readonly stateOrPrefixesReceived?: string;
  readonly upDown?: string;
}

/** Response for the ListRoutesTableSummary API call. */
export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCrossConnectionRoutesTableSummary[];
}

/** Constructor options for {@link ExpressRouteCrossConnectionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Alias of {@link ClientOptions.token}. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum Azure long-running-operation polls (default 20). */
  maxPollAttempts?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Overrides the default `api-version` query parameter. */
  readonly apiVersion?: string;
  /** Poll Azure long-running operations (202) until completion (default true). */
  readonly poll?: boolean;
}

/** Parameters substituted into a path template. */
interface PathParams {
  readonly [key: string]: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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

function retryAfterMs(response: Response, fallback: number): number {
  const header = response.headers.get("Retry-After") ?? response.headers.get("retry-after");
  const seconds = Number(header ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return fallback;
}

/**
 * Typed client for the Azure ExpressRouteCrossConnection REST API.
 *
 * @example
 * const client = new ExpressRouteCrossConnectionClient({ token });
 * const list = await client.listCrossConnections("sub-id");
 */
export class ExpressRouteCrossConnectionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxPollAttempts: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = DEFAULT_API_VERSION;
    this.token = options.token ?? options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxPollAttempts = options.maxPollAttempts ?? 20;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections` */
  async listCrossConnections(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      expandPath(SUBSCRIPTION_PATH + "/providers/Microsoft.Network/expressRouteCrossConnections", {
        subscriptionId,
      }),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections` */
  async listCrossConnectionsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionListResult> {
    return this.request<ExpressRouteCrossConnectionListResult>(
      "GET",
      expandPath(CROSS_CONNECTIONS_PATH, { subscriptionId, resourceGroupName }),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}` */
  async getCrossConnection(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "GET",
      expandPath(CROSS_CONNECTION_PATH, { subscriptionId, resourceGroupName, crossConnectionName }),
      undefined,
      options
    );
  }

  /** `PATCH .../expressRouteCrossConnections/{crossConnectionName}` */
  async updateCrossConnectionTags(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PATCH",
      expandPath(CROSS_CONNECTION_PATH, { subscriptionId, resourceGroupName, crossConnectionName }),
      body,
      options
    );
  }

  /** `PUT .../expressRouteCrossConnections/{crossConnectionName}` */
  async createOrUpdateCrossConnection(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    body: ExpressRouteCrossConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnection> {
    return this.request<ExpressRouteCrossConnection>(
      "PUT",
      expandPath(CROSS_CONNECTION_PATH, { subscriptionId, resourceGroupName, crossConnectionName }),
      body,
      options
    );
  }

  /** `GET .../expressRouteCrossConnections/{crossConnectionName}/peerings` */
  async listPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeeringList> {
    return this.request<ExpressRouteCrossConnectionPeeringList>(
      "GET",
      expandPath(`${CROSS_CONNECTION_PATH}/peerings`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
      }),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` */
  async getPeering(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>(
      "GET",
      expandPath(PEERING_PATH, { subscriptionId, resourceGroupName, crossConnectionName, peeringName }),
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}` */
  async createOrUpdatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    body: ExpressRouteCrossConnectionPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionPeering> {
    return this.request<ExpressRouteCrossConnectionPeering>(
      "PUT",
      expandPath(PEERING_PATH, { subscriptionId, resourceGroupName, crossConnectionName, peeringName }),
      body,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}` */
  async deletePeering(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      expandPath(PEERING_PATH, { subscriptionId, resourceGroupName, crossConnectionName, peeringName }),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  async listArpTable(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsArpTable> {
    return this.request<ExpressRouteCrossConnectionsArpTable>(
      "POST",
      expandPath(`${PEERING_PATH}/arpTables/{devicePath}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
        devicePath,
      }),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  async listRoutesTable(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRouteTable> {
    return this.request<ExpressRouteCrossConnectionsRouteTable>(
      "POST",
      expandPath(`${PEERING_PATH}/routeTables/{devicePath}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
        devicePath,
      }),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async listRoutesTableSummary(
    subscriptionId: string,
    resourceGroupName: string,
    crossConnectionName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> {
    return this.request<ExpressRouteCrossConnectionsRoutesTableSummaryListResult>(
      "POST",
      expandPath(`${PEERING_PATH}/routeTablesSummary/{devicePath}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
        devicePath,
      }),
      undefined,
      options
    );
  }

  private async send(method: string, url: URL, body: unknown, options: RequestOptions): Promise<Response> {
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
      if (this.token !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        init.body = JSON.stringify(body);
      }
      return await this.fetchFn(url, init);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(method: string, path: string, body: unknown, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await this.send(method, url, body, options);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (response.status === 202 && options.poll !== false) {
            return (await this.pollOperation(response, url, options)) as T;
          }
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryAfterMs(response, this.baseDelayMs * (attempt + 1)));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async pollOperation(initial: Response, requestUrl: URL, options: RequestOptions): Promise<unknown> {
    const asyncUrl = initial.headers.get("Azure-AsyncOperation") ?? initial.headers.get("Location");
    if (!asyncUrl) {
      return undefined;
    }
    let target = this.resolveOperationUrl(asyncUrl, requestUrl);
    for (let attempt = 0; attempt < this.maxPollAttempts; attempt += 1) {
      await sleep(this.baseDelayMs * (attempt + 1));
      const response = await this.send("GET", target, undefined, options);
      const text = await response.text();
      const parsed = parseBody(text, response.ok);
      if (!response.ok) {
        if (RETRYABLE_STATUS.has(response.status)) {
          continue;
        }
        throw new ApiError(`HTTP ${response.status} while polling`, response.status, parsed);
      }
      const status =
        typeof parsed === "object" && parsed !== null && "status" in parsed
          ? String((parsed as { status?: unknown }).status ?? "")
          : "";
      if (status === "Failed" || status === "Canceled") {
        throw new ApiError(`Long-running operation ${status}`, response.status, parsed);
      }
      if (status === "Succeeded" || status === "Completed" || status.length === 0) {
        const location = initial.headers.get("Location");
        if (location) {
          const finalResponse = await this.send(
            "GET",
            this.resolveOperationUrl(location, requestUrl),
            undefined,
            options
          );
          const finalText = await finalResponse.text();
          const finalParsed = parseBody(finalText, finalResponse.ok);
          if (!finalResponse.ok && finalResponse.status !== 204) {
            throw new ApiError(
              `HTTP ${finalResponse.status} while fetching operation result`,
              finalResponse.status,
              finalParsed
            );
          }
          return finalParsed;
        }
        return parsed;
      }
      const next = response.headers.get("Location") ?? response.headers.get("Azure-AsyncOperation");
      if (next) {
        target = this.resolveOperationUrl(next, requestUrl);
      }
    }
    throw new ApiError("Long-running operation timed out", 408, undefined);
  }

  private resolveOperationUrl(candidate: string, requestUrl: URL): URL {
    const resolved = new URL(candidate, requestUrl);
    if (resolved.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return resolved;
  }
}

/** Convenience factory mirroring `new ExpressRouteCrossConnectionClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCrossConnectionClient {
  return new ExpressRouteCrossConnectionClient(options);
}
