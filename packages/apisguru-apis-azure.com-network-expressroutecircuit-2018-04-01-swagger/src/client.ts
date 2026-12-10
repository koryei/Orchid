/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (ExpressRouteCircuit, api-version 2018-04-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network";
const CIRCUITS = `${BASE}${NET}/expressRouteCircuits`;
const CIRCUIT = `${BASE}/resourceGroups/{resourceGroupName}${NET}/expressRouteCircuits/{circuitName}`;
const AUTH = `${CIRCUIT}/authorizations`;
const PEERINGS = `${CIRCUIT}/peerings`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: `${BASE}${NET}/expressRouteServiceProviders`, operationId: "ExpressRouteServiceProviders_List" },
  {
    method: "GET",
    path: `${BASE}/resourceGroups/{resourceGroupName}${NET}/expressRouteCircuits`,
    operationId: "ExpressRouteCircuits_List",
  },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: AUTH, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: `${AUTH}/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: `${AUTH}/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: `${AUTH}/{authorizationName}`, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: `${PEERINGS}/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: `${PEERINGS}/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: `${PEERINGS}/{peeringName}`, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  { method: "POST", path: `${PEERINGS}/{peeringName}/arpTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListArpTable" },
  { method: "DELETE", path: `${PEERINGS}/{peeringName}/connections/{connectionName}`, operationId: "ExpressRouteCircuitConnections_Delete" },
  { method: "GET", path: `${PEERINGS}/{peeringName}/connections/{connectionName}`, operationId: "ExpressRouteCircuitConnections_Get" },
  {
    method: "PUT",
    path: `${PEERINGS}/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  { method: "POST", path: `${PEERINGS}/{peeringName}/routeTables/{devicePath}`, operationId: "ExpressRouteCircuits_ListRoutesTable" },
  {
    method: "POST",
    path: `${PEERINGS}/{peeringName}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PEERINGS}/{peeringName}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${CIRCUIT}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface ResourceRef {
  id?: string;
}
/** Common Azure tracked-resource fields. */
export interface TrackedResource extends ResourceRef {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** SKU of an express route circuit. */
export interface ExpressRouteCircuitSku {
  name?: string;
  tier?: "Standard" | "Premium";
  family?: "UnlimitedData" | "MeteredData";
}

/** Bandwidth / peering location of an express route circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  serviceProviderName?: string;
  peeringLocation?: string;
  bandwidthInMbps?: number;
}

/** BGP peering configuration block. */
export interface ExpressRouteCircuitPeeringConfig {
  advertisedPublicPrefixes?: string[];
  advertisedCommunities?: string[];
  advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  customerASN?: number;
  legacyMode?: number;
  routingRegistryName?: string;
}

/** IPv6 peering configuration block. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  state?: "Disabled" | "Enabled";
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
}

/** Traffic statistics of a circuit or peering. */
export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

/** Authorization child resource of an express route circuit. */
export interface ExpressRouteCircuitAuthorization extends ResourceRef {
  name?: string;
  etag?: string;
  properties?: {
    authorizationKey?: string;
    authorizationUseStatus?: "Available" | "InUse";
    provisioningState?: string;
  };
}

/** Express route circuit connection child resource. */
export interface ExpressRouteCircuitConnection extends ResourceRef {
  name?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    authorizationKey?: string;
    circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
    provisioningState?: string;
    expressRouteCircuitPeering?: ResourceRef;
    peerExpressRouteCircuitPeering?: ResourceRef;
  };
}

/** Peering child resource of an express route circuit. */
export interface ExpressRouteCircuitPeering extends ResourceRef {
  name?: string;
  etag?: string;
  properties?: {
    azureASN?: number;
    peerASN?: number;
    peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
    state?: "Disabled" | "Enabled";
    vlanId?: number;
    primaryAzurePort?: string;
    secondaryAzurePort?: string;
    primaryPeerAddressPrefix?: string;
    secondaryPeerAddressPrefix?: string;
    sharedKey?: string;
    gatewayManagerEtag?: string;
    lastModifiedBy?: string;
    provisioningState?: string;
    microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
    ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
    stats?: ExpressRouteCircuitStats;
    connections?: ExpressRouteCircuitConnection[];
  };
}

/** Express route circuit properties payload. */
export interface ExpressRouteCircuitProperties {
  allowClassicOperations?: boolean;
  circuitProvisioningState?: string;
  gatewayManagerEtag?: string;
  provisioningState?: string;
  serviceKey?: string;
  serviceProviderNotes?: string;
  serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
  serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  authorizations?: ExpressRouteCircuitAuthorization[];
  peerings?: ExpressRouteCircuitPeering[];
}

/** Express route circuit resource. */
export interface ExpressRouteCircuit extends TrackedResource {
  sku?: ExpressRouteCircuitSku;
  properties?: ExpressRouteCircuitProperties;
}

/** Express route service provider resource. */
export interface ExpressRouteServiceProvider extends TrackedResource {
  properties?: {
    peeringLocations?: string[];
    bandwidthsOffered?: { offerName?: string; valueInMbps?: number }[];
    provisioningState?: string;
  };
}

/** Page of express route circuits. */
export interface ExpressRouteCircuitListResult {
  value?: ExpressRouteCircuit[];
  nextLink?: string;
}
/** Page of authorizations. */
export interface AuthorizationListResult {
  value?: ExpressRouteCircuitAuthorization[];
  nextLink?: string;
}
/** Page of peerings. */
export interface ExpressRouteCircuitPeeringListResult {
  value?: ExpressRouteCircuitPeering[];
  nextLink?: string;
}
/** Page of service providers. */
export interface ExpressRouteServiceProviderListResult {
  value?: ExpressRouteServiceProvider[];
  nextLink?: string;
}
/** Single ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}
/** Page of ARP table entries. */
export interface ExpressRouteCircuitsArpTableListResult {
  value?: ExpressRouteCircuitArpTable[];
  nextLink?: string;
}
/** Single route table entry. */
export interface ExpressRouteCircuitRoutesTable {
  network?: string;
  nextHop?: string;
  locPrf?: string;
  weight?: number;
  path?: string;
}
/** Page of route table entries. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  value?: ExpressRouteCircuitRoutesTable[];
  nextLink?: string;
}
/** Single route table summary entry. */
export interface ExpressRouteCircuitRoutesTableSummary {
  neighbor?: string;
  v?: number;
  as?: number;
  upDown?: string;
  statePfxRcd?: string;
}
/** Page of route table summary entries. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  value?: ExpressRouteCircuitRoutesTableSummary[];
  nextLink?: string;
}

/** Tags payload accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function expandPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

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
 * Typed client for the Azure ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const circuits = await client.listExpressRouteCircuits("subid", "rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  listAllExpressRouteCircuits(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request("GET", CIRCUITS, { path: { subscriptionId }, options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  listExpressRouteServiceProviders(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteServiceProviderListResult> {
    return this.request("GET", `${BASE}${NET}/expressRouteServiceProviders`, { path: { subscriptionId }, options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  listExpressRouteCircuits(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitListResult> {
    return this.request("GET", `${BASE}/resourceGroups/{resourceGroupName}${NET}/expressRouteCircuits`, {
      path: { subscriptionId, resourceGroupName },
      options,
    });
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  async deleteExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", CIRCUIT, { path: { subscriptionId, resourceGroupName, circuitName }, options });
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  getExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("GET", CIRCUIT, { path: { subscriptionId, resourceGroupName, circuitName }, options });
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}`. */
  updateExpressRouteCircuitTags(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("PATCH", CIRCUIT, {
      path: { subscriptionId, resourceGroupName, circuitName },
      body,
      options,
    });
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  createOrUpdateExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: ExpressRouteCircuit,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("PUT", CIRCUIT, {
      path: { subscriptionId, resourceGroupName, circuitName },
      body,
      options,
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  listExpressRouteCircuitAuthorizations(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationListResult> {
    return this.request("GET", AUTH, { path: { subscriptionId, resourceGroupName, circuitName }, options });
  }

  /** `DELETE .../authorizations/{authorizationName}`. */
  async deleteExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${AUTH}/{authorizationName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, authorizationName },
      options,
    });
  }

  /** `GET .../authorizations/{authorizationName}`. */
  getExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request("GET", `${AUTH}/{authorizationName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, authorizationName },
      options,
    });
  }

  /** `PUT .../authorizations/{authorizationName}`. */
  createOrUpdateExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request("PUT", `${AUTH}/{authorizationName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, authorizationName },
      body,
      options,
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  listExpressRouteCircuitPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeeringListResult> {
    return this.request("GET", PEERINGS, { path: { subscriptionId, resourceGroupName, circuitName }, options });
  }

  /** `DELETE .../peerings/{peeringName}`. */
  async deleteExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${PEERINGS}/{peeringName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName },
      options,
    });
  }

  /** `GET .../peerings/{peeringName}`. */
  getExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("GET", `${PEERINGS}/{peeringName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName },
      options,
    });
  }

  /** `PUT .../peerings/{peeringName}`. */
  createOrUpdateExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    body: ExpressRouteCircuitPeering,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("PUT", `${PEERINGS}/{peeringName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName },
      body,
      options,
    });
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  listExpressRouteCircuitArpTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsArpTableListResult> {
    return this.request("POST", `${PEERINGS}/{peeringName}/arpTables/{devicePath}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, devicePath },
      options,
    });
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}`. */
  async deleteExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${PEERINGS}/{peeringName}/connections/{connectionName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, connectionName },
      options,
    });
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}`. */
  getExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request("GET", `${PEERINGS}/{peeringName}/connections/{connectionName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, connectionName },
      options,
    });
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}`. */
  createOrUpdateExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request("PUT", `${PEERINGS}/{peeringName}/connections/{connectionName}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, connectionName },
      body,
      options,
    });
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  listExpressRouteCircuitRoutesTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableListResult> {
    return this.request("POST", `${PEERINGS}/{peeringName}/routeTables/{devicePath}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, devicePath },
      options,
    });
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  listExpressRouteCircuitRoutesTableSummary(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> {
    return this.request("POST", `${PEERINGS}/{peeringName}/routeTablesSummary/{devicePath}`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName, devicePath },
      options,
    });
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  getExpressRouteCircuitPeeringStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request("GET", `${PEERINGS}/{peeringName}/stats`, {
      path: { subscriptionId, resourceGroupName, circuitName, peeringName },
      options,
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  getExpressRouteCircuitStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request("GET", `${CIRCUIT}/stats`, { path: { subscriptionId, resourceGroupName, circuitName }, options });
  }

  private async request<T>(
    method: string,
    template: string,
    init: {
      path: Record<string, string | undefined>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = expandPath(template, init.path);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const { options } = init;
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
        headers.set("Accept", "application/json");
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
