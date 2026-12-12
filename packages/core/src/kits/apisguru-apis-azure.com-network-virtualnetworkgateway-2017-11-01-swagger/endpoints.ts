/**
 * The complete Virtual Network Gateway operation table.
 *
 * Every row is `[operationId, METHOD, path suffix, argument kind]`, where the
 * suffix is appended to the resource-group template and the argument kind
 * selects the forwarded query parameter (`2` = `peer`, `3` = `gatewayVip`) and
 * whether the operation accepts a JSON body (`1`).
 */
import type { EndpointSpec, Row } from "./types";

const SUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
/** Resource-provider segment shared by every operation of this API. */
export const NET = "/providers/Microsoft.Network";
/** Resource-group template prefix of every operation path. */
export const TPL = SUB + NET;

const CONN = "/connections/{virtualNetworkGatewayConnectionName}";
const LGW = "/localNetworkGateways/{localNetworkGatewayName}";
const GW = "/virtualNetworkGateways/{virtualNetworkGatewayName}";

/** Argument kind of a row that takes a JSON body. */
export const BODY = 1;
/** Argument kind of a row with no extra query parameter. */
export const PLAIN = 0;
/** Argument kind of a row forwarding the `peer` query parameter. */
export const PEER = 2;
/** Argument kind of a row forwarding the `gatewayVip` query parameter. */
export const VIP = 3;

/** Query parameter forwarded by each argument kind above {@link BODY}. */
export const KIND_QUERY: ReadonlyMap<number, string> = new Map([
  [PEER, "peer"],
  [VIP, "gatewayVip"],
]);

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS: readonly Row[] = [
  ["VirtualNetworkGatewayConnections_List", "GET", "/connections", PLAIN],
  ["VirtualNetworkGatewayConnections_Delete", "DELETE", CONN, PLAIN],
  ["VirtualNetworkGatewayConnections_Get", "GET", CONN, PLAIN],
  ["VirtualNetworkGatewayConnections_UpdateTags", "PATCH", CONN, BODY],
  ["VirtualNetworkGatewayConnections_CreateOrUpdate", "PUT", CONN, BODY],
  ["VirtualNetworkGatewayConnections_GetSharedKey", "GET", CONN + "/sharedkey", PLAIN],
  ["VirtualNetworkGatewayConnections_SetSharedKey", "PUT", CONN + "/sharedkey", BODY],
  ["VirtualNetworkGatewayConnections_ResetSharedKey", "POST", CONN + "/sharedkey/reset", BODY],
  ["VirtualNetworkGateways_VpnDeviceConfigurationScript", "POST", CONN + "/vpndeviceconfigurationscript", BODY],
  ["LocalNetworkGateways_List", "GET", "/localNetworkGateways", PLAIN],
  ["LocalNetworkGateways_Delete", "DELETE", LGW, PLAIN],
  ["LocalNetworkGateways_Get", "GET", LGW, PLAIN],
  ["LocalNetworkGateways_UpdateTags", "PATCH", LGW, BODY],
  ["LocalNetworkGateways_CreateOrUpdate", "PUT", LGW, BODY],
  ["VirtualNetworkGateways_List", "GET", "/virtualNetworkGateways", PLAIN],
  ["VirtualNetworkGateways_Delete", "DELETE", GW, PLAIN],
  ["VirtualNetworkGateways_Get", "GET", GW, PLAIN],
  ["VirtualNetworkGateways_UpdateTags", "PATCH", GW, BODY],
  ["VirtualNetworkGateways_CreateOrUpdate", "PUT", GW, BODY],
  ["VirtualNetworkGateways_ListConnections", "GET", GW + "/connections", PLAIN],
  ["VirtualNetworkGateways_Generatevpnclientpackage", "POST", GW + "/generatevpnclientpackage", BODY],
  ["VirtualNetworkGateways_GenerateVpnProfile", "POST", GW + "/generatevpnprofile", BODY],
  ["VirtualNetworkGateways_GetAdvertisedRoutes", "POST", GW + "/getAdvertisedRoutes", PEER],
  ["VirtualNetworkGateways_GetBgpPeerStatus", "POST", GW + "/getBgpPeerStatus", PEER],
  ["VirtualNetworkGateways_GetLearnedRoutes", "POST", GW + "/getLearnedRoutes", PLAIN],
  ["VirtualNetworkGateways_GetVpnProfilePackageUrl", "POST", GW + "/getvpnprofilepackageurl", PLAIN],
  ["VirtualNetworkGateways_Reset", "POST", GW + "/reset", VIP],
  ["VirtualNetworkGateways_SupportedVpnDevices", "POST", GW + "/supportedvpndevices", PLAIN],
];

/** The manifest exposed as `SDK_ENDPOINTS` by the SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([operationId, method, suffix]) => ({
  method,
  path: TPL + suffix,
  operationId,
}));

/** camelCase SDK method name of an operation id. */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.replace(/_/g, "")}`;
}

/** snake_case MCP tool name of an operation id. */
export function toolName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const snake = group.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  const tail = action.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return `${snake}_${tail}`;
}

/** Path parameter names of a template, in declaration order. */
export function pathNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}
