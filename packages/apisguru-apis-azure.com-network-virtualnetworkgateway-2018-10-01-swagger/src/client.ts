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
const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
/** Connection collection, and one connection. */
const C0 = `${BASE}/connections`;
const C = `${C0}/{virtualNetworkGatewayConnectionName}`;
/** Gateway collection, and one gateway. */
const G0 = `${BASE}/virtualNetworkGateways`;
const G = `${G0}/{virtualNetworkGatewayName}`;

/** Distinct path templates, referenced by index from the operation table. */
const PATHS = [
  C0,
  C,
  `${C}/sharedkey`,
  `${C}/sharedkey/reset`,
  `${C}/vpndeviceconfigurationscript`,
  `${BASE}/localNetworkGateways`,
  `${BASE}/localNetworkGateways/{localNetworkGatewayName}`,
  G0,
  G,
  `${G}/connections`,
  `${G}/generatevpnclientpackage`,
  `${G}/generatevpnprofile`,
  `${G}/getAdvertisedRoutes`,
  `${G}/getBgpPeerStatus`,
  `${G}/getLearnedRoutes`,
  `${G}/getvpnclientipsecparameters`,
  `${G}/getvpnprofilepackageurl`,
  `${G}/reset`,
  `${G}/resetvpnclientsharedkey`,
  `${G}/setvpnclientipsecparameters`,
  `${G}/supportedvpndevices`,
];

/** Operation-id namespaces, keyed by the leading character of a table entry. */
const NS: Record<string, string> = {
  C: "VirtualNetworkGatewayConnections_",
  G: "VirtualNetworkGateways_",
  L: "LocalNetworkGateways_",
};

/**
 * Single source of truth for every operation:
 * `methodName,METHOD,pathIndex,argumentKind,operationId`.
 *
 * Argument kinds: `0` scope + options, `1` scope + body + options,
 * `3` scope + peer, `4` scope + optional peer, `5` scope + optional gateway VIP.
 */
const OPS = `listConnections,GET,0,0,CList
getConnection,GET,1,0,CGet
createOrUpdateConnection,PUT,1,1,CCreateOrUpdate
updateConnectionTags,PATCH,1,1,CUpdateTags
deleteConnection,DELETE,1,0,CDelete
getConnectionSharedKey,GET,2,0,CGetSharedKey
setConnectionSharedKey,PUT,2,1,CSetSharedKey
resetConnectionSharedKey,POST,3,1,CResetSharedKey
vpnDeviceConfigurationScript,POST,4,1,GVpnDeviceConfigurationScript
listLocalNetworkGateways,GET,5,0,LList
getLocalNetworkGateway,GET,6,0,LGet
createOrUpdateLocalNetworkGateway,PUT,6,1,LCreateOrUpdate
updateLocalNetworkGatewayTags,PATCH,6,1,LUpdateTags
deleteLocalNetworkGateway,DELETE,6,0,LDelete
listVirtualNetworkGateways,GET,7,0,GList
getVirtualNetworkGateway,GET,8,0,GGet
createOrUpdateVirtualNetworkGateway,PUT,8,1,GCreateOrUpdate
updateVirtualNetworkGatewayTags,PATCH,8,1,GUpdateTags
deleteVirtualNetworkGateway,DELETE,8,0,GDelete
listGatewayConnections,GET,9,0,GListConnections
generateVpnClientPackage,POST,10,1,GGeneratevpnclientpackage
generateVpnProfile,POST,11,1,GGenerateVpnProfile
getAdvertisedRoutes,POST,12,3,GGetAdvertisedRoutes
getBgpPeerStatus,POST,13,4,GGetBgpPeerStatus
getLearnedRoutes,POST,14,0,GGetLearnedRoutes
getVpnClientIpsecParameters,POST,15,0,GGetVpnclientIpsecParameters
getVpnProfilePackageUrl,POST,16,0,GGetVpnProfilePackageUrl
resetVirtualNetworkGateway,POST,17,5,GReset
resetVpnClientSharedKey,POST,18,0,GResetVpnClientSharedKey
setVpnClientIpsecParameters,POST,19,1,GSetVpnclientIpsecParameters
supportedVpnDevices,POST,20,0,GSupportedVpnDevices`.split("\n");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((line) => {
  const [, method, index, , id] = line.split(",");
  return { method: method!, path: PATHS[+index!]!, operationId: NS[id!.charAt(0)]! + id!.slice(1) };
});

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

/** Default API root and `api-version`. */
const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-10-01";
/** Status codes worth retrying. */
const RETRY = [429, 502, 503, 504];
/** Upper bound applied to a server supplied `Retry-After` delay. */
const MAX_RETRY_AFTER_MS = 2_000;

/** Response, request body, depth, node, header, path and query caps. */
const MAX_RESP = 16 * 1024 * 1024;
const MAX_REQ = 4 * 1024 * 1024;
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_HEADER = 8 * 1024;
const MAX_PATH = 512;
const MAX_QUERY = 2_048;

/** Keys that could rewrite an object prototype when merged. */
const BAD_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Control characters (including CR/LF/NUL) are never valid in a header or path. */
const CTRL = /[\u0000-\u001f\u007f]/;

/** Error raised when caller supplied data fails a safety check. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const unsafe = (message: string): UnsafeInputError => new UnsafeInputError(message);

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
  if (CTRL.test(value)) {
    throw unsafe(`Bad ${headerName} value`);
  }
  if (value.length > MAX_HEADER) {
    throw unsafe(`${headerName} too long`);
  }
  return value;
}

function sanitizePathParam(value: PathValue, key = "parameter"): string {
  const raw = String(value);
  if (raw.length > MAX_PATH) {
    throw unsafe(`${key} too long`);
  }
  if (CTRL.test(raw) || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw unsafe(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryValue(value: QueryValue, key: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const raw = String(value);
  if (raw.length > MAX_QUERY) {
    throw unsafe(`Query ${key} too long`);
  }
  if (CTRL.test(raw)) {
    throw unsafe(`Bad query ${key}`);
  }
  return raw;
}

/**
 * Deep-copy a request payload, rejecting prototype-polluting keys, cycles and
 * excessive depth so a hostile payload cannot exhaust the stack.
 */
export function sanitizePayload(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (depth > MAX_DEPTH) {
    throw unsafe("Body too deep");
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
      throw unsafe(`Bad body value: ${typeof value}`);
    }
    return value;
  }
  if (seen.has(value)) {
    throw unsafe("Cyclic body");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_NODES) {
      throw unsafe("Body array too large");
    }
    return value.map((entry) => sanitizePayload(entry, depth + 1, seen));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null);
  const keys = Object.keys(source);
  if (keys.length > MAX_NODES) {
    throw unsafe("Body object too large");
  }
  for (const key of keys) {
    if (BAD_KEYS.includes(key)) {
      throw unsafe(`Bad key: ${key}`);
    }
    if (CTRL.test(key)) {
      throw unsafe("Bad body key");
    }
    out[key] = sanitizePayload(source[key], depth + 1, seen);
  }
  return out;
}

/** Reject non-HTTP(S) roots, embedded credentials and metadata endpoints. */
function assertSafeBaseUrl(base: URL): void {
  const host = base.hostname.toLowerCase();
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw unsafe(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw unsafe("Base URL credentials");
  }
  if (
    host === "169.254.169.254" ||
    host === "metadata.google.internal" ||
    host === "100.100.100.200" ||
    host.endsWith(".internal")
  ) {
    throw unsafe(`Blocked host: ${host}`);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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

/** Read a response body, refusing anything above the response cap. */
async function readCapped(response: Response): Promise<string> {
  const over = (): ApiError => new ApiError(`Response body exceeds ${MAX_RESP} bytes`, response.status, null);
  if (Number(response.headers.get("Content-Length") ?? "0") > MAX_RESP) {
    throw over();
  }
  const text = await response.text();
  if (text.length > MAX_RESP) {
    throw over();
  }
  return text;
}

/** Delay requested by a `Retry-After` header, clamped to a sane maximum. */
function retryAfterMs(response: Response, fallbackMs: number): number {
  const seconds = Number(response.headers.get("Retry-After") ?? "0");
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return fallbackMs;
  }
  return Math.min(seconds * 1e3, MAX_RETRY_AFTER_MS);
}

/** The caller cancelled the request: never retried. */
class AbortedError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? `Request aborted: ${cause.message}` : "Request aborted");
    this.name = "AbortError";
  }
}

/** Extra query parameters forwarded by the diagnostic operations. */
type ExtraQuery = { readonly peer?: string; readonly gatewayVip?: string };

/** Path parameters, with the subscription id resolved by the client. */
type PathParams = Record<string, PathValue | undefined>;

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
  /** Constructor options, read with defaults at each use site. */
  private readonly c: ClientOptions;
  /** In-flight token refresh, shared so concurrent calls never race. */
  private p: Promise<string | undefined> | null = null;
  /** Last resolved token, reused until the provider is asked to refresh. */
  private t: string | undefined = undefined;
  /** Refresh generation, bumped by {@link invalidateToken} to discard stale results. */
  private g = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.c = options;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (CTRL.test(pathTemplate)) {
      throw unsafe("Bad path template");
    }
    const base = new URL(this.baseUrl);
    assertSafeBaseUrl(base);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const supplied = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
      const value = supplied === undefined && key === "subscriptionId" ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
        throw unsafe(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value, key);
    });
    const url = new URL(
      `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`
    );
    if (url.origin !== base.origin) {
      throw unsafe("Origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (BAD_KEYS.includes(key)) {
        throw unsafe(`Bad key: ${key}`);
      }
      const safe = sanitizeQueryValue(value, key);
      if (safe !== null && safe !== "") {
        url.searchParams.set(key, safe);
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token exactly once across concurrent callers.
   *
   * A shared in-flight promise prevents a refresh stampede / token race, and
   * it is cleared as soon as it settles so a failed refresh can be retried and
   * a token resolved after {@link invalidateToken} is never cached again.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.c.accessToken;
    if (typeof source !== "function") {
      return typeof source === "string" ? source : undefined;
    }
    if (this.t !== undefined) {
      return this.t;
    }
    if (this.p === null) {
      const generation = this.g;
      const pending = (async () => {
        const token = await source();
        if (typeof token !== "string" || token.length === 0) {
          return undefined;
        }
        if (CTRL.test(token)) {
          throw unsafe("Bad token");
        }
        if (generation === this.g) {
          this.t = token;
        }
        return token;
      })();
      this.p = pending;
      pending.then(
        () => {
          if (this.p === pending) {
            this.p = null;
          }
        },
        () => {
          if (this.p === pending) {
            this.p = null;
          }
        }
      );
    }
    return this.p;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.t = undefined;
    this.g += 1;
    this.p = null;
  }

  /** Build the request headers once per request. */
  private buildHeaders(payload: string | undefined, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.c.headers ?? {})) {
      if (BAD_KEYS.includes(key)) {
        throw unsafe(`Bad header ${key}`);
      }
      if (CTRL.test(key)) {
        throw unsafe("Bad header name");
      }
      headers.set(key, sanitizeHeaderValue(value, key));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token !== undefined && token !== "") {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`, "Authorization"));
    }
    return headers;
  }

  /** Execute one operation with retries, timeouts and response caps. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    options: RequestOptions & ExtraQuery,
    body?: unknown
  ): Promise<T> {
    const { maxRetries = 2, baseDelayMs = 50, timeoutMs = 15_000 } = this.c;
    const callerSignal = options.signal;
    const url = this.buildUrl(pathTemplate, pathParams as PathParams, {
      "api-version": options.apiVersion ?? this.c.apiVersion ?? API_VERSION,
      peer: options.peer,
      gatewayVip: options.gatewayVip,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && payload.length > MAX_REQ) {
      throw unsafe("Request body too large");
    }
    const token = await this.resolveToken();
    const headers = this.buildHeaders(payload, token);
    const fetchFn = this.c.fetch ?? globalThis.fetch;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new AbortedError(callerSignal.reason);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await readCapped(response), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (attempt < maxRetries && RETRY.includes(response.status)) {
          await sleep(retryAfterMs(response, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (callerSignal?.aborted) {
          throw new AbortedError(callerSignal.reason);
        }
        if (error instanceof ApiError || error instanceof UnsafeInputError || attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Typed surface of every OpenAPI operation, bound to the prototype above. */
export interface OrchidClient {
  /** `GET .../connections` — list all virtual network gateway connections in a resource group. */
  listConnections(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult>;
  /** `GET .../connections/{name}` — get one connection. */
  getConnection(p: ConnectionParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  /** `PUT .../connections/{name}` — create or update a connection (long running). */
  createOrUpdateConnection(
    p: ConnectionParams,
    b: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  /** `PATCH .../connections/{name}` — update connection tags (long running). */
  updateConnectionTags(
    p: ConnectionParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  /** `DELETE .../connections/{name}` — delete a connection (long running). */
  deleteConnection(p: ConnectionParams, o?: RequestOptions): Promise<void>;
  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  getConnectionSharedKey(p: ConnectionParams, o?: RequestOptions): Promise<ConnectionSharedKey>;
  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key (long running). */
  setConnectionSharedKey(p: ConnectionParams, b: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey>;
  /** `POST .../connections/{name}/sharedkey/reset` — reset the connection shared key (long running). */
  resetConnectionSharedKey(
    p: ConnectionParams,
    b: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey>;
  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — generate a VPN device script. */
  vpnDeviceConfigurationScript(
    p: ConnectionParams,
    b: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string>;
  /** `GET .../localNetworkGateways` — list the local network gateways of a resource group. */
  listLocalNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult>;
  /** `GET .../localNetworkGateways/{name}` — get one local network gateway. */
  getLocalNetworkGateway(p: LocalGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway (long running). */
  createOrUpdateLocalNetworkGateway(
    p: LocalGatewayParams,
    b: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  /** `PATCH .../localNetworkGateways/{name}` — update local network gateway tags (long running). */
  updateLocalNetworkGatewayTags(
    p: LocalGatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway (long running). */
  deleteLocalNetworkGateway(p: LocalGatewayParams, o?: RequestOptions): Promise<void>;
  /** `GET .../virtualNetworkGateways` — list the virtual network gateways of a resource group. */
  listVirtualNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult>;
  /** `GET .../virtualNetworkGateways/{name}` — get one virtual network gateway. */
  getVirtualNetworkGateway(p: GatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway (long running). */
  createOrUpdateVirtualNetworkGateway(
    p: GatewayParams,
    b: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  /** `PATCH .../virtualNetworkGateways/{name}` — update virtual network gateway tags (long running). */
  updateVirtualNetworkGatewayTags(
    p: GatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway (long running). */
  deleteVirtualNetworkGateway(p: GatewayParams, o?: RequestOptions): Promise<void>;
  /** `GET .../virtualNetworkGateways/{name}/connections` — list the connections of a gateway. */
  listGatewayConnections(p: GatewayParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListConnectionsResult>;
  /** `POST .../generatevpnclientpackage` — generate a VPN client package (long running). */
  generateVpnClientPackage(p: GatewayParams, b: VpnClientParameters, o?: RequestOptions): Promise<string>;
  /** `POST .../generatevpnprofile` — generate a VPN profile (long running). */
  generateVpnProfile(p: GatewayParams, b: VpnClientParameters, o?: RequestOptions): Promise<string>;
  /** `POST .../getAdvertisedRoutes` — routes advertised to a peer (long running). */
  getAdvertisedRoutes(p: GatewayParams, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult>;
  /** `POST .../getBgpPeerStatus` — status of all BGP peers (long running). */
  getBgpPeerStatus(p: GatewayParams, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult>;
  /** `POST .../getLearnedRoutes` — routes learned by the gateway (long running). */
  getLearnedRoutes(p: GatewayParams, o?: RequestOptions): Promise<GatewayRouteListResult>;
  /** `POST .../getvpnclientipsecparameters` — read the P2S IPSec parameters (long running). */
  getVpnClientIpsecParameters(p: GatewayParams, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  /** `POST .../getvpnprofilepackageurl` — read a pre-generated VPN profile URL (long running). */
  getVpnProfilePackageUrl(p: GatewayParams, o?: RequestOptions): Promise<string>;
  /** `POST .../reset` — reset the primary of a gateway (long running). */
  resetVirtualNetworkGateway(p: GatewayParams, vip?: string, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  /** `POST .../resetvpnclientsharedkey` — reset the VPN client shared key (long running). */
  resetVpnClientSharedKey(p: GatewayParams, o?: RequestOptions): Promise<void>;
  /** `POST .../setvpnclientipsecparameters` — set the P2S IPSec parameters (long running). */
  setVpnClientIpsecParameters(
    p: GatewayParams,
    b: VpnClientIPsecParameters,
    o?: RequestOptions
  ): Promise<VpnClientIPsecParameters>;
  /** `POST .../supportedvpndevices` — supported VPN devices as XML. */
  supportedVpnDevices(p: GatewayParams, o?: RequestOptions): Promise<string>;
}

/** One operation implementation, shared by every generated method. */
type OpFn = (this: OrchidClient, params: object, extra?: unknown, options?: unknown) => Promise<unknown>;

/** Build the dispatcher for one route-table entry. */
function makeOp(method: string, path: string, kind: number): OpFn {
  return function (params, extra, options) {
    const opts = ((kind === 1 ? options : extra) ?? {}) as RequestOptions;
    const query: RequestOptions & ExtraQuery =
      kind > 2 ? { ...opts, [kind === 5 ? "gatewayVip" : "peer"]: extra as string } : opts;
    return this.request(method, path, params, query, kind === 1 ? extra : undefined);
  };
}

for (const line of OPS) {
  const [name, method, index, kind] = line.split(",");
  (OrchidClient.prototype as unknown as Record<string, OpFn>)[name!] = makeOp(method!, PATHS[+index!]!, +kind!);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
