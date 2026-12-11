import { NETWORK_ROOT, RESOURCE_GROUP_ROOT, type EndpointTuple } from "./types";

/**
 * Part 2 of the Azure Network operation table: load balancers, local network
 * gateways, network interfaces, network security groups, security rules,
 * public IP addresses, route tables, routes, virtual network gateways,
 * virtual networks, subnets and virtual machine scale set NICs.
 */
export const ENDPOINTS_PART_2: readonly EndpointTuple[] = [
  // Load balancers
  ["DELETE", `${NETWORK_ROOT}/loadBalancers/{loadBalancerName}`, "LoadBalancers_Delete"],
  ["GET", `${NETWORK_ROOT}/loadBalancers/{loadBalancerName}`, "LoadBalancers_Get"],
  ["PUT", `${NETWORK_ROOT}/loadBalancers/{loadBalancerName}`, "LoadBalancers_CreateOrUpdate"],

  // Local network gateways
  ["GET", `${NETWORK_ROOT}/localNetworkGateways/{localNetworkGatewayName}`, "LocalNetworkGateways_Get"],
  ["PUT", `${NETWORK_ROOT}/localNetworkGateways/{localNetworkGatewayName}`, "LocalNetworkGateways_CreateOrUpdate"],
  ["DELETE", `${NETWORK_ROOT}/localNetworkGateways/{localNetworkGatewayName}/`, "LocalNetworkGateways_Delete"],

  // Network interfaces
  ["DELETE", `${NETWORK_ROOT}/networkInterfaces/{networkInterfaceName}`, "NetworkInterfaces_Delete"],
  ["GET", `${NETWORK_ROOT}/networkInterfaces/{networkInterfaceName}`, "NetworkInterfaces_Get"],
  ["PUT", `${NETWORK_ROOT}/networkInterfaces/{networkInterfaceName}`, "NetworkInterfaces_CreateOrUpdate"],

  // Network security groups and security rules
  ["DELETE", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}`, "NetworkSecurityGroups_Delete"],
  ["GET", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}`, "NetworkSecurityGroups_Get"],
  ["PUT", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}`, "NetworkSecurityGroups_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}/securityRules`, "SecurityRules_List"],
  ["DELETE", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, "SecurityRules_Delete"],
  ["GET", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, "SecurityRules_Get"],
  ["PUT", `${NETWORK_ROOT}/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`, "SecurityRules_CreateOrUpdate"],

  // Public IP addresses
  ["DELETE", `${NETWORK_ROOT}/publicIPAddresses/{publicIpAddressName}/`, "PublicIpAddresses_Delete"],
  ["GET", `${NETWORK_ROOT}/publicIPAddresses/{publicIpAddressName}/`, "PublicIpAddresses_Get"],
  ["PUT", `${NETWORK_ROOT}/publicIPAddresses/{publicIpAddressName}/`, "PublicIpAddresses_CreateOrUpdate"],

  // Route tables and routes
  ["DELETE", `${NETWORK_ROOT}/routeTables/{routeTableName}`, "RouteTables_Delete"],
  ["GET", `${NETWORK_ROOT}/routeTables/{routeTableName}`, "RouteTables_Get"],
  ["PUT", `${NETWORK_ROOT}/routeTables/{routeTableName}`, "RouteTables_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/routeTables/{routeTableName}/routes`, "Routes_List"],
  ["DELETE", `${NETWORK_ROOT}/routeTables/{routeTableName}/routes/{routeName}`, "Routes_Delete"],
  ["GET", `${NETWORK_ROOT}/routeTables/{routeTableName}/routes/{routeName}`, "Routes_Get"],
  ["PUT", `${NETWORK_ROOT}/routeTables/{routeTableName}/routes/{routeName}`, "Routes_CreateOrUpdate"],

  // Virtual network gateways
  ["DELETE", `${NETWORK_ROOT}/virtualNetworkGateways/{virtualNetworkGatewayName}/`, "VirtualNetworkGateways_Delete"],
  ["GET", `${NETWORK_ROOT}/virtualnetworkgateways/{virtualNetworkGatewayName}`, "VirtualNetworkGateways_Get"],
  ["PUT", `${NETWORK_ROOT}/virtualnetworkgateways/{virtualNetworkGatewayName}`, "VirtualNetworkGateways_CreateOrUpdate"],
  ["POST", `${NETWORK_ROOT}/virtualnetworkgateways/{virtualNetworkGatewayName}/reset`, "VirtualNetworkGateways_Reset"],

  // Virtual networks and subnets
  ["DELETE", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}`, "VirtualNetworks_Delete"],
  ["GET", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}`, "VirtualNetworks_Get"],
  ["PUT", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}`, "VirtualNetworks_CreateOrUpdate"],
  ["GET", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}/subnets`, "Subnets_List"],
  ["DELETE", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`, "Subnets_Delete"],
  ["GET", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`, "Subnets_Get"],
  ["PUT", `${NETWORK_ROOT}/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`, "Subnets_CreateOrUpdate"],

  // Network interfaces of virtual machine scale sets
  ["GET", `${RESOURCE_GROUP_ROOT}/providers/microsoft.compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces`, "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces"],
  ["GET", `${RESOURCE_GROUP_ROOT}/providers/microsoft.compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces`, "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces"],
  ["GET", `${RESOURCE_GROUP_ROOT}/providers/microsoft.compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`, "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface"],
];
