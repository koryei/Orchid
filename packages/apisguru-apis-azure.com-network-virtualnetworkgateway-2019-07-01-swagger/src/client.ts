/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every value that reaches a URL, a header or a request body is validated and
 * bounded so hostile input cannot escalate into SSRF, path traversal, header
 * injection, prototype pollution, resource exhaustion or credential leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ARM = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/** `[method, path suffix after ARM, operationId]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/connections", "VirtualNetworkGatewayConnections_List"],
  ["DELETE", "/connections/{virtualNetworkGatewayConnectionName}", "VirtualNetworkGatewayConnections_Delete"],
  ["GET", "/connections/{virtualNetworkGatewayConnectionName}", "VirtualNetworkGatewayConnections_Get"],
  ["PATCH", "/connections/{virtualNetworkGatewayConnectionName}", "VirtualNetworkGatewayConnections_UpdateTags"],
  ["PUT", "/connections/{virtualNetworkGatewayConnectionName}", "VirtualNetworkGatewayConnections_CreateOrUpdate"],
  ["GET", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey", "VirtualNetworkGatewayConnections_GetSharedKey"],
  ["PUT", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey", "VirtualNetworkGatewayConnections_SetSharedKey"],
  ["POST", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset", "VirtualNetworkGatewayConnections_ResetSharedKey"],
  ["POST", "/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture", "VirtualNetworkGatewayConnections_StartPacketCapture"],
  ["POST", "/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture", "VirtualNetworkGatewayConnections_StopPacketCapture"],
  ["POST", "/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript", "VirtualNetworkGateways_VpnDeviceConfigurationScript"],
  ["GET", "/localNetworkGateways", "LocalNetworkGateways_List"],
  ["DELETE", "/localNetworkGateways/{localNetworkGatewayName}", "LocalNetworkGateways_Delete"],
  ["GET", "/localNetworkGateways/{localNetworkGatewayName}", "LocalNetworkGateways_Get"],
  ["PATCH", "/localNetworkGateways/{localNetworkGatewayName}", "LocalNetworkGateways_UpdateTags"],
  ["PUT", "/localNetworkGateways/{localNetworkGatewayName}", "LocalNetworkGateways_CreateOrUpdate"],
  ["GET", "/virtualNetworkGateways", "VirtualNetworkGateways_List"],
  ["DELETE", "/virtualNetworkGateways/{virtualNetworkGatewayName}", "VirtualNetworkGateways_Delete"],
  ["GET", "/virtualNetworkGateways/{virtualNetworkGatewayName}", "VirtualNetworkGateways_Get"],
  ["PATCH", "/virtualNetworkGateways/{virtualNetworkGatewayName}", "VirtualNetworkGateways_UpdateTags"],
  ["PUT", "/virtualNetworkGateways/{virtualNetworkGatewayName}", "VirtualNetworkGateways_CreateOrUpdate"],
  ["GET", "/virtualNetworkGateways/{virtualNetworkGatewayName}/connections", "VirtualNetworkGateways_ListConnections"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage", "VirtualNetworkGateways_Generatevpnclientpackage"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile", "VirtualNetworkGateways_GenerateVpnProfile"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes", "VirtualNetworkGateways_GetAdvertisedRoutes"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus", "VirtualNetworkGateways_GetBgpPeerStatus"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes", "VirtualNetworkGateways_GetLearnedRoutes"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth", "VirtualNetworkGateways_GetVpnclientConnectionHealth"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters", "VirtualNetworkGateways_GetVpnclientIpsecParameters"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl", "VirtualNetworkGateways_GetVpnProfilePackageUrl"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/reset", "VirtualNetworkGateways_Reset"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey", "VirtualNetworkGateways_ResetVpnClientSharedKey"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters", "VirtualNetworkGateways_SetVpnclientIpsecParameters"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture", "VirtualNetworkGateways_StartPacketCapture"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture", "VirtualNetworkGateways_StopPacketCapture"],
  ["POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices", "VirtualNetworkGateways_SupportedVpnDevices"],
];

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = [429, 502, 503, 504];
const FORBIDDEN_HEADERS = ["host", "content-length", "connection", "transfer-encoding"];
const MAX_SEGMENT_LENGTH = 256;
const MAX_PAYLOAD_BYTES = 1_048_576;
const MAX_QUERY_KEYS = 32;
const MAX_QUERY_VALUE_LENGTH = 512;
const MAX_RESPONSE_BYTES = 8_388_608;
const POLLUTED_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const SECRET_PATTERN = /(bearer\s+[\w.~+/=-]+|(?:authorizationKey|sharedKey|radiusServerSecret|sasUrl|value|token|secret|password|access_token|sig)["']?\s*[:=]\s*["']?[^"',}&\s]{3,})/gi;
const CONTROL_CHARS = /[\u0000-\u001f\u007f\u2028\u2029]/;

function fail(message: string): never {
  throw new UnsafeInputError(message);
}

function isHttp(url: URL): boolean {
  return url.protocol === "https:" || url.protocol === "http:";
}

function assertNoControlChars(value: string, what: string): void {
  if (CONTROL_CHARS.test(value)) fail(`CTRL in ${what}`);
}

/**
 * Encode one URL path segment. Traversal markers (`../`, `%2e%2e`, `%2f`, `%5c`,
 * backslashes) and control characters are rejected before encoding, and the
 * encoded result is re-checked for dot segments, so a segment can never escape
 * the endpoint template.
 */
export function encodeSegment(value: string | number | boolean, what = "path parameter"): string {
  const raw = String(value);
  if (raw.length === 0) fail(`Empty ${what}`);
  if (raw.length > MAX_SEGMENT_LENGTH) fail(`Long ${what}`);
  assertNoControlChars(raw, what);
  if (TRAVERSAL.test(raw)) fail(`Unsafe path parameter: ${what}`);
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("..")) fail(`Unsafe path parameter: ${what}`);
  return encoded;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) fail("Bad header name");
  if (FORBIDDEN_HEADERS.includes(name.toLowerCase())) fail("Forbidden header");
  return name;
}

function sanitizeHeaderValue(value: string): string {
  assertNoControlChars(value, "header value");
  if (value.length > 4096) fail("Long header value");
  return value;
}

function assertSafeQueryKey(key: string): void {
  if (POLLUTED_KEYS.includes(key) || !/^[A-Za-z0-9._-]{1,64}$/.test(key)) fail("Bad query key");
}

function assertSafeQueryValue(value: string): void {
  assertNoControlChars(value, "query value");
  if (value.length > MAX_QUERY_VALUE_LENGTH) fail("Long query value");
}

function assertNoPollution(value: unknown, depth = 0): void {
  if (depth > 32) fail("Too deep");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoPollution(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (POLLUTED_KEYS.includes(key)) fail("Polluted payload");
    assertNoPollution(record[key], depth + 1);
  }
}

/** Redact credentials so they can never leak through error messages or logs. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_PATTERN, (_match, group: string) => {
    if (/^bearer\s/i.test(group)) {
      return "Bearer [REDACTED]";
    }
    const separator = group.search(/[:=]/);
    if (separator <= 0) {
      return "[REDACTED]";
    }
    const key = group.slice(0, separator).replace(/["']$/, "");
    return `${key}=[REDACTED]`;
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, responseType: "json" | "text"): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    }
    return text;
  }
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
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenRefresh: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = OrchidClient.normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = encodeSegment(options.apiVersion ?? DEFAULT_API_VERSION, "api version");
    this.subscriptionId = options.subscriptionId;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(String(value));
    }
    this.headers = headers;
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 15_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), 10);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), 10_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.getAccessToken;
  }

  /** Reject credentials, fragments and non-HTTP(S) schemes in the configured origin. */
  static normalizeBaseUrl(raw: string): string {
    assertNoControlChars(raw, "base URL");
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new UnsafeInputError("Invalid base URL");
    }
    if (!isHttp(parsed)) fail("Unsupported protocol");
    if (parsed.username || parsed.password) fail("Credentials in base URL");
    if (parsed.hash) fail("Fragment in base URL");
    if (parsed.search) fail("Query in base URL");
    const trimmed = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    return trimmed.length > 0 ? trimmed : parsed.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || path.length > 4096) fail("Invalid path");
    assertNoControlChars(path, "path");
    if (TRAVERSAL.test(path)) fail("Unsafe path");
    const base = new URL(this.baseUrl);
    const url = new URL(path.startsWith("/") ? path : `/${path}`, `${base.origin}/`);
    if (!isHttp(url)) fail("Unsupported protocol");
    if (url.origin !== base.origin) fail("SSRF blocked");
    const prefix = base.pathname === "/" ? "" : base.pathname;
    if (prefix && !url.pathname.startsWith(prefix)) fail("SSRF blocked");
    const entries = Object.entries(query ?? {});
    if (entries.length > MAX_QUERY_KEYS) fail("Too many query parameters");
    for (const [key, value] of entries) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeQueryKey(key);
        const text = String(value);
        assertSafeQueryValue(text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) throw new Error("Missing required path parameter: subscriptionId");
    return encodeSegment(resolved, "subscriptionId");
  }

  private scope(params: ResourceGroupParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network`;
  }

  /** Expand one route suffix (`/connections/{name}`) against its selector. */
  private pathOf(suffix: string, params: Selector): string {
    const named: Record<string, string | undefined> = {
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    };
    const expanded = suffix.replace(/\{(\w+)\}/g, (_template, key: string) => encodeSegment(named[key] ?? "", key));
    return this.scope(params) + expanded;
  }

  /**
   * Resolve an access token with a single-flight mutex: concurrent callers share
   * one refresh so a racing rotation can neither duplicate requests nor leak a
   * stale token into a later attempt.
   */
  private async accessToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (!provider) return null;
    if (this.cachedToken) return this.cachedToken;
    if (!this.tokenRefresh) {
      this.tokenRefresh = Promise.resolve()
        .then(() => provider())
        .then(
          (token) => {
            if (typeof token !== "string" || token.length === 0) fail("Empty access token");
            assertNoControlChars(token, "access token");
            this.cachedToken = token;
            this.tokenRefresh = null;
            return token;
          },
          (error: unknown) => {
            this.tokenRefresh = null;
            throw error;
          }
        );
    }
    return this.tokenRefresh;
  }

  /** Drop the cached token (used after an authentication failure). */
  invalidateAccessToken(): void {
    this.cachedToken = null;
    this.tokenRefresh = null;
  }

  /**
   * Dispatch one operation through the shared request pipeline. `async` so
   * hostile path/query input always surfaces as a rejected promise.
   */
  private async send<T>(
    method: string,
    suffix: string,
    params: Selector,
    body?: unknown,
    options: RequestOptions = {},
    query: Record<string, QueryValue> = {},
    responseType: "json" | "text" = "json"
  ): Promise<T> {
    return this.request<T>(method, this.pathOf(suffix, params), query, body, options, responseType);
  }

  /** `GET /connections` — list every connection in a resource group. */
  listConnections(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.send("GET", "/connections", p, undefined, o);
  }

  /** `DELETE /connections/{name}` — delete a connection. */
  async deleteConnection(p: ConnectionParams, o?: RequestOptions): Promise<void> {
    await this.send<unknown>("DELETE", "/connections/{virtualNetworkGatewayConnectionName}", p, undefined, o);
  }

  /** `GET /connections/{name}` — get a connection. */
  getConnection(p: ConnectionParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.send("GET", "/connections/{virtualNetworkGatewayConnectionName}", p, undefined, o);
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  updateConnectionTags(p: ConnectionParams, body: TagsObject, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.send("PATCH", "/connections/{virtualNetworkGatewayConnectionName}", p, body, o);
  }

  /** `PUT /connections/{name}` — create or update a connection. */
  createOrUpdateConnection(
    p: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.send("PUT", "/connections/{virtualNetworkGatewayConnectionName}", p, body, o);
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  getConnectionSharedKey(p: ConnectionParams, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.send("GET", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey", p, undefined, o);
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  setConnectionSharedKey(p: ConnectionParams, body: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.send("PUT", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey", p, body, o);
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the connection shared key. */
  resetConnectionSharedKey(
    p: ConnectionParams,
    body: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey> {
    return this.send("POST", "/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset", p, body, o);
  }

  /** `POST /connections/{name}/startPacketCapture` — start packet capture on a connection. */
  startConnectionPacketCapture(
    p: ConnectionParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.send("POST", "/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture", p, body, o, {}, "text");
  }

  /** `POST /connections/{name}/stopPacketCapture` — stop packet capture on a connection. */
  stopConnectionPacketCapture(
    p: ConnectionParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.send("POST", "/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture", p, body, o, {}, "text");
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — generate a VPN device configuration script. */
  vpnDeviceConfigurationScript(
    p: ConnectionParams,
    body: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string> {
    const suffix = "/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript";
    return this.send("POST", suffix, p, body, o, {}, "text");
  }

  /** `GET /localNetworkGateways` — list local network gateways in a resource group. */
  listLocalNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult> {
    return this.send("GET", "/localNetworkGateways", p, undefined, o);
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  async deleteLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.send<unknown>("DELETE", "/localNetworkGateways/{localNetworkGatewayName}", p, undefined, o);
  }

  /** `GET /localNetworkGateways/{name}` — get a local network gateway. */
  getLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway> {
    return this.send("GET", "/localNetworkGateways/{localNetworkGatewayName}", p, undefined, o);
  }

  /** `PATCH /localNetworkGateways/{name}` — update local network gateway tags. */
  updateLocalNetworkGatewayTags(
    p: LocalNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.send("PATCH", "/localNetworkGateways/{localNetworkGatewayName}", p, body, o);
  }

  /** `PUT /localNetworkGateways/{name}` — create or update a local network gateway. */
  createOrUpdateLocalNetworkGateway(
    p: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.send("PUT", "/localNetworkGateways/{localNetworkGatewayName}", p, body, o);
  }

  /** `GET /virtualNetworkGateways` — list virtual network gateways in a resource group. */
  listVirtualNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult> {
    return this.send("GET", "/virtualNetworkGateways", p, undefined, o);
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.send<unknown>("DELETE", "/virtualNetworkGateways/{virtualNetworkGatewayName}", p, undefined, o);
  }

  /** `GET /virtualNetworkGateways/{name}` — get a virtual network gateway. */
  getVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway> {
    return this.send("GET", "/virtualNetworkGateways/{virtualNetworkGatewayName}", p, undefined, o);
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  updateVirtualNetworkGatewayTags(
    p: VirtualNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.send("PATCH", "/virtualNetworkGateways/{virtualNetworkGatewayName}", p, body, o);
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  createOrUpdateVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.send("PUT", "/virtualNetworkGateways/{virtualNetworkGatewayName}", p, body, o);
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  listVirtualNetworkGatewayConnections(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.send("GET", "/virtualNetworkGateways/{virtualNetworkGatewayName}/connections", p, undefined, o);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  generateVpnClientPackage(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage", p, body, o, {}, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  generateVpnProfile(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile", p, body, o, {}, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  getAdvertisedRoutes(p: VirtualNetworkGatewayParams, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes", p, undefined, o, {
      peer,
    });
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  getBgpPeerStatus(p: VirtualNetworkGatewayParams, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus", p, undefined, o, {
      peer,
    });
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  getLearnedRoutes(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes", p, undefined, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` — P2S connection health. */
  getVpnClientConnectionHealth(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth", p, undefined, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read the P2S IPSec parameters. */
  getVpnClientIpsecParameters(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VpnClientIPsecParameters> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters", p, undefined, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated VPN profile package URL. */
  getVpnProfilePackageUrl(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    const suffix = "/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl";
    return this.send("POST", suffix, p, undefined, o, {}, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  resetVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/reset", p, undefined, o, { gatewayVip });
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the VPN client shared key. */
  async resetVpnClientSharedKey(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.send<unknown>("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey", p, undefined, o);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set the P2S IPSec parameters. */
  setVpnClientIpsecParameters(
    p: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    o?: RequestOptions
  ): Promise<VpnClientIPsecParameters> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters", p, body, o);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture` — start packet capture on a gateway. */
  startVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture", p, body, o, {}, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture` — stop packet capture on a gateway. */
  stopVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture", p, body, o, {}, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  supportedVpnDevices(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    return this.send("POST", "/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices", p, undefined, o, {}, "text");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    responseType: "json" | "text" = "json"
  ): Promise<T> {
    const verb = method.toUpperCase();
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let payload: string | undefined;
    if (body !== undefined) {
      assertNoPollution(body);
      payload = JSON.stringify(body);
      if (new TextEncoder().encode(payload).length > MAX_PAYLOAD_BYTES) fail("Body too large");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) headers.set(sanitizeHeaderName(key), value);
        headers.set("Accept", "application/json");
        const token = await this.accessToken();
        if (token !== null) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        if (payload !== undefined) headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        if ((Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) || text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body exceeds the maximum size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, responseType);

        if (response.ok) return parsed as T;
        if (response.status === 401) this.invalidateAccessToken();
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${verb} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) throw new Error(redactSecrets(lastError.message));
    throw new Error(`Request failed: ${verb} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
