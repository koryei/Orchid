/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Network
 * ExpressRouteCircuit resource provider (api-version 2019-08-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact table; methods are installed from it.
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

/** Provisioning state reported by Azure Resource Manager. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Service provider provisioning state of a circuit. */
export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

/** Peering type of an ExpressRoute circuit peering. */
export type ExpressRoutePeeringType =
  | "AzurePublicPeering"
  | "AzurePrivatePeering"
  | "MicrosoftPeering";

/** Enabled/disabled state of an ExpressRoute peering. */
export type ExpressRoutePeeringState = "Disabled" | "Enabled";

/** Express Route Circuit connection state. */
export type CircuitConnectionStatus = "Connected" | "Connecting" | "Disconnected";

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  name?: string;
  tier?: "Standard" | "Premium" | "Basic" | "Local";
  family?: "UnlimitedData" | "MeteredData";
}

/** Statistics associated with a circuit or peering. */
export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    authorizationKey?: string;
    authorizationUseStatus?: "Available" | "InUse";
    provisioningState?: ProvisioningState;
  };
}

/** Peering configuration of a Microsoft peering. */
export interface ExpressRouteCircuitPeeringConfig {
  advertisedPublicPrefixes?: readonly string[];
  advertisedCommunities?: readonly string[];
  advertisedPublicPrefixesState?:
    | "NotConfigured"
    | "Configuring"
    | "Configured"
    | "ValidationNeeded";
  customerASN?: number;
  legacyMode?: number;
  routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  routeFilter?: SubResource;
  state?: "Disabled" | "Enabled";
}

/** Express Route Circuit Connection resource. */
export interface ExpressRouteCircuitConnection extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    authorizationKey?: string;
    circuitConnectionStatus?: CircuitConnectionStatus;
    expressRouteCircuitPeering?: SubResource;
    peerExpressRouteCircuitPeering?: SubResource;
    provisioningState?: ProvisioningState;
  };
}

/** Peer Express Route Circuit Connection resource. */
export interface PeerExpressRouteCircuitConnection extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    authResourceGuid?: string;
    circuitConnectionStatus?: CircuitConnectionStatus;
    connectionName?: string;
    expressRouteCircuitPeering?: SubResource;
    peerExpressRouteCircuitPeering?: SubResource;
    provisioningState?: ProvisioningState;
  };
}

/** Properties of an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitPeeringProperties {
  azureASN?: number;
  peerASN?: number;
  peeringType?: ExpressRoutePeeringType;
  state?: ExpressRoutePeeringState;
  vlanId?: number;
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  primaryAzurePort?: string;
  secondaryAzurePort?: string;
  sharedKey?: string;
  gatewayManagerEtag?: string;
  lastModifiedBy?: string;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  expressRouteConnection?: SubResource;
  routeFilter?: SubResource;
  stats?: ExpressRouteCircuitStats;
  provisioningState?: ProvisioningState;
  connections?: readonly ExpressRouteCircuitConnection[];
  peeredConnections?: readonly PeerExpressRouteCircuitConnection[];
}

/** Peering in an ExpressRoute circuit. */
export interface ExpressRouteCircuitPeering extends SubResource {
  name?: string;
  type?: string;
  etag?: string;
  properties?: ExpressRouteCircuitPeeringProperties;
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
  allowClassicOperations?: boolean;
  circuitProvisioningState?: string;
  serviceKey?: string;
  serviceProviderNotes?: string;
  serviceProviderProvisioningState?: ServiceProviderProvisioningState;
  serviceProviderProperties?: {
    peeringLocation?: string;
    serviceProviderName?: string;
    bandwidthInMbps?: number;
  };
  expressRoutePort?: SubResource;
  bandwidthInGbps?: number;
  globalReachEnabled?: boolean;
  gatewayManagerEtag?: string;
  stag?: number;
  peerings?: readonly ExpressRouteCircuitPeering[];
  authorizations?: readonly ExpressRouteCircuitAuthorization[];
  provisioningState?: ProvisioningState;
}

/** ExpressRoute circuit resource. */
export interface ExpressRouteCircuit extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  sku?: ExpressRouteCircuitSku;
  properties?: ExpressRouteCircuitProperties;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: {
    peeringLocations?: readonly string[];
    bandwidthsOffered?: readonly { offerName?: string; valueInMbps?: number }[];
    provisioningState?: ProvisioningState;
  };
}

/** One ARP table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

/** One routes table entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTable {
  network?: string;
  nextHop?: string;
  path?: string;
  weight?: number;
  locPrf?: string;
}

/** One routes table summary entry of an ExpressRoute circuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  neighbor?: string;
  v?: number;
  as?: number;
  upDown?: string;
  statePfxRcd?: string;
}

/** Azure list envelope with an optional continuation link. */
export interface ListResult<T> {
  value?: readonly T[];
  nextLink?: string;
}

/** ARP table list envelope. */
export type ExpressRouteArpTableListResult = ListResult<ExpressRouteCircuitArpTable>;

/** Routes table list envelope. */
export type ExpressRouteRoutesTableListResult = ListResult<ExpressRouteCircuitRoutesTable>;

/** Routes table summary list envelope. */
export type ExpressRouteRoutesTableSummaryListResult =
  ListResult<ExpressRouteCircuitRoutesTableSummary>;

/** Tags object accepted by patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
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
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Client API version query parameter, defaults to the client version. */
  apiVersion?: string;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parameters accepted by subscription-scoped operations. */
export interface SubscriptionCall extends CallOptions {
  subscriptionId: string;
}

/** Parameters accepted by resource-group-scoped operations. */
export interface ResourceGroupCall extends SubscriptionCall {
  resourceGroupName: string;
}

/** Parameters accepted by circuit-scoped operations. */
export interface CircuitCall extends ResourceGroupCall {
  circuitName: string;
}

/** Parameters accepted by circuit authorization operations. */
export interface AuthorizationCall extends CircuitCall {
  authorizationName: string;
}

/** Parameters accepted by circuit peering operations. */
export interface PeeringCall extends CircuitCall {
  peeringName: string;
}

/** Parameters accepted by circuit connection operations. */
export interface ConnectionCall extends PeeringCall {
  connectionName: string;
}

/** Parameters accepted by device-path operations. */
export interface DeviceCall extends PeeringCall {
  devicePath: string;
}

/** Typed surface installed onto {@link OrchidClient} from the operation table. */
export interface OrchidApi {
  expressRouteCircuitsListAll(params: SubscriptionCall): Promise<ListResult<ExpressRouteCircuit>>;
  expressRouteServiceProvidersList(
    params: SubscriptionCall
  ): Promise<ListResult<ExpressRouteServiceProvider>>;
  expressRouteCircuitsList(params: ResourceGroupCall): Promise<ListResult<ExpressRouteCircuit>>;
  expressRouteCircuitsDelete(params: CircuitCall): Promise<void>;
  expressRouteCircuitsGet(params: CircuitCall): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsUpdateTags(
    params: CircuitCall,
    body: TagsObject
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitsCreateOrUpdate(
    params: CircuitCall,
    body: ExpressRouteCircuit
  ): Promise<ExpressRouteCircuit>;
  expressRouteCircuitAuthorizationsList(
    params: CircuitCall
  ): Promise<ListResult<ExpressRouteCircuitAuthorization>>;
  expressRouteCircuitAuthorizationsDelete(params: AuthorizationCall): Promise<void>;
  expressRouteCircuitAuthorizationsGet(
    params: AuthorizationCall
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationCall,
    body: ExpressRouteCircuitAuthorization
  ): Promise<ExpressRouteCircuitAuthorization>;
  expressRouteCircuitPeeringsList(
    params: CircuitCall
  ): Promise<ListResult<ExpressRouteCircuitPeering>>;
  expressRouteCircuitPeeringsDelete(params: PeeringCall): Promise<void>;
  expressRouteCircuitPeeringsGet(params: PeeringCall): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringCall,
    body: ExpressRouteCircuitPeering
  ): Promise<ExpressRouteCircuitPeering>;
  expressRouteCircuitsListArpTable(params: DeviceCall): Promise<ExpressRouteArpTableListResult>;
  expressRouteCircuitConnectionsList(
    params: PeeringCall
  ): Promise<ListResult<ExpressRouteCircuitConnection>>;
  expressRouteCircuitConnectionsDelete(params: ConnectionCall): Promise<void>;
  expressRouteCircuitConnectionsGet(
    params: ConnectionCall
  ): Promise<ExpressRouteCircuitConnection>;
  expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionCall,
    body: ExpressRouteCircuitConnection
  ): Promise<ExpressRouteCircuitConnection>;
  peerExpressRouteCircuitConnectionsList(
    params: PeeringCall
  ): Promise<ListResult<PeerExpressRouteCircuitConnection>>;
  peerExpressRouteCircuitConnectionsGet(
    params: ConnectionCall
  ): Promise<PeerExpressRouteCircuitConnection>;
  expressRouteCircuitsListRoutesTable(
    params: DeviceCall
  ): Promise<ExpressRouteRoutesTableListResult>;
  expressRouteCircuitsListRoutesTableSummary(
    params: DeviceCall
  ): Promise<ExpressRouteRoutesTableSummaryListResult>;
  expressRouteCircuitsGetPeeringStats(params: PeeringCall): Promise<ExpressRouteCircuitStats>;
  expressRouteCircuitsGetStats(params: CircuitCall): Promise<ExpressRouteCircuitStats>;
}

/** Path building blocks shared by the operation table. */
const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const N = "/providers/Microsoft.Network";
const C = `${R}${N}/expressRouteCircuits`;
const P = `${C}/{circuitName}`;
const E = `${P}/peerings`;
const G = `${E}/{peeringName}`;

/** `METHOD path` and `operationId` for 100% of the OpenAPI document. */
const OPS: readonly (readonly [string, string])[] = [
  [`GET ${S}${N}/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  [`GET ${S}${N}/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  [`GET ${C}`, "ExpressRouteCircuits_List"],
  [`DELETE ${P}`, "ExpressRouteCircuits_Delete"],
  [`GET ${P}`, "ExpressRouteCircuits_Get"],
  [`PATCH ${P}`, "ExpressRouteCircuits_UpdateTags"],
  [`PUT ${P}`, "ExpressRouteCircuits_CreateOrUpdate"],
  [`GET ${P}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  [`DELETE ${P}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Delete"],
  [`GET ${P}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Get"],
  [`PUT ${P}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  [`GET ${E}`, "ExpressRouteCircuitPeerings_List"],
  [`DELETE ${G}`, "ExpressRouteCircuitPeerings_Delete"],
  [`GET ${G}`, "ExpressRouteCircuitPeerings_Get"],
  [`PUT ${G}`, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  [`POST ${G}/arpTables/{devicePath}`, "ExpressRouteCircuits_ListArpTable"],
  [`GET ${G}/connections`, "ExpressRouteCircuitConnections_List"],
  [`DELETE ${G}/connections/{connectionName}`, "ExpressRouteCircuitConnections_Delete"],
  [`GET ${G}/connections/{connectionName}`, "ExpressRouteCircuitConnections_Get"],
  [`PUT ${G}/connections/{connectionName}`, "ExpressRouteCircuitConnections_CreateOrUpdate"],
  [`GET ${G}/peerConnections`, "PeerExpressRouteCircuitConnections_List"],
  [`GET ${G}/peerConnections/{connectionName}`, "PeerExpressRouteCircuitConnections_Get"],
  [`POST ${G}/routeTables/{devicePath}`, "ExpressRouteCircuits_ListRoutesTable"],
  [`POST ${G}/routeTablesSummary/{devicePath}`, "ExpressRouteCircuits_ListRoutesTableSummary"],
  [`GET ${G}/stats`, "ExpressRouteCircuits_GetPeeringStats"],
  [`GET ${P}/stats`, "ExpressRouteCircuits_GetStats"],
];

/** Split one `METHOD path` row into its two halves. */
function splitRow(row: string): [string, string] {
  const at = row.indexOf(" ");
  return [row.slice(0, at), row.slice(at + 1)];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([row, operationId]) => {
  const [method, path] = splitRow(row);
  return { method, path, operationId };
});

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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);
const DANGEROUS_PATH_SEGMENTS = new Set<string>([".", ".."]);
const MAX_ERROR_BODY_CHARS = 4096;
const MAX_POLLUTION_DEPTH = 64;
const MAX_RETRY_AFTER_MS = 2_000;

/** Reject CR/LF and NUL in a header name or value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate one path parameter against traversal and origin-override payloads. */
export function sanitizePathParam(name: string, raw: string): string {
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${name}`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("://") || decoded.startsWith("//") || decoded.startsWith("\\\\")) {
    throw new Error(`Origin override rejected in path parameter: ${name}`);
  }
  for (const segment of decoded.split(/[\\/]+/)) {
    if (DANGEROUS_PATH_SEGMENTS.has(segment)) {
      throw new Error(`Path traversal rejected in path parameter: ${name}`);
    }
  }
  return encodeURIComponent(raw);
}

/** Reject prototype-polluting keys anywhere inside a value. */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_POLLUTION_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution rejected: ${key}`);
    }
    assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
  }
}

function fillPath(template: string, params: object): string {
  const record = params as Record<string, unknown>;
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = record[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return sanitizePathParam(name, String(value));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAbortError(error: unknown): boolean {
  if (error instanceof Error) {
    return error.name === "AbortError" || /abort/i.test(error.message);
  }
  return false;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, MAX_ERROR_BODY_CHARS));
    }
    return text.slice(0, MAX_ERROR_BODY_CHARS);
  }
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit resource provider.
 *
 * Every operation method is installed from {@link SDK_ENDPOINTS}, so the
 * implementation stays one generic request path plus one compact table.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: sub });
 */
export interface OrchidClient extends OrchidApi {}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    const extraHeaders = options.headers ?? {};
    for (const [key, value] of Object.entries(extraHeaders)) {
      sanitizeHeaderValue(key);
      sanitizeHeaderValue(value);
    }
    this.headers = extraHeaders;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    installOperations(this);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseOrigin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution rejected: ${key}`);
      }
      if (/[\r\n]/.test(key)) {
        throw new Error("Invalid CRLF sequence in query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Generic request path shared by every operation method. */
  private async request<T>(
    method: string,
    template: string,
    params: object,
    body: unknown
  ): Promise<T> {
    const call = params as CallOptions;
    const path = fillPath(template, params);
    const apiVersion = call.apiVersion ?? this.apiVersion;
    if (/[\r\n]/.test(apiVersion)) {
      throw new Error("Invalid CRLF sequence in api-version");
    }
    const url = this.buildUrl(path, { "api-version": apiVersion });
    if (body !== undefined) {
      assertNoPrototypePollution(body);
    }
    const signal = call.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
        if (isAbortError(error) && signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Install one bound method per table row, named after its operationId. */
function installOperations(client: OrchidClient): void {
  const target = client as unknown as Record<string, unknown>;
  for (const [row, operationId] of OPS) {
    const [method, path] = splitRow(row);
    const [group = "", operation = ""] = operationId.split("_");
    const name = group.replace(/^./, (first) => first.toLowerCase()) + operation;
    target[name] = (params: object, body?: unknown): Promise<unknown> =>
      (client as unknown as {
        request: (m: string, p: string, q: object, b: unknown) => Promise<unknown>;
      }).request(method, path, params, body);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
