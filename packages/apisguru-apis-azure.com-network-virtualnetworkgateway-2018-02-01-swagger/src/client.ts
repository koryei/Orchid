/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Defence in depth: every outbound request is validated for origin pinning
 * (SSRF), path traversal, prototype pollution, CRLF/header injection, payload
 * amplification and secret leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const P_CONNECTION = `${P_CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const P_SHARED_KEY = `${P_CONNECTION}/sharedkey`;
const P_SHARED_KEY_RESET = `${P_SHARED_KEY}/reset`;
const P_VPN_DEVICE_SCRIPT = `${P_CONNECTION}/vpndeviceconfigurationscript`;
const P_LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const P_LOCAL_GATEWAY = `${P_LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const P_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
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
  { method: "POST", path: P_SHARED_KEY_RESET, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: P_VPN_DEVICE_SCRIPT, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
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
export interface SubResource {
  readonly id?: string;
}

/** Tags payload used by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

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
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a virtual or local network. */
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

/** P2S IPSec parameters of a virtual network gateway. */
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
export interface ConnectionSharedKey {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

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
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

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
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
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

/** Outcome of a long-running or body-optional operation. */
export interface OperationOutcome<T = unknown> {
  readonly status: number;
  readonly data?: T;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link VirtualNetworkGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-02-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async bearer-token source; concurrent callers share one in-flight refresh. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_DEPTH = 64;
const MAX_NODES = 100_000;
const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY = /sharedkey|authorizationkey|secret|token|password|authorization/i;
const SECRET_SHAPE = /bearer\s+[^\s"',;]+/gi;
const ALLOWED_METHODS: ReadonlySet<string> = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
const TRAVERSAL_TOKENS: ReadonlySet<string> = new Set([".", "..", ".%2e", "%2e.", "%2e%2e", "..%2f", "..%5c"]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Reject CR/LF and control characters that would split or smuggle a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isUnsafePathSegment(raw: string): boolean {
  const lowered = raw.toLowerCase();
  const parts = lowered.split(/[/\\]/);
  for (const part of parts) {
    if (TRAVERSAL_TOKENS.has(part)) {
      return true;
    }
  }
  if (lowered.includes("%2e%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    return true;
  }
  if (lowered.includes("..") || lowered.includes("\\") || lowered.includes("\u0000")) {
    return true;
  }
  return /[\r\n]/.test(raw);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (isUnsafePathSegment(value)) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
}

/** Walk a value and reject prototype-polluting keys, cycles, and amplification bombs. */
export function assertSafeValue(value: unknown, maxBytes: number): void {
  const seen = new Set<object>();
  let nodes = 0;

  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload too complex (node budget exceeded)");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload too deeply nested");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new Error("Cyclic payload rejected");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      if (POLLUTING_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };

  walk(value, 0);
  const serialized = JSON.stringify(value);
  if (serialized !== undefined && serialized.length > maxBytes) {
    throw new Error("Payload too large");
  }
}

/** Remove credentials and bearer material from anything destined for an error or log. */
export function redactSecrets(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return value.replace(SECRET_SHAPE, "Bearer [REDACTED]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactSecrets(source[key]);
    }
    return out;
  }
  return value;
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.toLowerCase().includes("json")) {
    return text;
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

async function readBounded(response: Response, maxBytes: number): Promise<string> {
  if (maxBytes <= 0) {
    return "";
  }
  const body: ReadableStream<Uint8Array> | null = response.body;
  if (body === null || typeof body.getReader !== "function") {
    const text = await response.text();
    if (text.length > maxBytes) {
      throw new Error("Response body exceeds size limit");
    }
    return text;
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    total += chunk.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Response body exceeds size limit");
    }
    out += decoder.decode(chunk.value, { stream: true });
  }
  return out + decoder.decode();
}

/** Reject userinfo, fragments and non-network protocols before any request is made. */
function assertSafeBase(base: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (parsed.hostname.length === 0) {
    throw new Error("Base URL must include a host (SSRF blocked)");
  }
  return parsed;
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
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private inFlightToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = assertSafeBase(base).toString().replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be rooted and relative");
    }
    if (isUnsafePathSegment(path)) {
      throw new Error("Path traversal segment rejected");
    }
    const base = assertSafeBase(this.baseUrl);
    const url = new URL(`${base.origin}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTING_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the bearer token, de-duplicating concurrent refreshes. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider !== undefined) {
      if (this.inFlightToken === null) {
        const pending: Promise<string> = Promise.resolve()
          .then(() => this.tokenProvider?.() ?? "")
          .then(
            (value) => {
              this.inFlightToken = null;
              return value;
            },
            (error: unknown) => {
              this.inFlightToken = null;
              throw error;
            }
          );
        this.inFlightToken = pending;
      }
      return this.inFlightToken;
    }
    return this.token;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections` */
  async listConnections(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.call(
      "GET",
      P_CONNECTIONS,
      { subscriptionId, resourceGroupName },
      { signal: options.signal }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` */
  async deleteConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome> {
    return this.outcome(
      "DELETE",
      P_CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `GET .../connections/{virtualNetworkGatewayConnectionName}` */
  async getConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.call(
      "GET",
      P_CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `PATCH .../connections/{virtualNetworkGatewayConnectionName}` */
  async updateConnectionTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.call(
      "PATCH",
      P_CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `PUT .../connections/{virtualNetworkGatewayConnectionName}` */
  async createOrUpdateConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.call(
      "PUT",
      P_CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../connections/{virtualNetworkGatewayConnectionName}/sharedkey` */
  async getSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.call(
      "GET",
      P_SHARED_KEY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `PUT .../connections/{virtualNetworkGatewayConnectionName}/sharedkey` */
  async setSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.call(
      "PUT",
      P_SHARED_KEY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset` */
  async resetSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<ConnectionResetSharedKey>> {
    return this.outcome(
      "POST",
      P_SHARED_KEY_RESET,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript` */
  async vpnDeviceConfigurationScript(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call(
      "POST",
      P_VPN_DEVICE_SCRIPT,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../localNetworkGateways` */
  async listLocalNetworkGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.call(
      "GET",
      P_LOCAL_GATEWAYS,
      { subscriptionId, resourceGroupName },
      { signal: options.signal }
    );
  }

  /** `DELETE .../localNetworkGateways/{localNetworkGatewayName}` */
  async deleteLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome> {
    return this.outcome(
      "DELETE",
      P_LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `GET .../localNetworkGateways/{localNetworkGatewayName}` */
  async getLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.call(
      "GET",
      P_LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `PATCH .../localNetworkGateways/{localNetworkGatewayName}` */
  async updateLocalNetworkGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.call(
      "PATCH",
      P_LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `PUT .../localNetworkGateways/{localNetworkGatewayName}` */
  async createOrUpdateLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.call(
      "PUT",
      P_LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../virtualNetworkGateways` */
  async listGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.call("GET", P_GATEWAYS, { subscriptionId, resourceGroupName }, { signal: options.signal });
  }

  /** `DELETE .../virtualNetworkGateways/{virtualNetworkGatewayName}` */
  async deleteGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome> {
    return this.outcome(
      "DELETE",
      P_GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `GET .../virtualNetworkGateways/{virtualNetworkGatewayName}` */
  async getGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.call(
      "GET",
      P_GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `PATCH .../virtualNetworkGateways/{virtualNetworkGatewayName}` */
  async updateGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.call(
      "PATCH",
      P_GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `PUT .../virtualNetworkGateways/{virtualNetworkGatewayName}` */
  async createOrUpdateGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.call(
      "PUT",
      P_GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../virtualNetworkGateways/{virtualNetworkGatewayName}/connections` */
  async listGatewayConnections(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.call(
      "GET",
      `${P_GATEWAY}/connections`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage` */
  async generateVpnClientPackage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<string>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/generatevpnclientpackage`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile` */
  async generateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<string>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/generatevpnprofile`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes` */
  async getAdvertisedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<GatewayRouteListResult>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/getAdvertisedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer }, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus` */
  async getBgpPeerStatus(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<BgpPeerStatusListResult>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/getBgpPeerStatus`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer }, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes` */
  async getLearnedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<GatewayRouteListResult>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/getLearnedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters` */
  async getVpnclientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.call(
      "POST",
      `${P_GATEWAY}/getvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl` */
  async getVpnProfilePackageUrl(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<string>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/getvpnprofilepackageurl`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/reset` */
  async resetGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<VirtualNetworkGateway>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/reset`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { gatewayVip }, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters` */
  async setVpnclientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<VpnClientIPsecParameters>> {
    return this.outcome(
      "POST",
      `${P_GATEWAY}/setvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices` */
  async supportedVpnDevices(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call(
      "POST",
      `${P_GATEWAY}/supportedvpndevices`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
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
    const upperMethod = method.toUpperCase();
    if (!ALLOWED_METHODS.has(upperMethod)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    if (options.body !== undefined) {
      assertSafeValue(options.body, this.maxResponseBytes);
    }
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extraHeaders)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = await this.currentToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await readBounded(response, this.maxResponseBytes);
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError) {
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
    throw new Error(`Request failed: ${upperMethod}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
