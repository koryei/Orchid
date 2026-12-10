/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN management API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The client is table-driven: one route table is the single source of truth for
 * the exported endpoint manifest and for the typed method surface, which is
 * installed on the prototype at load time. Typed signatures live in a
 * type-only interface that is erased at build time, so no operation is
 * duplicated in the shipped bundle. Inputs are validated against SSRF, path
 * traversal, prototype pollution, CRLF header injection and unbounded payloads.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource tags envelope used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** AddressSpace contains an array of IP address ranges. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** List of properties of the device. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
}

/** Parameters for VpnClientConnectionHealth. */
export interface VpnClientConnectionHealth {
  readonly allocatedIpAddresses?: readonly string[];
  readonly totalEgressBytesTransferred?: number;
  readonly totalIngressBytesTransferred?: number;
  readonly vpnClientConnectionsCount?: number;
}

/** One IPSec policy configuration. */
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

/** Parameters for P2SVpnGateway. */
export interface P2SVpnGatewayProperties {
  readonly customRoutes?: AddressSpace;
  readonly p2SVpnServerConfiguration?: SubResource;
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientConnectionHealth?: VpnClientConnectionHealth;
  readonly vpnGatewayScaleUnit?: number;
}

/** P2SVpnGateway Resource. */
export interface P2SVpnGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: P2SVpnGatewayProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list P2SVpnGateways. */
export interface ListP2SVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnGateway[];
}

/** Vpn Client Parameters for package generation. */
export interface P2SVpnProfileParameters {
  readonly authenticationMethod?: string;
}

/** Vpn Profile Response for package generation. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
}

/** Parameters for VirtualHub. */
export interface VirtualHubProperties {
  readonly addressPrefix?: string;
  readonly expressRouteGateway?: SubResource;
  readonly p2SVpnGateway?: SubResource;
  readonly provisioningState?: string;
  readonly routeTable?: VirtualHubRouteTable;
  readonly virtualNetworkConnections?: readonly HubVirtualNetworkConnection[];
  readonly virtualWan?: SubResource;
  readonly vpnGateway?: SubResource;
}

/** VirtualHub Resource. */
export interface VirtualHub {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VirtualHubProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VirtualHubs. */
export interface ListVirtualHubsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualHub[];
}

/** VirtualHub route. */
export interface VirtualHubRoute {
  readonly addressPrefixes?: readonly string[];
  readonly nextHopIpAddress?: string;
}

/** VirtualHub route table. */
export interface VirtualHubRouteTable {
  readonly routes?: readonly VirtualHubRoute[];
}

/** Parameters for HubVirtualNetworkConnection. */
export interface HubVirtualNetworkConnectionProperties {
  readonly allowHubToRemoteVnetTransit?: boolean;
  readonly allowRemoteVnetToUseHubVnetGateways?: boolean;
  readonly enableInternetSecurity?: boolean;
  readonly provisioningState?: string;
  readonly remoteVirtualNetwork?: SubResource;
}

/** HubVirtualNetworkConnection Resource. */
export interface HubVirtualNetworkConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: HubVirtualNetworkConnectionProperties;
}

/** List of HubVirtualNetworkConnections and a URL nextLink. */
export interface ListHubVirtualNetworkConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly HubVirtualNetworkConnection[];
}

/** Parameters for VirtualWAN. */
export interface VirtualWanProperties {
  readonly allowBranchToBranchTraffic?: boolean;
  readonly allowVnetToVnetTraffic?: boolean;
  readonly disableVpnEncryption?: boolean;
  readonly office365LocalBreakoutCategory?: string;
  readonly p2SVpnServerConfigurations?: readonly P2SVpnServerConfiguration[];
  readonly provisioningState?: string;
  readonly securityProviderName?: string;
  readonly virtualHubs?: readonly SubResource[];
  readonly vpnSites?: readonly SubResource[];
}

/** VirtualWAN Resource. */
export interface VirtualWAN {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VirtualWanProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VirtualWANs. */
export interface ListVirtualWANsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualWAN[];
}

/** Collection of SecurityProviders. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: string;
  readonly url?: string;
}

/** Collection of SecurityProviders. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** List of Vpn-Sites. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl: string;
  readonly vpnSites?: readonly string[];
}

/** Parameters for P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigurationProperties {
  readonly etag?: string;
  readonly name?: string;
  readonly p2SVpnGateways?: readonly SubResource[];
  readonly p2SVpnServerConfigRadiusClientRootCertificates?: readonly P2SVpnServerConfigRadiusClientRootCertificate[];
  readonly p2SVpnServerConfigRadiusServerRootCertificates?: readonly P2SVpnServerConfigRadiusServerRootCertificate[];
  readonly p2SVpnServerConfigVpnClientRevokedCertificates?: readonly P2SVpnServerConfigVpnClientRevokedCertificate[];
  readonly p2SVpnServerConfigVpnClientRootCertificates?: readonly P2SVpnServerConfigVpnClientRootCertificate[];
  readonly provisioningState?: string;
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnProtocols?: readonly string[];
}

/** P2SVpnServerConfiguration Resource. */
export interface P2SVpnServerConfiguration {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: P2SVpnServerConfigurationProperties;
}

/** Result of the request to list P2SVpnServerConfigurations. */
export interface ListP2SVpnServerConfigurationsResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnServerConfiguration[];
}

/** Radius client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusClientRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** Radius server root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusServerRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** VPN client revoked certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRevokedCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** VPN client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** Parameters for VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnGatewayScaleUnit?: number;
}

/** VpnGateway Resource. */
export interface VpnGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VpnGatewayProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VpnGateways. */
export interface ListVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnGateway[];
}

/** Parameters for VpnConnection. */
export interface VpnConnectionProperties {
  readonly connectionBandwidth?: number;
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly enableInternetSecurity?: boolean;
  readonly enableRateLimiting?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly provisioningState?: string;
  readonly remoteVpnSite?: SubResource;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly useLocalAzureIpAddress?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly vpnConnectionProtocolType?: string;
}

/** VpnConnection Resource. */
export interface VpnConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: VpnConnectionProperties;
}

/** Result of the request to list VpnConnections. */
export interface ListVpnConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnConnection[];
}

/** Parameters for VpnSite. */
export interface VpnSiteProperties {
  readonly addressSpace?: AddressSpace;
  readonly bgpProperties?: BgpSettings;
  readonly deviceProperties?: DeviceProperties;
  readonly ipAddress?: string;
  readonly isSecuritySite?: boolean;
  readonly provisioningState?: string;
  readonly siteKey?: string;
  readonly virtualWan?: SubResource;
}

/** VpnSite Resource. */
export interface VpnSite {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VpnSiteProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VpnSites. */
export interface ListVpnSitesResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnSite[];
}

/** Constructor options for {@link VirtualWanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight OAuth refresh hook invoked once per 401 burst. */
  refreshToken?: (current: string) => Promise<string>;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRIES = 10;
const MAX_DEPTH = 32;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_BACKOFF_MS = 2_000;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const METADATA_HOSTS: ReadonlySet<string> = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "100.100.100.200",
  "fd00:ec2::254",
]);

/**
 * One route table row. `flags` is a compact bit set: `b` = the operation takes
 * a request body, `v` = the operation resolves to `void`.
 */
type Row = readonly [name: string, method: string, path: string, operationId: string, flags: string];

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";
const P2SVPN = `${NET}/p2svpnGateways`;
const HUBS = `${NET}/virtualHubs`;
const WANS = `${NET}/virtualWans`;
const VPNGW = `${NET}/vpnGateways`;
const SITES = `${NET}/vpnSites`;
const GW = "/{gatewayName}";
const HUB = "/{virtualHubName}";
const WAN = "/{VirtualWANName}";
const WAN_SEC = "/{virtualWANName}";
const WAN_P2S = "/{virtualWanName}";
const CONN = "/{connectionName}";
const P2SC = "/{p2SVpnServerConfigurationName}";
const SITE = "/{vpnSiteName}";
const P2SC_LIST = `${WAN_P2S}/p2sVpnServerConfigurations`;
const P2SVPN_ID = `${SUB}${RG}${P2SVPN}${GW}`;
const HUB_ID = `${SUB}${RG}${HUBS}${HUB}`;
const WAN_ID = `${SUB}${RG}${WANS}${WAN}`;
const VPNGW_ID = `${SUB}${RG}${VPNGW}${GW}`;
const CONN_ID = `${VPNGW_ID}/vpnConnections${CONN}`;
const SITE_ID = `${SUB}${RG}${SITES}${SITE}`;
const P2SC_ID = `${SUB}${RG}${WANS}${P2SC_LIST}${P2SC}`;

/**
 * Single source of truth for every operation of the VirtualWAN OpenAPI
 * document: `[method name, HTTP verb, path template, operationId, flags]`.
 * Path templates share fragments so each segment is stored once, and the typed
 * method surface is generated from this table at load time.
 */
const ROUTES: readonly Row[] = [
  ["p2sVpnGatewaysList", "GET", `${SUB}${P2SVPN}`, "P2sVpnGateways_List", ""],
  ["virtualHubsList", "GET", `${SUB}${HUBS}`, "VirtualHubs_List", ""],
  ["virtualWansList", "GET", `${SUB}${WANS}`, "VirtualWans_List", ""],
  ["vpnGatewaysList", "GET", `${SUB}${VPNGW}`, "VpnGateways_List", ""],
  ["vpnSitesList", "GET", `${SUB}${SITES}`, "VpnSites_List", ""],
  ["p2sVpnGatewaysListByResourceGroup", "GET", `${SUB}${RG}${P2SVPN}`, "P2sVpnGateways_ListByResourceGroup", ""],
  ["p2sVpnGatewaysDelete", "DELETE", P2SVPN_ID, "P2sVpnGateways_Delete", "v"],
  ["p2sVpnGatewaysGet", "GET", P2SVPN_ID, "P2sVpnGateways_Get", ""],
  ["p2sVpnGatewaysUpdateTags", "PATCH", P2SVPN_ID, "P2sVpnGateways_UpdateTags", "b"],
  ["p2sVpnGatewaysCreateOrUpdate", "PUT", P2SVPN_ID, "P2sVpnGateways_CreateOrUpdate", "b"],
  ["p2sVpnGatewaysGenerateVpnProfile", "POST", `${P2SVPN_ID}/generatevpnprofile`, "P2sVpnGateways_GenerateVpnProfile", "b"],
  ["p2sVpnGatewaysGetConnectionHealth", "POST", `${P2SVPN_ID}/getP2sVpnConnectionHealth`, "P2sVpnGateways_GetP2sVpnConnectionHealth", ""],
  ["virtualHubsListByResourceGroup", "GET", `${SUB}${RG}${HUBS}`, "VirtualHubs_ListByResourceGroup", ""],
  ["virtualHubsDelete", "DELETE", HUB_ID, "VirtualHubs_Delete", "v"],
  ["virtualHubsGet", "GET", HUB_ID, "VirtualHubs_Get", ""],
  ["virtualHubsUpdateTags", "PATCH", HUB_ID, "VirtualHubs_UpdateTags", "b"],
  ["virtualHubsCreateOrUpdate", "PUT", HUB_ID, "VirtualHubs_CreateOrUpdate", "b"],
  ["hubVirtualNetworkConnectionsList", "GET", `${HUB_ID}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List", ""],
  ["hubVirtualNetworkConnectionsGet", "GET", `${HUB_ID}/hubVirtualNetworkConnections${CONN}`, "HubVirtualNetworkConnections_Get", ""],
  ["virtualWansListByResourceGroup", "GET", `${SUB}${RG}${WANS}`, "VirtualWans_ListByResourceGroup", ""],
  ["virtualWansDelete", "DELETE", WAN_ID, "VirtualWans_Delete", "v"],
  ["virtualWansGet", "GET", WAN_ID, "VirtualWans_Get", ""],
  ["virtualWansUpdateTags", "PATCH", WAN_ID, "VirtualWans_UpdateTags", "b"],
  ["virtualWansCreateOrUpdate", "PUT", WAN_ID, "VirtualWans_CreateOrUpdate", "b"],
  ["supportedSecurityProviders", "GET", `${SUB}${RG}${WANS}${WAN_SEC}/supportedSecurityProviders`, "SupportedSecurityProviders", ""],
  ["vpnSitesConfigurationDownload", "POST", `${SUB}${RG}${WANS}${WAN_SEC}/vpnConfiguration`, "VpnSitesConfiguration_Download", "bv"],
  ["p2sVpnServerConfigurationsListByVirtualWan", "GET", `${SUB}${RG}${WANS}${P2SC_LIST}`, "P2sVpnServerConfigurations_ListByVirtualWan", ""],
  ["p2sVpnServerConfigurationsDelete", "DELETE", P2SC_ID, "P2sVpnServerConfigurations_Delete", "v"],
  ["p2sVpnServerConfigurationsGet", "GET", P2SC_ID, "P2sVpnServerConfigurations_Get", ""],
  ["p2sVpnServerConfigurationsCreateOrUpdate", "PUT", P2SC_ID, "P2sVpnServerConfigurations_CreateOrUpdate", "b"],
  ["vpnGatewaysListByResourceGroup", "GET", `${SUB}${RG}${VPNGW}`, "VpnGateways_ListByResourceGroup", ""],
  ["vpnGatewaysDelete", "DELETE", VPNGW_ID, "VpnGateways_Delete", "v"],
  ["vpnGatewaysGet", "GET", VPNGW_ID, "VpnGateways_Get", ""],
  ["vpnGatewaysUpdateTags", "PATCH", VPNGW_ID, "VpnGateways_UpdateTags", "b"],
  ["vpnGatewaysCreateOrUpdate", "PUT", VPNGW_ID, "VpnGateways_CreateOrUpdate", "b"],
  ["vpnGatewaysReset", "POST", `${VPNGW_ID}/reset`, "VpnGateways_Reset", ""],
  ["vpnConnectionsListByVpnGateway", "GET", `${VPNGW_ID}/vpnConnections`, "VpnConnections_ListByVpnGateway", ""],
  ["vpnConnectionsDelete", "DELETE", CONN_ID, "VpnConnections_Delete", "v"],
  ["vpnConnectionsGet", "GET", CONN_ID, "VpnConnections_Get", ""],
  ["vpnConnectionsCreateOrUpdate", "PUT", CONN_ID, "VpnConnections_CreateOrUpdate", "b"],
  ["vpnSitesListByResourceGroup", "GET", `${SUB}${RG}${SITES}`, "VpnSites_ListByResourceGroup", ""],
  ["vpnSitesDelete", "DELETE", SITE_ID, "VpnSites_Delete", "v"],
  ["vpnSitesGet", "GET", SITE_ID, "VpnSites_Get", ""],
  ["vpnSitesUpdateTags", "PATCH", SITE_ID, "VpnSites_UpdateTags", "b"],
  ["vpnSitesCreateOrUpdate", "PUT", SITE_ID, "VpnSites_CreateOrUpdate", "b"],
];

/** 100% of the operations defined in the VirtualWAN OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Remove bearer tokens and signed-URL secrets from a message before it is surfaced. */
export function redactSecrets(value: string): string {
  return value
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/((?:sig|token|key|secret|password|authorization|se)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/** Reject CRLF, NUL and other control characters that enable header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Walk a value and reject prototype-pollution keys, exotic prototypes and
 * pathological nesting depth before it is serialised or traversed.
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsafe object prototype in payload");
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Fully decode a value (bounded) so encoded traversal cannot slip through. */
function decodeFully(value: string): string {
  let current = value;
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character rejected in path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const decoded = decodeFully(value);
  if (/[\\/]/.test(decoded)) {
    throw new Error(`Path separator rejected in path parameter: ${key}`);
  }
  if (decoded === "." || decoded === ".." || /(^|[\\/])\.\.?([\\/]|$)/.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Substitute positional path parameters into a route template. */
function fillArgs(template: string, values: readonly unknown[]): string {
  let index = 0;
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index];
    index += 1;
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  if (filled.includes("//") || filled.includes("\\")) {
    throw new Error("Malformed request path after parameter substitution");
  }
  return filled;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  assertSafePayload(parsed);
  return parsed;
}

/** Signature of one generated operation method. */
type Operation = (this: VirtualWanClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new VirtualWanClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList(subscriptionId);
 */
export class VirtualWanClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly refreshToken: ((current: string) => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  /** Install every table-driven operation on the prototype exactly once. */
  static {
    const proto = VirtualWanClient.prototype as unknown as Record<string, Operation>;
    for (const route of ROUTES) {
      const [name, , template, , flags] = route;
      const arity = (template.match(/\{[^}]+\}/g) ?? []).length;
      const hasBody = flags.includes("b");
      proto[name] = function (this: VirtualWanClient, ...args: unknown[]): Promise<unknown> {
        const body = hasBody ? args[arity] : undefined;
        const options = args[arity + (hasBody ? 1 : 0)] as RequestOptions | undefined;
        const pending = this.req(route, args.slice(0, arity), body, options ?? {});
        return flags.includes("v") ? pending.then(() => undefined) : pending;
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.refreshToken = options.refreshToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = Math.max(options.timeoutMs ?? 15_000, 1);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), MAX_RETRIES);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), MAX_BACKOFF_MS);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF hardened). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/[\u0000-\u001f\u007f\\]/.test(relative)) {
      throw new Error("Malformed request path rejected");
    }
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path rejected (SSRF blocked)");
    }
    if (relative.includes("?") || relative.includes("#")) {
      throw new Error("Query or fragment in request path rejected");
    }
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL rejected");
    }
    if (METADATA_HOSTS.has(baseUrl.hostname.toLowerCase())) {
      throw new Error("Cloud metadata endpoint blocked (SSRF)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (METADATA_HOSTS.has(url.hostname.toLowerCase())) {
      throw new Error("Cloud metadata endpoint blocked (SSRF)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Refresh the bearer token at most once for a burst of concurrent 401s. */
  private async refreshOnce(stale: string | undefined): Promise<void> {
    const refresh = this.refreshToken;
    if (refresh === undefined || this.token !== stale) {
      return;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = refresh(this.token ?? "").then((next) => {
        this.token = next;
        return next;
      });
    }
    try {
      await this.refreshInFlight;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private async readBody(response: Response): Promise<string> {
    const text = await response.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    if (options.body !== undefined) {
      assertSafePayload(options.body);
      const serialised = JSON.stringify(options.body);
      if (serialised.length > MAX_BODY_BYTES) {
        throw new Error("Request body too large");
      }
    }
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const tokenBefore = this.token;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!HEADER_NAME.test(key)) {
            throw new Error(`Invalid header name rejected: ${key}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (tokenBefore !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(tokenBefore)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await this.readBody(response);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && this.refreshToken !== undefined && attempt < this.maxRetries) {
          await this.refreshOnce(tokenBefore);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(Math.min(this.baseDelayMs * (attempt + 1), MAX_BACKOFF_MS));
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_BACKOFF_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
  }

  /** Dispatch one table-driven route and decode the JSON response. */
  private async req(route: Row, values: readonly unknown[], body: unknown, options: RequestOptions): Promise<unknown> {
    const result = await this.sendRaw(route[1], fillArgs(route[2], values), { body, signal: options.signal });
    return result.data;
  }
}

/**
 * Typed method surface of {@link VirtualWanClient}, one method per OpenAPI
 * operation. This interface is erased at build time and its members are
 * installed from the route table at load time.
 */
interface VirtualWanApi {
  p2sVpnGatewaysList(subscriptionId: string, options?: RequestOptions): Promise<ListP2SVpnGatewaysResult>;
  virtualHubsList(subscriptionId: string, options?: RequestOptions): Promise<ListVirtualHubsResult>;
  virtualWansList(subscriptionId: string, options?: RequestOptions): Promise<ListVirtualWANsResult>;
  vpnGatewaysList(subscriptionId: string, options?: RequestOptions): Promise<ListVpnGatewaysResult>;
  vpnSitesList(subscriptionId: string, options?: RequestOptions): Promise<ListVpnSitesResult>;
  p2sVpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListP2SVpnGatewaysResult>;
  p2sVpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnGateway,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysGenerateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnProfileParameters,
    options?: RequestOptions
  ): Promise<VpnProfileResponse>;
  p2sVpnGatewaysGetConnectionHealth(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  virtualHubsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVirtualHubsResult>;
  virtualHubsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<void>;
  virtualHubsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  virtualHubsUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  virtualHubsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: VirtualHub,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  hubVirtualNetworkConnectionsList(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<ListHubVirtualNetworkConnectionsResult>;
  hubVirtualNetworkConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<HubVirtualNetworkConnection>;
  virtualWansListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVirtualWANsResult>;
  virtualWansDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<void>;
  virtualWansGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  virtualWansUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  virtualWansCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: VirtualWAN,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  supportedSecurityProviders(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<VirtualWanSecurityProviders>;
  vpnSitesConfigurationDownload(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: GetVpnSitesConfigurationRequest,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnServerConfigurationsListByVirtualWan(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<ListP2SVpnServerConfigurationsResult>;
  p2sVpnServerConfigurationsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnServerConfigurationsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  p2sVpnServerConfigurationsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    body: P2SVpnServerConfiguration,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  vpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVpnGatewaysResult>;
  vpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: VpnGateway,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysReset(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnConnectionsListByVpnGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<ListVpnConnectionsResult>;
  vpnConnectionsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<VpnConnection>;
  vpnConnectionsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    body: VpnConnection,
    options?: RequestOptions
  ): Promise<VpnConnection>;
  vpnSitesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVpnSitesResult>;
  vpnSitesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnSitesGet(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options?: RequestOptions
  ): Promise<VpnSite>;
  vpnSitesUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VpnSite>;
  vpnSitesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: VpnSite,
    options?: RequestOptions
  ): Promise<VpnSite>;
}

export interface VirtualWanClient extends VirtualWanApi {}

/** Convenience factory mirroring `new VirtualWanClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualWanClient {
  return new VirtualWanClient(options);
}
