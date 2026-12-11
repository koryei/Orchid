/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is validated against SSRF, path traversal, header
 * injection, prototype pollution and payload amplification before it is sent.
 *
 * A single operation table drives both the exported `SDK_ENDPOINTS` manifest
 * and the runtime method dispatch; the typed method signatures are declared on
 * the merged client interface and erased at build time.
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

/**
 * One row per OpenAPI operation:
 * `[method name, HTTP method, path, operationId, extra argument]`.
 *
 * The path template declares its own parameters in order (subscription,
 * resource group, then an optional resource name). The extra argument is
 * `body` for a request payload, or a query parameter name with a trailing `?`
 * when that parameter is optional.
 */
type Op = readonly [string, string, string, string, string?];

const OPS: readonly Op[] = [
  ["listConnections", "GET", `${N}/connections`, "VirtualNetworkGatewayConnections_List"],
  ["deleteConnection", "DELETE", C, "VirtualNetworkGatewayConnections_Delete"],
  ["getConnection", "GET", C, "VirtualNetworkGatewayConnections_Get"],
  ["updateConnectionTags", "PATCH", C, "VirtualNetworkGatewayConnections_UpdateTags", "body"],
  ["createOrUpdateConnection", "PUT", C, "VirtualNetworkGatewayConnections_CreateOrUpdate", "body"],
  ["getConnectionSharedKey", "GET", `${C}/sharedkey`, "VirtualNetworkGatewayConnections_GetSharedKey"],
  ["setConnectionSharedKey", "PUT", `${C}/sharedkey`, "VirtualNetworkGatewayConnections_SetSharedKey", "body"],
  ["resetConnectionSharedKey", "POST", `${C}/sharedkey/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey", "body"],
  ["vpnDeviceConfigurationScript", "POST", `${C}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript", "body"],
  ["listLocalNetworkGateways", "GET", `${N}/localNetworkGateways`, "LocalNetworkGateways_List"],
  ["deleteLocalNetworkGateway", "DELETE", L, "LocalNetworkGateways_Delete"],
  ["getLocalNetworkGateway", "GET", L, "LocalNetworkGateways_Get"],
  ["updateLocalNetworkGatewayTags", "PATCH", L, "LocalNetworkGateways_UpdateTags", "body"],
  ["createOrUpdateLocalNetworkGateway", "PUT", L, "LocalNetworkGateways_CreateOrUpdate", "body"],
  ["listVirtualNetworkGateways", "GET", `${N}/virtualNetworkGateways`, "VirtualNetworkGateways_List"],
  ["deleteVirtualNetworkGateway", "DELETE", G, "VirtualNetworkGateways_Delete"],
  ["getVirtualNetworkGateway", "GET", G, "VirtualNetworkGateways_Get"],
  ["updateVirtualNetworkGatewayTags", "PATCH", G, "VirtualNetworkGateways_UpdateTags", "body"],
  ["createOrUpdateVirtualNetworkGateway", "PUT", G, "VirtualNetworkGateways_CreateOrUpdate", "body"],
  ["listGatewayConnections", "GET", `${G}/connections`, "VirtualNetworkGateways_ListConnections"],
  ["generateVpnClientPackage", "POST", `${G}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage", "body"],
  ["generateVpnProfile", "POST", `${G}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile", "body"],
  ["getAdvertisedRoutes", "POST", `${G}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes", "peer"],
  ["getBgpPeerStatus", "POST", `${G}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus", "peer?"],
  ["getLearnedRoutes", "POST", `${G}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes"],
  ["getVpnClientIpsecParameters", "POST", `${G}/getvpnclientipsecparameters`, "VirtualNetworkGateways_GetVpnclientIpsecParameters"],
  ["getVpnProfilePackageUrl", "POST", `${G}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl"],
  ["resetVirtualNetworkGateway", "POST", `${G}/reset`, "VirtualNetworkGateways_Reset", "gatewayVip?"],
  ["resetVpnClientSharedKey", "POST", `${G}/resetvpnclientsharedkey`, "VirtualNetworkGateways_ResetVpnClientSharedKey"],
  ["setVpnClientIpsecParameters", "POST", `${G}/setvpnclientipsecparameters`, "VirtualNetworkGateways_SetVpnclientIpsecParameters", "body"],
  ["listSupportedVpnDevices", "POST", `${G}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices"],
];

/** 100% of the operations defined in the virtualNetworkGateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([, method, path, operationId]) => ({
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
  readonly properties?: {
    readonly provisioningState?: string;
    readonly publicCertData?: string;
  };
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends AzureResource {
  readonly etag?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly thumbprint?: string;
  };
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
  /**
   * OAuth2 bearer token, or a provider invoked at most once per concurrent
   * refresh (single-flight) and sent as `Authorization: Bearer <token>`.
   */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Longest accepted single path or query parameter value. */
const MAX_PARAM_LENGTH = 2048;
/** Deepest accepted request body nesting. */
const MAX_PAYLOAD_DEPTH = 32;
/** Largest accepted serialized request body, in bytes. */
const MAX_PAYLOAD_BYTES = 262_144;
/** Longest accepted header value. */
const MAX_HEADER_LENGTH = 8_192;
/** Keys that would let attacker-controlled input reach an object prototype. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
/** C0 controls (including CR/LF) and DEL, which enable header and path injection. */
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
/** Path separators, which would escape a single path parameter. */
const SEPARATOR_PATTERN = /[/\\]/;

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Percent-decode at most three times so double/triple encoding cannot hide a separator. */
function fullyDecode(value: string): string {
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

function assertSafePathSegment(key: string, value: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  const decoded = fullyDecode(value);
  for (const candidate of [value, decoded]) {
    if (candidate === "." || candidate.includes("..")) {
      throw new Error("Path traversal segment rejected");
    }
    if (SEPARATOR_PATTERN.test(candidate)) {
      throw new Error(`Path separator rejected in parameter: ${key}`);
    }
    if (CONTROL_CHARACTER_PATTERN.test(candidate)) {
      throw new Error(`Control character rejected in parameter: ${key}`);
    }
  }
}

function assertSafeQueryEntry(key: string, value: string): void {
  assertSafeKey(key);
  if (CONTROL_CHARACTER_PATTERN.test(key)) {
    throw new Error("Control character rejected in query key");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Control character rejected in query parameter: ${key}`);
  }
}

function sanitizePayload(value: unknown, depth: number): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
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
    for (const [name, method, path, , arg] of OPS) {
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
          assertSafePathSegment(key, value);
          return encodeURIComponent(value);
        });
        const options = (args[arg === undefined ? slots : slots + 1] ?? {}) as RequestOptions;
        return this.run(method, filled, {
          ...(isBody ? { body: args[slots] } : query ? { query: { [query]: args[slots] as QueryValue } } : {}),
          signal: options.signal,
        });
      };
    }
  }

  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tokenSource: string | TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private inflightToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenSource = options.token;
    this.headers = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [key, value] of Object.entries(this.headers)) {
      sanitizeHeaderName(key);
      sanitizeHeaderValue(value);
    }
  }

  /**
   * Resolve the bearer token exactly once per concurrent window: parallel
   * callers share a single refresh promise, so a token refresh race cannot
   * issue duplicate refreshes or expose a half-written token.
   */
  async resolveToken(): Promise<string | undefined> {
    const source = this.tokenSource;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.inflightToken === undefined) {
      this.inflightToken = Promise.resolve()
        .then(() => source())
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.inflightToken = undefined;
        });
    }
    return this.inflightToken;
  }

  /** Drop the cached token so the next call performs a fresh refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const parsedBase = new URL(base);
    if (parsedBase.username.length > 0 || parsedBase.password.length > 0) {
      throw new Error("Credentials in base URL rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (CONTROL_CHARACTER_PATTERN.test(relative)) {
      throw new Error("Control character rejected in request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in request URL rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Execute one operation and wrap the raw response in an {@link ApiResult}. */
  private async run(method: string, path: string, send: SendOptions): Promise<ApiResult<unknown>> {
    const raw = await this.sendRaw(method, path, send);
    const location = raw.headers.get("Location");
    const retryAfter = raw.headers.get("Retry-After");
    return {
      status: raw.status,
      data: raw.data,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  private secrets(token: string | undefined): readonly string[] {
    const values: string[] = [];
    if (token !== undefined) {
      values.push(token);
    }
    for (const [key, value] of Object.entries(this.headers)) {
      if (/authorization|key|secret|token/i.test(key)) {
        values.push(value);
      }
    }
    return values;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let bodyText: string | undefined;
    if (options.body !== undefined) {
      const sanitized = sanitizePayload(options.body, 0);
      bodyText = JSON.stringify(sanitized);
      if (bodyText === undefined) {
        throw new Error("Request payload is not serializable");
      }
      if (bodyText.length > MAX_PAYLOAD_BYTES) {
        throw new Error("Request payload too large");
      }
    }
    const token = await this.resolveToken();
    const secrets = this.secrets(token);
    let lastError: unknown = null;
    let refreshed = token === undefined;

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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const activeToken = await this.resolveToken();
        if (activeToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(activeToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && !refreshed && attempt < this.maxRetries) {
          refreshed = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redact(message, secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(redact(`Request failed: ${method} ${path}`, secrets));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1_000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed surface of {@link VirtualNetworkGatewayClient}: one method per
 * OpenAPI operation, dispatched by the operation table at runtime.
 */
export interface VirtualNetworkGatewayClient {
  /** `GET` list of connections in a resource group. */
  listConnections(s: string, r: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnectionListResult>>;
  /** `DELETE` a virtual network gateway connection. */
  deleteConnection(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  /** `GET` a virtual network gateway connection. */
  getConnection(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  /** `PATCH` the tags of a virtual network gateway connection. */
  updateConnectionTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  /** `PUT` (create or update) a virtual network gateway connection. */
  createOrUpdateConnection(s: string, r: string, n: string, body: VirtualNetworkGatewayConnection, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayConnection>>;
  /** `GET` the shared key of a connection. */
  getConnectionSharedKey(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<ConnectionSharedKey>>;
  /** `PUT` the shared key of a connection. */
  setConnectionSharedKey(s: string, r: string, n: string, body: ConnectionSharedKey, o?: RequestOptions): Promise<ApiResult<ConnectionSharedKey>>;
  /** `POST` reset the shared key of a connection. */
  resetConnectionSharedKey(s: string, r: string, n: string, body: ConnectionResetSharedKey, o?: RequestOptions): Promise<ApiResult<ConnectionResetSharedKey>>;
  /** `POST` the VPN device configuration script for a connection. */
  vpnDeviceConfigurationScript(s: string, r: string, n: string, body: VpnDeviceScriptParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  /** `GET` all local network gateways in a resource group. */
  listLocalNetworkGateways(s: string, r: string, o?: RequestOptions): Promise<ApiResult<LocalNetworkGatewayListResult>>;
  /** `DELETE` a local network gateway. */
  deleteLocalNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  /** `GET` a local network gateway. */
  getLocalNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  /** `PATCH` the tags of a local network gateway. */
  updateLocalNetworkGatewayTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  /** `PUT` (create or update) a local network gateway. */
  createOrUpdateLocalNetworkGateway(s: string, r: string, n: string, body: LocalNetworkGateway, o?: RequestOptions): Promise<ApiResult<LocalNetworkGateway>>;
  /** `GET` all virtual network gateways in a resource group. */
  listVirtualNetworkGateways(s: string, r: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayListResult>>;
  /** `DELETE` a virtual network gateway. */
  deleteVirtualNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  /** `GET` a virtual network gateway. */
  getVirtualNetworkGateway(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  /** `PATCH` the tags of a virtual network gateway. */
  updateVirtualNetworkGatewayTags(s: string, r: string, n: string, body: TagsObject, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  /** `PUT` (create or update) a virtual network gateway. */
  createOrUpdateVirtualNetworkGateway(s: string, r: string, n: string, body: VirtualNetworkGateway, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  /** `GET` all connections of a virtual network gateway. */
  listGatewayConnections(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGatewayListConnectionsResult>>;
  /** `POST` generate a VPN client package. */
  generateVpnClientPackage(s: string, r: string, n: string, body: VpnClientParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  /** `POST` generate a VPN profile. */
  generateVpnProfile(s: string, r: string, n: string, body: VpnClientParameters, o?: RequestOptions): Promise<ApiResult<string>>;
  /** `POST` the routes the gateway advertises to a peer. */
  getAdvertisedRoutes(s: string, r: string, n: string, peer: string, o?: RequestOptions): Promise<ApiResult<GatewayRouteListResult>>;
  /** `POST` the status of all BGP peers. */
  getBgpPeerStatus(s: string, r: string, n: string, peer?: string, o?: RequestOptions): Promise<ApiResult<BgpPeerStatusListResult>>;
  /** `POST` the routes the gateway has learned. */
  getLearnedRoutes(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<GatewayRouteListResult>>;
  /** `POST` the VPN client IPSec parameters currently set on a gateway. */
  getVpnClientIpsecParameters(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<VpnClientIPsecParameters>>;
  /** `POST` the URL of a pre-generated VPN profile package. */
  getVpnProfilePackageUrl(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<string>>;
  /** `POST` reset the primary instance of a virtual network gateway. */
  resetVirtualNetworkGateway(s: string, r: string, n: string, gatewayVip?: string, o?: RequestOptions): Promise<ApiResult<VirtualNetworkGateway>>;
  /** `POST` reset the VPN client shared key of a gateway. */
  resetVpnClientSharedKey(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<void>>;
  /** `POST` set the VPN client IPSec parameters of a gateway. */
  setVpnClientIpsecParameters(s: string, r: string, n: string, body: VpnClientIPsecParameters, o?: RequestOptions): Promise<ApiResult<VpnClientIPsecParameters>>;
  /** `POST` the XML representation of the supported VPN devices. */
  listSupportedVpnDevices(s: string, r: string, n: string, o?: RequestOptions): Promise<ApiResult<string>>;
}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
