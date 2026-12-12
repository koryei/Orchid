/**
 * Domain vocabulary of the Azure Network Management Virtual Network Gateway
 * API (api-version 2019-06-01), shared by the SDK and the MCP server.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path variables substituted into an endpoint template. */
export type PathArgs = Record<string, string | undefined>;

/** Common Azure resource envelope returned by most operations. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Azure paged list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Result of the connection and local gateway list operations. */
export type VirtualNetworkGatewayConnectionListResult = ListResult<AzureResource>;
/** `VirtualNetworkGateways_List` result. */
export type VirtualNetworkGatewayListResult = ListResult<AzureResource>;
/** `LocalNetworkGateways_List` result. */
export type LocalNetworkGatewayListResult = ListResult<AzureResource>;
/** `VirtualNetworkGateways_ListConnections` result. */
export type VirtualNetworkGatewayListConnectionsResult = ListResult<AzureResource>;

/** A single learned or advertised gateway route. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** `getAdvertisedRoutes` / `getLearnedRoutes` result. */
export type GatewayRouteListResult = ListResult<GatewayRoute>;

/** BGP peer status entry. */
export interface BgpPeerStatus {
  asn?: number;
  connectedDuration?: string;
  localAddress?: string;
  messagesReceived?: number;
  messagesSent?: number;
  neighbor?: string;
  routesReceived?: number;
  state?: string;
}

/** `getBgpPeerStatus` result. */
export type BgpPeerStatusListResult = ListResult<BgpPeerStatus>;

/** VPN client connection health entry. */
export interface VpnClientConnectionHealthDetail {
  egressBytesTransferred?: number;
  egressPacketsTransferred?: number;
  ingressBytesTransferred?: number;
  ingressPacketsTransferred?: number;
  maxBandwidth?: number;
  maxPacketsPerSecond?: number;
  privateIpAddress?: string;
  publicIpAddress?: string;
  vpnConnectionDuration?: number;
  vpnConnectionId?: string;
  vpnConnectionTime?: string;
  vpnUserName?: string;
}

/** `getVpnClientConnectionHealth` result. */
export type VpnClientConnectionHealthDetailListResult = ListResult<VpnClientConnectionHealthDetail>;

/** Shared key payload for the `sharedkey` GET and PUT operations. */
export interface ConnectionSharedKey {
  id?: string;
  value: string;
}

/** Reset payload for `sharedkey/reset`. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** IPSec parameters for P2S clients. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds?: number;
  saDataSizeKilobytes?: number;
  ipsecEncryption?: string;
  ipsecIntegrity?: string;
  ikeEncryption?: string;
  ikeIntegrity?: string;
  dhGroup?: string;
  pfsGroup?: string;
}

/** VPN client package/profile generation parameters. */
export interface VpnClientParameters {
  processorArchitecture?: "Amd64" | "X86";
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  radiusServerAuthCertificate?: string;
  clientRootCertificates?: string[];
}

/** VPN device script generation parameters. */
export interface VpnDeviceScriptParameters {
  vendor?: string;
  deviceFamily?: string;
  firmwareVersion?: string;
}

/** Tags-only patch payload. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Request body of a create/update operation. */
export type ResourceBody = Record<string, unknown>;

/** Scope shared by every Azure Resource Manager operation. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Resource-group scoped parameters. */
export type ResourceGroupParams = SubscriptionParams & {
  resourceGroupName: string;
};

/** Virtual network gateway connection scoped parameters. */
export type ConnectionParams = ResourceGroupParams & {
  virtualNetworkGatewayConnectionName: string;
};

/** Local network gateway scoped parameters. */
export type LocalNetworkGatewayParams = ResourceGroupParams & {
  localNetworkGatewayName: string;
};

/** Virtual network gateway scoped parameters. */
export type VirtualNetworkGatewayParams = ResourceGroupParams & {
  virtualNetworkGatewayName: string;
};

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the gateway client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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
