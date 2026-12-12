/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every outbound request is validated for origin pinning (SSRF), path
 * traversal, prototype pollution, CRLF/header injection, payload
 * amplification and secret leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ARM = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const P_CONNECTIONS = `${ARM}/connections`;
const P_CONNECTION = `${P_CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const P_SHARED_KEY = `${P_CONNECTION}/sharedkey`;
const P_LOCAL_GATEWAYS = `${ARM}/localNetworkGateways`;
const P_LOCAL_GATEWAY = `${P_LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const P_GATEWAYS = `${ARM}/virtualNetworkGateways`;
const P_GATEWAY = `${P_GATEWAYS}/{virtualNetworkGatewayName}`;

const CN = "virtualNetworkGatewayConnectionName";
const LN = "localNetworkGatewayName";
const GN = "virtualNetworkGatewayName";

/** Mode flags of a table row: JSON body, or a long-running outcome instead of a decoded payload. */
const BODY = 1;
const OUTCOME = 2;

/**
 * One operation row: HTTP method, path template, operationId, public method
 * name, optional path parameter, optional query parameter and mode flags.
 */
type OpRow = readonly [
  method: string,
  path: string,
  operationId: string,
  name: string,
  param?: string | 0,
  query?: string | 0,
  mode?: number,
];

const OPS: readonly OpRow[] = [
  ["GET", P_CONNECTIONS, "VirtualNetworkGatewayConnections_List", "listConnections"],
  ["DELETE", P_CONNECTION, "VirtualNetworkGatewayConnections_Delete", "deleteConnection", CN, 0, OUTCOME],
  ["GET", P_CONNECTION, "VirtualNetworkGatewayConnections_Get", "getConnection", CN],
  ["PATCH", P_CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags", "updateConnectionTags", CN, 0, BODY],
  ["PUT", P_CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate", "createOrUpdateConnection", CN, 0, BODY],
  ["GET", P_SHARED_KEY, "VirtualNetworkGatewayConnections_GetSharedKey", "getSharedKey", CN],
  ["PUT", P_SHARED_KEY, "VirtualNetworkGatewayConnections_SetSharedKey", "setSharedKey", CN, 0, BODY],
  ["POST", `${P_SHARED_KEY}/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey", "resetSharedKey", CN, 0, BODY | OUTCOME],
  ["POST", `${P_CONNECTION}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript", "vpnDeviceConfigurationScript", CN, 0, BODY],
  ["GET", P_LOCAL_GATEWAYS, "LocalNetworkGateways_List", "listLocalNetworkGateways"],
  ["DELETE", P_LOCAL_GATEWAY, "LocalNetworkGateways_Delete", "deleteLocalNetworkGateway", LN, 0, OUTCOME],
  ["GET", P_LOCAL_GATEWAY, "LocalNetworkGateways_Get", "getLocalNetworkGateway", LN],
  ["PATCH", P_LOCAL_GATEWAY, "LocalNetworkGateways_UpdateTags", "updateLocalNetworkGatewayTags", LN, 0, BODY],
  ["PUT", P_LOCAL_GATEWAY, "LocalNetworkGateways_CreateOrUpdate", "createOrUpdateLocalNetworkGateway", LN, 0, BODY],
  ["GET", P_GATEWAYS, "VirtualNetworkGateways_List", "listGateways"],
  ["DELETE", P_GATEWAY, "VirtualNetworkGateways_Delete", "deleteGateway", GN, 0, OUTCOME],
  ["GET", P_GATEWAY, "VirtualNetworkGateways_Get", "getGateway", GN],
  ["PATCH", P_GATEWAY, "VirtualNetworkGateways_UpdateTags", "updateGatewayTags", GN, 0, BODY],
  ["PUT", P_GATEWAY, "VirtualNetworkGateways_CreateOrUpdate", "createOrUpdateGateway", GN, 0, BODY],
  ["GET", `${P_GATEWAY}/connections`, "VirtualNetworkGateways_ListConnections", "listGatewayConnections", GN],
  ["POST", `${P_GATEWAY}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage", "generateVpnClientPackage", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile", "generateVpnProfile", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes", "getAdvertisedRoutes", GN, "peer", OUTCOME],
  ["POST", `${P_GATEWAY}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus", "getBgpPeerStatus", GN, "peer", OUTCOME],
  ["POST", `${P_GATEWAY}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes", "getLearnedRoutes", GN, 0, OUTCOME],
  ["POST", `${P_GATEWAY}/getvpnclientipsecparameters`, "VirtualNetworkGateways_GetVpnclientIpsecParameters", "getVpnclientIpsecParameters", GN],
  ["POST", `${P_GATEWAY}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl", "getVpnProfilePackageUrl", GN, 0, OUTCOME],
  ["POST", `${P_GATEWAY}/reset`, "VirtualNetworkGateways_Reset", "resetGateway", GN, "gatewayVip", OUTCOME],
  ["POST", `${P_GATEWAY}/setvpnclientipsecparameters`, "VirtualNetworkGateways_SetVpnclientIpsecParameters", "setVpnclientIpsecParameters", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices", "supportedVpnDevices", GN],
];

/** 100% of the operations defined in the Virtual Network Gateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
/** Supplies a bearer token, refreshed lazily with single-flight de-duplication. */
export type TokenProvider = () => Promise<string>;

/** Reference to another sub-resource. */
export interface SubResource { readonly id?: string }
/** Tags payload used by the PATCH operations. */
export interface TagsObject { readonly tags?: Readonly<Record<string, string>> }
/** Common ARM resource envelope. */
export interface ResourceEnvelope {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}
/** BGP settings of a gateway or local network gateway. */
export interface BgpSettings { readonly asn?: number; readonly bgpPeeringAddress?: string; readonly peerWeight?: number }
/** Address space of a virtual or local network. */
export interface AddressSpace { readonly addressPrefixes?: readonly string[] }
/** An IPSec policy for a gateway connection. */
export interface IpsecPolicy {
  readonly dhGroup?: string;
  readonly ikeEncryption?: string;
  readonly ikeIntegrity?: string;
  readonly ipsecEncryption?: string;
  readonly ipsecIntegrity?: string;
  readonly pfsGroup?: string;
  readonly saDataSizeKilobytes?: number;
  readonly saLifeTimeSeconds?: number;
}
/** P2S IPSec parameters of a virtual network gateway. */
export type VpnClientIPsecParameters = IpsecPolicy;
/** Tunnel health entry of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}
/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly connectionStatus?: string;
  readonly connectionType?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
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
  readonly virtualNetworkGateway1?: SubResource;
  readonly virtualNetworkGateway2?: SubResource;
}
/** A virtual network gateway connection. */
export interface VirtualNetworkGatewayConnection extends ResourceEnvelope {
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}
/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}
/** Shared key of a connection. */
export interface ConnectionSharedKey { readonly value: string }
/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey { readonly keyLength: number }
/** Parameters for the VPN device configuration script. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}
/** Properties of a local network gateway. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}
/** A local network gateway. */
export interface LocalNetworkGateway extends ResourceEnvelope {
  readonly properties?: LocalNetworkGatewayProperties;
}
/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}
/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku { readonly capacity?: number; readonly name?: string; readonly tier?: string }
/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}
/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayProperties {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
}
/** A virtual network gateway. */
export interface VirtualNetworkGateway extends ResourceEnvelope {
  readonly properties?: VirtualNetworkGatewayProperties;
}
/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}
/** List of connections attached to a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}
/** Parameters used to generate a VPN client package or profile. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}
/** BGP peer status entry. */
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
export interface BgpPeerStatusListResult { readonly value?: readonly BgpPeerStatus[] }
/** One gateway route. */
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
export interface GatewayRouteListResult { readonly value?: readonly GatewayRoute[] }
/** Outcome of a long-running or body-optional operation. */
export interface OperationOutcome<T = unknown> {
  readonly status: number;
  readonly data?: T;
  readonly location?: string;
  readonly retryAfter?: string;
}
/** Constructor options for {@link VirtualNetworkGatewayClient}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly tokenProvider?: TokenProvider;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxResponseBytes?: number;
  readonly fetch?: FetchLike;
}
/** Per-call options. */
export interface RequestOptions { readonly signal?: AbortSignal }
/** Options accepted by the internal transport. */
export interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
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
const DEFAULT_API_VERSION = "2018-02-01";
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_DEPTH = 64;
const MAX_NODES = 100_000;
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const POLLUTING: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY = /sharedkey|authorizationkey|secret|token|password|authorization/i;
const SECRET_SHAPE = /bearer\s+[^\s"',;]+/gi;
const UNSAFE_SEGMENT = /(^|[/\\])\.\.?([/\\]|$)|\.\.|%2e|%2f|%5c|\\|\u0000|[\r\n]/i;
const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Mutable accumulator for the per-call transport options. */
interface CallDraft {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Reject CR/LF and control characters that would split or smuggle a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  if (CONTROL_CHAR.test(value)) throw new Error("Invalid control character in header value");
  return value;
}

function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name");
  return name;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Cancellation error surfaced when the caller aborts (never retried). */
function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Runtime abort check kept outside the loop body so narrowing never hides live state. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) throw new Error(`Missing path parameter: ${key}`);
    if (UNSAFE_SEGMENT.test(value)) throw new Error("Path traversal segment rejected");
    return encodeURIComponent(value);
  });
}

/** Walk a value and reject prototype-polluting keys, cycles, and amplification bombs. */
export function assertSafeValue(value: unknown, maxBytes: number): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) throw new Error("Payload too complex (node budget exceeded)");
    if (depth > MAX_DEPTH) throw new Error("Payload too deeply nested");
    if (node === null || typeof node !== "object") return;
    if (seen.has(node)) throw new Error("Cyclic payload rejected");
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    for (const key of Object.keys(node)) {
      if (POLLUTING.has(key)) throw new Error("Prototype pollution key rejected");
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
  const serialized = JSON.stringify(value);
  if (serialized !== undefined && serialized.length > maxBytes) throw new Error("Payload too large");
}

/** Remove credentials and bearer material from anything destined for an error or log. */
export function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") return value.replace(SECRET_SHAPE, "Bearer [REDACTED]");
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item));
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactSecrets(item);
    }
    return out;
  }
  return value;
}

/** Reject userinfo, fragments and non-network protocols before any request is made. */
function assertSafeBase(base: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL (SSRF blocked)");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (parsed.hostname.length === 0) throw new Error("Base URL must include a host (SSRF blocked)");
  return parsed;
}

/** Normalized transport settings (short keys keep the bundle small). */
interface Transport {
  readonly k: string | undefined;
  readonly p: TokenProvider | undefined;
  readonly h: Readonly<Record<string, string>>;
  readonly to: number;
  readonly r: number;
  readonly d: number;
  readonly m: number;
  readonly f: FetchLike;
}

/** Decoded payload type of every table-driven operation. */
interface OpResults {
  listConnections: VirtualNetworkGatewayConnectionListResult;
  deleteConnection: OperationOutcome;
  getConnection: VirtualNetworkGatewayConnection;
  updateConnectionTags: VirtualNetworkGatewayConnection;
  createOrUpdateConnection: VirtualNetworkGatewayConnection;
  getSharedKey: ConnectionSharedKey;
  setSharedKey: ConnectionSharedKey;
  resetSharedKey: OperationOutcome<ConnectionResetSharedKey>;
  vpnDeviceConfigurationScript: string;
  listLocalNetworkGateways: LocalNetworkGatewayListResult;
  deleteLocalNetworkGateway: OperationOutcome;
  getLocalNetworkGateway: LocalNetworkGateway;
  updateLocalNetworkGatewayTags: LocalNetworkGateway;
  createOrUpdateLocalNetworkGateway: LocalNetworkGateway;
  listGateways: VirtualNetworkGatewayListResult;
  deleteGateway: OperationOutcome;
  getGateway: VirtualNetworkGateway;
  updateGatewayTags: VirtualNetworkGateway;
  createOrUpdateGateway: VirtualNetworkGateway;
  listGatewayConnections: VirtualNetworkGatewayListConnectionsResult;
  generateVpnClientPackage: OperationOutcome<string>;
  generateVpnProfile: OperationOutcome<string>;
  getAdvertisedRoutes: OperationOutcome<GatewayRouteListResult>;
  getBgpPeerStatus: OperationOutcome<BgpPeerStatusListResult>;
  getLearnedRoutes: OperationOutcome<GatewayRouteListResult>;
  getVpnclientIpsecParameters: VpnClientIPsecParameters;
  getVpnProfilePackageUrl: OperationOutcome<string>;
  resetGateway: OperationOutcome<VirtualNetworkGateway>;
  setVpnclientIpsecParameters: OperationOutcome<VpnClientIPsecParameters>;
  supportedVpnDevices: string;
}

type OpName = keyof OpResults;

/** One generated client method per table row: scope, then parameters, then request options. */
type OpMethods = {
  [K in OpName]: (subscriptionId: string, resourceGroupName: string, ...rest: unknown[]) => Promise<OpResults[K]>;
};

type Dispatch = (subscriptionId: string, resourceGroupName: string, ...rest: unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * Every operation is one row of {@link OPS} dispatched through a single
 * request function, so the transport and its safety checks exist only once.
 */
export class VirtualNetworkGatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly t: Transport;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBase(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.t = {
      k: options.token,
      p: options.tokenProvider,
      h: options.headers ?? {},
      to: options.timeoutMs ?? 15_000,
      r: options.maxRetries ?? 2,
      d: options.baseDelayMs ?? 50,
      m: options.maxResponseBytes ?? MAX_RESPONSE_BYTES,
      f: options.fetch ?? globalThis.fetch,
    };
    const methods = this as unknown as Record<string, Dispatch>;
    for (const [method, path, , name, param, query, mode] of OPS) {
      methods[name] = (subscriptionId, resourceGroupName, ...rest) => {
        const params: Record<string, string> = { subscriptionId, resourceGroupName };
        if (param !== undefined) params[param] = rest.shift() as string;
        const call: CallDraft = {};
        if (query) {
          const value = rest.shift() as QueryValue;
          if (value !== undefined && value !== null) call.query = { [query]: value };
        }
        if (mode !== undefined && (mode & BODY) !== 0) call.body = rest.shift();
        const perCall = rest.shift() as RequestOptions | undefined;
        if (perCall !== undefined) call.signal = perCall.signal;
        return mode !== undefined && (mode & OUTCOME) !== 0
          ? this.outcome(method, path, params, call)
          : this.call(method, path, params, call);
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Endpoint path must be rooted and relative");
    if (UNSAFE_SEGMENT.test(path)) throw new Error("Path traversal segment rejected");
    const url = new URL(`${assertSafeBase(this.baseUrl).origin}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTING.has(key)) throw new Error("Prototype pollution key rejected");
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /**
   * Resolve the bearer token, de-duplicating concurrent refreshes.
   *
   * Single-flight contract: while one provider call is in flight every
   * concurrent caller awaits the same promise. A rejected refresh is cleared
   * (never cached) so the next caller retries instead of inheriting the error.
   */
  private async currentToken(): Promise<string | undefined> {
    if (this.t.p === undefined) return this.t.k;
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => (this.t.p as TokenProvider)())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Execute one operation and decode its JSON payload. */
  async call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: CallOptions = {}
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, params), options);
    return result.data as T;
  }

  /** Execute one operation and keep the raw status plus optional payload. */
  async outcome<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: CallOptions = {}
  ): Promise<OperationOutcome<T>> {
    const result = await this.sendRaw(method, fillPath(template, params), options);
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(result.data === undefined ? {} : { data: result.data as T }),
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  private async sendRaw(method: string, path: string, options: CallOptions): Promise<RawResult> {
    const t = this.t;
    const body = options.body;
    if (body !== undefined) assertSafeValue(body, t.m);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const callerSignal = options.signal;
    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) throw abortError();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), t.to);
      const forward = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(t.h)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        const bearer = await this.currentToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }
        const response = await t.f(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const raw = new Uint8Array(await response.arrayBuffer());
        if (raw.byteLength > t.m) throw new Error("Response body exceeds size limit");
        const text = new TextDecoder().decode(raw);
        const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
        let parsed: unknown = text;
        if (text.length === 0) parsed = undefined;
        else if (contentType.includes("json")) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) throw new ApiError("Malformed JSON response", 200, text);
          }
        }
        if (response.ok) return { status: response.status, headers: response.headers, data: parsed };
        if (RETRYABLE.has(response.status) && attempt < t.r) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : t.d * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (isAborted(callerSignal)) throw abortError();
        if (attempt >= t.r) throw error;
        await sleep(t.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** One typed method per operation row, generated from {@link OPS}. */
export interface VirtualNetworkGatewayClient extends OpMethods {}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
