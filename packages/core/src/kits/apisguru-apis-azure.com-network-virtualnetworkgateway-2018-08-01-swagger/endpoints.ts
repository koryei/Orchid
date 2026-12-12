/**
 * The operation table of the Azure Virtual Network Gateway API: one compact
 * row per OpenAPI operation, expanded through a scope-letter prefix map.
 */
import type { EndpointSpec } from "./types";

const N = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = `${N}/connections/{virtualNetworkGatewayConnectionName}`;
const L = `${N}/localNetworkGateways/{localNetworkGatewayName}`;
const G = `${N}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

/** Scope letter -> ARM path prefix, so each route row repeats no prefix text. */
const SCOPES: Readonly<Record<string, string>> = { n: N, c: C, l: L, g: G };

/** One operation expanded from a table row. */
export interface Operation extends EndpointSpec {
  /** Extra argument slot: `body`, a required query name, an optional one ending in `?`, or none. */
  readonly arg: string | undefined;
}

/** Expand the extra-argument marker of a row. */
function toArg(marker: string): string | undefined {
  if (marker === "") {
    return undefined;
  }
  if (marker === "b") {
    return "body";
  }
  return marker.startsWith("q:") ? marker.slice(2) : `${marker.slice(2)}?`;
}

/**
 * Compact `METHOD scope [/suffix] operationId [slot]` table. The scope letter
 * is expanded through {@link SCOPES}; `slot` marks the extra argument:
 * `b` = JSON body, `q:<name>` = required query parameter, `o:<name>` = optional.
 */
const ROUTE_TABLE = `GET n /connections listConnections
DELETE c deleteConnection
GET c getConnection
PATCH c updateConnectionTags b
PUT c createOrUpdateConnection b
GET c /sharedkey getConnectionSharedKey
PUT c /sharedkey setConnectionSharedKey b
POST c /sharedkey/reset resetConnectionSharedKey b
POST c /vpndeviceconfigurationscript vpnDeviceConfigurationScript b
GET n /localNetworkGateways listLocalNetworkGateways
DELETE l deleteLocalNetworkGateway
GET l getLocalNetworkGateway
PATCH l updateLocalNetworkGatewayTags b
PUT l createOrUpdateLocalNetworkGateway b
GET n /virtualNetworkGateways listVirtualNetworkGateways
DELETE g deleteVirtualNetworkGateway
GET g getVirtualNetworkGateway
PATCH g updateVirtualNetworkGatewayTags b
PUT g createOrUpdateVirtualNetworkGateway b
GET g /connections listGatewayConnections
POST g /generatevpnclientpackage generateVpnClientPackage b
POST g /generatevpnprofile generateVpnProfile b
POST g /getAdvertisedRoutes getAdvertisedRoutes q:peer
POST g /getBgpPeerStatus getBgpPeerStatus o:peer
POST g /getLearnedRoutes getLearnedRoutes
POST g /getvpnclientipsecparameters getVpnClientIpsecParameters
POST g /getvpnprofilepackageurl getVpnProfilePackageUrl
POST g /reset resetVirtualNetworkGateway o:gatewayVip
POST g /resetvpnclientsharedkey resetVpnClientSharedKey
POST g /setvpnclientipsecparameters setVpnClientIpsecParameters b
POST g /supportedvpndevices listSupportedVpnDevices`;

/** Every operation of the OpenAPI document, expanded from {@link ROUTE_TABLE}. */
export const OPERATIONS: readonly Operation[] = ROUTE_TABLE.split("\n").map((row) => {
  const parts = row.split(" ");
  const offset = parts[2]?.startsWith("/") ? 1 : 0;
  const suffix = offset === 1 ? (parts[2] ?? "") : "";
  return {
    method: parts[0] ?? "",
    path: (SCOPES[parts[1] ?? "n"] ?? "") + suffix,
    operationId: parts[2 + offset] ?? "",
    arg: toArg(parts[3 + offset] ?? ""),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));
