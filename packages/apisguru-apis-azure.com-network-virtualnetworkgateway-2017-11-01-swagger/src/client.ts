/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * resource provider (`2017-11-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against SSRF/origin override, path traversal, prototype pollution,
 * CRLF header injection, oversized/deeply nested payloads, secret leakage in
 * error messages, concurrent token-refresh races and caller aborts mid-retry.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (28 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections",
    operationId: "VirtualNetworkGatewayConnections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset",
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript",
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways",
    operationId: "LocalNetworkGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways",
    operationId: "VirtualNetworkGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections",
    operationId: "VirtualNetworkGateways_ListConnections",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage",
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile",
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes",
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus",
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes",
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl",
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset",
    operationId: "VirtualNetworkGateways_Reset",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices",
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope fields shared by every resource in this API. */
export interface ResourceCommon {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
}

/** Tags-only payload accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Reference to another ARM subresource. */
export interface SubResource {
  id?: string;
}

/** BGP settings details. */
export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayPropertiesFormat {
  bgpSettings?: BgpSettings;
  gatewayIpAddress?: string;
  localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway extends ResourceCommon {
  properties: LocalNetworkGatewayPropertiesFormat;
}

/** Response for the ListLocalNetworkGateways API service call. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  value?: LocalNetworkGateway[];
}

/** Gateway SKU details. */
export interface VirtualNetworkGatewaySku {
  capacity?: number;
  name?:
    | "Basic"
    | "HighPerformance"
    | "Standard"
    | "UltraPerformance"
    | "VpnGw1"
    | "VpnGw2"
    | "VpnGw3";
  tier?:
    | "Basic"
    | "HighPerformance"
    | "Standard"
    | "UltraPerformance"
    | "VpnGw1"
    | "VpnGw2"
    | "VpnGw3";
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    publicIPAddress?: SubResource;
    subnet?: SubResource;
  };
}

/** VPN client configuration for a point-to-site client. */
export interface VpnClientConfiguration {
  radiusServerAddress?: string;
  radiusServerSecret?: string;
  vpnClientAddressPool?: AddressSpace;
  vpnClientProtocols?: ("IkeV2" | "SSTP")[];
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientRootCertificates?: VpnClientRootCertificate[];
}

/** VPN client revoked certificate of a virtual network gateway. */
export interface VpnClientRevokedCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    readonly provisioningState?: string;
    thumbprint?: string;
  };
}

/** VPN client root certificate of a virtual network gateway. */
export interface VpnClientRootCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties: {
    readonly provisioningState?: string;
    publicCertData: string;
  };
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayPropertiesFormat {
  activeActive?: boolean;
  bgpSettings?: BgpSettings;
  enableBgp?: boolean;
  gatewayDefaultSite?: SubResource;
  gatewayType?: "Vpn" | "ExpressRoute";
  ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  resourceGuid?: string;
  sku?: VirtualNetworkGatewaySku;
  vpnClientConfiguration?: VpnClientConfiguration;
  vpnType?: "PolicyBased" | "RouteBased";
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway extends ResourceCommon {
  properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for the ListVirtualNetworkGateways API service call. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGateway[];
}

/** An IPSec Policy configuration for a virtual network gateway connection. */
export interface IpsecPolicy {
  dhGroup:
    | "None"
    | "DHGroup1"
    | "DHGroup2"
    | "DHGroup14"
    | "DHGroup2048"
    | "ECP256"
    | "ECP384"
    | "DHGroup24";
  ikeEncryption: "DES" | "DES3" | "AES128" | "AES192" | "AES256";
  ikeIntegrity: "MD5" | "SHA1" | "SHA256" | "SHA384";
  ipsecEncryption:
    | "None"
    | "DES"
    | "DES3"
    | "AES128"
    | "AES192"
    | "AES256"
    | "GCMAES128"
    | "GCMAES192"
    | "GCMAES256";
  ipsecIntegrity: "MD5" | "SHA1" | "SHA256" | "GCMAES128" | "GCMAES192" | "GCMAES256";
  pfsGroup: "None" | "PFS1" | "PFS2" | "PFS2048" | "ECP256" | "ECP384" | "PFS24";
  saDataSizeKilobytes: number;
  saLifeTimeSeconds: number;
}

/** A reference to a VirtualNetworkGateway or LocalNetworkGateway resource. */
export interface VirtualNetworkConnectionGatewayReference {
  id: string;
}

/** Tunnel connection health of one connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: LocalNetworkGateway;
  peer?: SubResource;
  readonly provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  readonly tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkGateway;
  virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection extends ResourceCommon {
  properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Response for the ListVirtualNetworkGatewayConnections API service call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGatewayConnection[];
}

/** Virtual network gateway connection properties with gateway references. */
export interface VirtualNetworkGatewayConnectionListEntityPropertiesFormat {
  authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  peer?: SubResource;
  readonly provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  readonly tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkConnectionGatewayReference;
  virtualNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
}

/** A connection entity returned by the PATCH tags operation. */
export interface VirtualNetworkGatewayConnectionListEntity extends ResourceCommon {
  properties: VirtualNetworkGatewayConnectionListEntityPropertiesFormat;
}

/** Response for the VirtualNetworkGatewayListConnections API service call. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGatewayConnectionListEntity[];
}

/** Response for GetConnectionSharedKey API service call. */
export interface ConnectionSharedKey {
  value: string;
}

/** The virtual network connection reset shared key. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** BGP peer status details. */
export interface BgpPeerStatus {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: "Unknown" | "Stopped" | "Idle" | "Connecting" | "Connected";
}

/** Response for the ListBgpPeerStatus API service call. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Gateway routing details. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of virtual network gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** VPN client parameters for package generation. */
export interface VpnClientParameters {
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  clientRootCertificates?: string[];
  processorArchitecture?: "Amd64" | "X86";
  radiusServerAuthCertificate?: string;
}

/** VPN device configuration script generation parameters. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async token source (OAuth refresh); concurrent requests share one refresh. */
  tokenProvider?: () => Promise<string>;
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

/** Path parameters shared by every operation of the resource-group scope. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters identifying one virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Path parameters identifying one local network gateway. */
export interface LocalNetworkGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
}

/** Path parameters identifying one virtual network gateway. */
export interface VirtualNetworkGatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Query parameters accepted by `getAdvertisedRoutes`. */
export interface GetAdvertisedRoutesParams extends VirtualNetworkGatewayParams {
  peer: string;
}

/** Query parameters accepted by `getBgpPeerStatus`. */
export interface GetBgpPeerStatusParams extends VirtualNetworkGatewayParams {
  peer?: string;
}

/** Query parameters accepted by `reset`. */
export interface ResetParams extends VirtualNetworkGatewayParams {
  gatewayVip?: string;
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
const DEFAULT_API_VERSION = "2017-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DEPTH = 32;
const MAX_BODY_BYTES = 1_048_576;
const MAX_RESPONSE_BYTES = 4_194_304;
const MAX_PARAM_LENGTH = 1_024;
const MAX_QUERY_VALUE_LENGTH = 2_048;
const MAX_RETRY_DELAY_MS = 2_000;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "connection", "transfer-encoding", "upgrade"]);
const SENSITIVE_KEY = /(authorization|shared_?key|access_?token|refresh_?token|id_?token|client_?secret|password|secret|bearer)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character (CRLF) in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name.toLowerCase()} (origin override blocked)`);
  }
  return name;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  const decoded = safeDecode(value);
  if (/^(?:\.|%2e){1,2}$/i.test(value) || /^(?:\.|%2e){1,2}$/i.test(decoded)) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  if (decoded.split("/").some((segment) => segment === "." || segment === "..")) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function redactText(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.replace(/(Bearer\s+)[A-Za-z0-9._\-+/=]+/gi, "$1[REDACTED]");
}

function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEY.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactValue(entry, secrets, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function measureDepth(value: unknown): number {
  let max = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    if (current.depth > max) {
      max = current.depth;
    }
    if (max > MAX_DEPTH) {
      return max;
    }
    const node = current.node;
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const entry of Object.values(node)) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
  return max;
}

function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Unsupported payload object type");
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  return value;
}

function serializeBody(body: unknown): string {
  const clean = sanitizeJson(body);
  const text = JSON.stringify(clean);
  if (text === undefined) {
    throw new Error("Payload is not serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Payload exceeds the maximum request body size");
  }
  if (measureDepth(clean) > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  return text;
}

function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError("Response body exceeds the maximum allowed size", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactText(text, secrets));
    }
    return redactText(text, secrets);
  }
  if (measureDepth(parsed) > MAX_DEPTH) {
    throw new ApiError("Response payload nesting too deep", 0, undefined);
  }
  return parsed;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || /abort/i.test(error.message));
}

/** Parse `Retry-After` as delta-seconds, an HTTP-date, or a millisecond hint. */
function parseRetryAfter(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : null;
  }
  const when = Date.parse(trimmed);
  if (Number.isNaN(when)) {
    return null;
  }
  const delta = when - Date.now();
  return delta > 0 ? delta : null;
}

/** Abort-aware sleep: rejects with `AbortError` as soon as the signal fires. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    const aborted = new Error("Request aborted");
    aborted.name = "AbortError";
    return Promise.reject(aborted);
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      const aborted = new Error("Request aborted");
      aborted.name = "AbortError";
      reject(aborted);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Typed client for the Azure Virtual Network Gateway resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    if (baseUrl.search.length > 0 || baseUrl.hash.length > 0) {
      throw new Error("Base URL must not contain a query or fragment");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path blocked (SSRF)");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Invalid control character in request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials");
    }
    for (const segment of url.pathname.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** `GET .../connections` — list the virtual network gateway connections of a resource group. */
  async virtualNetworkGatewayConnectionsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      this.connectionsPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../connections/{name}` — delete a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.connectionPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../connections/{name}` — get a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "GET",
      this.connectionPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../connections/{name}` — update the tags of a connection. */
  async virtualNetworkGatewayConnectionsUpdateTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListEntity> {
    return this.request<VirtualNetworkGatewayConnectionListEntity>(
      "PATCH",
      this.connectionPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `PUT .../connections/{name}` — create or update a connection. */
  async virtualNetworkGatewayConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "PUT",
      this.connectionPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async virtualNetworkGatewayConnectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "GET",
      `${this.connectionPath(params)}/sharedkey`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key. */
  async virtualNetworkGatewayConnectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "PUT",
      `${this.connectionPath(params)}/sharedkey`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the connection shared key. */
  async virtualNetworkGatewayConnectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>(
      "POST",
      `${this.connectionPath(params)}/sharedkey/reset`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — generate a VPN device script. */
  async virtualNetworkGatewaysVpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.connectionPath(params)}/vpndeviceconfigurationscript`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../localNetworkGateways` — list the local network gateways of a resource group. */
  async localNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>(
      "GET",
      this.localGatewaysPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.localGatewayPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../localNetworkGateways/{name}` — get a local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "GET",
      this.localGatewayPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../localNetworkGateways/{name}` — update the tags of a local network gateway. */
  async localNetworkGatewaysUpdateTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "PATCH",
      this.localGatewayPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "PUT",
      this.localGatewayPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../virtualNetworkGateways` — list the virtual network gateways of a resource group. */
  async virtualNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>(
      "GET",
      this.gatewaysPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async virtualNetworkGatewaysDelete(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.gatewayPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkGateways/{name}` — get a virtual network gateway. */
  async virtualNetworkGatewaysGet(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "GET",
      this.gatewayPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update the tags of a virtual network gateway. */
  async virtualNetworkGatewaysUpdateTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "PATCH",
      this.gatewayPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "PUT",
      this.gatewayPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list the connections of a gateway. */
  async virtualNetworkGatewaysListConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request<VirtualNetworkGatewayListConnectionsResult>(
      "GET",
      `${this.gatewayPath(params)}/connections`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.gatewayPath(params)}/generatevpnclientpackage`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.gatewayPath(params)}/generatevpnprofile`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: GetAdvertisedRoutesParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${this.gatewayPath(params)}/getAdvertisedRoutes`,
      { ...this.query(params.apiVersion), peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: GetBgpPeerStatusParams,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>(
      "POST",
      `${this.gatewayPath(params)}/getBgpPeerStatus`,
      { ...this.query(params.apiVersion), peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${this.gatewayPath(params)}/getLearnedRoutes`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated VPN profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.gatewayPath(params)}/getvpnprofilepackageurl`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: ResetParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${this.gatewayPath(params)}/reset`,
      { ...this.query(params.apiVersion), gatewayVip: params.gatewayVip },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async virtualNetworkGatewaysSupportedVpnDevices(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.gatewayPath(params)}/supportedvpndevices`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  private query(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private basePath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network"
    );
  }

  private connectionsPath(params: ResourceGroupParams): string {
    return `${this.basePath(params)}/connections`;
  }

  private connectionPath(params: ConnectionParams): string {
    return (
      `${this.connectionsPath(params)}/` +
      encodeSegment(params.virtualNetworkGatewayConnectionName, "virtualNetworkGatewayConnectionName")
    );
  }

  private localGatewaysPath(params: ResourceGroupParams): string {
    return `${this.basePath(params)}/localNetworkGateways`;
  }

  private localGatewayPath(params: LocalNetworkGatewayParams): string {
    return `${this.localGatewaysPath(params)}/${encodeSegment(params.localNetworkGatewayName, "localNetworkGatewayName")}`;
  }

  private gatewaysPath(params: ResourceGroupParams): string {
    return `${this.basePath(params)}/virtualNetworkGateways`;
  }

  private gatewayPath(params: VirtualNetworkGatewayParams): string {
    return `${this.gatewaysPath(params)}/${encodeSegment(params.virtualNetworkGatewayName, "virtualNetworkGatewayName")}`;
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return Promise.resolve(this.accessToken);
    }
    if (this.refreshPromise === null) {
      const provider = this.tokenProvider;
      this.refreshPromise = provider().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private secrets(token: string | undefined): string[] {
    const list: string[] = [];
    if (token !== undefined && token.length > 0) {
      list.push(token);
    }
    if (this.accessToken !== undefined && this.accessToken.length > 0) {
      list.push(this.accessToken);
    }
    return list;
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
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const token = await this.resolveToken();
      const secrets = this.secrets(token);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted && !timedOut) {
          throw new Error("Request aborted by caller");
        }
        lastError = error;
        if (timedOut) {
          lastError = new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        const message = lastError instanceof Error ? lastError.message : "Request failed";
        throw new Error(redactText(message, secrets));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(lastError.message);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const hinted = parseRetryAfter(response.headers.get("Retry-After"));
    if (hinted !== null) {
      return Math.min(hinted, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
