const ARM = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = "/connections/{virtualNetworkGatewayConnectionName}";
const G = "/virtualNetworkGateways/{virtualNetworkGatewayName}";
const L = "/localNetworkGateways/{localNetworkGatewayName}";
const NC = "VirtualNetworkGatewayConnections_";
const NG = "VirtualNetworkGateways_";
const NL = "LocalNetworkGateways_";

/** One route: `[method, path suffix after ARM, operationId, returns text?]`. */
type Route = readonly [string, string, string, boolean?];

const ROUTES: readonly Route[] = [
  ["GET", "/connections", NC + "List"],
  ["DELETE", C, NC + "Delete"],
  ["GET", C, NC + "Get"],
  ["PATCH", C, NC + "UpdateTags"],
  ["PUT", C, NC + "CreateOrUpdate"],
  ["GET", C + "/sharedkey", NC + "GetSharedKey"],
  ["PUT", C + "/sharedkey", NC + "SetSharedKey"],
  ["POST", C + "/sharedkey/reset", NC + "ResetSharedKey"],
  ["POST", C + "/startPacketCapture", NC + "StartPacketCapture", true],
  ["POST", C + "/stopPacketCapture", NC + "StopPacketCapture", true],
  ["POST", C + "/vpndeviceconfigurationscript", NG + "VpnDeviceConfigurationScript", true],
  ["GET", "/localNetworkGateways", NL + "List"],
  ["DELETE", L, NL + "Delete"],
  ["GET", L, NL + "Get"],
  ["PATCH", L, NL + "UpdateTags"],
  ["PUT", L, NL + "CreateOrUpdate"],
  ["GET", "/virtualNetworkGateways", NG + "List"],
  ["DELETE", G, NG + "Delete"],
  ["GET", G, NG + "Get"],
  ["PATCH", G, NG + "UpdateTags"],
  ["PUT", G, NG + "CreateOrUpdate"],
  ["GET", G + "/connections", NG + "ListConnections"],
  ["POST", G + "/generatevpnclientpackage", NG + "Generatevpnclientpackage", true],
  ["POST", G + "/generatevpnprofile", NG + "GenerateVpnProfile", true],
  ["POST", G + "/getAdvertisedRoutes", NG + "GetAdvertisedRoutes"],
  ["POST", G + "/getBgpPeerStatus", NG + "GetBgpPeerStatus"],
  ["POST", G + "/getLearnedRoutes", NG + "GetLearnedRoutes"],
  ["POST", G + "/getVpnClientConnectionHealth", NG + "GetVpnclientConnectionHealth"],
  ["POST", G + "/getvpnclientipsecparameters", NG + "GetVpnclientIpsecParameters"],
  ["POST", G + "/getvpnprofilepackageurl", NG + "GetVpnProfilePackageUrl", true],
  ["POST", G + "/reset", NG + "Reset"],
  ["POST", G + "/resetvpnclientsharedkey", NG + "ResetVpnClientSharedKey"],
  ["POST", G + "/setvpnclientipsecparameters", NG + "SetVpnclientIpsecParameters"],
  ["POST", G + "/startPacketCapture", NG + "StartPacketCapture", true],
  ["POST", G + "/stopPacketCapture", NG + "StopPacketCapture", true],
  ["POST", G + "/supportedvpndevices", NG + "SupportedVpnDevices", true],
];

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, suffix, operationId]) => ({
  method,
  path: ARM + suffix,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** Tags payload used by the PATCH tag operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Address space of a virtual network or gateway. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
}

/** Reference to a virtual network or local network gateway. */
export interface VirtualNetworkConnectionGatewayReference {
  id: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends ArmResource {
  properties?: {
    privateIPAllocationMethod?: string;
    provisioningState?: string;
    publicIPAddress?: { id?: string };
    subnet?: { id?: string };
  };
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  name?: string;
  tier?: string;
  capacity?: number;
}

/** An IPSec policy for a gateway connection. */
export interface IpsecPolicy {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

/** Root certificate of a VPN client. */
export interface VpnClientRootCertificate extends ArmResource {
  properties?: { publicCertData: string; provisioningState?: string };
}

/** Revoked certificate of a VPN client. */
export interface VpnClientRevokedCertificate extends ArmResource {
  properties?: { thumbprint?: string; provisioningState?: string };
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  vpnClientAddressPool?: AddressSpace;
  vpnClientRootCertificates?: VpnClientRootCertificate[];
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientProtocols?: string[];
  vpnClientIpsecPolicies?: IpsecPolicy[];
  radiusServerAddress?: string;
  radiusServerSecret?: string;
  aadAudience?: string;
  aadIssuer?: string;
  aadTenant?: string;
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
  gatewayType?: string;
  vpnType?: string;
  vpnGatewayGeneration?: string;
  enableBgp?: boolean;
  activeActive?: boolean;
  gatewayDefaultSite?: { id?: string };
  sku?: VirtualNetworkGatewaySku;
  vpnClientConfiguration?: VpnClientConfiguration;
  bgpSettings?: BgpSettings;
  customRoutes?: AddressSpace;
  resourceGuid?: string;
  provisioningState?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends ArmResource {
  properties: VirtualNetworkGatewayPropertiesFormat;
}

/** A page of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  value?: VirtualNetworkGateway[];
  nextLink?: string;
}

/** Tunnel health of a gateway connection. */
export interface TunnelConnectionHealth {
  tunnel?: string;
  connectionStatus?: string;
  ingressBytesTransferred?: number;
  egressBytesTransferred?: number;
  lastConnectionEstablishedUtcTime?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  authorizationKey?: string;
  virtualNetworkGateway1: VirtualNetworkGateway;
  virtualNetworkGateway2?: VirtualNetworkGateway;
  localNetworkGateway2?: LocalNetworkGateway;
  connectionType: string;
  connectionProtocol?: string;
  routingWeight?: number;
  sharedKey?: string;
  connectionStatus?: string;
  ingressBytesTransferred?: number;
  egressBytesTransferred?: number;
  peer?: { id?: string };
  enableBgp?: boolean;
  usePolicyBasedTrafficSelectors?: boolean;
  ipsecPolicies?: IpsecPolicy[];
  trafficSelectorPolicies?: { localAddressRanges: string[]; remoteAddressRanges: string[] }[];
  expressRouteGatewayBypass?: boolean;
  tunnelConnectionStatus?: TunnelConnectionHealth[];
  resourceGuid?: string;
  provisioningState?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends ArmResource {
  properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** A page of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  value?: VirtualNetworkGatewayConnection[];
  nextLink?: string;
}

/** A connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends ArmResource {
  properties?: Omit<VirtualNetworkGatewayConnectionPropertiesFormat, "virtualNetworkGateway1" | "localNetworkGateway2"> & {
    virtualNetworkGateway1?: VirtualNetworkConnectionGatewayReference;
    localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  };
}

/** A page of gateway connection entities. */
export interface VirtualNetworkGatewayListConnectionsResult {
  value?: VirtualNetworkGatewayConnectionListEntity[];
  nextLink?: string;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  localNetworkAddressSpace?: AddressSpace;
  gatewayIpAddress?: string;
  bgpSettings?: BgpSettings;
  resourceGuid?: string;
  provisioningState?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends ArmResource {
  properties: LocalNetworkGatewayPropertiesFormat;
}

/** A page of local network gateways. */
export interface LocalNetworkGatewayListResult {
  value?: LocalNetworkGateway[];
  nextLink?: string;
}

/** The shared key of a connection. */
export interface ConnectionSharedKey extends ArmResource {
  value: string;
}

/** The reset shared key request. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** IPSec parameters for a P2S VPN client. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

/** VPN client package generation parameters. */
export interface VpnClientParameters {
  processorArchitecture?: string;
  authenticationMethod?: string;
  radiusServerAuthCertificate?: string;
  clientRootCertificates?: string[];
}

/** Start packet capture parameters. */
export interface VpnPacketCaptureStartParameters {
  filterData?: string;
}

/** Stop packet capture parameters. */
export interface VpnPacketCaptureStopParameters {
  sasUrl?: string;
}

/** VPN device script generation parameters. */
export interface VpnDeviceScriptParameters {
  vendor?: string;
  deviceFamily?: string;
  firmwareVersion?: string;
}

/** A learned or advertised gateway route. */
export interface GatewayRoute {
  localAddress?: string;
  network?: string;
  nextHop?: string;
  sourcePeer?: string;
  origin?: string;
  asPath?: string;
  weight?: number;
}

/** A list of gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  localAddress?: string;
  neighbor?: string;
  asn?: number;
  state?: string;
  connectedDuration?: string;
  routesReceived?: number;
  messagesSent?: number;
  messagesReceived?: number;
}

/** A list of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Health detail of one VPN client connection. */
export interface VpnClientConnectionHealthDetail {
  vpnConnectionId?: string;
  vpnConnectionDuration?: number;
  vpnConnectionTime?: string;
  publicIpAddress?: string;
  privateIpAddress?: string;
  vpnUserName?: string;
  maxBandwidth?: number;
  egressPacketsTransferred?: number;
  egressBytesTransferred?: number;
  ingressPacketsTransferred?: number;
  ingressBytesTransferred?: number;
  maxPacketsPerSecond?: number;
}

/** A list of VPN client connection health details. */
export interface VpnClientConnectionHealthDetailListResult {
  value?: VpnClientConnectionHealthDetail[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a server supplied `Retry-After` hint (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Bearer token provider invoked before every attempt. Concurrent callers share
   * a single in-flight refresh (mutex) and the token is never echoed in errors.
   */
  getAccessToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Subscription-scoped selector. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Resource-group-scoped selector. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Selector for a virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Selector for a virtual network gateway. */
export interface VirtualNetworkGatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Selector for a local network gateway. */
export interface LocalNetworkGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
}

/** Any selector: the resource name is resolved from whichever one is present. */
interface Selector extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName?: string;
  virtualNetworkGatewayName?: string;
  localNetworkGatewayName?: string;
}

/** Raised for hostile input (SSRF, traversal, CRLF, pollution, oversize) and bad configuration. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Error thrown for non-2xx responses or malformed payloads. Never carries credentials. */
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

const RETRYABLE = [429, 502, 503, 504];
const FORBIDDEN_HEADERS = ["host", "content-length", "connection", "transfer-encoding"];
const BAD_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const SECRET = /(bearer\s+[\w.~+/=-]+|(?:authorizationKey|sharedKey|radiusServerSecret|sasUrl|value|token|secret|password|access_token|sig)["']?\s*[:=]\s*["']?[^"',}&\s]{3,})/gi;
const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/;
const MAX_BODY_BYTES = 1_048_576;
const MAX_RESPONSE_BYTES = 8_388_608;
const MAX_TIMER_MS = 2_147_483_647;

function fail(message: string): never {
  throw new UnsafeInputError(message);
}

/** HTTP(S) is the only scheme this SDK will ever speak. */
function isHttp(url: URL): boolean {
  return url.protocol === "https:" || url.protocol === "http:";
}

function noControl(value: string, what: string): void {
  if (CONTROL.test(value)) fail(`CTRL in ${what}`);
}

/**
 * Encode one URL path segment. Traversal markers (`../`, `%2e%2e`, `%2f`, `%5c`,
 * backslashes) and control characters are rejected before encoding, and the
 * encoded result is re-checked for dot segments, so a segment can never escape
 * the endpoint template.
 */
export function encodeSegment(value: string | number | boolean, what = "path parameter"): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 256) fail(`Bad ${what}`);
  noControl(raw, what);
  if (TRAVERSAL.test(raw)) fail(`Unsafe path parameter: ${what}`);
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("..")) fail(`Unsafe path parameter: ${what}`);
  return encoded;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name) || FORBIDDEN_HEADERS.includes(name.toLowerCase())) fail("Bad header name");
  return name;
}

function headerValue(value: string): string {
  noControl(value, "header value");
  if (value.length > 4096) fail("Long header value");
  return value;
}

function noPollution(value: unknown, depth = 0): void {
  if (depth > 32) fail("Too deep");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) noPollution(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BAD_KEYS.includes(key)) fail("Polluted payload");
    noPollution(record[key], depth + 1);
  }
}

/** Redact credentials so they can never leak through error messages or logs. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET, (_match, group: string) => {
    if (/^bearer\s/i.test(group)) {
      return "Bearer [REDACTED]";
    }
    const separator = group.search(/[:=]/);
    if (separator <= 0) {
      return "[REDACTED]";
    }
    return `${group.slice(0, separator).replace(/["']$/, "")}=[REDACTED]`;
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Clamp a delay so a hostile header can never park a request forever. */
function clampDelay(ms: number, ceiling: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(Math.round(ms), ceiling, MAX_TIMER_MS);
}

/**
 * Parse `Retry-After` in both RFC 7231 forms: delta-seconds (`"7"`) and the
 * HTTP-date form (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Invalid hints yield 0 so
 * the client falls back to exponential backoff instead of stalling.
 */
export function retryAfterMs(header: string | null, now = Date.now()): number {
  if (header === null) return 0;
  const trimmed = header.trim();
  if (trimmed.length === 0) return 0;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? seconds * 1000 : 0;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return 0;
  return Math.max(at - now, 0);
}

function parseBody(text: string, ok: boolean, isText: boolean): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) return undefined;
  if (isText) return text;
  try {
    return JSON.parse(trimmed);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, trimmed.slice(0, 512));
    return text;
  }
}

/** True when an error is an abort (caller signal or per-attempt timeout). */
function isAbort(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("name" in error)) return false;
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/** Normalize any thrown value into a redacted `Error`, preserving its name. */
function toError(error: unknown): Error {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message === error.message) return error;
    const clone = new Error(message);
    clone.name = error.name;
    return clone;
  }
  return new Error("Unknown request failure");
}

/**
 * Typed client for the Azure Virtual Network Gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.listVirtualNetworkGateways({ resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenRefresh: Promise<string> | null = null;
  private cachedToken: string | null = null;
  private tokenEpoch = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = OrchidClient.normalizeBaseUrl(options.baseUrl ?? "https://management.azure.com");
    this.apiVersion = encodeSegment(options.apiVersion ?? "2019-07-01", "api version");
    this.subscriptionId = options.subscriptionId;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[headerName(name)] = headerValue(String(value));
    }
    this.headers = headers;
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 15_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), 10);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), 10_000);
    this.maxRetryAfterMs = Math.min(Math.max(options.maxRetryAfterMs ?? 2_000, 0), 60_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.getAccessToken;
  }

  /** Reject credentials, fragments and non-HTTP(S) schemes in the configured origin. */
  static normalizeBaseUrl(raw: string): string {
    noControl(raw, "base URL");
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new UnsafeInputError("Invalid base URL");
    }
    if (!isHttp(parsed)) fail("Unsupported protocol");
    if (parsed.username || parsed.password) fail("Credentials in base URL");
    if (parsed.hash || parsed.search) fail("Query or fragment in base URL");
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || path.length > 4096) fail("Invalid path");
    noControl(path, "path");
    if (TRAVERSAL.test(path)) fail("Unsafe path");
    const base = new URL(this.baseUrl);
    const url = new URL(path.startsWith("/") ? path : `/${path}`, `${base.origin}/`);
    if (!isHttp(url) || url.origin !== base.origin) fail("SSRF blocked");
    const prefix = base.pathname === "/" ? "" : base.pathname;
    if (prefix && !url.pathname.startsWith(prefix)) fail("SSRF blocked");
    const entries = Object.entries(query ?? {});
    if (entries.length > 32) fail("Too many query parameters");
    for (const [key, value] of entries) {
      if (value !== undefined && value !== null && value !== "") {
        if (BAD_KEYS.includes(key) || !/^[A-Za-z0-9._-]{1,64}$/.test(key)) fail("Bad query key");
        const text = String(value);
        noControl(text, "query value");
        if (text.length > 512) fail("Long query value");
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Expand one route suffix (`/connections/{name}`) against its selector. */
  private pathOf(suffix: string, params: Selector): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) throw new Error("Missing required path parameter: subscriptionId");
    const named: Record<string, string | undefined> = {
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    };
    const expanded = suffix.replace(/\{(\w+)\}/g, (_template, key: string) => encodeSegment(named[key] ?? "", key));
    const sub = encodeSegment(subscriptionId, "subscriptionId");
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network${expanded}`;
  }

  /**
   * Resolve an access token with a single-flight mutex: concurrent callers share
   * one refresh so a racing rotation can neither duplicate requests nor leak a
   * stale token into a later attempt. A refresh that started before an
   * invalidation (401) never re-populates the cache, and a failed refresh always
   * releases the mutex for the next caller.
   */
  private async accessToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (!provider) return null;
    if (this.cachedToken) return this.cachedToken;
    if (this.tokenRefresh) return this.tokenRefresh;
    const epoch = this.tokenEpoch;
    const refresh = Promise.resolve()
      .then(() => provider())
      .then((token) => {
        if (typeof token !== "string" || token.length === 0) fail("Empty access token");
        noControl(token, "access token");
        if (this.tokenEpoch === epoch) this.cachedToken = token;
        return token;
      });
    this.tokenRefresh = refresh;
    const settle = (): void => {
      if (this.tokenRefresh === refresh) this.tokenRefresh = null;
    };
    refresh.then(settle, settle);
    return refresh;
  }

  /** Drop the cached token (used after an authentication failure). */
  invalidateAccessToken(): void {
    this.tokenEpoch += 1;
    this.cachedToken = null;
    this.tokenRefresh = null;
  }

  /**
   * Dispatch one route through the shared request pipeline. `async` so hostile
   * path/query input always surfaces as a rejected promise.
   */
  private async op<T>(
    index: number,
    p: Selector,
    o?: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const [method, suffix, , text] = ROUTES[index] ?? ["GET", "", ""];
    return this.request<T>(method, this.pathOf(suffix, p), query ?? {}, body, o ?? {}, text === true);
  }

  /** `GET /connections` — list every connection in a resource group. */
  listConnections(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.op(0, p, o);
  }

  /** `DELETE /connections/{name}` — delete a connection. */
  async deleteConnection(p: ConnectionParams, o?: RequestOptions): Promise<void> {
    await this.op(1, p, o);
  }

  /** `GET /connections/{name}` — get a connection. */
  getConnection(p: ConnectionParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.op(2, p, o);
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  updateConnectionTags(p: ConnectionParams, body: TagsObject, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.op(3, p, o, body);
  }

  /** `PUT /connections/{name}` — create or update a connection. */
  createOrUpdateConnection(
    p: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.op(4, p, o, body);
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  getConnectionSharedKey(p: ConnectionParams, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.op(5, p, o);
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  setConnectionSharedKey(p: ConnectionParams, body: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.op(6, p, o, body);
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the connection shared key. */
  resetConnectionSharedKey(
    p: ConnectionParams,
    body: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey> {
    return this.op(7, p, o, body);
  }

  /** `POST /connections/{name}/startPacketCapture` — start packet capture on a connection. */
  startConnectionPacketCapture(
    p: ConnectionParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(8, p, o, body);
  }

  /** `POST /connections/{name}/stopPacketCapture` — stop packet capture on a connection. */
  stopConnectionPacketCapture(
    p: ConnectionParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(9, p, o, body);
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — generate a VPN device configuration script. */
  vpnDeviceConfigurationScript(
    p: ConnectionParams,
    body: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(10, p, o, body);
  }

  /** `GET /localNetworkGateways` — list local network gateways in a resource group. */
  listLocalNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult> {
    return this.op(11, p, o);
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  async deleteLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(12, p, o);
  }

  /** `GET /localNetworkGateways/{name}` — get a local network gateway. */
  getLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway> {
    return this.op(13, p, o);
  }

  /** `PATCH /localNetworkGateways/{name}` — update local network gateway tags. */
  updateLocalNetworkGatewayTags(
    p: LocalNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.op(14, p, o, body);
  }

  /** `PUT /localNetworkGateways/{name}` — create or update a local network gateway. */
  createOrUpdateLocalNetworkGateway(
    p: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.op(15, p, o, body);
  }

  /** `GET /virtualNetworkGateways` — list virtual network gateways in a resource group. */
  listVirtualNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult> {
    return this.op(16, p, o);
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(17, p, o);
  }

  /** `GET /virtualNetworkGateways/{name}` — get a virtual network gateway. */
  getVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway> {
    return this.op(18, p, o);
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  updateVirtualNetworkGatewayTags(
    p: VirtualNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(19, p, o, body);
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  createOrUpdateVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(20, p, o, body);
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  listVirtualNetworkGatewayConnections(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.op(21, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  generateVpnClientPackage(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.op(22, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  generateVpnProfile(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.op(23, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  getAdvertisedRoutes(p: VirtualNetworkGatewayParams, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.op(24, p, o, undefined, { peer });
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  getBgpPeerStatus(p: VirtualNetworkGatewayParams, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult> {
    return this.op(25, p, o, undefined, { peer });
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  getLearnedRoutes(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.op(26, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` — P2S connection health. */
  getVpnClientConnectionHealth(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.op(27, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read the P2S IPSec parameters. */
  getVpnClientIpsecParameters(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VpnClientIPsecParameters> {
    return this.op(28, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated VPN profile package URL. */
  getVpnProfilePackageUrl(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    return this.op(29, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  resetVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(30, p, o, undefined, { gatewayVip });
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the VPN client shared key. */
  async resetVpnClientSharedKey(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(31, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set the P2S IPSec parameters. */
  setVpnClientIpsecParameters(
    p: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    o?: RequestOptions
  ): Promise<VpnClientIPsecParameters> {
    return this.op(32, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture` — start packet capture on a gateway. */
  startVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(33, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture` — stop packet capture on a gateway. */
  stopVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(34, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  supportedVpnDevices(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    return this.op(35, p, o);
  }

  /**
   * One request through the retry pipeline. Retries `429/502/503/504` and
   * network failures with `Retry-After`-aware exponential backoff, never
   * retries a caller abort, and always clears its timeout timer.
   */
  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    isText: boolean
  ): Promise<T> {
    const verb = method.toUpperCase();
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const signal = options.signal;
    if (signal?.aborted) throw new Error(`Request aborted before dispatch: ${verb} ${path}`);
    let payload: string | undefined;
    if (body !== undefined) {
      noPollution(body);
      payload = JSON.stringify(body);
      if (new TextEncoder().encode(payload).length > MAX_BODY_BYTES) fail("Body too large");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) throw toError(lastError ?? new Error("Request aborted"));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, MAX_TIMER_MS));
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        const token = await this.accessToken();
        if (token !== null) headers.set("Authorization", `Bearer ${headerValue(token)}`);
        if (payload !== undefined) headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        if ((Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) || text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body exceeds the maximum size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, isText);

        if (response.ok) return parsed as T;
        if (response.status === 401) this.invalidateAccessToken();
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const hinted = clampDelay(retryAfterMs(response.headers.get("Retry-After")), this.maxRetryAfterMs);
          const backoff = clampDelay(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs);
          await sleep(hinted > 0 ? hinted : backoff);
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${verb} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) throw error;
        lastError = error;
        if (signal?.aborted) throw toError(error);
        if (isAbort(error) && attempt >= this.maxRetries) {
          throw new Error(redactSecrets(`Request timed out after ${this.timeoutMs}ms: ${verb} ${path}`));
        }
        if (attempt < this.maxRetries) {
          await sleep(clampDelay(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs));
          continue;
        }
        throw toError(error);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw toError(lastError);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
