import {
  NETWORK_ROOT,
  RESOURCE_GROUP_ROOT,
  SUBSCRIPTION_ROOT,
  type EndpointTuple,
} from "./types";

/**
 * Part 1 of the Azure Network operation table: subscription-wide listings,
 * resource-group listings, application gateways, virtual network gateway
 * connections and ExpressRoute circuits.
 */
export const ENDPOINTS_PART_1: readonly EndpointTuple[] = [
  // Subscription-wide listings
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/applicationGateways`, "ApplicationGateways_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/expressRouteCircuits`, "ExpressRouteCircuits_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/expressRouteServiceProviders`, "ExpressRouteServiceProviders_List"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/loadBalancers`, "LoadBalancers_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability`, "CheckDnsNameAvailability"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/locations/{location}/usages`, "Usages_List"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/networkInterfaces`, "NetworkInterfaces_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/networkSecurityGroups`, "NetworkSecurityGroups_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/publicIPAddresses`, "PublicIpAddresses_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/routeTables`, "RouteTables_ListAll"],
  ["GET", `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/virtualnetworks`, "VirtualNetworks_ListAll"],

  // Resource-group listings
  ["GET", `${NETWORK_ROOT}/applicationGateways`, "ApplicationGateways_List"],
  ["GET", `${NETWORK_ROOT}/connections`, "VirtualNetworkGatewayConnections_List"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits`, "ExpressRouteCircuits_List"],
  ["GET", `${NETWORK_ROOT}/loadBalancers`, "LoadBalancers_List"],
  ["GET", `${NETWORK_ROOT}/localNetworkGateways`, "LocalNetworkGateways_List"],
  ["GET", `${NETWORK_ROOT}/networkInterfaces`, "NetworkInterfaces_List"],
  ["GET", `${NETWORK_ROOT}/networkSecurityGroups`, "NetworkSecurityGroups_List"],
  ["GET", `${NETWORK_ROOT}/publicIPAddresses`, "PublicIpAddresses_List"],
  ["GET", `${NETWORK_ROOT}/routeTables`, "RouteTables_List"],
  ["GET", `${NETWORK_ROOT}/virtualNetworkGateways`, "VirtualNetworkGateways_List"],
  ["GET", `${NETWORK_ROOT}/virtualnetworks`, "VirtualNetworks_List"],

  // Application gateways
  ["DELETE", `${NETWORK_ROOT}/applicationGateways/{applicationGatewayName}`, "ApplicationGateways_Delete"],
  ["GET", `${NETWORK_ROOT}/applicationGateways/{applicationGatewayName}`, "ApplicationGateways_Get"],
  ["PUT", `${NETWORK_ROOT}/applicationGateways/{applicationGatewayName}`, "ApplicationGateways_CreateOrUpdate"],
  ["POST", `${NETWORK_ROOT}/applicationGateways/{applicationGatewayName}/start`, "ApplicationGateways_Start"],
  ["POST", `${NETWORK_ROOT}/applicationGateways/{applicationGatewayName}/stop`, "ApplicationGateways_Stop"],

  // Virtual network gateway connections
  ["GET", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}`, "VirtualNetworkGatewayConnections_Get"],
  ["PUT", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}`, "VirtualNetworkGatewayConnections_CreateOrUpdate"],
  ["DELETE", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}/`, "VirtualNetworkGatewayConnections_Delete"],
  ["GET", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, "VirtualNetworkGatewayConnections_GetSharedKey"],
  ["PUT", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, "VirtualNetworkGatewayConnections_SetSharedKey"],
  ["POST", `${NETWORK_ROOT}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey"],

  // ExpressRoute circuits, authorizations and peerings
  ["DELETE", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/`, "ExpressRouteCircuits_Delete"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/`, "ExpressRouteCircuits_Get"],
  ["PUT", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/`, "ExpressRouteCircuits_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/authorizations`, "ExpressRouteCircuitAuthorizations_List"],
  ["DELETE", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Delete"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_Get"],
  ["PUT", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`, "ExpressRouteCircuitAuthorizations_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/peerings`, "ExpressRouteCircuitPeerings_List"],
  ["DELETE", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, "ExpressRouteCircuitPeerings_Delete"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, "ExpressRouteCircuitPeerings_Get"],
  ["PUT", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}/peerings/{peeringName}`, "ExpressRouteCircuitPeerings_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}arpTable`, "ExpressRouteCircuits_ListArpTable"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}routesTable`, "ExpressRouteCircuits_ListRoutesTable"],
  ["GET", `${NETWORK_ROOT}/expressRouteCircuits/{circuitName}stats`, "ExpressRouteCircuits_ListStats"],
];
