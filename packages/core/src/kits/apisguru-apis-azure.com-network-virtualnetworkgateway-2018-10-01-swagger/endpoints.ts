/**
 * Single source of truth for every operation of the Azure Network Management
 * API document: path templates, namespaces and one row per operation.
 */
import type { EndpointSpec } from "./models";

export type { EndpointSpec } from "./models";

/** Base path shared by every operation of this document. */
export const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
/** Connection collection, and one connection. */
export const C0 = `${BASE}/connections`;
export const C = `${C0}/{virtualNetworkGatewayConnectionName}`;
/** Gateway collection, and one gateway. */
export const G0 = `${BASE}/virtualNetworkGateways`;
export const G = `${G0}/{virtualNetworkGatewayName}`;
/** Local network gateway collection, and one local network gateway. */
export const L0 = `${BASE}/localNetworkGateways`;
export const L = `${L0}/{localNetworkGatewayName}`;

/** Distinct path templates, referenced by index from the operation table. */
export const PATHS: readonly string[] = [
  C0,
  C,
  `${C}/sharedkey`,
  `${C}/sharedkey/reset`,
  `${C}/vpndeviceconfigurationscript`,
  L0,
  L,
  G0,
  G,
  `${G}/connections`,
  `${G}/generatevpnclientpackage`,
  `${G}/generatevpnprofile`,
  `${G}/getAdvertisedRoutes`,
  `${G}/getBgpPeerStatus`,
  `${G}/getLearnedRoutes`,
  `${G}/getvpnclientipsecparameters`,
  `${G}/getvpnprofilepackageurl`,
  `${G}/reset`,
  `${G}/resetvpnclientsharedkey`,
  `${G}/setvpnclientipsecparameters`,
  `${G}/supportedvpndevices`,
];

/** Operation-id namespaces, keyed by the leading character of a table entry. */
export const NS: Record<string, string> = {
  C: "VirtualNetworkGatewayConnections_",
  G: "VirtualNetworkGateways_",
  L: "LocalNetworkGateways_",
};

/**
 * One row per operation: `methodName,METHOD,pathIndex,argumentKind,operationId`.
 *
 * Argument kinds: `0` scope + options, `1` scope + body + options,
 * `2` scope + required peer, `3` scope + optional peer, `4` scope + optional
 * gateway VIP.
 */
export const OP_ROWS: readonly string[] = `listConnections,GET,0,0,CList
getConnection,GET,1,0,CGet
createOrUpdateConnection,PUT,1,1,CCreateOrUpdate
updateConnectionTags,PATCH,1,1,CUpdateTags
deleteConnection,DELETE,1,0,CDelete
getConnectionSharedKey,GET,2,0,CGetSharedKey
setConnectionSharedKey,PUT,2,1,CSetSharedKey
resetConnectionSharedKey,POST,3,1,CResetSharedKey
vpnDeviceConfigurationScript,POST,4,1,GVpnDeviceConfigurationScript
listLocalNetworkGateways,GET,5,0,LList
getLocalNetworkGateway,GET,6,0,LGet
createOrUpdateLocalNetworkGateway,PUT,6,1,LCreateOrUpdate
updateLocalNetworkGatewayTags,PATCH,6,1,LUpdateTags
deleteLocalNetworkGateway,DELETE,6,0,LDelete
listVirtualNetworkGateways,GET,7,0,GList
getVirtualNetworkGateway,GET,8,0,GGet
createOrUpdateVirtualNetworkGateway,PUT,8,1,GCreateOrUpdate
updateVirtualNetworkGatewayTags,PATCH,8,1,GUpdateTags
deleteVirtualNetworkGateway,DELETE,8,0,GDelete
listGatewayConnections,GET,9,0,GListConnections
generateVpnClientPackage,POST,10,1,GGeneratevpnclientpackage
generateVpnProfile,POST,11,1,GGenerateVpnProfile
getAdvertisedRoutes,POST,12,2,GGetAdvertisedRoutes
getBgpPeerStatus,POST,13,3,GGetBgpPeerStatus
getLearnedRoutes,POST,14,0,GGetLearnedRoutes
getVpnClientIpsecParameters,POST,15,0,GGetVpnclientIpsecParameters
getVpnProfilePackageUrl,POST,16,0,GGetVpnProfilePackageUrl
resetVirtualNetworkGateway,POST,17,4,GReset
resetVpnClientSharedKey,POST,18,0,GResetVpnClientSharedKey
setVpnClientIpsecParameters,POST,19,1,GSetVpnclientIpsecParameters
supportedVpnDevices,POST,20,0,GSupportedVpnDevices`.split("\n") as readonly string[];

/** One parsed row of {@link OP_ROWS}. */
export interface OperationRow {
  /** camel-cased SDK method name. */
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** Argument kind: 0 = options only, 1 = body, 2 = peer, 3 = optional peer, 4 = VIP. */
  readonly kind: number;
  readonly operationId: string;
}

/** Every operation of the document, parsed once at module load. */
export const OPERATIONS: readonly OperationRow[] = OP_ROWS.map((line) => {
  const [name, method, index, kind, id] = line.split(",");
  return {
    name: name!,
    method: method!,
    path: PATHS[+index!]!,
    kind: +kind!,
    operationId: NS[id!.charAt(0)]! + id!.slice(1),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));
