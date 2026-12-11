/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit
 * Resource Provider (`apisguru-apis-azure.com-network-expressroutecircuit-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of {@link ROUTES}: the endpoint manifest, the
 * client methods and their operation names are all derived from that table.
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

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Peering type of an ExpressRoute circuit. */
export type ExpressRoutePeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";

/** Enabled/disabled state of a peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Service provider provisioning state. */
export type ServiceProviderProvisioningState = "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";

/** Circuit connection status. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Stats associated with a peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic" | "Local";
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Peering configuration. */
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
  readonly routeFilter?: SubResource;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
}

/** Express Route Circuit Connection in a peering. */
export interface ExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
}

/** Peer Express Route Circuit Connection in a peering. */
export interface PeerExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
  readonly sku?: ExpressRouteCircuitSku;
}

/** List of ExpressRoute circuits. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** List of ExpressRoute service providers. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** List of circuit authorizations. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** List of circuit peerings. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** List of circuit connections. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitConnection[];
}

/** List of peered circuit connections. */
export interface PeerExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeerExpressRouteCircuitConnection[];
}

/** One entry of an ARP table. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for the ARP table operation. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** One entry of a routes table. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for the routes table operation. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** One entry of a routes table summary. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Response for the routes table summary operation. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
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

/** Parameters identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying one ExpressRoute circuit. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Parameters identifying one peer circuit connection. */
export interface PeerConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Parameters identifying a device path under a peering. */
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

/** Error thrown when the per-attempt timeout aborts a request. */
export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Request timed out after ${ms}ms`);
    this.name = "TimeoutError";
  }
}

/** Error thrown when the caller's AbortSignal cancels a request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

type Params = Record<string, string | undefined>;

const SUB = "/subscriptions/{subscriptionId}";
const NET = `${SUB}/providers/Microsoft.Network`;
const CIRCUITS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`;
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTH = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEER = `${CIRCUIT}/peerings/{peeringName}`;
const CONN = `${PEER}/connections/{connectionName}`;

/** `[method, path, operationId]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${NET}/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${NET}/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", CIRCUITS, "ExpressRouteCircuits_List"],
  ["DELETE", CIRCUIT, "ExpressRouteCircuits_Delete"],
  ["GET", CIRCUIT, "ExpressRouteCircuits_Get"],
  ["PATCH", CIRCUIT, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", CIRCUIT, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", AUTH, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", AUTH, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", AUTH, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${CIRCUIT}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", PEER, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", PEER, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", PEER, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", `${PEER}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  ["GET", `${PEER}/connections`, "ExpressRouteCircuitConnections_List"],
  ["DELETE", CONN, "ExpressRouteCircuitConnections_Delete"],
  ["GET", CONN, "ExpressRouteCircuitConnections_Get"],
  ["PUT", CONN, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  ["GET", `${PEER}/peerConnections`, "PeerExpressRouteCircuitConnections_List"],
  ["GET", `${PEER}/peerConnections/{connectionName}`, "PeerExpressRouteCircuitConnections_Get"],
  ["POST", `${PEER}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", `${PEER}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${PEER}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${CIRCUIT}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `ExpressRouteCircuits_ListAll` becomes `expressRouteCircuitsListAll`. */
const methodName = (operationId: string): string =>
  operationId[0]!.toLowerCase() + operationId.slice(1).replace("_", "");

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const UNSAFE = /^(__proto__|constructor|prototype)$/;
const CTRL = /[\u0000-\u001f]/;
const CRLF = /[\r\n]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const DOT_SEGMENT = /(^|\/)\.\.?(\/|$)/;
const MAX_QUERY = 8192;
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_DEPTH = 64;
const MAX_NODES = 200_000;

/** Strip CRLF and other control characters, refusing header injection. */
function headerValue(value: string): string {
  if (CTRL.test(value)) {
    throw new Error(CRLF.test(value) ? "Invalid CRLF sequence in header value" : "Invalid control character in header value");
  }
  return value;
}

/** Validate a header name so it cannot smuggle a second header or line. */
function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Decode a value repeatedly (up to 4 rounds) until it is stable. */
function decode(value: string): string {
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(value);
    } catch {
      return value;
    }
    if (next === value) {
      return value;
    }
    value = next;
  }
  return value;
}

/** Encode one path segment, rejecting empty, traversal, scheme and control values. */
function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const decoded = decode(value).replace(/\\/g, "/");
  if (CTRL.test(value) || decoded.includes("..") || decoded.includes("/") || SCHEME.test(decoded)) {
    throw new Error(`Unsafe value for path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** True when a full endpoint path contains dot-segments, backslashes or NUL. */
function unsafePath(path: string): boolean {
  const decoded = decode(path);
  return decoded.includes("\\") || decoded.includes("\u0000") || DOT_SEGMENT.test(decoded);
}

/** Substitute every `{param}` of a route template with an encoded segment. */
function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => segment(params[key] ?? "", key));
}

/** Validate a query value against control characters and size limits. */
function queryValue(value: QueryValue, key: string): string {
  const text = String(value);
  if (CTRL.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (text.length > MAX_QUERY) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Parse a JSON body, tolerating the empty payloads ARM returns for 204/202. */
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
 * Deep clone a request payload as prototype-free data, bounded in depth and
 * node count so hostile (deeply nested) input cannot exhaust the stack.
 */
function safeClone(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Request body exceeds maximum nesting depth");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Request body exceeds maximum size");
  }
  if (value === null || typeof value !== "object") {
    return typeof value === "function" || typeof value === "symbol" ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => safeClone(entry, depth + 1, budget));
  }
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(value)) {
    if (!UNSAFE.test(key)) {
      out[key] = safeClone((value as Record<string, unknown>)[key], depth + 1, budget);
    }
  }
  return out;
}

/** Serialize a request body after sanitizing it against prototype pollution. */
function serializeBody(body: unknown): string {
  const text = JSON.stringify(safeClone(body));
  return text === undefined ? "null" : text;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit Resource Provider.
 * One method per OpenAPI operation is installed on the prototype from
 * {@link ROUTES}; this declaration describes their public signatures.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
 */
export interface OrchidClient {
  expressRouteCircuitsListAll(p: SubscriptionParams, o?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  expressRouteServiceProvidersList(p: SubscriptionParams, o?: RequestOptions): Promise<ExpressRouteServiceProviderListResult>;
  expressRouteCircuitsList(p: ResourceGroupParams, o?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  expressRouteCircuitsGet(p: CircuitParams, o?: RequestOptions): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsCreateOrUpdate(p: CircuitParams, body: ExpressRouteCircuit, o?: RequestOptions): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsUpdateTags(p: CircuitParams, body: TagsObject, o?: RequestOptions): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsDelete(p: CircuitParams, o?: RequestOptions): Promise<undefined>;
  expressRouteCircuitAuthorizationsList(p: CircuitParams, o?: RequestOptions): Promise<AuthorizationListResult>;
  expressRouteCircuitAuthorizationsGet(p: AuthorizationParams, o?: RequestOptions): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsCreateOrUpdate(p: AuthorizationParams, body: ExpressRouteCircuitAuthorization, o?: RequestOptions): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsDelete(p: AuthorizationParams, o?: RequestOptions): Promise<undefined>;
  expressRouteCircuitPeeringsList(p: CircuitParams, o?: RequestOptions): Promise<ExpressRouteCircuitPeeringListResult>;
  expressRouteCircuitPeeringsGet(p: PeeringParams, o?: RequestOptions): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsCreateOrUpdate(p: PeeringParams, body: ExpressRouteCircuitPeering, o?: RequestOptions): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsDelete(p: PeeringParams, o?: RequestOptions): Promise<undefined>;
  expressRouteCircuitsListArpTable(p: DevicePathParams, o?: RequestOptions): Promise<ExpressRouteCircuitsArpTableListResult>;
  expressRouteCircuitConnectionsList(p: PeeringParams, o?: RequestOptions): Promise<ExpressRouteCircuitConnectionListResult>;
  expressRouteCircuitConnectionsGet(p: ConnectionParams, o?: RequestOptions): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsCreateOrUpdate(p: ConnectionParams, body: ExpressRouteCircuitConnection, o?: RequestOptions): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsDelete(p: ConnectionParams, o?: RequestOptions): Promise<undefined>;
  peerExpressRouteCircuitConnectionsList(p: PeeringParams, o?: RequestOptions): Promise<PeerExpressRouteCircuitConnectionListResult>;
  peerExpressRouteCircuitConnectionsGet(p: PeerConnectionParams, o?: RequestOptions): Promise<PeerExpressRouteCircuitConnection>;
  expressRouteCircuitsListRoutesTable(p: DevicePathParams, o?: RequestOptions): Promise<ExpressRouteCircuitsRoutesTableListResult>;
  expressRouteCircuitsListRoutesTableSummary(p: DevicePathParams, o?: RequestOptions): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult>;
  expressRouteCircuitsGetPeeringStats(p: PeeringParams, o?: RequestOptions): Promise<ExpressRouteCircuitStats>;
  expressRouteCircuitsGetStats(p: CircuitParams, o?: RequestOptions): Promise<ExpressRouteCircuitStats>;
}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  static {
    const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of ROUTES) {
      const hasBody = method === "PUT" || method === "PATCH";
      proto[methodName(operationId)] = function op(
        this: OrchidClient,
        params: Params,
        first?: unknown,
        second?: RequestOptions
      ): Promise<unknown> {
        return this.request(
          method,
          fill(path, params),
          { "api-version": params.apiVersion ?? this.apiVersion },
          hasBody ? first : undefined,
          (hasBody ? second : (first as RequestOptions | undefined)) ?? {}
        );
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(base);
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken === undefined ? undefined : headerValue(options.accessToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    if (path.startsWith("//")) {
      throw new Error("Protocol-relative path blocked");
    }
    if (unsafePath(path)) {
      throw new Error("Path traversal blocked");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE.test(key) || value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, queryValue(value, key));
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    const extraHeaders = Object.entries(this.headers).map(
      ([key, value]) => [headerName(key), headerValue(value)] as const
    );

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      if (options.signal?.aborted) {
        throw new AbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extraHeaders) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
        const status = response.status;
        if (canRetry && (status === 429 || status === 502 || status === 503 || status === 504)) {
          const header = (response.headers.get("Retry-After") ?? "").trim();
          const retryAfter = /^\d+$/.test(header) ? Number(header) : 0;
          await sleep(
            retryAfter > 0 ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS) : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new AbortError();
        }
        const failure = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (canRetry) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw failure;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
