/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuits API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound value is validated before it reaches the network: path
 * parameters, header names/values, query keys and JSON payloads.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags payload accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium";
}

/** Properties of an ExpressRouteCircuit. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Bandwidths offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Properties of a service provider. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** Properties of a circuit authorization. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse";
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Microsoft peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Stats associated with the peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a circuit peering. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled";
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** Properties of an ExpressRouteCircuitConnection. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection in a peering resource. */
export interface ExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for ListRoutesTable associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Response for ListRoutesTableSummary associated with the Express Route Circuits API. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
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

/** Parameters identifying one ExpressRoute circuit. */
export interface CircuitParams {
  readonly resourceGroupName: string;
  readonly circuitName: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  readonly authorizationName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  readonly peeringName: string;
}

/** Parameters identifying one peering sub-resource addressed by device path. */
export interface DevicePathParams extends PeeringParams {
  readonly devicePath: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  readonly connectionName: string;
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

/** Largest response body accepted before the request is aborted (8 MiB). */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

const BASE = "https://management.azure.com";
const VERSION = "2018-06-01";
const NAMESPACE = "Microsoft.Network";
const SUB = "/subscriptions/{subscriptionId}";
const PROVIDERS = `/providers/${NAMESPACE}`;
const GROUP = "/resourceGroups/{resourceGroupName}";
const CIRCUITS = "/expressRouteCircuits";
const CIRCUIT = `${SUB}${GROUP}${PROVIDERS}${CIRCUITS}/{circuitName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;
const AUTH = `${CIRCUIT}/authorizations/{authorizationName}`;
const CONNECTION = `${PEERING}/connections/{connectionName}`;
const ARP = `${PEERING}/arpTables/{devicePath}`;
const ROUTES = `${PEERING}/routeTables/{devicePath}`;
const ROUTES_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const RETRYABLE = [429, 502, 503, 504];
const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype"];
const UNSAFE_PATH = /[\\/]|\.\.|[\u0000-\u001f]/;
const MAX_DEPTH = 8;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTE_TABLE: readonly Route[] = [
  ["GET", `${SUB}${PROVIDERS}${CIRCUITS}`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${SUB}${PROVIDERS}/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", `${SUB}${GROUP}${PROVIDERS}${CIRCUITS}`, "ExpressRouteCircuits_List"],
  ["DELETE", CIRCUIT, "ExpressRouteCircuits_Delete"],
  ["GET", CIRCUIT, "ExpressRouteCircuits_Get"],
  ["PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", AUTH, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", AUTH, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", AUTH, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", PEERING, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", PEERING, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", PEERING, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", ARP, "ExpressRouteCircuits_ListArpTable"],
  ["DELETE", CONNECTION, "ExpressRouteCircuitConnections_Delete"],
  ["GET", CONNECTION, "ExpressRouteCircuitConnections_Get"],
  ["PUT", CONNECTION, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  ["POST", ROUTES, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", ROUTES_SUMMARY, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${PEERING}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${CIRCUIT}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Reject header names/values that could smuggle a second header or line. */
function header(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("CRLF in header value");
  }
  return value;
}

/** Find a prototype-polluting key or an over-deep structure. */
function unsafeKeys(value: unknown, depth = 0): string | undefined {
  if (depth > MAX_DEPTH) {
    return "payload nesting too deep";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = unsafeKeys(item, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.includes(key)) {
        return `unsafe key: ${key}`;
      }
      const found = unsafeKeys((value as Record<string, unknown>)[key], depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}

/** Validate an outbound JSON payload before it is serialised. */
export function assertSafePayload(value: unknown): void {
  const problem = unsafeKeys(value);
  if (problem) {
    throw new Error(`Refusing to send payload (${problem})`);
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Typed client for the Azure ExpressRoute Circuits API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const circuits = await client.listAllCircuits();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly v: string;
  private readonly tk: ClientOptions["accessToken"];
  private readonly hd: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly rt: number;
  private readonly dl: number;
  private readonly fx: FetchLike;
  private inflight?: Promise<string | undefined>;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? VERSION;
    this.tk = options.accessToken;
    this.hd = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.rt = options.maxRetries ?? 2;
    this.dl = options.baseDelayMs ?? 50;
    this.fx = options.fetch ?? globalThis.fetch;
  }

  /** Resolve the bearer token once, sharing a single refresh across concurrent requests. */
  private async token(): Promise<string | undefined> {
    const source = this.tk;
    if (typeof source !== "function") {
      return source;
    }
    if (!this.inflight) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => source())
        .then(
          (value) => {
            this.inflight = undefined;
            return value;
          },
          () => {
            this.inflight = undefined;
            throw new Error("Access token refresh failed");
          }
        );
      this.inflight = pending;
    }
    return this.inflight;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(path: string, params: Record<string, PathValue> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    const { protocol, origin, host } = base;
    if (protocol !== "https:" && protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && params[key] === undefined ? this.subscriptionId : params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const raw = String(value);
      let decoded = raw;
      try {
        decoded = decodeURIComponent(raw);
      } catch {
        throw new Error("Malformed path parameter encoding");
      }
      if (UNSAFE_PATH.test(raw) || UNSAFE_PATH.test(decoded)) {
        throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
      }
      return encodeURIComponent(raw);
    });
    const url = new URL(`${origin}${base.pathname.replace(/\/+$/, "")}${resolved}`);
    if (url.origin !== origin || url.host !== host) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (DANGEROUS_KEYS.includes(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.Network/expressRouteCircuits` — all circuits in a subscription. */
  async listAllCircuits(options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitListResult>("GET", `${SUB}${PROVIDERS}${CIRCUITS}`, {}, undefined, options);
  }

  /** `GET .../providers/Microsoft.Network/expressRouteServiceProviders` — all service providers. */
  async listServiceProviders(options: RequestOptions = {}) {
    return this.go<ExpressRouteServiceProviderListResult>(
      "GET",
      `${SUB}${PROVIDERS}/expressRouteServiceProviders`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../expressRouteCircuits` — circuits in a resource group. */
  async listCircuits(resourceGroupName: string, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitListResult>(
      "GET",
      `${SUB}${GROUP}${PROVIDERS}${CIRCUITS}`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}` — one circuit. */
  async getCircuit(params: CircuitParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuit>("GET", CIRCUIT, { ...params }, undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` — create or update one circuit (long running). */
  async createOrUpdateCircuit(params: CircuitParams, body: ExpressRouteCircuit, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuit>("PUT", CIRCUIT, { ...params }, body, options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` — update circuit tags (long running). */
  async updateCircuitTags(params: CircuitParams, body: TagsObject, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuit>("PATCH", CIRCUIT, { ...params }, body, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` — delete one circuit (long running). */
  async deleteCircuit(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    await this.go<unknown>("DELETE", CIRCUIT, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` — authorizations of a circuit. */
  async listAuthorizations(params: CircuitParams, options: RequestOptions = {}) {
    return this.go<AuthorizationListResult>("GET", `${CIRCUIT}/authorizations`, { ...params }, undefined, options);
  }

  /** `GET .../authorizations/{authorizationName}` — one authorization. */
  async getAuthorization(params: AuthorizationParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitAuthorization>("GET", AUTH, { ...params }, undefined, options);
  }

  /** `PUT .../authorizations/{authorizationName}` — create or update an authorization (long running). */
  async createOrUpdateAuthorization(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    options: RequestOptions = {}
  ) {
    return this.go<ExpressRouteCircuitAuthorization>("PUT", AUTH, { ...params }, body, options);
  }

  /** `DELETE .../authorizations/{authorizationName}` — delete an authorization (long running). */
  async deleteAuthorization(params: AuthorizationParams, options: RequestOptions = {}): Promise<void> {
    await this.go<unknown>("DELETE", AUTH, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` — peerings of a circuit. */
  async listPeerings(params: CircuitParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitPeeringListResult>(
      "GET",
      `${CIRCUIT}/peerings`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` — one peering. */
  async getPeering(params: PeeringParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitPeering>("GET", PEERING, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}` — create or update a peering (long running). */
  async createOrUpdatePeering(params: PeeringParams, body: ExpressRouteCircuitPeering, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitPeering>("PUT", PEERING, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}` — delete a peering (long running). */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.go<unknown>("DELETE", PEERING, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` — advertised ARP table (long running). */
  async listArpTable(params: DevicePathParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitsArpTableListResult>("POST", ARP, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` — advertised route table (long running). */
  async listRoutesTable(params: DevicePathParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitsRoutesTableListResult>("POST", ROUTES, { ...params }, undefined, options);
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` — route table summary (long running). */
  async listRoutesTableSummary(params: DevicePathParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      ROUTES_SUMMARY,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats` — stats of one peering. */
  async getPeeringStats(params: PeeringParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitStats>("GET", `${PEERING}/stats`, { ...params }, undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` — stats of one circuit. */
  async getCircuitStats(params: CircuitParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitStats>("GET", `${CIRCUIT}/stats`, { ...params }, undefined, options);
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` — one circuit connection. */
  async getConnection(params: ConnectionParams, options: RequestOptions = {}) {
    return this.go<ExpressRouteCircuitConnection>("GET", CONNECTION, { ...params }, undefined, options);
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` — create or update a connection. */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: ExpressRouteCircuitConnection,
    options: RequestOptions = {}
  ) {
    return this.go<ExpressRouteCircuitConnection>("PUT", CONNECTION, { ...params }, body, options);
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` — delete a connection. */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.go<unknown>("DELETE", CONNECTION, { ...params }, undefined, options);
  }

  private async go<T>(
    method: string,
    path: string,
    params: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": options.apiVersion ?? this.v });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.rt; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hd)) {
          headers.set(header(key), header(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.token();
        if (token) {
          headers.set("Authorization", header(`Bearer ${token}`));
        }

        const response = await this.fx(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text.slice(0, 200));
            }
            parsed = text.slice(0, 200);
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.rt) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await wait(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.dl * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error;
        }
        if (error instanceof Error && /CRLF|payload|Unsafe|mismatch|encoding|refresh/.test(error.message)) {
          throw error;
        }
        if (attempt < this.rt) {
          await wait(this.dl * (attempt + 1));
          continue;
        }
        throw new Error("Request failed after retries");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error("Request failed");
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Azure resource provider namespace served by this SDK. */
export const RESOURCE_PROVIDER_NAMESPACE = NAMESPACE;
