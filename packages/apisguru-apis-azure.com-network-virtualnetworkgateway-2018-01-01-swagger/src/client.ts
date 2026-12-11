/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. No npm package is imported by this module.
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

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${NETWORK}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${NETWORK}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${NETWORK}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** One row of the operation table: method, path template and operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document, as compact table rows. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", CONNECTIONS, "VirtualNetworkGatewayConnections_List"],
  ["DELETE", CONNECTION, "VirtualNetworkGatewayConnections_Delete"],
  ["GET", CONNECTION, "VirtualNetworkGatewayConnections_Get"],
  ["PATCH", CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags"],
  ["PUT", CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate"],
  ["GET", `${CONNECTION}/sharedkey`, "VirtualNetworkGatewayConnections_GetSharedKey"],
  ["PUT", `${CONNECTION}/sharedkey`, "VirtualNetworkGatewayConnections_SetSharedKey"],
  ["POST", `${CONNECTION}/sharedkey/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey"],
  ["POST", `${CONNECTION}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript"],
  ["GET", LOCAL_GATEWAYS, "LocalNetworkGateways_List"],
  ["DELETE", LOCAL_GATEWAY, "LocalNetworkGateways_Delete"],
  ["GET", LOCAL_GATEWAY, "LocalNetworkGateways_Get"],
  ["PATCH", LOCAL_GATEWAY, "LocalNetworkGateways_UpdateTags"],
  ["PUT", LOCAL_GATEWAY, "LocalNetworkGateways_CreateOrUpdate"],
  ["GET", GATEWAYS, "VirtualNetworkGateways_List"],
  ["DELETE", GATEWAY, "VirtualNetworkGateways_Delete"],
  ["GET", GATEWAY, "VirtualNetworkGateways_Get"],
  ["PATCH", GATEWAY, "VirtualNetworkGateways_UpdateTags"],
  ["PUT", GATEWAY, "VirtualNetworkGateways_CreateOrUpdate"],
  ["GET", `${GATEWAY}/connections`, "VirtualNetworkGateways_ListConnections"],
  ["POST", `${GATEWAY}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage"],
  ["POST", `${GATEWAY}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile"],
  ["POST", `${GATEWAY}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes"],
  ["POST", `${GATEWAY}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus"],
  ["POST", `${GATEWAY}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes"],
  ["POST", `${GATEWAY}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl"],
  ["POST", `${GATEWAY}/reset`, "VirtualNetworkGateways_Reset"],
  ["POST", `${GATEWAY}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operation index keyed by operation id. */
export const OPERATIONS: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const)
);

const ROW_BY_OPERATION: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINT_ROWS.map((row) => [row[2], row] as const)
);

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted path parameter length (guards oversized payload DoS). */
const MAX_PARAM_LENGTH = 1024;
/** Maximum accepted request body depth (guards deep-nesting DoS). */
const MAX_BODY_DEPTH = 32;
/** Maximum accepted serialized request body length. */
const MAX_BODY_LENGTH = 1_048_576;

const DOT_SEGMENT = /(?:^|\/)\.{1,2}(?:\/|$)/;
const FORBIDDEN_QUERY_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function rejectRaw(value: string, message: string): void {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`${message}: control characters are not allowed`);
  }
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
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter ${name}: value too long`);
  }
  rejectRaw(raw, `Invalid path parameter ${name}`);
  if (raw.includes("\\")) {
    throw new Error(`Invalid path parameter ${name}: path separators are not allowed`);
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Invalid path parameter ${name}: malformed percent encoding`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (DOT_SEGMENT.test(decoded) || DOT_SEGMENT.test(raw)) {
    throw new Error(`Invalid path parameter ${name}: path traversal is not allowed`);
  }
  if (/[\\/]/.test(decoded) && !/[\\/]/.test(raw)) {
    throw new Error(`Invalid path parameter ${name}: path separators are not allowed`);
  }
}

/**
 * Validate a header name/value pair. CR, LF and NUL are rejected so no header
 * can be split or smuggled.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  rejectRaw(value, "Invalid header value");
  return value;
}

/** Validate a header name (RFC 7230 token) before it reaches `Headers`. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject query keys that could pollute an object prototype. */
export function assertSafeQueryKey(key: string): void {
  if (FORBIDDEN_QUERY_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
}

/**
 * Serialize a request body after checking its depth, its size and its keys.
 * `__proto__`, `constructor` and `prototype` keys are refused so a payload can
 * never pollute a prototype of the receiver.
 */
export function serializeBody(body: unknown): string {
  const text = JSON.stringify(body, (key, value: unknown) => {
    if (FORBIDDEN_QUERY_KEYS.has(key)) {
      throw new Error(`Unsafe body key: ${key}`);
    }
    return value;
  });
  if (text === undefined) {
    throw new Error("Request body is not serializable");
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error("Request body too large");
  }
  assertBodyDepth(body, 0);
  return text;
}

function assertBodyDepth(value: unknown, depth: number): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body is nested too deeply");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const children: readonly unknown[] = Array.isArray(value) ? value : Object.values(value);
  for (const child of children) {
    assertBodyDepth(child, depth + 1);
  }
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
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text;
  }
}

function paramBag(params: object): Record<string, ParamValue> {
  return params as Record<string, ParamValue>;
}

/** Operations that accept a request body. */
const BODY_OPERATIONS = new Set<string>([
  "VirtualNetworkGatewayConnections_UpdateTags",
  "VirtualNetworkGatewayConnections_CreateOrUpdate",
  "VirtualNetworkGatewayConnections_SetSharedKey",
  "VirtualNetworkGatewayConnections_ResetSharedKey",
  "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  "LocalNetworkGateways_UpdateTags",
  "LocalNetworkGateways_CreateOrUpdate",
  "VirtualNetworkGateways_UpdateTags",
  "VirtualNetworkGateways_CreateOrUpdate",
  "VirtualNetworkGateways_Generatevpnclientpackage",
  "VirtualNetworkGateways_GenerateVpnProfile",
]);

/** Path parameter names of a template, in order of appearance. */
export function templatePlaceholders(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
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
  private tokenProvider: TokenProvider | undefined = undefined;
  private tokenInFlight: Promise<string> | null = null;
  private cachedToken: string | undefined = undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Install an async bearer-token source. Concurrent requests that need a
   * token share ONE refresh (single flight), so a burst of calls can never
   * race several refreshes or leak several tokens.
   */
  useTokenProvider(provider: TokenProvider | undefined): this {
    this.tokenProvider = provider;
    this.tokenInFlight = null;
    this.cachedToken = undefined;
    return this;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = undefined;
    this.tokenInFlight = null;
  }

  /** Build a same-origin URL, expanding `{placeholders}` from `params`. */
  buildUrl(template: string, params: object = {}): URL {
    const bag = paramBag(params);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const used = new Set<string>();
    const path = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
      used.add(key);
      const value = bag[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      const text = String(value);
      assertSafePathParam(key, text);
      return encodeURIComponent(text);
    });
    // A protocol-relative path ("//evil.test/x") would replace the origin.
    if (path.startsWith("//") || path.startsWith("/\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(bag)) {
      const value = bag[key];
      if (used.has(key) || value === undefined || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      url.searchParams.set(key, String(value));
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /**
   * Dispatch one operation of the table by its operation id. Path parameters
   * are read from `params`, extra keys become query parameters and a body is
   * serialized only for the operations that accept one.
   */
  async requestOperation(
    operationId: string,
    params: Record<string, string | undefined> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const row = ROW_BY_OPERATION.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const template = row[1];
    for (const name of templatePlaceholders(template)) {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
    }
    const payload = BODY_OPERATIONS.has(operationId) ? body : undefined;
    return this.request(row[0], template, params, payload, options);
  }

  /** `GET .../connections` — list every connection of a resource group. */
  async connectionsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request("GET", CONNECTIONS, params, undefined, options);
  }

  /** `DELETE .../connections/{name}` — delete a connection. */
  async connectionsDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", CONNECTION, params, undefined, options);
  }

  /** `GET .../connections/{name}` — read one connection. */
  async connectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", CONNECTION, params, undefined, options);
  }

  /** `PATCH .../connections/{name}` — update connection tags. */
  async connectionsUpdateTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListEntity> {
    return this.request("PATCH", CONNECTION, params, body, options);
  }

  /** `PUT .../connections/{name}` — create or update a connection. */
  async connectionsCreateOrUpdate(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PUT", CONNECTION, params, body, options);
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async connectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("GET", `${CONNECTION}/sharedkey`, params, undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key. */
  async connectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", `${CONNECTION}/sharedkey`, params, body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key. */
  async connectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", `${CONNECTION}/sharedkey/reset`, params, body, options);
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — VPN device script. */
  async gatewaysVpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${CONNECTION}/vpndeviceconfigurationscript`, params, body, options);
  }

  /** `GET .../localNetworkGateways` — list local network gateways. */
  async localNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request("GET", LOCAL_GATEWAYS, params, undefined, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(params: LocalGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", LOCAL_GATEWAY, params, undefined, options);
  }

  /** `GET .../localNetworkGateways/{name}` — read one local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", LOCAL_GATEWAY, params, undefined, options);
  }

  /** `PATCH .../localNetworkGateways/{name}` — update local gateway tags. */
  async localNetworkGatewaysUpdateTags(
    params: LocalGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PATCH", LOCAL_GATEWAY, params, body, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PUT", LOCAL_GATEWAY, params, body, options);
  }

  /** `GET .../virtualNetworkGateways` — list virtual network gateways. */
  async virtualNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request("GET", GATEWAYS, params, undefined, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway. */
  async virtualNetworkGatewaysDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", GATEWAY, params, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` — read one gateway. */
  async virtualNetworkGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", GATEWAY, params, undefined, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update gateway tags. */
  async virtualNetworkGatewaysUpdateTags(
    params: GatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PATCH", GATEWAY, params, body, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", GATEWAY, params, body, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list gateway connections. */
  async virtualNetworkGatewaysListConnections(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request("GET", `${GATEWAY}/connections`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — client package URL. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnclientpackage`, params, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — VPN profile URL. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnprofile`, params, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — advertised BGP routes. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: GatewayPeerParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getAdvertisedRoutes`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — BGP peer statuses. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: GatewayOptionalPeerParams,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request("POST", `${GATEWAY}/getBgpPeerStatus`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — learned BGP routes. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getLearnedRoutes`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — cached profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/getvpnprofilepackageurl`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: GatewayVipParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("POST", `${GATEWAY}/reset`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async virtualNetworkGatewaysSupportedVpnDevices(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/supportedvpndevices`, params, undefined, options);
  }

  private async bearerToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.authToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.tokenInFlight === null) {
      this.tokenInFlight = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.tokenInFlight = null;
        });
    }
    return this.tokenInFlight;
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
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Async bearer-token source used by {@link OrchidClient.useTokenProvider}. */
export type TokenProvider = () => Promise<string>;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : undefined;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  return Math.max(0, at - Date.now());
}
