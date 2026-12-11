/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. No npm package is imported by this module. Every
 * operation of the OpenAPI document is one row of a compact table; the typed
 * methods, the endpoint manifest and the MCP tools are all derived from it.
 *
 * Every value that reaches a URL, a header or a JSON body is validated first:
 * path parameters are traversal-checked, header values are CRLF-checked, query
 * keys are prototype-pollution-checked and bodies are depth-limited.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** Tags payload accepted by the PATCH tag-update operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** One IPSec policy of a connection. */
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

/** Tunnel health of a connection. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIpConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** VPN client configuration of a gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: { readonly addressPrefixes?: readonly string[] };
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIpConfiguration[];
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

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends Resource {
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Reference to a VirtualNetworkGateway or LocalNetworkGateway. */
export interface SubResourceReference extends SubResource {
  readonly id: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1: VirtualNetworkGateway | SubResourceReference;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway | SubResourceReference;
  readonly localNetworkGateway2?: LocalNetworkGateway | SubResourceReference;
  readonly connectionType: string;
  readonly connectionStatus?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Connection projection returned by the tag-update operation. */
export interface VirtualNetworkGatewayConnectionListEntity extends Resource {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly localNetworkAddressSpace?: { readonly addressPrefixes?: readonly string[] };
  readonly gatewayIpAddress?: string;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends Resource {
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** Shared key of a connection. */
export interface ConnectionSharedKey {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters of the VPN client package generation operation. */
export interface VpnClientParameters {
  readonly processorArchitecture?: string;
  readonly authenticationMethod?: string;
  readonly radiusServerAuthCertificate?: string;
  readonly clientRootCertificates?: readonly string[];
}

/** Parameters of the VPN device script generation operation. */
export interface VpnDeviceScriptParameters {
  readonly vendor?: string;
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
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

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Status of one BGP peer. */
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

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Paged list of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Paged list of connections of a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Paged list of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Paged list of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** Parameters shared by every operation: subscription plus API version. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing one connection. */
export interface ConnectionParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Parameters addressing one local network gateway. */
export interface LocalGatewayParams extends ResourceGroupParams {
  readonly localNetworkGatewayName: string;
}

/** Parameters addressing one virtual network gateway. */
export interface GatewayParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayName: string;
}

/** Gateway parameters with a mandatory BGP peer address. */
export interface GatewayPeerParams extends GatewayParams {
  readonly peer: string;
}

/** Gateway parameters with an optional BGP peer address. */
export interface GatewayOptionalPeerParams extends GatewayParams {
  readonly peer?: string;
}

/** Gateway parameters with an optional virtual IP for active-active resets. */
export interface GatewayVipParams extends GatewayParams {
  readonly gatewayVip?: string;
}

const N = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = `${N}/connections`;
const C1 = `${C}/{virtualNetworkGatewayConnectionName}`;
const L = `${N}/localNetworkGateways`;
const L1 = `${L}/{localNetworkGatewayName}`;
const G = `${N}/virtualNetworkGateways`;
const G1 = `${G}/{virtualNetworkGatewayName}`;

/**
 * One row of the operation table: HTTP method, path template, operation id,
 * resource alias used to name the typed method, and a body flag (`1` when the
 * operation accepts a request body).
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string, alias: string, body?: number];

/** Resource aliases: the method-name prefix of each row. */
const ALIAS: Record<string, string> = {
  c: "connections",
  l: "localNetworkGateways",
  g: "virtualNetworkGateways",
};

/** Every operation of the OpenAPI document, as compact table rows. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", C, "VirtualNetworkGatewayConnections_List", "c"],
  ["DELETE", C1, "VirtualNetworkGatewayConnections_Delete", "c"],
  ["GET", C1, "VirtualNetworkGatewayConnections_Get", "c"],
  ["PATCH", C1, "VirtualNetworkGatewayConnections_UpdateTags", "c", 1],
  ["PUT", C1, "VirtualNetworkGatewayConnections_CreateOrUpdate", "c", 1],
  ["GET", `${C1}/sharedkey`, "VirtualNetworkGatewayConnections_GetSharedKey", "c"],
  ["PUT", `${C1}/sharedkey`, "VirtualNetworkGatewayConnections_SetSharedKey", "c", 1],
  ["POST", `${C1}/sharedkey/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey", "c", 1],
  ["POST", `${C1}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript", "c", 1],
  ["GET", L, "LocalNetworkGateways_List", "l"],
  ["DELETE", L1, "LocalNetworkGateways_Delete", "l"],
  ["GET", L1, "LocalNetworkGateways_Get", "l"],
  ["PATCH", L1, "LocalNetworkGateways_UpdateTags", "l", 1],
  ["PUT", L1, "LocalNetworkGateways_CreateOrUpdate", "l", 1],
  ["GET", G, "VirtualNetworkGateways_List", "g"],
  ["DELETE", G1, "VirtualNetworkGateways_Delete", "g"],
  ["GET", G1, "VirtualNetworkGateways_Get", "g"],
  ["PATCH", G1, "VirtualNetworkGateways_UpdateTags", "g", 1],
  ["PUT", G1, "VirtualNetworkGateways_CreateOrUpdate", "g", 1],
  ["GET", `${G1}/connections`, "VirtualNetworkGateways_ListConnections", "g"],
  ["POST", `${G1}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage", "g", 1],
  ["POST", `${G1}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile", "g", 1],
  ["POST", `${G1}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes", "g"],
  ["POST", `${G1}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus", "g"],
  ["POST", `${G1}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes", "g"],
  ["POST", `${G1}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl", "g"],
  ["POST", `${G1}/reset`, "VirtualNetworkGateways_Reset", "g"],
  ["POST", `${G1}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices", "g"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the `servers[0].url` of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token forwarded as the `Authorization` header. */
  authToken?: string;
  /** `api-version` query value, defaults to `2018-01-01`. */
  apiVersion?: string;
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

/**
 * Error thrown for non-2xx responses or malformed payloads.
 *
 * Messages are built only from the status code, the HTTP method and the path
 * template, so they can never contain a bearer token, a query string or a
 * secret carried by a request body.
 */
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
const VERSION = "2018-01-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const MAX_PARAM = 1024;
const MAX_DEPTH = 32;
const MAX_BODY = 1_048_576;
const DOT_SEGMENT = /(?:^|\/)\.{1,2}(?:\/|$)/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001f\u007f]/;

function rejectRaw(value: string, message: string): void {
  if (CONTROL.test(value)) throw new Error(`${message}: control characters are not allowed`);
}

/**
 * Validate one path parameter: bounded length, no control characters, no dot
 * segments and no encoded separator that a server could decode into one.
 *
 * A literal separator is allowed because it is percent-encoded before it
 * reaches the URL; a separator that only appears AFTER decoding is a
 * double-decoding attempt and is refused.
 */
export function assertSafePathParam(name: string, raw: string): void {
  const bad = (why: string): Error => new Error(`Invalid path parameter ${name}: ${why}`);
  if (raw.length > MAX_PARAM) throw bad("value too long");
  rejectRaw(raw, `Invalid path parameter ${name}`);
  if (raw.includes("\\")) throw bad("path separators are not allowed");
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw bad("malformed percent encoding");
    }
    if (next === decoded) break;
    decoded = next;
  }
  if (DOT_SEGMENT.test(decoded) || DOT_SEGMENT.test(raw)) throw bad("path traversal is not allowed");
  if (/[\\/]/.test(decoded) && !/[\\/]/.test(raw)) throw bad("path separators are not allowed");
}

/**
 * Validate a header value. CR, LF and NUL are rejected so no header can be
 * split or smuggled.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  rejectRaw(value, "Invalid header value");
  return value;
}

/** Validate a header name (RFC 7230 token) before it reaches `Headers`. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new Error("Invalid header name");
  return name;
}

/** Reject query keys that could pollute an object prototype. */
export function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) throw new Error(`Unsafe query parameter: ${key}`);
}

function assertDepth(value: unknown, depth: number): void {
  if (depth > MAX_DEPTH) throw new Error("Request body is nested too deeply");
  if (value === null || typeof value !== "object") return;
  const children: readonly unknown[] = Array.isArray(value) ? value : Object.values(value);
  for (const child of children) assertDepth(child, depth + 1);
}

/**
 * Serialize a request body after checking its depth, its size and its keys.
 * `__proto__`, `constructor` and `prototype` keys are refused so a payload can
 * never pollute a prototype of the receiver.
 */
export function serializeBody(body: unknown): string {
  const text = JSON.stringify(body, (key, value: unknown) => {
    if (UNSAFE_KEYS.has(key)) throw new Error(`Unsafe body key: ${key}`);
    return value;
  });
  if (text === undefined) throw new Error("Request body is not serializable");
  if (text.length > MAX_BODY) throw new Error("Request body too large");
  assertDepth(body, 0);
  return text;
}

/** Path parameter names of a template, in order of appearance. */
export function templatePlaceholders(template: string): readonly string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter((name, i, all) => name && all.indexOf(name) === i);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, undefined);
    return text;
  }
}

/** Async bearer-token source used by {@link OrchidClient.useTokenProvider}. */
export type TokenProvider = () => Promise<string>;

/** One operation as a callable: path parameters, optional body, options. */
export type Operation = (...args: readonly unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure Network Management API.
 *
 * One method per operation is generated from {@link ENDPOINT_ROWS} in the
 * constructor, so the whole surface stays table-driven and small. Each method
 * takes `(params[, body][, options])`.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * await client.virtualNetworkGatewaysGet({ subscriptionId, resourceGroupName, virtualNetworkGatewayName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private provider: TokenProvider | undefined = undefined;
  private inFlight: Promise<string> | null = null;
  private cached: string | undefined = undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VERSION;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [method, path, operationId, alias, body] of ENDPOINT_ROWS) {
      const name = `${ALIAS[alias] ?? alias}${operationId.slice(operationId.indexOf("_") + 1)}`;
      const call: Operation = (...args: readonly unknown[]): Promise<unknown> => {
        const params = (args[0] ?? {}) as Record<string, string | undefined>;
        const options = (args[body === 1 ? 2 : 1] ?? {}) as RequestOptions;
        return this.request(method, path, params, body === 1 ? args[1] : undefined, options);
      };
      Object.defineProperty(this, name, { value: call, enumerable: true });
    }
  }

  /**
   * Install an async bearer-token source. Concurrent requests that need a
   * token share ONE refresh (single flight), so a burst of calls can never
   * race several refreshes or leak several tokens.
   */
  useTokenProvider(provider: TokenProvider | undefined): this {
    this.provider = provider;
    this.inFlight = null;
    this.cached = undefined;
    return this;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cached = undefined;
    this.inFlight = null;
  }

  /** Build a same-origin URL, expanding `{placeholders}` from `params`. */
  buildUrl(template: string, params: object = {}): URL {
    const bag = params as Record<string, ParamValue>;
    const base = this.baseUrl.replace(/\/$/, "");
    const used = new Set<string>();
    const path = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
      used.add(key);
      const value = bag[key];
      if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
      const text = String(value);
      assertSafePathParam(key, text);
      return encodeURIComponent(text);
    });
    // A protocol-relative path ("//evil.test/x") would replace the origin.
    if (path.startsWith("//") || path.startsWith("/\\")) throw new Error("URL origin mismatch (SSRF blocked)");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const key of Object.keys(bag)) {
      const value = bag[key];
      if (used.has(key) || value === undefined || value === "") continue;
      assertSafeQueryKey(key);
      url.searchParams.set(key, String(value));
    }
    if (!url.searchParams.has("api-version")) url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /**
   * Dispatch one operation of the table by its operation id. Path parameters
   * are read from `params`, extra keys become query parameters and a body is
   * serialized only for the operations that accept one.
   */
  requestOperation(
    operationId: string,
    params: Record<string, string | undefined> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const row = ENDPOINT_ROWS.find((entry) => entry[2] === operationId);
    if (row === undefined) return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    for (const name of templatePlaceholders(row[1])) {
      const value = params[name];
      if (value === undefined || value === "") {
        return Promise.reject(new Error(`Missing path parameter: ${name}`));
      }
    }
    return this.request(row[0], row[1], params, row[4] === 1 ? body : undefined, options);
  }

  private async bearerToken(): Promise<string | undefined> {
    if (this.provider === undefined) return this.authToken;
    if (this.cached !== undefined) return this.cached;
    if (this.inFlight === null) {
      this.inFlight = this.provider()
        .then((token) => {
          this.cached = token;
          return token;
        })
        .finally(() => {
          this.inFlight = null;
        });
    }
    return this.inFlight;
  }

  private async request<T>(
    method: string,
    template: string,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, params);
    const payload = body === undefined ? undefined : serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const token = await this.bearerToken();
        if (token !== undefined) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (response.status === 401) this.invalidateToken();
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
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

    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2_000);
    return this.baseDelayMs * (attempt + 1);
  }
}

/** The generated operation methods, keyed by method name. */
export interface OrchidOperations {
  connectionsList: (p: ResourceGroupParams, o?: RequestOptions) => Promise<VirtualNetworkGatewayConnectionListResult>;
  connectionsDelete: (p: ConnectionParams, o?: RequestOptions) => Promise<void>;
  connectionsGet: (p: ConnectionParams, o?: RequestOptions) => Promise<VirtualNetworkGatewayConnection>;
  connectionsUpdateTags: (
    p: ConnectionParams,
    b: TagsObject,
    o?: RequestOptions
  ) => Promise<VirtualNetworkGatewayConnectionListEntity>;
  connectionsCreateOrUpdate: (
    p: ConnectionParams,
    b: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ) => Promise<VirtualNetworkGatewayConnection>;
  connectionsGetSharedKey: (p: ConnectionParams, o?: RequestOptions) => Promise<ConnectionSharedKey>;
  connectionsSetSharedKey: (p: ConnectionParams, b: ConnectionSharedKey, o?: RequestOptions) => Promise<ConnectionSharedKey>;
  connectionsResetSharedKey: (
    p: ConnectionParams,
    b: ConnectionResetSharedKey,
    o?: RequestOptions
  ) => Promise<ConnectionResetSharedKey>;
  gatewaysVpnDeviceConfigurationScript: (
    p: ConnectionParams,
    b: VpnDeviceScriptParameters,
    o?: RequestOptions
  ) => Promise<string>;
  localNetworkGatewaysList: (p: ResourceGroupParams, o?: RequestOptions) => Promise<LocalNetworkGatewayListResult>;
  localNetworkGatewaysDelete: (p: LocalGatewayParams, o?: RequestOptions) => Promise<void>;
  localNetworkGatewaysGet: (p: LocalGatewayParams, o?: RequestOptions) => Promise<LocalNetworkGateway>;
  localNetworkGatewaysUpdateTags: (
    p: LocalGatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ) => Promise<LocalNetworkGateway>;
  localNetworkGatewaysCreateOrUpdate: (
    p: LocalGatewayParams,
    b: LocalNetworkGateway,
    o?: RequestOptions
  ) => Promise<LocalNetworkGateway>;
  virtualNetworkGatewaysList: (p: ResourceGroupParams, o?: RequestOptions) => Promise<VirtualNetworkGatewayListResult>;
  virtualNetworkGatewaysDelete: (p: GatewayParams, o?: RequestOptions) => Promise<void>;
  virtualNetworkGatewaysGet: (p: GatewayParams, o?: RequestOptions) => Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysUpdateTags: (
    p: GatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ) => Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysCreateOrUpdate: (
    p: GatewayParams,
    b: VirtualNetworkGateway,
    o?: RequestOptions
  ) => Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysListConnections: (
    p: GatewayParams,
    o?: RequestOptions
  ) => Promise<VirtualNetworkGatewayListConnectionsResult>;
  virtualNetworkGatewaysGeneratevpnclientpackage: (
    p: GatewayParams,
    b: VpnClientParameters,
    o?: RequestOptions
  ) => Promise<string>;
  virtualNetworkGatewaysGenerateVpnProfile: (
    p: GatewayParams,
    b: VpnClientParameters,
    o?: RequestOptions
  ) => Promise<string>;
  virtualNetworkGatewaysGetAdvertisedRoutes: (
    p: GatewayPeerParams,
    o?: RequestOptions
  ) => Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetBgpPeerStatus: (
    p: GatewayOptionalPeerParams,
    o?: RequestOptions
  ) => Promise<BgpPeerStatusListResult>;
  virtualNetworkGatewaysGetLearnedRoutes: (p: GatewayParams, o?: RequestOptions) => Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetVpnProfilePackageUrl: (p: GatewayParams, o?: RequestOptions) => Promise<string>;
  virtualNetworkGatewaysReset: (p: GatewayVipParams, o?: RequestOptions) => Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysSupportedVpnDevices: (p: GatewayParams, o?: RequestOptions) => Promise<string>;
}

/** The client with every generated operation method available. */
export type OrchidApi = OrchidClient & OrchidOperations;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidApi {
  return new OrchidClient(options) as OrchidApi;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null): number | undefined {
  const trimmed = value?.trim() ?? "";
  if (trimmed.length === 0) return undefined;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) return seconds >= 0 ? seconds * 1000 : undefined;
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

/**
 * Declaration merge: the constructor installs one typed method per operation
 * of {@link ENDPOINT_ROWS}, so the instance type carries the whole generated
 * surface without one hand-written method per endpoint.
 */
export interface OrchidClient extends OrchidOperations {}
