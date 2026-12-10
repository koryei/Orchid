/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth",
    operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters",
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey",
    operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters",
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Address space expressed as a list of CIDR blocks. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** An IPSec policy applied to a gateway connection. */
export interface IpsecPolicy {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset request payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters used to generate VPN client packages and profiles. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters of the P2S client of a gateway. */
export interface VpnClientIPsecParameters extends IpsecPolicy {}

/** Parameters for the VPN device configuration script operation. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly aadAudience?: string;
  readonly aadIssuer?: string;
  readonly aadTenant?: string;
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly customRoutes?: AddressSpace;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly connectionProtocol?: string;
  readonly connectionStatus?: string;
  readonly connectionType: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly expressRouteGatewayBypass?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: SubResource;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Connection entry with a gateway reference instead of an embedded resource. */
export interface VirtualNetworkGatewayConnectionListEntity extends Resource {
  readonly etag?: string;
  readonly properties: {
    readonly authorizationKey?: string;
    readonly connectionProtocol?: string;
    readonly connectionStatus?: string;
    readonly connectionType: string;
    readonly egressBytesTransferred?: number;
    readonly enableBgp?: boolean;
    readonly expressRouteGatewayBypass?: boolean;
    readonly ingressBytesTransferred?: number;
    readonly ipsecPolicies?: readonly IpsecPolicy[];
    readonly localNetworkGateway2?: SubResource;
    readonly peer?: SubResource;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly routingWeight?: number;
    readonly sharedKey?: string;
    readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
    readonly usePolicyBasedTrafficSelectors?: boolean;
    readonly virtualNetworkGateway1: SubResource;
    readonly virtualNetworkGateway2?: SubResource;
  };
}

/** List of connections of one virtual network gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** One route known to a gateway. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: string;
}

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Health detail of one connected VPN client. */
export interface VpnClientConnectionHealthDetail {
  readonly egressBytesTransferred?: number;
  readonly egressPacketsTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly ingressPacketsTransferred?: number;
  readonly maxBandwidth?: number;
  readonly maxPacketsPerSecond?: number;
  readonly privateIpAddress?: string;
  readonly publicIpAddress?: string;
  readonly vpnConnectionDuration?: number;
  readonly vpnConnectionId?: string;
  readonly vpnConnectionTime?: string;
  readonly vpnUserName?: string;
}

/** List of VPN client connection health details. */
export interface VpnClientConnectionHealthDetailListResult {
  readonly value?: readonly VpnClientConnectionHealthDetail[];
}

/** Tags payload accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Parameters identifying one gateway connection. */
export interface ConnectionParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Parameters identifying one local network gateway. */
export interface LocalNetworkGatewayParams {
  readonly resourceGroupName: string;
  readonly localNetworkGatewayName: string;
}

/** Parameters identifying one virtual network gateway. */
export interface VirtualNetworkGatewayParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayName: string;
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

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Largest request body (in bytes) the client serializes. */
export const MAX_REQUEST_BODY_BYTES = 1_048_576;
/** Largest response body (in bytes) the client buffers. */
export const MAX_RESPONSE_BODY_BYTES = 8_388_608;
/** Deepest nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 32;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";
const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTION = `${NETWORK}/connections/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAY = `${NETWORK}/localNetworkGateways/{localNetworkGatewayName}`;
const VPN_GATEWAY = `${NETWORK}/virtualNetworkGateways/{virtualNetworkGatewayName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(["https:", "http:"]);
const FORBIDDEN_PAYLOAD_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY_PATTERN = /token|secret|password|credential|authoriz|shared_?key|api[-_]?key|sas/i;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const REDACTED = "[REDACTED]";

function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (
    CONTROL_CHAR_PATTERN.test(raw) ||
    /[\/\\?#@:]/.test(raw) ||
    raw.includes("..") ||
    /%(?:2e|2f|5c|40)/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryValue(name: string, value: QueryValue): string {
  const raw = String(value);
  if (CONTROL_CHAR_PATTERN.test(raw)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
  if (raw.length > 2_048) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  return raw;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Rebuild a JSON-compatible payload with a null prototype, rejecting
 * `__proto__` / `constructor` / `prototype` keys and pathological nesting.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_PAYLOAD_KEYS.has(key)) {
        throw new Error(`Forbidden payload key: ${key}`);
      }
      out[key] = sanitizePayload(value[key], depth + 1);
    }
    return out;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`Unsupported payload value type: ${typeof value}`);
  }
  return value;
}

/** Replace credential-bearing fields with `[REDACTED]`. */
export function redactSecrets(value: unknown, seen: WeakSet<object> = new WeakSet<object>()): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecrets(entry, seen));
  }
  if (isPlainObject(value)) {
    if (seen.has(value)) {
      return REDACTED;
    }
    seen.add(value);
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value)) {
      const entry = value[key];
      out[key] =
        SECRET_KEY_PATTERN.test(key) && entry !== undefined && entry !== null ? REDACTED : redactSecrets(entry, seen);
    }
    return out;
  }
  return value;
}

/** Strip bearer tokens from free-form text before it reaches a log or error. */
export function redactText(text: string): string {
  return text.replace(/Bearer\s+[^\s"']+/gi, `Bearer ${REDACTED}`);
}

function sleep(ms: number): Promise<void> {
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
      throw new ApiError("Malformed JSON response", status, undefined);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const gateways = await client.listVirtualNetworkGateways("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** `GET .../connections` - list all virtual network gateway connections in a resource group. */
  async listConnections(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      `${NETWORK}/connections`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../connections/{name}` - delete one connection (long running). */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONNECTION, { ...params }, undefined, options);
  }

  /** `GET .../connections/{name}` - get one connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("GET", CONNECTION, { ...params }, undefined, options);
  }

  /** `PATCH .../connections/{name}` - update connection tags (long running). */
  async updateConnectionTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("PATCH", CONNECTION, { ...params }, body, options);
  }

  /** `PUT .../connections/{name}` - create or update one connection (long running). */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("PUT", CONNECTION, { ...params }, body, options);
  }

  /** `GET .../connections/{name}/sharedkey` - read the connection shared key. */
  async getConnectionSharedKey(params: ConnectionParams, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("GET", `${CONNECTION}/sharedkey`, { ...params }, undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` - set the connection shared key (long running). */
  async setConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("PUT", `${CONNECTION}/sharedkey`, { ...params }, body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` - reset the connection shared key (long running). */
  async resetConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>(
      "POST",
      `${CONNECTION}/sharedkey/reset`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` - generate a device configuration script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${CONNECTION}/vpndeviceconfigurationscript`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../localNetworkGateways` - list local network gateways in a resource group. */
  async listLocalNetworkGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>(
      "GET",
      `${NETWORK}/localNetworkGateways`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../localNetworkGateways/{name}` - delete one local network gateway (long running). */
  async deleteLocalNetworkGateway(params: LocalNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", LOCAL_GATEWAY, { ...params }, undefined, options);
  }

  /** `GET .../localNetworkGateways/{name}` - get one local network gateway. */
  async getLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("GET", LOCAL_GATEWAY, { ...params }, undefined, options);
  }

  /** `PATCH .../localNetworkGateways/{name}` - update local network gateway tags (long running). */
  async updateLocalNetworkGatewayTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PATCH", LOCAL_GATEWAY, { ...params }, body, options);
  }

  /** `PUT .../localNetworkGateways/{name}` - create or update one local network gateway (long running). */
  async createOrUpdateLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PUT", LOCAL_GATEWAY, { ...params }, body, options);
  }

  /** `GET .../virtualNetworkGateways` - list virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>(
      "GET",
      `${NETWORK}/virtualNetworkGateways`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkGateways/{name}` - delete one virtual network gateway (long running). */
  async deleteVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", VPN_GATEWAY, { ...params }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` - get one virtual network gateway. */
  async getVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("GET", VPN_GATEWAY, { ...params }, undefined, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` - update virtual network gateway tags (long running). */
  async updateVirtualNetworkGatewayTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PATCH", VPN_GATEWAY, { ...params }, body, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` - create or update one virtual network gateway (long running). */
  async createOrUpdateVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PUT", VPN_GATEWAY, { ...params }, body, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` - list connections of one gateway. */
  async listVirtualNetworkGatewayConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request<VirtualNetworkGatewayListConnectionsResult>(
      "GET",
      `${VPN_GATEWAY}/connections`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` - generate a VPN client package (long running). */
  async generateVpnClientPackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${VPN_GATEWAY}/generatevpnclientpackage`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` - generate a VPN profile (long running). */
  async generateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", `${VPN_GATEWAY}/generatevpnprofile`, { ...params }, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` - list advertised routes (long running). */
  async getAdvertisedRoutes(
    params: VirtualNetworkGatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${VPN_GATEWAY}/getAdvertisedRoutes`,
      { ...params },
      undefined,
      options,
      { peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` - BGP peer status (long running). */
  async getBgpPeerStatus(
    params: VirtualNetworkGatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>(
      "POST",
      `${VPN_GATEWAY}/getBgpPeerStatus`,
      { ...params },
      undefined,
      options,
      { peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` - list learned routes (long running). */
  async getLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${VPN_GATEWAY}/getLearnedRoutes`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getVpnClientConnectionHealth` - P2S connection health (long running). */
  async getVpnClientConnectionHealth(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.request<VpnClientConnectionHealthDetailListResult>(
      "POST",
      `${VPN_GATEWAY}/getVpnClientConnectionHealth`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters` - read P2S IPSec parameters. */
  async getVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>(
      "POST",
      `${VPN_GATEWAY}/getvpnclientipsecparameters`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` - pre-generated VPN profile URL (long running). */
  async getVpnProfilePackageUrl(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${VPN_GATEWAY}/getvpnprofilepackageurl`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` - reset the primary gateway instance (long running). */
  async resetVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${VPN_GATEWAY}/reset`,
      { ...params },
      undefined,
      options,
      { gatewayVip }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/resetvpnclientsharedkey` - reset the P2S shared key (long running). */
  async resetVpnClientSharedKey(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${VPN_GATEWAY}/resetvpnclientsharedkey`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters` - set P2S IPSec parameters (long running). */
  async setVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>(
      "POST",
      `${VPN_GATEWAY}/setvpnclientipsecparameters`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` - supported VPN devices XML. */
  async supportedVpnDevices(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${VPN_GATEWAY}/supportedvpndevices`,
      { ...params },
      undefined,
      options
    );
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.accessToken;
    if (provider === undefined) {
      return undefined;
    }
    if (typeof provider !== "function") {
      return provider;
    }
    if (this.refreshInFlight === null) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => provider())
        .then((token) => token)
        .finally(() => {
          this.refreshInFlight = null;
        });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  private buildHeaders(payload: string | undefined, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(key, value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && payload.length > MAX_REQUEST_BODY_BYTES) {
      throw new Error("Request body exceeds size limit");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = this.buildHeaders(payload, token);

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BODY_BYTES) {
          throw new ApiError("Response body exceeds size limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          redactSecrets(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactText(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactText(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
