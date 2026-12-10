/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path shared by every operation of this document. */
const SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${SUBSCRIPTION}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const SHARED_KEY = `${CONNECTION}/sharedkey`;
const LOCAL_GATEWAYS = `${SUBSCRIPTION}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${SUBSCRIPTION}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: SHARED_KEY, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: SHARED_KEY, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: `${SHARED_KEY}/reset`, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: `${CONNECTION}/vpndeviceconfigurationscript`, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${GATEWAY}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: `${GATEWAY}/generatevpnclientpackage`, operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: `${GATEWAY}/generatevpnprofile`, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: `${GATEWAY}/getAdvertisedRoutes`, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${GATEWAY}/getvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/getvpnprofilepackageurl`, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: `${GATEWAY}/resetvpnclientsharedkey`, operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: `${GATEWAY}/setvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/supportedvpndevices`, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Address space used by subnets of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a virtual network or local network gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Tags-only patch payload accepted by the `UpdateTags` operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** An IPSec policy for a virtual network gateway connection. */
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

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly gatewayIpAddress?: string;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway {
  readonly properties: LocalNetworkGatewayPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListLocalNetworkGateways operation. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly gatewayType?: string;
  readonly vpnType?: string;
  readonly enableBgp?: boolean;
  readonly activeActive?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway {
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListVirtualNetworkGateways operation. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly connectionType: string;
  readonly connectionProtocol?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly connectionStatus?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly expressRouteGatewayBypass?: boolean;
}

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListVirtualNetworkGatewayConnections operation. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Response for the ListConnections operation of a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** A connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the connection shared key operations. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters for generating a VPN client package or profile. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters of a P2S connection. */
export interface VpnClientIPsecParameters {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** Parameters for the VPN device configuration script operation. */
export interface VpnDeviceScriptParameters {
  readonly vendor?: string;
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRootCertificates?: readonly SubResource[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
}

/** BGP peer status details. */
export interface BgpPeerStatus {
  readonly localAddress?: string;
  readonly neighbor?: string;
  readonly asn?: number;
  readonly state?: string;
  readonly connectedDuration?: string;
  readonly routesReceived?: number;
  readonly messagesSent?: number;
  readonly messagesReceived?: number;
}

/** Response for the BGP peer status operation. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** One gateway route. */
export interface GatewayRoute {
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly sourcePeer?: string;
  readonly origin?: string;
  readonly asPath?: string;
  readonly weight?: number;
}

/** Response for the learned/advertised routes operations. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Body of an Azure resource-manager error response. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Azure resource-manager error envelope. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a path parameter is not supplied. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a (possibly async) token provider. */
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

/** Scope of a resource-group level operation. */
export type ResourceGroupParams = {
  readonly resourceGroupName: string;
  readonly subscriptionId?: string;
};

/** Scope of a virtual network gateway connection operation. */
export type ConnectionParams = ResourceGroupParams & {
  readonly virtualNetworkGatewayConnectionName: string;
};

/** Scope of a virtual network gateway operation. */
export type GatewayParams = ResourceGroupParams & {
  readonly virtualNetworkGatewayName: string;
};

/** Scope of a local network gateway operation. */
export type LocalGatewayParams = ResourceGroupParams & {
  readonly localNetworkGatewayName: string;
};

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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Hard cap for a single response body, defends against memory exhaustion. */
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;
/** Hard cap for a serialized request body. */
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
/** Maximum nesting depth accepted when serializing a request body. */
const MAX_BODY_DEPTH = 32;
/** Maximum number of properties accepted in one request body object. */
const MAX_BODY_NODES = 20_000;
/** Maximum length of one header value. */
const MAX_HEADER_LENGTH = 8 * 1024;
/** Maximum length of one path parameter. */
const MAX_PATH_PARAM_LENGTH = 512;
/** Maximum length of one query parameter. */
const MAX_QUERY_LENGTH = 2_048;
/** Maximum length of one token. */
const MAX_TOKEN_LENGTH = 16 * 1024;

/** Keys that could rewrite an object prototype when merged. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters (including CR/LF/NUL) are never valid in a header or path. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Error raised when caller supplied data fails a safety check. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/**
 * Redact credentials from a message before it can reach a log or an error.
 * Covers bearer tokens, shared keys and long opaque secret-looking runs.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]");
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(/\b[A-Za-z0-9+/_-]{40,}={0,2}\b/g, "[REDACTED]");
}

function sanitizeHeaderValue(value: string, headerName = "header"): string {
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`Invalid control character in ${headerName} value`);
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new UnsafeInputError(`${headerName} value exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  return value;
}

function sanitizePathParam(value: PathValue, key = "parameter"): string {
  const raw = String(value);
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new UnsafeInputError(`Path parameter ${key} exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  const lowered = raw.toLowerCase();
  if (
    CONTROL_CHARS.test(raw) ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("%") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    lowered.includes("%00")
  ) {
    throw new UnsafeInputError(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryValue(value: QueryValue, key: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const raw = String(value);
  if (raw.length > MAX_QUERY_LENGTH) {
    throw new UnsafeInputError(`Query parameter ${key} exceeds ${MAX_QUERY_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new UnsafeInputError(`Invalid control character in query parameter ${key}`);
  }
  return raw;
}

/**
 * Deep-copy a request payload, rejecting prototype-polluting keys, cycles and
 * excessive depth so a hostile payload cannot exhaust the stack.
 */
export function sanitizePayload(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new UnsafeInputError(`Request body nesting exceeds ${MAX_BODY_DEPTH} levels`);
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
      throw new UnsafeInputError(`Unsupported request body value: ${typeof value}`);
    }
    return value;
  }
  if (seen.has(value)) {
    throw new UnsafeInputError("Cyclic request body rejected");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_BODY_NODES) {
      throw new UnsafeInputError(`Request body array exceeds ${MAX_BODY_NODES} entries`);
    }
    return value.map((entry) => sanitizePayload(entry, depth + 1, seen));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null);
  const keys = Object.keys(source);
  if (keys.length > MAX_BODY_NODES) {
    throw new UnsafeInputError(`Request body object exceeds ${MAX_BODY_NODES} properties`);
  }
  for (const key of keys) {
    if (POLLUTION_KEYS.has(key)) {
      throw new UnsafeInputError(`Prototype pollution key rejected: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new UnsafeInputError("Invalid control character in request body key");
    }
    out[key] = sanitizePayload(source[key], depth + 1, seen);
  }
  return out;
}

function assertSafeBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new UnsafeInputError("Credentials in the base URL are not supported");
  }
  const host = base.hostname.toLowerCase();
  if (
    host === "169.254.169.254" ||
    host === "metadata.google.internal" ||
    host === "metadata" ||
    host === "[fd00:ec2::254]" ||
    host === "100.100.100.200" ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  ) {
    throw new UnsafeInputError(`Blocked cloud metadata host: ${host}`);
  }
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
      throw new ApiError("Malformed JSON response", status, text.slice(0, 512));
    }
    return text.slice(0, 512);
  }
}

async function readCapped(response: Response): Promise<string> {
  const declared = Number(response.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    throw new ApiError(`Response body exceeds ${MAX_RESPONSE_BYTES} bytes`, response.status, null);
  }
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError(`Response body exceeds ${MAX_RESPONSE_BYTES} bytes`, response.status, null);
  }
  return text;
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const connections = await client.listConnections("rg1");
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
  /** In-flight token refresh, shared so concurrent calls never race. */
  private pendingToken: Promise<string | undefined> | null = null;
  /** Last resolved token, reused until the provider is asked to refresh. */
  private cachedToken: string | undefined = undefined;

  constructor(options: ClientOptions = {}) {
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
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (CONTROL_CHARS.test(pathTemplate)) {
      throw new UnsafeInputError("Invalid control character in path template");
    }
    const base = new URL(this.baseUrl);
    assertSafeBaseUrl(base);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const supplied = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
      const value = supplied === undefined && key === "subscriptionId" ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
        throw new UnsafeInputError(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value, key);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    if (url.username || url.password) {
      throw new UnsafeInputError("Credentials in the request URL are not supported");
    }
    for (const [key, value] of Object.entries(query)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new UnsafeInputError(`Prototype pollution key rejected: ${key}`);
      }
      const safe = sanitizeQueryValue(value, key);
      if (safe !== null && safe !== "") {
        url.searchParams.set(key, safe);
      }
    }
    return url;
  }

  /** `GET .../connections` — list all virtual network gateway connections in a resource group. */
  async listConnections(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>("GET", CONNECTIONS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    }, undefined, options);
  }

  /** `GET .../connections/{name}` — get one connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("GET", CONNECTION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, undefined, options);
  }

  /** `PUT .../connections/{name}` — create or update a connection (long running). */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("PUT", CONNECTION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, body, options);
  }

  /** `PATCH .../connections/{name}` — update connection tags (long running). */
  async updateConnectionTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("PATCH", CONNECTION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, body, options);
  }

  /** `DELETE .../connections/{name}` — delete a connection (long running). */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONNECTION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, undefined, options);
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async getConnectionSharedKey(params: ConnectionParams, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("GET", SHARED_KEY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key (long running). */
  async setConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("PUT", SHARED_KEY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the connection shared key (long running). */
  async resetConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>("POST", `${SHARED_KEY}/reset`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, body, options);
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — generate a VPN device script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", `${CONNECTION}/vpndeviceconfigurationscript`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    }, body, options);
  }

  /** `GET .../localNetworkGateways` — list the local network gateways of a resource group. */
  async listLocalNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>("GET", LOCAL_GATEWAYS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    }, undefined, options);
  }

  /** `GET .../localNetworkGateways/{name}` — get one local network gateway. */
  async getLocalNetworkGateway(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("GET", LOCAL_GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    }, undefined, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway (long running). */
  async createOrUpdateLocalNetworkGateway(
    params: LocalGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PUT", LOCAL_GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    }, body, options);
  }

  /** `PATCH .../localNetworkGateways/{name}` — update local network gateway tags (long running). */
  async updateLocalNetworkGatewayTags(
    params: LocalGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PATCH", LOCAL_GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    }, body, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway (long running). */
  async deleteLocalNetworkGateway(params: LocalGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", LOCAL_GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      localNetworkGatewayName: params.localNetworkGatewayName,
    }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways` — list the virtual network gateways of a resource group. */
  async listVirtualNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>("GET", GATEWAYS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` — get one virtual network gateway. */
  async getVirtualNetworkGateway(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("GET", GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway (long running). */
  async createOrUpdateVirtualNetworkGateway(
    params: GatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PUT", GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, body, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update virtual network gateway tags (long running). */
  async updateVirtualNetworkGatewayTags(
    params: GatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PATCH", GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, body, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway (long running). */
  async deleteVirtualNetworkGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GATEWAY, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list the connections of a gateway. */
  async listGatewayConnections(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request<VirtualNetworkGatewayListConnectionsResult>("GET", `${GATEWAY}/connections`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `POST .../generatevpnclientpackage` — generate a VPN client package (long running). */
  async generateVpnClientPackage(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", `${GATEWAY}/generatevpnclientpackage`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, body, options);
  }

  /** `POST .../generatevpnprofile` — generate a VPN profile (long running). */
  async generateVpnProfile(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", `${GATEWAY}/generatevpnprofile`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, body, options);
  }

  /** `POST .../getAdvertisedRoutes` — routes advertised to a peer (long running). */
  async getAdvertisedRoutes(
    params: GatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>("POST", `${GATEWAY}/getAdvertisedRoutes`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, { ...options, peer });
  }

  /** `POST .../getBgpPeerStatus` — status of all BGP peers (long running). */
  async getBgpPeerStatus(
    params: GatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>("POST", `${GATEWAY}/getBgpPeerStatus`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, { ...options, peer });
  }

  /** `POST .../getLearnedRoutes` — routes learned by the gateway (long running). */
  async getLearnedRoutes(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>("POST", `${GATEWAY}/getLearnedRoutes`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `POST .../getvpnclientipsecparameters` — read the P2S IPSec parameters (long running). */
  async getVpnClientIpsecParameters(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>("POST", `${GATEWAY}/getvpnclientipsecparameters`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `POST .../getvpnprofilepackageurl` — read a pre-generated VPN profile URL (long running). */
  async getVpnProfilePackageUrl(params: GatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", `${GATEWAY}/getvpnprofilepackageurl`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `POST .../reset` — reset the primary of a gateway (long running). */
  async resetVirtualNetworkGateway(
    params: GatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("POST", `${GATEWAY}/reset`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, { ...options, gatewayVip });
  }

  /** `POST .../resetvpnclientsharedkey` — reset the VPN client shared key (long running). */
  async resetVpnClientSharedKey(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${GATEWAY}/resetvpnclientsharedkey`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /** `POST .../setvpnclientipsecparameters` — set the P2S IPSec parameters (long running). */
  async setVpnClientIpsecParameters(
    params: GatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>("POST", `${GATEWAY}/setvpnclientipsecparameters`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, body, options);
  }

  /** `POST .../supportedvpndevices` — supported VPN devices as XML. */
  async supportedVpnDevices(params: GatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", `${GATEWAY}/supportedvpndevices`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkGatewayName: params.virtualNetworkGatewayName,
    }, undefined, options);
  }

  /**
   * Resolve the bearer token exactly once across concurrent callers.
   * A shared in-flight promise prevents a refresh stampede / token race.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "string") {
      return this.accessToken;
    }
    if (typeof this.accessToken !== "function") {
      return undefined;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.pendingToken === null) {
      this.pendingToken = (async () => {
        const token = await this.accessTokenProvider();
        this.cachedToken = token;
        return token;
      })();
    }
    try {
      return await this.pendingToken;
    } finally {
      this.pendingToken = null;
    }
  }

  /** Invoke the configured token provider. */
  private async accessTokenProvider(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return undefined;
    }
    const token = await this.accessToken();
    if (typeof token !== "string" || token.length === 0) {
      return undefined;
    }
    if (token.length > MAX_TOKEN_LENGTH || CONTROL_CHARS.test(token)) {
      throw new UnsafeInputError("Token provider returned an unusable token");
    }
    return token;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions & { readonly peer?: string; readonly gatewayVip?: string }
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      peer: options.peer,
      gatewayVip: options.gatewayVip,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && payload.length > MAX_REQUEST_BYTES) {
      throw new UnsafeInputError(`Request body exceeds ${MAX_REQUEST_BYTES} bytes`);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (POLLUTION_KEYS.has(key)) {
            throw new UnsafeInputError(`Prototype pollution key rejected in headers: ${key}`);
          }
          if (CONTROL_CHARS.test(key)) {
            throw new UnsafeInputError("Invalid control character in header name");
          }
          headers.set(key, sanitizeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token !== undefined && token !== "") {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`, "Authorization"));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await readCapped(response);
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
