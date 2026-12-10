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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections", operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset", operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture", operationId: "VirtualNetworkGatewayConnections_StartPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture", operationId: "VirtualNetworkGatewayConnections_StopPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript", operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways", operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways", operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections", operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage", operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile", operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes", operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus", operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes", operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth", operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters", operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl", operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset", operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey", operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters", operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture", operationId: "VirtualNetworkGateways_StartPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture", operationId: "VirtualNetworkGateways_StopPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices", operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const MAX_SEGMENT_LENGTH = 256;
const MAX_PAYLOAD_BYTES = 1_048_576;
const MAX_QUERY_KEYS = 32;
const MAX_QUERY_VALUE_LENGTH = 512;
const MAX_RESPONSE_BYTES = 8_388_608;
const POLLUTED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const TRAVERSAL_MARKERS = ["..", "%2e", "%2f", "%5c", "\\"];
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const SECRET_PATTERN = /(bearer\s+[\w.~+/=-]+|(?:authorizationKey|sharedKey|radiusServerSecret|sasUrl|value|token|secret|password|access_token|sig)["']?\s*[:=]\s*["']?[^"',}&\s]{3,})/gi;
const CONTROL_CHARS = /[\u0000-\u001f\u007f\u2028\u2029]/;

function fail(message: string): never {
  throw new UnsafeInputError(message);
}

function assertNoControlChars(value: string, what: string): void {
  if (CONTROL_CHARS.test(value)) {
    fail(`Invalid control characters in ${what}`);
  }
}

function hasTraversalMarker(value: string): boolean {
  const lower = value.toLowerCase();
  return TRAVERSAL_MARKERS.some((marker) => lower.includes(marker));
}

/**
 * Encode one URL path segment. Traversal markers (`../`, `%2e%2e`, `%2f`, `%5c`,
 * backslashes) and control characters are rejected before encoding, and the
 * encoded result is re-checked for dot segments, so a segment can never escape
 * the endpoint template.
 */
export function encodeSegment(value: string | number | boolean, what = "path parameter"): string {
  const raw = String(value);
  if (raw.length === 0) fail(`Empty path parameter: ${what}`);
  if (raw.length > MAX_SEGMENT_LENGTH) fail(`Oversized path parameter: ${what}`);
  assertNoControlChars(raw, what);
  if (hasTraversalMarker(raw)) fail(`Unsafe path parameter: ${what}`);
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("..")) fail(`Unsafe path parameter: ${what}`);
  return encoded;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    fail("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (lower === "host" || lower === "content-length" || lower === "connection" || lower === "transfer-encoding") {
    fail(`Forbidden header: ${name}`);
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  assertNoControlChars(value, "header value");
  if (value.length > 4096) fail("Oversized header value");
  return value;
}

function assertSafeQueryKey(key: string): void {
  if (POLLUTED_KEYS.has(key)) fail("Unsafe query key");
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(key)) fail("Invalid query key");
}

function assertSafeQueryValue(value: string): void {
  assertNoControlChars(value, "query value");
  if (value.length > MAX_QUERY_VALUE_LENGTH) fail("Oversized query value");
}

function assertNoPollution(value: unknown, depth = 0): void {
  if (depth > 32) fail("Deeply nested payload rejected");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoPollution(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (POLLUTED_KEYS.has(key)) fail("Prototype pollution attempt rejected");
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
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      fail("Unsupported protocol");
    }
    if (parsed.username || parsed.password) fail("Credentials in base URL are not allowed");
    if (parsed.hash) fail("Fragment in base URL is not allowed");
    if (parsed.search) fail("Query string in base URL is not allowed");
    const trimmed = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    return trimmed.length > 0 ? trimmed : parsed.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || path.length > 4096) fail("Invalid path");
    assertNoControlChars(path, "path");
    if (hasTraversalMarker(path)) fail("Unsafe path");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const base = new URL(this.baseUrl);
    const url = new URL(relative, `${base.origin}/`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      fail("Unsupported protocol");
    }
    if (url.origin !== base.origin) {
      fail("URL origin mismatch (SSRF blocked)");
    }
    const prefix = base.pathname === "/" ? "" : base.pathname;
    if (prefix && !url.pathname.startsWith(prefix)) {
      fail("URL escaped the configured base path (SSRF blocked)");
    }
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
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return encodeSegment(resolved, "subscriptionId");
  }

  private scope(params: ResourceGroupParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network`;
  }

  private connectionPath(params: ConnectionParams): string {
    const name = encodeSegment(params.virtualNetworkGatewayConnectionName, "virtualNetworkGatewayConnectionName");
    return `${this.scope(params)}/connections/${name}`;
  }

  private localGatewayPath(params: LocalNetworkGatewayParams): string {
    const name = encodeSegment(params.localNetworkGatewayName, "localNetworkGatewayName");
    return `${this.scope(params)}/localNetworkGateways/${name}`;
  }

  private gatewayPath(params: VirtualNetworkGatewayParams): string {
    const name = encodeSegment(params.virtualNetworkGatewayName, "virtualNetworkGatewayName");
    return `${this.scope(params)}/virtualNetworkGateways/${name}`;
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
      const pending = Promise.resolve()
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
      this.tokenRefresh = pending;
    }
    return this.tokenRefresh;
  }

  /** Drop the cached token (used after an authentication failure). */
  invalidateAccessToken(): void {
    this.cachedToken = null;
    this.tokenRefresh = null;
  }

  /** `GET /connections` — list every connection in a resource group. */
  async listConnections(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request("GET", `${this.scope(params)}/connections`, {}, undefined, options);
  }

  /** `DELETE /connections/{name}` — delete a connection. */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.connectionPath(params), {}, undefined, options);
  }

  /** `GET /connections/{name}` — get a connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", this.connectionPath(params), {}, undefined, options);
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  async updateConnectionTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PATCH", this.connectionPath(params), {}, body, options);
  }

  /** `PUT /connections/{name}` — create or update a connection. */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PUT", this.connectionPath(params), {}, body, options);
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  async getConnectionSharedKey(params: ConnectionParams, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request("GET", `${this.connectionPath(params)}/sharedkey`, {}, undefined, options);
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  async setConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", `${this.connectionPath(params)}/sharedkey`, {}, body, options);
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the connection shared key. */
  async resetConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", `${this.connectionPath(params)}/sharedkey/reset`, {}, body, options);
  }

  /** `POST /connections/{name}/startPacketCapture` — start packet capture on a connection. */
  async startConnectionPacketCapture(
    params: ConnectionParams,
    body?: VpnPacketCaptureStartParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.connectionPath(params)}/startPacketCapture`, {}, body, options, "text");
  }

  /** `POST /connections/{name}/stopPacketCapture` — stop packet capture on a connection. */
  async stopConnectionPacketCapture(
    params: ConnectionParams,
    body: VpnPacketCaptureStopParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.connectionPath(params)}/stopPacketCapture`, {}, body, options, "text");
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — generate a VPN device configuration script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = `${this.connectionPath(params)}/vpndeviceconfigurationscript`;
    return this.request("POST", path, {}, body, options, "text");
  }

  /** `GET /localNetworkGateways` — list local network gateways in a resource group. */
  async listLocalNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request("GET", `${this.scope(params)}/localNetworkGateways`, {}, undefined, options);
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  async deleteLocalNetworkGateway(params: LocalNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.localGatewayPath(params), {}, undefined, options);
  }

  /** `GET /localNetworkGateways/{name}` — get a local network gateway. */
  async getLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", this.localGatewayPath(params), {}, undefined, options);
  }

  /** `PATCH /localNetworkGateways/{name}` — update local network gateway tags. */
  async updateLocalNetworkGatewayTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PATCH", this.localGatewayPath(params), {}, body, options);
  }

  /** `PUT /localNetworkGateways/{name}` — create or update a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PUT", this.localGatewayPath(params), {}, body, options);
  }

  /** `GET /virtualNetworkGateways` — list virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request("GET", `${this.scope(params)}/virtualNetworkGateways`, {}, undefined, options);
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.gatewayPath(params), {}, undefined, options);
  }

  /** `GET /virtualNetworkGateways/{name}` — get a virtual network gateway. */
  async getVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", this.gatewayPath(params), {}, undefined, options);
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  async updateVirtualNetworkGatewayTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PATCH", this.gatewayPath(params), {}, body, options);
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", this.gatewayPath(params), {}, body, options);
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  async listVirtualNetworkGatewayConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request("GET", `${this.gatewayPath(params)}/connections`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  async generateVpnClientPackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = `${this.gatewayPath(params)}/generatevpnclientpackage`;
    return this.request("POST", path, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  async generateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = `${this.gatewayPath(params)}/generatevpnprofile`;
    return this.request("POST", path, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async getAdvertisedRoutes(
    params: VirtualNetworkGatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getAdvertisedRoutes`, { peer }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async getBgpPeerStatus(
    params: VirtualNetworkGatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getBgpPeerStatus`, { peer }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async getLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getLearnedRoutes`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` — P2S connection health. */
  async getVpnClientConnectionHealth(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getVpnClientConnectionHealth`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read the P2S IPSec parameters. */
  async getVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${this.gatewayPath(params)}/getvpnclientipsecparameters`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated VPN profile package URL. */
  async getVpnProfilePackageUrl(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = `${this.gatewayPath(params)}/getvpnprofilepackageurl`;
    return this.request("POST", path, {}, undefined, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async resetVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("POST", `${this.gatewayPath(params)}/reset`, { gatewayVip }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the VPN client shared key. */
  async resetVpnClientSharedKey(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    const path = `${this.gatewayPath(params)}/resetvpnclientsharedkey`;
    await this.request<unknown>("POST", path, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set the P2S IPSec parameters. */
  async setVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${this.gatewayPath(params)}/setvpnclientipsecparameters`, {}, body, options);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture` — start packet capture on a gateway. */
  async startVirtualNetworkGatewayPacketCapture(
    params: VirtualNetworkGatewayParams,
    body?: VpnPacketCaptureStartParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/startPacketCapture`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture` — stop packet capture on a gateway. */
  async stopVirtualNetworkGatewayPacketCapture(
    params: VirtualNetworkGatewayParams,
    body: VpnPacketCaptureStopParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/stopPacketCapture`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async supportedVpnDevices(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/supportedvpndevices`, {}, undefined, options, "text");
  }

  /** Serialize a request body after rejecting pollution, oversize and cycles. */
  private serializeBody(body: unknown): string {
    assertNoPollution(body);
    let payload: string;
    try {
      payload = JSON.stringify(body);
    } catch {
      fail("Request body is not serializable");
    }
    if (new TextEncoder().encode(payload).length > MAX_PAYLOAD_BYTES) {
      fail("Request body exceeds the maximum payload size");
    }
    return payload;
  }

  private async readText(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
      throw new ApiError("Response body exceeds the maximum size", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      throw new ApiError("Response body exceeds the maximum size", response.status, undefined);
    }
    return text;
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
    if (!ALLOWED_METHODS.has(verb)) fail("Unsupported HTTP method");
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : this.serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.accessToken();
        if (token !== null) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await this.readText(response);
        const parsed = parseBody(text, response.ok, responseType);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateAccessToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${verb} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
          throw error;
        }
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

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${verb} ${path}`);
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
