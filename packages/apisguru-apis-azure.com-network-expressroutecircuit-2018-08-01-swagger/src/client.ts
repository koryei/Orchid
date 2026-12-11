/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit Network API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is a single row of one compact route table and each public
 * method is a one-line delegate, which keeps the minified bundle tiny.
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

/** Resource tags as accepted by Azure Resource Manager. */
export type Tags = Record<string, string>;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData";
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic";
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly bandwidthInGbps?: number;
  readonly circuitProvisioningState?: string;
  readonly expressRoutePort?: SubResource;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning";
  readonly stag?: number;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitProperties;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly authorizationKey?: string;
    readonly authorizationUseStatus?: "Available" | "InUse";
    readonly provisioningState?: string;
  };
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringProperties;
}

/** Specifies the peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?:
    | "NotConfigured"
    | "Configuring"
    | "Configured"
    | "ValidationNeeded";
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration of a circuit peering. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly routeFilter?: SubResource;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled";
}

/** Express Route Circuit Connection in an ExpressRouteCircuitPeering resource. */
export interface ExpressRouteCircuitConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authorizationKey?: string;
    readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
    readonly expressRouteCircuitPeering?: SubResource;
    readonly peerExpressRouteCircuitPeering?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Stats associated with a peering or a circuit. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringProperties {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly expressRouteConnection?: SubResource;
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

/** Response for ListExpressRouteCircuit API service call. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** A ExpressRouteResourceProvider object. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: {
    readonly bandwidthsOffered?: readonly { offerName?: string; valueInMbps?: number }[];
    readonly peeringLocations?: readonly string[];
    readonly provisioningState?: string;
  };
}

/** Response for the ListExpressRouteServiceProvider API service call. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** Response for ListAuthorizations API service call. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Response for ListPeering API service call. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** ARP table entry of an ExpressRoute circuit. */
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

/** Routes table entry of an ExpressRoute circuit. */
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

/** Routes table summary entry of an ExpressRoute circuit. */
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

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Async bearer-token provider used for OAuth refresh. Concurrent requests share a
   * single in-flight refresh (single-flight), so a token is never refreshed twice at once.
   */
  getAccessToken?: () => Promise<string>;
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

/** Query options accepted by every operation. */
export interface QueryParams {
  apiVersion?: string;
}

/** Path parameters of subscription-scoped operations. */
export interface SubscriptionParams extends QueryParams {
  subscriptionId: string;
}

/** Path parameters of resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying one ExpressRoute circuit. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Path parameters identifying one circuit authorization. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Path parameters identifying one circuit peering. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Path parameters identifying one circuit connection. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Path parameters identifying a peering device endpoint. */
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

/** Error raised when a request is aborted (caller signal or per-attempt timeout). */
export class AbortError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "AbortError";
    this.timedOut = timedOut;
  }
}

const S = "/subscriptions/{subscriptionId}";
const N = "/providers/Microsoft.Network";
const C = `${S}/resourceGroups/{resourceGroupName}${N}/expressRouteCircuits`;
const X = `${C}/{circuitName}`;
const P = `${X}/peerings/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${S}${N}/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${S}${N}/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", C, "ExpressRouteCircuits_List"],
  ["DELETE", X, "ExpressRouteCircuits_Delete"],
  ["GET", X, "ExpressRouteCircuits_Get"],
  ["PATCH", X, "ExpressRouteCircuits_UpdateTags"],
  ["PUT", X, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${X}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", `${X}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", `${X}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", `${X}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${X}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", P, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", P, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", P, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["POST", `${P}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  ["DELETE", `${P}/connections/{connectionName}`, "ExpressRouteCircuitConnections_Delete"],
  ["GET", `${P}/connections/{connectionName}`, "ExpressRouteCircuitConnections_Get"],
  ["PUT", `${P}/connections/{connectionName}`, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  ["POST", `${P}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  ["POST", `${P}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  ["GET", `${P}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  ["GET", `${X}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-08-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const POLLUTION = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PARAM_NAME = /^[A-Za-z0-9_-]+$/;

function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

function segment(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("..")) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function expand(template: string, params: Record<string, unknown>): string {
  return template
    .split("/")
    .map((part) => (part.startsWith("{") ? segment(params[part.slice(1, -1)], part.slice(1, -1)) : part))
    .join("/");
}

function baseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials in base URL are not allowed");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return url;
}

function cleanKey(key: string, where: string): void {
  if (POLLUTION.has(key)) {
    throw new Error(`Prototype pollution key rejected in ${where}: ${key}`);
  }
}

/**
 * Deep-scan a value for prototype-pollution keys, cycles and pathological nesting
 * before it is serialized or merged into anything.
 */
export function assertSafePayload(value: unknown, where = "payload"): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    if (node === null || typeof node !== "object") {
      return;
    }
    if (depth > 32) {
      throw new Error(`Payload nesting too deep in ${where}`);
    }
    nodes += 1;
    if (nodes > 20_000) {
      throw new Error(`Payload too large in ${where}`);
    }
    if (seen.has(node)) {
      throw new Error(`Cyclic payload rejected in ${where}`);
    }
    seen.add(node);
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item, depth + 1));
      return;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      cleanKey(key, where);
      walk(record[key], depth + 1);
    }
  };
  walk(value, 0);
}

function wait(ms: number): Promise<void> {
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
 * Typed client for the Azure ExpressRoute Circuit Network API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.version = options.apiVersion ?? API_VERSION;
    this.token = options.accessToken;
    this.provider = options.getAccessToken;
    this.extraHeaders = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be a single-slash absolute path");
    }
    if (/[\\\u0000-\u001f\u007f]/.test(path) || path.includes("..")) {
      throw new Error("Illegal characters in endpoint path");
    }
    const origin = baseUrl(this.baseUrl.replace(/\/$/, ""));
    const url = new URL(origin.origin + path);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      cleanKey(key, "query parameters");
      if (!PARAM_NAME.test(key)) {
        throw new Error(`Invalid query parameter name: ${key.slice(0, 64)}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL.test(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  expressRouteCircuitsListAll(p: SubscriptionParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitListResult>("GET", `${S}${N}/expressRouteCircuits`, p, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  expressRouteServiceProvidersList(p: SubscriptionParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteServiceProviderListResult>("GET", `${S}${N}/expressRouteServiceProviders`, p, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  expressRouteCircuitsList(p: ResourceGroupParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitListResult>("GET", C, p, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  expressRouteCircuitsGet(p: CircuitParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuit>("GET", X, p, undefined, o);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  expressRouteCircuitsCreateOrUpdate(p: CircuitParams, body: ExpressRouteCircuit, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuit>("PUT", X, p, body, o);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  expressRouteCircuitsUpdateTags(p: CircuitParams, body: TagsObject, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuit>("PATCH", X, p, body, o);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  expressRouteCircuitsDelete(p: CircuitParams, o: RequestOptions = {}) {
    return this.call<void>("DELETE", X, p, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  expressRouteCircuitsGetStats(p: CircuitParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitStats>("GET", `${X}/stats`, p, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  expressRouteCircuitAuthorizationsList(p: CircuitParams, o: RequestOptions = {}) {
    return this.call<AuthorizationListResult>("GET", `${X}/authorizations`, p, undefined, o);
  }

  /** `GET .../authorizations/{authorizationName}` */
  expressRouteCircuitAuthorizationsGet(p: AuthorizationParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitAuthorization>("GET", `${X}/authorizations/{authorizationName}`, p, undefined, o);
  }

  /** `PUT .../authorizations/{authorizationName}` */
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    p: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization,
    o: RequestOptions = {}
  ) {
    return this.call<ExpressRouteCircuitAuthorization>("PUT", `${X}/authorizations/{authorizationName}`, p, body, o);
  }

  /** `DELETE .../authorizations/{authorizationName}` */
  expressRouteCircuitAuthorizationsDelete(p: AuthorizationParams, o: RequestOptions = {}) {
    return this.call<void>("DELETE", `${X}/authorizations/{authorizationName}`, p, undefined, o);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  expressRouteCircuitPeeringsList(p: CircuitParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitPeeringListResult>("GET", `${X}/peerings`, p, undefined, o);
  }

  /** `GET .../peerings/{peeringName}` */
  expressRouteCircuitPeeringsGet(p: PeeringParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitPeering>("GET", P, p, undefined, o);
  }

  /** `PUT .../peerings/{peeringName}` */
  expressRouteCircuitPeeringsCreateOrUpdate(p: PeeringParams, body: ExpressRouteCircuitPeering, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitPeering>("PUT", P, p, body, o);
  }

  /** `DELETE .../peerings/{peeringName}` */
  expressRouteCircuitPeeringsDelete(p: PeeringParams, o: RequestOptions = {}) {
    return this.call<void>("DELETE", P, p, undefined, o);
  }

  /** `GET .../peerings/{peeringName}/stats` */
  expressRouteCircuitsGetPeeringStats(p: PeeringParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitStats>("GET", `${P}/stats`, p, undefined, o);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  expressRouteCircuitsListArpTable(p: DevicePathParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitsArpTableListResult>("POST", `${P}/arpTables/{devicePath}`, p, undefined, o);
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  expressRouteCircuitsListRoutesTable(p: DevicePathParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitsRoutesTableListResult>("POST", `${P}/routeTables/{devicePath}`, p, undefined, o);
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  expressRouteCircuitsListRoutesTableSummary(p: DevicePathParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitsRoutesTableSummaryListResult>(
      "POST",
      `${P}/routeTablesSummary/{devicePath}`,
      p,
      undefined,
      o
    );
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}` */
  expressRouteCircuitConnectionsGet(p: ConnectionParams, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitConnection>("GET", `${P}/connections/{connectionName}`, p, undefined, o);
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}` */
  expressRouteCircuitConnectionsCreateOrUpdate(p: ConnectionParams, body: ExpressRouteCircuitConnection, o: RequestOptions = {}) {
    return this.call<ExpressRouteCircuitConnection>("PUT", `${P}/connections/{connectionName}`, p, body, o);
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}` */
  expressRouteCircuitConnectionsDelete(p: ConnectionParams, o: RequestOptions = {}) {
    return this.call<void>("DELETE", `${P}/connections/{connectionName}`, p, undefined, o);
  }

  private async call<T>(
    method: string,
    template: string,
    p: QueryParams,
    body: unknown,
    o: RequestOptions
  ): Promise<T> {
    const path = expand(template, p as unknown as Record<string, unknown>);
    return this.request<T>(method, path, { "api-version": p.apiVersion ?? this.version }, body, o);
  }

  /** Remove every known secret from a string before it can reach an error message. */
  private redact(text: string, secret: string | undefined): string {
    return secret === undefined || secret.length === 0 ? text : text.split(secret).join("[REDACTED]");
  }

  /** Resolve the bearer token, coalescing concurrent OAuth refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.provider === undefined) {
      return undefined;
    }
    if (this.refresh === null) {
      this.refresh = this.provider().finally(() => {
        this.refresh = null;
      });
    }
    return this.refresh;
  }

  /**
   * Run one fetch attempt with its own timeout controller, distinguishing a
   * per-attempt timeout (transient, retryable) from a caller abort (final).
   */
  private async attempt(
    url: URL,
    method: string,
    body: unknown,
    bearer: string | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeout);
    const caller = options.signal;
    const forward = (): void => controller.abort();
    caller?.addEventListener("abort", forward, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.extraHeaders)) {
        headers.set(headerName(key), headerValue(value));
      }
      headers.set("Accept", "application/json");
      if (bearer !== undefined && bearer.length > 0) {
        headers.set("Authorization", `Bearer ${headerValue(bearer)}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }
      return await this.fetchFn(url, init);
    } catch (error) {
      if (caller?.aborted === true) {
        throw new AbortError("Request aborted by caller signal", false);
      }
      if (timedOut || controller.signal.aborted) {
        throw new AbortError(`Request timed out after ${this.timeout}ms`, true);
      }
      const message = error instanceof Error ? error.message : "request failed";
      throw new Error(this.redact(message, bearer));
    } finally {
      clearTimeout(timer);
      caller?.removeEventListener("abort", forward);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafePayload(body, "request body");
    }
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headerName(key);
      headerValue(value);
    }
    if (options.signal?.aborted === true) {
      throw new AbortError("Request aborted by caller signal", false);
    }
    const bearer = this.token ?? (await this.resolveToken());
    let lastError: Error = new Error(`Request failed: ${method} ${path}`);

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      try {
        const response = await this.attempt(url, method, body, bearer, options);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await wait(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`, bearer),
          response.status,
          parsed
        );
      } catch (error) {
        // A caller abort is final; a timeout is transient and may be retried.
        if (error instanceof AbortError && !error.timedOut) {
          throw error;
        }
        if (error instanceof ApiError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "request failed";
        lastError = new Error(this.redact(message, bearer));
        if (attempt < this.retries) {
          await wait(this.delay * (attempt + 1));
          continue;
        }
        throw lastError;
      }
    }

    throw lastError;
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw === null) {
      return this.delay * (attempt + 1);
    }
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    const date = Date.parse(raw);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), 2_000);
    }
    return this.delay * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
