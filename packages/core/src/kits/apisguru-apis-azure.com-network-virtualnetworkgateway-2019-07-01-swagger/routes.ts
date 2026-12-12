/**
 * The complete Virtual Network Gateway operation table.
 *
 * Every row is `[method, path suffix after the ARM prefix, operationId, returnsText?]`.
 * The SDK builds `SDK_ENDPOINTS` from it and the MCP server builds one tool per
 * row, so the two surfaces can never drift apart.
 */
import type { EndpointSpec, Route } from "./types";

/** ARM provider prefix shared by every operation. */
export const ARM = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const C = "/connections/{virtualNetworkGatewayConnectionName}";
const G = "/virtualNetworkGateways/{virtualNetworkGatewayName}";
const L = "/localNetworkGateways/{localNetworkGatewayName}";
const NC = "VirtualNetworkGatewayConnections_";
const NG = "VirtualNetworkGateways_";
const NL = "LocalNetworkGateways_";

/** 100% of the operations defined in the Virtual Network Gateway OpenAPI document. */
export const ROUTES: readonly Route[] = [
  ["GET", "/connections", NC + "List"],
  ["DELETE", C, NC + "Delete"],
  ["GET", C, NC + "Get"],
  ["PATCH", C, NC + "UpdateTags"],
  ["PUT", C, NC + "CreateOrUpdate"],
  ["GET", C + "/sharedkey", NC + "GetSharedKey"],
  ["PUT", C + "/sharedkey", NC + "SetSharedKey"],
  ["POST", C + "/sharedkey/reset", NC + "ResetSharedKey"],
  ["POST", C + "/startPacketCapture", NC + "StartPacketCapture", true],
  ["POST", C + "/stopPacketCapture", NC + "StopPacketCapture", true],
  ["POST", C + "/vpndeviceconfigurationscript", NG + "VpnDeviceConfigurationScript", true],
  ["GET", "/localNetworkGateways", NL + "List"],
  ["DELETE", L, NL + "Delete"],
  ["GET", L, NL + "Get"],
  ["PATCH", L, NL + "UpdateTags"],
  ["PUT", L, NL + "CreateOrUpdate"],
  ["GET", "/virtualNetworkGateways", NG + "List"],
  ["DELETE", G, NG + "Delete"],
  ["GET", G, NG + "Get"],
  ["PATCH", G, NG + "UpdateTags"],
  ["PUT", G, NG + "CreateOrUpdate"],
  ["GET", G + "/connections", NG + "ListConnections"],
  ["POST", G + "/generatevpnclientpackage", NG + "Generatevpnclientpackage", true],
  ["POST", G + "/generatevpnprofile", NG + "GenerateVpnProfile", true],
  ["POST", G + "/getAdvertisedRoutes", NG + "GetAdvertisedRoutes"],
  ["POST", G + "/getBgpPeerStatus", NG + "GetBgpPeerStatus"],
  ["POST", G + "/getLearnedRoutes", NG + "GetLearnedRoutes"],
  ["POST", G + "/getVpnClientConnectionHealth", NG + "GetVpnclientConnectionHealth"],
  ["POST", G + "/getvpnclientipsecparameters", NG + "GetVpnclientIpsecParameters"],
  ["POST", G + "/getvpnprofilepackageurl", NG + "GetVpnProfilePackageUrl", true],
  ["POST", G + "/reset", NG + "Reset"],
  ["POST", G + "/resetvpnclientsharedkey", NG + "ResetVpnClientSharedKey"],
  ["POST", G + "/setvpnclientipsecparameters", NG + "SetVpnclientIpsecParameters"],
  ["POST", G + "/startPacketCapture", NG + "StartPacketCapture", true],
  ["POST", G + "/stopPacketCapture", NG + "StopPacketCapture", true],
  ["POST", G + "/supportedvpndevices", NG + "SupportedVpnDevices", true],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, suffix, operationId]) => ({
  method,
  path: ARM + suffix,
  operationId,
}));

/** Path parameter names of a template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** True when a row carries a JSON request body. */
export function rowHasBody(row: Route): boolean {
  return row[0] === "PUT" || row[0] === "PATCH" || row[0] === "POST";
}
