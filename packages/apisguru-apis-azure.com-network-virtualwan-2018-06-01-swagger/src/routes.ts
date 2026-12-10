/**
 * VirtualWAN route templates.
 *
 * The OpenAPI document spells the VirtualWAN path segment `{VirtualWANName}`
 * for the resource routes and `{virtualWANName}` for the vpnConfiguration
 * download route. Both templates are kept verbatim here so the SDK, the MCP
 * server and the parity tests all agree on the exact spec casing.
 */

/** Base template of every VirtualWAN resource route. */
export const VIRTUAL_WAN_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}";

/** Template of the vpn-sites configuration download route. */
export const VPN_SITES_CONFIGURATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration";

/** Path parameters shared by every VirtualWAN scoped route. */
export interface VirtualWanPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly virtualWanName: string;
}

/** Path parameters for routes templated with `{VirtualWANName}`. */
export function virtualWanResourceParams(params: VirtualWanPathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    VirtualWANName: params.virtualWanName,
  };
}

/** Path parameters for routes templated with `{virtualWANName}`. */
export function virtualWanConfigurationParams(params: VirtualWanPathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    virtualWANName: params.virtualWanName,
  };
}
