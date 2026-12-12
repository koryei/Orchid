/**
 * Endpoint table of the Azure Network Management Virtual Network Gateway API
 * (api-version 2019-06-01).
 *
 * One operation is one compact row: `[method, path template, operationId]`.
 * The SDK manifest and the MCP tool catalogue are both derived from this table,
 * so the surface never drifts from the OpenAPI document.
 */

/** One row of the gateway endpoint table. */
export type GatewayRow = readonly [method: string, path: string, operationId: string];

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** Well-known path templates, reused by the MCP schema builders. */
export const GATEWAY_PATHS = {
  connections: CONNECTIONS,
  connection: CONNECTION,
  sharedKey: `${CONNECTION}/sharedkey`,
  sharedKeyReset: `${CONNECTION}/sharedkey/reset`,
  vpnDeviceScript: `${CONNECTION}/vpndeviceconfigurationscript`,
  localGateways: LOCAL_GATEWAYS,
  localGateway: LOCAL_GATEWAY,
  gateways: GATEWAYS,
  gateway: GATEWAY,
  gatewayConnections: `${GATEWAY}/connections`,
  generateClientPackage: `${GATEWAY}/generatevpnclientpackage`,
  generateProfile: `${GATEWAY}/generatevpnprofile`,
  advertisedRoutes: `${GATEWAY}/getAdvertisedRoutes`,
  bgpPeerStatus: `${GATEWAY}/getBgpPeerStatus`,
  learnedRoutes: `${GATEWAY}/getLearnedRoutes`,
  clientHealth: `${GATEWAY}/getVpnClientConnectionHealth`,
  ipsecParams: `${GATEWAY}/getvpnclientipsecparameters`,
  profilePackageUrl: `${GATEWAY}/getvpnprofilepackageurl`,
  reset: `${GATEWAY}/reset`,
  resetClientKey: `${GATEWAY}/resetvpnclientsharedkey`,
  setIpsecParams: `${GATEWAY}/setvpnclientipsecparameters`,
  supportedDevices: `${GATEWAY}/supportedvpndevices`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const GATEWAY_ROWS: readonly GatewayRow[] = [
  ["GET", CONNECTIONS, "VirtualNetworkGatewayConnections_List"],
  ["DELETE", CONNECTION, "VirtualNetworkGatewayConnections_Delete"],
  ["GET", CONNECTION, "VirtualNetworkGatewayConnections_Get"],
  ["PATCH", CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags"],
  ["PUT", CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate"],
  ["GET", GATEWAY_PATHS.sharedKey, "VirtualNetworkGatewayConnections_GetSharedKey"],
  ["PUT", GATEWAY_PATHS.sharedKey, "VirtualNetworkGatewayConnections_SetSharedKey"],
  ["POST", GATEWAY_PATHS.sharedKeyReset, "VirtualNetworkGatewayConnections_ResetSharedKey"],
  ["POST", GATEWAY_PATHS.vpnDeviceScript, "VirtualNetworkGateways_VpnDeviceConfigurationScript"],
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
  ["GET", GATEWAY_PATHS.gatewayConnections, "VirtualNetworkGateways_ListConnections"],
  ["POST", GATEWAY_PATHS.generateClientPackage, "VirtualNetworkGateways_Generatevpnclientpackage"],
  ["POST", GATEWAY_PATHS.generateProfile, "VirtualNetworkGateways_GenerateVpnProfile"],
  ["POST", GATEWAY_PATHS.advertisedRoutes, "VirtualNetworkGateways_GetAdvertisedRoutes"],
  ["POST", GATEWAY_PATHS.bgpPeerStatus, "VirtualNetworkGateways_GetBgpPeerStatus"],
  ["POST", GATEWAY_PATHS.learnedRoutes, "VirtualNetworkGateways_GetLearnedRoutes"],
  ["POST", GATEWAY_PATHS.clientHealth, "VirtualNetworkGateways_GetVpnclientConnectionHealth"],
  ["POST", GATEWAY_PATHS.ipsecParams, "VirtualNetworkGateways_GetVpnclientIpsecParameters"],
  ["POST", GATEWAY_PATHS.profilePackageUrl, "VirtualNetworkGateways_GetVpnProfilePackageUrl"],
  ["POST", GATEWAY_PATHS.reset, "VirtualNetworkGateways_Reset"],
  ["POST", GATEWAY_PATHS.resetClientKey, "VirtualNetworkGateways_ResetVpnClientSharedKey"],
  ["POST", GATEWAY_PATHS.setIpsecParams, "VirtualNetworkGateways_SetVpnclientIpsecParameters"],
  ["POST", GATEWAY_PATHS.supportedDevices, "VirtualNetworkGateways_SupportedVpnDevices"],
];

/** One OpenAPI operation exposed by the SDK. */
export interface GatewayEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Expands the compact rows into the SDK endpoint manifest. */
export function gatewayEndpoints(): readonly GatewayEndpoint[] {
  return GATEWAY_ROWS.map(([method, path, operationId]) => ({ method, path, operationId }));
}

/** `subscriptions/{id}` style template -> its `{placeholder}` names. */
export function templateParams(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Query parameters of the operations that take any. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  VirtualNetworkGateways_GetAdvertisedRoutes: ["peer"],
  VirtualNetworkGateways_GetBgpPeerStatus: ["peer"],
  VirtualNetworkGateways_Reset: ["gatewayVip"],
};

/** Operations whose response body is plain text rather than JSON. */
const TEXT_RESPONSES: ReadonlySet<string> = new Set<string>([
  "VirtualNetworkGatewayConnections_VpnDeviceConfigurationScript",
  "VirtualNetworkGateways_Generatevpnclientpackage",
  "VirtualNetworkGateways_GenerateVpnProfile",
  "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  "VirtualNetworkGateways_SupportedVpnDevices",
]);

/** Query parameter names accepted by an operation. */
export function gatewayQueryParams(operationId: string): readonly string[] {
  return QUERY_PARAMS[operationId] ?? [];
}

/** Decoding mode of an operation's response body. */
export function gatewayBodyMode(operationId: string): "json" | "text" {
  return TEXT_RESPONSES.has(operationId) ? "text" : "json";
}
