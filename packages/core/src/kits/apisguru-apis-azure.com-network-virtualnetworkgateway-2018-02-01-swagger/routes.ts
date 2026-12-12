/**
 * Endpoint table of the Azure Virtual Network Gateway management API.
 *
 * One row per OpenAPI operation: method, path template, operationId, public
 * method name, optional path parameter, optional query parameter and mode
 * flags. `SDK_ENDPOINTS` is derived from the same rows, so the manifest can
 * never drift from the operations the client exposes.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const ARM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
export const P_CONNECTIONS = `${ARM}/connections`;
export const P_CONNECTION = `${P_CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
export const P_SHARED_KEY = `${P_CONNECTION}/sharedkey`;
export const P_LOCAL_GATEWAYS = `${ARM}/localNetworkGateways`;
export const P_LOCAL_GATEWAY = `${P_LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
export const P_GATEWAYS = `${ARM}/virtualNetworkGateways`;
export const P_GATEWAY = `${P_GATEWAYS}/{virtualNetworkGatewayName}`;

/** Self-describing aliases used by the MCP catalogue. */
export const CONNECTIONS = P_CONNECTIONS;
export const CONNECTION = P_CONNECTION;
export const LOCAL_GATEWAYS = P_LOCAL_GATEWAYS;
export const LOCAL_GATEWAY = P_LOCAL_GATEWAY;
export const GATEWAYS = P_GATEWAYS;
export const GATEWAY = P_GATEWAY;

const CN = "virtualNetworkGatewayConnectionName";
const LN = "localNetworkGatewayName";
const GN = "virtualNetworkGatewayName";

/** Mode flags of a table row: JSON body, or a long-running outcome instead of a decoded payload. */
export const BODY = 1;
export const OUTCOME = 2;

/**
 * One operation row: HTTP method, path template, operationId, public method
 * name, optional path parameter, optional query parameter and mode flags.
 */
export type OpRow = readonly [
  method: string,
  path: string,
  operationId: string,
  name: string,
  param?: string | 0,
  query?: string | 0,
  mode?: number,
];

export const OPS: readonly OpRow[] = [
  ["GET", P_CONNECTIONS, "VirtualNetworkGatewayConnections_List", "listConnections"],
  ["DELETE", P_CONNECTION, "VirtualNetworkGatewayConnections_Delete", "deleteConnection", CN, 0, OUTCOME],
  ["GET", P_CONNECTION, "VirtualNetworkGatewayConnections_Get", "getConnection", CN],
  ["PATCH", P_CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags", "updateConnectionTags", CN, 0, BODY],
  ["PUT", P_CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate", "createOrUpdateConnection", CN, 0, BODY],
  ["GET", P_SHARED_KEY, "VirtualNetworkGatewayConnections_GetSharedKey", "getSharedKey", CN],
  ["PUT", P_SHARED_KEY, "VirtualNetworkGatewayConnections_SetSharedKey", "setSharedKey", CN, 0, BODY],
  ["POST", `${P_SHARED_KEY}/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey", "resetSharedKey", CN, 0, BODY | OUTCOME],
  ["POST", `${P_CONNECTION}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript", "vpnDeviceConfigurationScript", CN, 0, BODY],
  ["GET", P_LOCAL_GATEWAYS, "LocalNetworkGateways_List", "listLocalNetworkGateways"],
  ["DELETE", P_LOCAL_GATEWAY, "LocalNetworkGateways_Delete", "deleteLocalNetworkGateway", LN, 0, OUTCOME],
  ["GET", P_LOCAL_GATEWAY, "LocalNetworkGateways_Get", "getLocalNetworkGateway", LN],
  ["PATCH", P_LOCAL_GATEWAY, "LocalNetworkGateways_UpdateTags", "updateLocalNetworkGatewayTags", LN, 0, BODY],
  ["PUT", P_LOCAL_GATEWAY, "LocalNetworkGateways_CreateOrUpdate", "createOrUpdateLocalNetworkGateway", LN, 0, BODY],
  ["GET", P_GATEWAYS, "VirtualNetworkGateways_List", "listGateways"],
  ["DELETE", P_GATEWAY, "VirtualNetworkGateways_Delete", "deleteGateway", GN, 0, OUTCOME],
  ["GET", P_GATEWAY, "VirtualNetworkGateways_Get", "getGateway", GN],
  ["PATCH", P_GATEWAY, "VirtualNetworkGateways_UpdateTags", "updateGatewayTags", GN, 0, BODY],
  ["PUT", P_GATEWAY, "VirtualNetworkGateways_CreateOrUpdate", "createOrUpdateGateway", GN, 0, BODY],
  ["GET", `${P_GATEWAY}/connections`, "VirtualNetworkGateways_ListConnections", "listGatewayConnections", GN],
  ["POST", `${P_GATEWAY}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage", "generateVpnClientPackage", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile", "generateVpnProfile", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes", "getAdvertisedRoutes", GN, "peer", OUTCOME],
  ["POST", `${P_GATEWAY}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus", "getBgpPeerStatus", GN, "peer", OUTCOME],
  ["POST", `${P_GATEWAY}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes", "getLearnedRoutes", GN, 0, OUTCOME],
  ["POST", `${P_GATEWAY}/getvpnclientipsecparameters`, "VirtualNetworkGateways_GetVpnclientIpsecParameters", "getVpnclientIpsecParameters", GN],
  ["POST", `${P_GATEWAY}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl", "getVpnProfilePackageUrl", GN, 0, OUTCOME],
  ["POST", `${P_GATEWAY}/reset`, "VirtualNetworkGateways_Reset", "resetGateway", GN, "gatewayVip", OUTCOME],
  ["POST", `${P_GATEWAY}/setvpnclientipsecparameters`, "VirtualNetworkGateways_SetVpnclientIpsecParameters", "setVpnclientIpsecParameters", GN, 0, BODY | OUTCOME],
  ["POST", `${P_GATEWAY}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices", "supportedVpnDevices", GN],
];

/** 100% of the operations defined in the Virtual Network Gateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
