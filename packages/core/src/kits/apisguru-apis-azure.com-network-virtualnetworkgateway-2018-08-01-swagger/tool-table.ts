/**
 * The MCP tool table of the Azure Virtual Network Gateway API: one compact row
 * per tool, expanded into strict Zod schemas by the MCP factory.
 */
import type { Operation } from "./endpoints";

/** One tool row: the exposed name, the SDK operation and its extra argument. */
export interface ToolRow {
  readonly name: string;
  readonly operationId: string;
  /** `-` none, `b:<schema>` body, `t` tags, `q:<name>` required query, `o:<name>` optional query. */
  readonly extra: string;
  readonly description: string;
}

const TOOL_TABLE = `connections_list|listConnections|-|Retrieves all virtual network gateway connections in a resource group.
connections_delete|deleteConnection|-|Deletes the specified virtual network gateway connection.
connections_get|getConnection|-|Gets the specified virtual network gateway connection by resource group.
connections_update_tags|updateConnectionTags|t|Updates the tags of a virtual network gateway connection.
connections_create_or_update|createOrUpdateConnection|b:connection|Creates or updates a virtual network gateway connection in a resource group.
connections_get_shared_key|getConnectionSharedKey|-|Retrieves the shared key of a virtual network gateway connection.
connections_set_shared_key|setConnectionSharedKey|b:sharedKey|Sets the shared key of a virtual network gateway connection.
connections_reset_shared_key|resetConnectionSharedKey|b:resetSharedKey|Resets the shared key of a virtual network gateway connection.
gateways_vpn_device_configuration_script|vpnDeviceConfigurationScript|b:vpnDevice|Gets an XML representation of the VPN device configuration script for a connection.
local_gateways_list|listLocalNetworkGateways|-|Gets all local network gateways in a resource group.
local_gateways_delete|deleteLocalNetworkGateway|-|Deletes the specified local network gateway.
local_gateways_get|getLocalNetworkGateway|-|Gets the specified local network gateway in a resource group.
local_gateways_update_tags|updateLocalNetworkGatewayTags|t|Updates the tags of a local network gateway.
local_gateways_create_or_update|createOrUpdateLocalNetworkGateway|b:localGateway|Creates or updates a local network gateway in the specified resource group.
gateways_list|listVirtualNetworkGateways|-|Gets all virtual network gateways by resource group.
gateways_delete|deleteVirtualNetworkGateway|-|Deletes the specified virtual network gateway.
gateways_get|getVirtualNetworkGateway|-|Gets the specified virtual network gateway by resource group.
gateways_update_tags|updateVirtualNetworkGatewayTags|t|Updates the tags of a virtual network gateway.
gateways_create_or_update|createOrUpdateVirtualNetworkGateway|b:gateway|Creates or updates a virtual network gateway in the specified resource group.
gateways_list_connections|listGatewayConnections|-|Gets all the connections in a virtual network gateway.
gateways_generate_vpn_client_package|generateVpnClientPackage|b:vpnClient|Generates the VPN client package for a P2S client of the virtual network gateway.
gateways_generate_vpn_profile|generateVpnProfile|b:vpnClient|Generates the VPN profile for a P2S client of the virtual network gateway.
gateways_get_advertised_routes|getAdvertisedRoutes|q:peer|Retrieves the routes the virtual network gateway is advertising to the specified peer.
gateways_get_bgp_peer_status|getBgpPeerStatus|o:peer|Retrieves the status of all BGP peers of a virtual network gateway.
gateways_get_learned_routes|getLearnedRoutes|-|Retrieves the routes the virtual network gateway has learned, including BGP routes.
gateways_get_vpn_client_ipsec_parameters|getVpnClientIpsecParameters|-|Retrieves the VPN client IPSec policy of a virtual network gateway.
gateways_get_vpn_profile_package_url|getVpnProfilePackageUrl|-|Gets a pre-generated VPN profile package URL for a P2S client of the gateway.
gateways_reset|resetVirtualNetworkGateway|o:gatewayVip|Resets the primary instance of the virtual network gateway in the specified resource group.
gateways_reset_vpn_client_shared_key|resetVpnClientSharedKey|-|Resets the VPN client shared key of the virtual network gateway.
gateways_set_vpn_client_ipsec_parameters|setVpnClientIpsecParameters|b:vpnIpsec|Sets the VPN client IPSec policy of a virtual network gateway.
gateways_supported_vpn_devices|listSupportedVpnDevices|-|Gets an XML representation of the supported VPN devices of a virtual network gateway.`;

/** Every tool of the MCP server, expanded from {@link TOOL_TABLE}. */
export const TOOL_ROWS: readonly ToolRow[] = TOOL_TABLE.split("\n").map((line) => {
  const [name = "", operationId = "", extra = "-", description = ""] = line.split("|");
  return { name, operationId, extra, description };
});

/** The operation a tool row dispatches to. */
export function operationOf(rows: readonly Operation[], operationId: string): Operation {
  const operation = rows.find((entry) => entry.operationId === operationId);
  if (!operation) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}
