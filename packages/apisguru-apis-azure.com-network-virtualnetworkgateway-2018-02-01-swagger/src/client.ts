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

/** 100% of the operations defined in the Virtual Network Gateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: P_CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: P_CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: P_CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: P_CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: P_SHARED_KEY, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: P_SHARED_KEY, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: `${P_SHARED_KEY}/reset`, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: `${P_CONNECTION}/vpndeviceconfigurationscript`, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: P_LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: P_LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: P_LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: P_LOCAL_GATEWAY, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: P_LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: P_GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: P_GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: P_GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: P_GATEWAY, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: P_GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${P_GATEWAY}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: `${P_GATEWAY}/generatevpnclientpackage`, operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: `${P_GATEWAY}/generatevpnprofile`, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: `${P_GATEWAY}/getAdvertisedRoutes`, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: `${P_GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${P_GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${P_GATEWAY}/getvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: `${P_GATEWAY}/getvpnprofilepackageurl`, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: `${P_GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: `${P_GATEWAY}/setvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: `${P_GATEWAY}/supportedvpndevices`, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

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
const METHODS: ReadonlySet<string> = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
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

const scope = (subscriptionId: string, resourceGroupName: string): Record<string, string> => ({
  subscriptionId,
  resourceGroupName,
});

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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  if (!contentType.toLowerCase().includes("json")) return text;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

async function readBounded(response: Response, maxBytes: number): Promise<string> {
  if (maxBytes <= 0) return "";
  const raw = new Uint8Array(await response.arrayBuffer());
  if (raw.byteLength > maxBytes) throw new Error("Response body exceeds size limit");
  return new TextDecoder().decode(raw);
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

interface Transport {
  readonly token: string | undefined;
  readonly tokenProvider: TokenProvider | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxBytes: number;
  readonly fetch: FetchLike;
}

/**
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * @example
 * const client = new VirtualNetworkGatewayClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listGateways("sub-id", "rg1");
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
      token: options.token,
      tokenProvider: options.tokenProvider,
      headers: options.headers ?? {},
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      maxBytes: options.maxResponseBytes ?? MAX_RESPONSE_BYTES,
      fetch: options.fetch ?? globalThis.fetch,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Endpoint path must be rooted and relative");
    if (UNSAFE_SEGMENT.test(path)) throw new Error("Path traversal segment rejected");
    const base = assertSafeBase(this.baseUrl);
    const url = new URL(`${base.origin}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) throw new Error("URL origin mismatch (SSRF blocked)");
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
    const provider = this.t.tokenProvider;
    if (provider === undefined) return this.t.token;
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => provider())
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
    const verb = method.toUpperCase();
    if (!METHODS.has(verb)) throw new Error(`Unsupported HTTP method: ${method}`);
    const body = options.body;
    if (body !== undefined) assertSafeValue(body, this.t.maxBytes);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const callerSignal = options.signal;
    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) throw abortError();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t.timeoutMs);
      const forward = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.t.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        const bearer = await this.currentToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }
        const response = await this.t.fetch(url, {
          method: verb,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await readBounded(response, this.t.maxBytes);
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);
        if (response.ok) return { status: response.status, headers: response.headers, data: parsed };
        if (RETRYABLE.has(response.status) && attempt < this.t.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (isAborted(callerSignal)) throw abortError();
        if (attempt >= this.t.maxRetries) throw error;
        await sleep(this.t.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2_000);
    return this.t.baseDelayMs * (attempt + 1);
  }

  /** `GET .../connections` */
  listConnections(s: string, r: string, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayConnectionListResult>("GET", P_CONNECTIONS, scope(s, r), { signal: o.signal });
  }

  /** `DELETE .../connections/{name}` */
  deleteConnection(s: string, r: string, c: string, o: RequestOptions = {}) {
    return this.outcome("DELETE", P_CONNECTION, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { signal: o.signal });
  }

  /** `GET .../connections/{name}` */
  getConnection(s: string, r: string, c: string, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayConnection>("GET", P_CONNECTION, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { signal: o.signal });
  }

  /** `PATCH .../connections/{name}` */
  updateConnectionTags(s: string, r: string, c: string, body: TagsObject, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayConnection>("PATCH", P_CONNECTION, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { body, signal: o.signal });
  }

  /** `PUT .../connections/{name}` */
  createOrUpdateConnection(s: string, r: string, c: string, body: VirtualNetworkGatewayConnection, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayConnection>("PUT", P_CONNECTION, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { body, signal: o.signal });
  }

  /** `GET .../connections/{name}/sharedkey` */
  getSharedKey(s: string, r: string, c: string, o: RequestOptions = {}) {
    return this.call<ConnectionSharedKey>("GET", P_SHARED_KEY, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { signal: o.signal });
  }

  /** `PUT .../connections/{name}/sharedkey` */
  setSharedKey(s: string, r: string, c: string, body: ConnectionSharedKey, o: RequestOptions = {}) {
    return this.call<ConnectionSharedKey>("PUT", P_SHARED_KEY, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { body, signal: o.signal });
  }

  /** `POST .../connections/{name}/sharedkey/reset` */
  resetSharedKey(s: string, r: string, c: string, body: ConnectionResetSharedKey, o: RequestOptions = {}) {
    return this.outcome<ConnectionResetSharedKey>("POST", `${P_SHARED_KEY}/reset`, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { body, signal: o.signal });
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` */
  vpnDeviceConfigurationScript(s: string, r: string, c: string, body: VpnDeviceScriptParameters, o: RequestOptions = {}) {
    return this.call<string>("POST", `${P_CONNECTION}/vpndeviceconfigurationscript`, { ...scope(s, r), virtualNetworkGatewayConnectionName: c }, { body, signal: o.signal });
  }

  /** `GET .../localNetworkGateways` */
  listLocalNetworkGateways(s: string, r: string, o: RequestOptions = {}) {
    return this.call<LocalNetworkGatewayListResult>("GET", P_LOCAL_GATEWAYS, scope(s, r), { signal: o.signal });
  }

  /** `DELETE .../localNetworkGateways/{name}` */
  deleteLocalNetworkGateway(s: string, r: string, l: string, o: RequestOptions = {}) {
    return this.outcome("DELETE", P_LOCAL_GATEWAY, { ...scope(s, r), localNetworkGatewayName: l }, { signal: o.signal });
  }

  /** `GET .../localNetworkGateways/{name}` */
  getLocalNetworkGateway(s: string, r: string, l: string, o: RequestOptions = {}) {
    return this.call<LocalNetworkGateway>("GET", P_LOCAL_GATEWAY, { ...scope(s, r), localNetworkGatewayName: l }, { signal: o.signal });
  }

  /** `PATCH .../localNetworkGateways/{name}` */
  updateLocalNetworkGatewayTags(s: string, r: string, l: string, body: TagsObject, o: RequestOptions = {}) {
    return this.call<LocalNetworkGateway>("PATCH", P_LOCAL_GATEWAY, { ...scope(s, r), localNetworkGatewayName: l }, { body, signal: o.signal });
  }

  /** `PUT .../localNetworkGateways/{name}` */
  createOrUpdateLocalNetworkGateway(s: string, r: string, l: string, body: LocalNetworkGateway, o: RequestOptions = {}) {
    return this.call<LocalNetworkGateway>("PUT", P_LOCAL_GATEWAY, { ...scope(s, r), localNetworkGatewayName: l }, { body, signal: o.signal });
  }

  /** `GET .../virtualNetworkGateways` */
  listGateways(s: string, r: string, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayListResult>("GET", P_GATEWAYS, scope(s, r), { signal: o.signal });
  }

  /** `DELETE .../virtualNetworkGateways/{name}` */
  deleteGateway(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.outcome("DELETE", P_GATEWAY, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `GET .../virtualNetworkGateways/{name}` */
  getGateway(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGateway>("GET", P_GATEWAY, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `PATCH .../virtualNetworkGateways/{name}` */
  updateGatewayTags(s: string, r: string, g: string, body: TagsObject, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGateway>("PATCH", P_GATEWAY, { ...scope(s, r), virtualNetworkGatewayName: g }, { body, signal: o.signal });
  }

  /** `PUT .../virtualNetworkGateways/{name}` */
  createOrUpdateGateway(s: string, r: string, g: string, body: VirtualNetworkGateway, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGateway>("PUT", P_GATEWAY, { ...scope(s, r), virtualNetworkGatewayName: g }, { body, signal: o.signal });
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` */
  listGatewayConnections(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.call<VirtualNetworkGatewayListConnectionsResult>("GET", `${P_GATEWAY}/connections`, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` */
  generateVpnClientPackage(s: string, r: string, g: string, body: VpnClientParameters, o: RequestOptions = {}) {
    return this.outcome<string>("POST", `${P_GATEWAY}/generatevpnclientpackage`, { ...scope(s, r), virtualNetworkGatewayName: g }, { body, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` */
  generateVpnProfile(s: string, r: string, g: string, body: VpnClientParameters, o: RequestOptions = {}) {
    return this.outcome<string>("POST", `${P_GATEWAY}/generatevpnprofile`, { ...scope(s, r), virtualNetworkGatewayName: g }, { body, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` */
  getAdvertisedRoutes(s: string, r: string, g: string, peer: string, o: RequestOptions = {}) {
    return this.outcome<GatewayRouteListResult>("POST", `${P_GATEWAY}/getAdvertisedRoutes`, { ...scope(s, r), virtualNetworkGatewayName: g }, { query: { peer }, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` */
  getBgpPeerStatus(s: string, r: string, g: string, peer?: string, o: RequestOptions = {}) {
    return this.outcome<BgpPeerStatusListResult>("POST", `${P_GATEWAY}/getBgpPeerStatus`, { ...scope(s, r), virtualNetworkGatewayName: g }, { query: { peer }, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` */
  getLearnedRoutes(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.outcome<GatewayRouteListResult>("POST", `${P_GATEWAY}/getLearnedRoutes`, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters` */
  getVpnclientIpsecParameters(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.call<VpnClientIPsecParameters>("POST", `${P_GATEWAY}/getvpnclientipsecparameters`, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` */
  getVpnProfilePackageUrl(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.outcome<string>("POST", `${P_GATEWAY}/getvpnprofilepackageurl`, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` */
  resetGateway(s: string, r: string, g: string, gatewayVip?: string, o: RequestOptions = {}) {
    return this.outcome<VirtualNetworkGateway>("POST", `${P_GATEWAY}/reset`, { ...scope(s, r), virtualNetworkGatewayName: g }, { query: { gatewayVip }, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters` */
  setVpnclientIpsecParameters(s: string, r: string, g: string, body: VpnClientIPsecParameters, o: RequestOptions = {}) {
    return this.outcome<VpnClientIPsecParameters>("POST", `${P_GATEWAY}/setvpnclientipsecparameters`, { ...scope(s, r), virtualNetworkGatewayName: g }, { body, signal: o.signal });
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` */
  supportedVpnDevices(s: string, r: string, g: string, o: RequestOptions = {}) {
    return this.call<string>("POST", `${P_GATEWAY}/supportedvpndevices`, { ...scope(s, r), virtualNetworkGatewayName: g }, { signal: o.signal });
  }
}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
