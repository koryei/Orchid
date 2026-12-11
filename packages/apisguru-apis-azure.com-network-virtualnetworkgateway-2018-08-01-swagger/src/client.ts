/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) and is
 * hardened against SSRF, path traversal, header injection, prototype pollution
 * and payload amplification. One compact operation table drives both the
 * exported `SDK_ENDPOINTS` manifest and the runtime method dispatch.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const N = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = `${N}/connections/{virtualNetworkGatewayConnectionName}`;
const L = `${N}/localNetworkGateways/{localNetworkGatewayName}`;
const G = `${N}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

/** `[method name, HTTP method, path template, body | query parameter]`. */
type Op = readonly [string, string, string, string?];

const OPS: readonly Op[] = [
  ["listConnections", "GET", `${N}/connections`],
  ["deleteConnection", "DELETE", C],
  ["getConnection", "GET", C],
  ["updateConnectionTags", "PATCH", C, "body"],
  ["createOrUpdateConnection", "PUT", C, "body"],
  ["getConnectionSharedKey", "GET", `${C}/sharedkey`],
  ["setConnectionSharedKey", "PUT", `${C}/sharedkey`, "body"],
  ["resetConnectionSharedKey", "POST", `${C}/sharedkey/reset`, "body"],
  ["vpnDeviceConfigurationScript", "POST", `${C}/vpndeviceconfigurationscript`, "body"],
  ["listLocalNetworkGateways", "GET", `${N}/localNetworkGateways`],
  ["deleteLocalNetworkGateway", "DELETE", L],
  ["getLocalNetworkGateway", "GET", L],
  ["updateLocalNetworkGatewayTags", "PATCH", L, "body"],
  ["createOrUpdateLocalNetworkGateway", "PUT", L, "body"],
  ["listVirtualNetworkGateways", "GET", `${N}/virtualNetworkGateways`],
  ["deleteVirtualNetworkGateway", "DELETE", G],
  ["getVirtualNetworkGateway", "GET", G],
  ["updateVirtualNetworkGatewayTags", "PATCH", G, "body"],
  ["createOrUpdateVirtualNetworkGateway", "PUT", G, "body"],
  ["listGatewayConnections", "GET", `${G}/connections`],
  ["generateVpnClientPackage", "POST", `${G}/generatevpnclientpackage`, "body"],
  ["generateVpnProfile", "POST", `${G}/generatevpnprofile`, "body"],
  ["getAdvertisedRoutes", "POST", `${G}/getAdvertisedRoutes`, "peer"],
  ["getBgpPeerStatus", "POST", `${G}/getBgpPeerStatus`, "peer?"],
  ["getLearnedRoutes", "POST", `${G}/getLearnedRoutes`],
  ["getVpnClientIpsecParameters", "POST", `${G}/getvpnclientipsecparameters`],
  ["getVpnProfilePackageUrl", "POST", `${G}/getvpnprofilepackageurl`],
  ["resetVirtualNetworkGateway", "POST", `${G}/reset`, "gatewayVip?"],
  ["resetVpnClientSharedKey", "POST", `${G}/resetvpnclientsharedkey`],
  ["setVpnClientIpsecParameters", "POST", `${G}/setvpnclientipsecparameters`, "body"],
  ["listSupportedVpnDevices", "POST", `${G}/supportedvpndevices`],
];

/** 100% of the operations defined in the virtualNetworkGateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Tags object for PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a virtual network or gateway. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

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

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly connectionProtocol?: string;
  readonly connectionStatus?: string;
  readonly connectionType?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly expressRouteGatewayBypass?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: { readonly id?: string };
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly [key: string]: unknown;
}

/** Tunnel health of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}

/** A connection entity as returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** List of connection entities attached to one gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly [key: string]: unknown;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends AzureResource {
  readonly etag?: string;
  readonly properties?: LocalNetworkGatewayProperties;
}

/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}

/** Virtual network gateway SKU. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** An IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends AzureResource {
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: { readonly id?: string };
    readonly subnet?: { readonly id?: string };
    readonly [key: string]: unknown;
  };
}

/** VPN client root certificate. */
export interface VpnClientRootCertificate extends AzureResource {
  readonly etag?: string;
  readonly properties?: { readonly provisioningState?: string; readonly publicCertData?: string };
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends AzureResource {
  readonly etag?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayProperties {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: { readonly id?: string };
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
  readonly [key: string]: unknown;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayProperties;
}

/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}

/** Shared key of a connection. */
export interface ConnectionSharedKey extends AzureResource {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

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

/** Parameters for VPN client package generation. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters for a P2S client. */
export interface VpnClientIPsecParameters {
  readonly dhGroup?: string;
  readonly ikeEncryption?: string;
  readonly ikeIntegrity?: string;
  readonly ipsecEncryption?: string;
  readonly ipsecIntegrity?: string;
  readonly pfsGroup?: string;
  readonly saDataSizeKilobytes?: number;
  readonly saLifeTimeSeconds?: number;
}

/** Parameters for the VPN device configuration script call. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Supplies a bearer token, synchronously or after an asynchronous refresh. */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link VirtualNetworkGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token, or a single-flight provider invoked on refresh. */
  token?: string | TokenProvider;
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
}

/** Envelope returned by every SDK operation. */
export interface ApiResult<T> {
  readonly status: number;
  readonly data: T | undefined;
  readonly location?: string;
  readonly retryAfter?: string;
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

const BASE = "https://management.azure.com";
const API_VERSION = "2018-08-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_PARAM = 2048;
const MAX_DEPTH = 32;
const MAX_BODY = 262_144;
const MAX_HEADER = 8_192;
const FORBIDDEN: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const SEPARATOR = /[/\\]/;

interface SendOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function assertSafeKey(key: string): void {
  if (FORBIDDEN.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
}

function headerName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
}

function headerValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Percent-decode at most three times so double/triple encoding cannot hide a separator. */
function decodeDeep(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (decoded === current) {
      return current;
    }
    current = decoded;
  }
  return current;
}

function assertPathSegment(key: string, value: string): void {
  if (value.length > MAX_PARAM) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  for (const candidate of [value, decodeDeep(value)]) {
    if (candidate === "." || candidate.includes("..")) {
      throw new Error("Path traversal segment rejected");
    }
    if (SEPARATOR.test(candidate)) {
      throw new Error(`Path separator rejected in parameter: ${key}`);
    }
    if (CONTROL.test(candidate)) {
      throw new Error(`Control character rejected in parameter: ${key}`);
    }
  }
}

function sanitizePayload(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Request payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    out[key] = sanitizePayload(entry, depth + 1);
  }
  return out;
}

function redact(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * @example
 * const client = new VirtualNetworkGatewayClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listVirtualNetworkGateways(subscriptionId, "rg1");
 */
export class VirtualNetworkGatewayClient {
  static {
    for (const [name, method, path, arg] of OPS) {
      const slots = path.split("{").length - 1;
      const query = arg === undefined || arg === "body" ? undefined : arg.replace("?", "");
      const isBody = arg === "body";
      (this.prototype as unknown as Record<string, unknown>)[name] = async function (
        this: VirtualNetworkGatewayClient,
        ...args: unknown[]
      ): Promise<ApiResult<unknown>> {
        let index = 0;
        const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
          const value = args[index++] as string;
          if (!value) {
            throw new Error(`Missing path parameter: ${key}`);
          }
          assertPathSegment(key, value);
          return encodeURIComponent(value);
        });
        const options = (args[arg === undefined ? slots : slots + 1] ?? {}) as RequestOptions;
        return this.send(method, filled, {
          ...(isBody ? { body: args[slots] } : query ? { query: { [query]: args[slots] as QueryValue } } : {}),
          signal: options.signal,
        });
      };
    }
  }

  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly src: string | TokenProvider | undefined;
  private readonly hdr: Readonly<Record<string, string>>;
  private readonly tmo: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly ff: FetchLike;
  private cached: string | undefined;
  private inflight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.src = options.token;
    this.hdr = { ...(options.headers ?? {}) };
    this.tmo = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.ff = options.fetch ?? globalThis.fetch;
    for (const [key, value] of Object.entries(this.hdr)) {
      headerName(key);
      headerValue(value);
    }
  }

  /**
   * Resolve the bearer token exactly once per concurrent window: parallel
   * callers share a single refresh promise, so a token refresh race cannot
   * issue duplicate refreshes or expose a half-written token.
   */
  async resolveToken(): Promise<string | undefined> {
    const source = this.src;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.inflight === undefined) {
      this.inflight = Promise.resolve()
        .then(() => source())
        .then((token) => {
          this.cached = token;
          return token;
        })
        .finally(() => {
          this.inflight = undefined;
        });
    }
    return this.inflight;
  }

  /** Drop the cached token so the next call performs a fresh refresh. */
  invalidateToken(): void {
    this.cached = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.username.length > 0 || origin.password.length > 0) {
      throw new Error("Credentials in base URL rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (CONTROL.test(relative)) {
      throw new Error("Control character rejected in request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in request URL rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      assertSafeKey(key);
      if (CONTROL.test(key)) {
        throw new Error("Control character rejected in query key");
      }
      if (text.length > MAX_PARAM) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (CONTROL.test(text)) {
        throw new Error(`Control character rejected in query parameter: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute one operation and wrap the raw response in an {@link ApiResult}. */
  private async send(method: string, path: string, options: SendOptions): Promise<ApiResult<unknown>> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let body: string | undefined;
    if (options.body !== undefined) {
      body = JSON.stringify(sanitizePayload(options.body, 0));
      if (body === undefined) {
        throw new Error("Request payload is not serializable");
      }
      if (body.length > MAX_BODY) {
        throw new Error("Request payload too large");
      }
    }
    const token = await this.resolveToken();
    const secrets: string[] = token === undefined ? [] : [token];
    for (const [key, value] of Object.entries(this.hdr)) {
      if (/authorization|key|secret|token/i.test(key)) {
        secrets.push(value);
      }
    }
    let refreshed = token === undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.tmo);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hdr)) {
          headerName(key);
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const active = await this.resolveToken();
        if (active !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(active)}`);
        }
        const response = await this.ff(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          const location = response.headers.get("Location");
          const retryAfter = response.headers.get("Retry-After");
          return {
            status: response.status,
            data: parsed,
            ...(location === null ? {} : { location }),
            ...(retryAfter === null ? {} : { retryAfter }),
          };
        }
        if (response.status === 401 && !refreshed && attempt < this.retries) {
          refreshed = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        // A caller-initiated abort is final: retrying would ignore the signal.
        if (options.signal?.aborted === true) {
          throw new Error(redact("Request aborted by caller", secrets));
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : "Request failed", secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1_000, 2_000);
      }
      const date = Date.parse(header);
      if (Number.isFinite(date)) {
        const delta = date - Date.now();
        if (delta > 0) {
          return Math.min(delta, 2_000);
        }
      }
    }
    return this.delay * (attempt + 1);
  }
}

/** Typed surface of {@link VirtualNetworkGatewayClient}: one method per OpenAPI operation. */
export interface VirtualNetworkGatewayClient {
  listConnections(s: string, r: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnectionListResult>>;
  deleteConnection(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  getConnection(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  updateConnectionTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  createOrUpdateConnection(s: string, r: string, n: string, body: VirtualNetworkGatewayConnection, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  getConnectionSharedKey(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<ConnectionSharedKey>>;
  setConnectionSharedKey(s: string, r: string, n: string, body: ConnectionSharedKey, o?: RequestOptions): Promise<ApiResult<ConnectionSharedKey>>;
  resetConnectionSharedKey(s: string, r: string, n: string, body: ConnectionResetSharedKey, o?: RequestOptions): Promise<ApiResult<ConnectionResetSharedKey>>;
  vpnDeviceConfigurationScript(s: string, r: string, n: string, body: VpnDeviceScriptParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  listLocalNetworkGateways(s: string, r: string, o?: RequestOptions): Promise<ApiResult<LocalNetworkGatewayListResult>>;
  deleteLocalNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  getLocalNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  updateLocalNetworkGatewayTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  createOrUpdateLocalNetworkGateway(s: string, r: string, n: string, body: LocalNetworkGateway, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  listVirtualNetworkGateways(s: string, r: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayListResult>>;
  deleteVirtualNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  getVirtualNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  updateVirtualNetworkGatewayTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  createOrUpdateVirtualNetworkGateway(s: string, r: string, n: string, body: VirtualNetworkGateway, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  listGatewayConnections(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayListConnectionsResult>>;
  generateVpnClientPackage(s: string, r: string, n: string, body: VpnClientParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  generateVpnProfile(s: string, r: string, n: string, body: VpnClientParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  getAdvertisedRoutes(s: string, r: string, n: string, peer: string, o?: RequestOptions): Promise<ApiResult<GatewayRouteListResult>>;
  getBgpPeerStatus(s: string, r: string, n: string, peer?: string, o?: RequestOptions): Promise<ApiResult<BgpPeerStatusListResult>>;
  getLearnedRoutes(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<GatewayRouteListResult>>;
  getVpnClientIpsecParameters(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VpnClientIPsecParameters>>;
  getVpnProfilePackageUrl(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<string>>;
  resetVirtualNetworkGateway(s: string, r: string, n: string, gatewayVip?: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  resetVpnClientSharedKey(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  setVpnClientIpsecParameters(s: string, r: string, n: string, body: VpnClientIPsecParameters, o?: RequestOptions): Promise<ApiResult<VpnClientIPsecParameters>>;
  listSupportedVpnDevices(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<string>>;
}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
