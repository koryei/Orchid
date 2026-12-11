/**
 * Table of every operation in the Azure Network Virtual Networks REST API
 * (Microsoft.Network 2018-08-01). SDK_ENDPOINTS and MCP_TOOLS are generated
 * from this table so the 100% OpenAPI parity check stays automatic.
 */

export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly tool: string;
  readonly description: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const VNET = `${RG}/providers/Microsoft.Network/virtualNetworks`;
const VNET_NAME = `${VNET}/{virtualNetworkName}`;
const SUBNET_NAME = `${VNET_NAME}/subnets/{subnetName}`;
const PEERING_NAME = `${VNET_NAME}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const SUBSCRIPTION = ["subscriptionId"] as const;
const RESOURCE_GROUP = ["subscriptionId", "resourceGroupName"] as const;
const VIRTUAL_NETWORK = ["subscriptionId", "resourceGroupName", "virtualNetworkName"] as const;
const SUBNET = [...VIRTUAL_NETWORK, "subnetName"] as const;
const PEERING = [...VIRTUAL_NETWORK, "virtualNetworkPeeringName"] as const;

export const ENDPOINTS: readonly EndpointRow[] = [
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.Network/virtualNetworks`,
    operationId: "VirtualNetworks_ListAll",
    tool: "virtual_networks_list_all",
    description: "Gets all virtual networks in a subscription.",
    pathParams: SUBSCRIPTION,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: VNET,
    operationId: "VirtualNetworks_List",
    tool: "virtual_networks_list",
    description: "Gets all virtual networks in a resource group.",
    pathParams: RESOURCE_GROUP,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: VNET_NAME,
    operationId: "VirtualNetworks_Delete",
    tool: "virtual_networks_delete",
    description: "Deletes the specified virtual network.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: VNET_NAME,
    operationId: "VirtualNetworks_Get",
    tool: "virtual_networks_get",
    description: "Gets the specified virtual network by resource group.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: ["$expand"],
    hasBody: false,
  },
  {
    method: "PATCH",
    path: VNET_NAME,
    operationId: "VirtualNetworks_UpdateTags",
    tool: "virtual_networks_update_tags",
    description: "Updates a virtual network tags.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: true,
  },
  {
    method: "PUT",
    path: VNET_NAME,
    operationId: "VirtualNetworks_CreateOrUpdate",
    tool: "virtual_networks_create_or_update",
    description: "Creates or updates a virtual network in the specified resource group.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: true,
  },
  {
    method: "GET",
    path: `${VNET_NAME}/CheckIPAddressAvailability`,
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
    tool: "virtual_networks_check_ip_address_availability",
    description: "Checks whether a private IP address is available for use.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: ["ipAddress"],
    hasBody: false,
  },
  {
    method: "GET",
    path: `${VNET_NAME}/subnets`,
    operationId: "Subnets_List",
    tool: "subnets_list",
    description: "Gets all subnets in a virtual network.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: SUBNET_NAME,
    operationId: "Subnets_Delete",
    tool: "subnets_delete",
    description: "Deletes the specified subnet.",
    pathParams: SUBNET,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: SUBNET_NAME,
    operationId: "Subnets_Get",
    tool: "subnets_get",
    description: "Gets the specified subnet by virtual network and resource group.",
    pathParams: SUBNET,
    queryParams: ["$expand"],
    hasBody: false,
  },
  {
    method: "PUT",
    path: SUBNET_NAME,
    operationId: "Subnets_CreateOrUpdate",
    tool: "subnets_create_or_update",
    description: "Creates or updates a subnet in the specified virtual network.",
    pathParams: SUBNET,
    queryParams: [],
    hasBody: true,
  },
  {
    method: "GET",
    path: `${VNET_NAME}/usages`,
    operationId: "VirtualNetworks_ListUsage",
    tool: "virtual_networks_list_usage",
    description: "Lists usage stats for a virtual network.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: `${VNET_NAME}/virtualNetworkPeerings`,
    operationId: "VirtualNetworkPeerings_List",
    tool: "virtual_network_peerings_list",
    description: "Gets all virtual network peerings in a virtual network.",
    pathParams: VIRTUAL_NETWORK,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: PEERING_NAME,
    operationId: "VirtualNetworkPeerings_Delete",
    tool: "virtual_network_peerings_delete",
    description: "Deletes the specified virtual network peering.",
    pathParams: PEERING,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: PEERING_NAME,
    operationId: "VirtualNetworkPeerings_Get",
    tool: "virtual_network_peerings_get",
    description: "Gets the specified virtual network peering.",
    pathParams: PEERING,
    queryParams: [],
    hasBody: false,
  },
  {
    method: "PUT",
    path: PEERING_NAME,
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
    tool: "virtual_network_peerings_create_or_update",
    description: "Creates or updates a peering in the specified virtual network.",
    pathParams: PEERING,
    queryParams: [],
    hasBody: true,
  },
];

function row(operationId: string): EndpointRow {
  const found = ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

export const ListAllVirtualNetworks = row("VirtualNetworks_ListAll");
export const ListVirtualNetworks = row("VirtualNetworks_List");
export const DeleteVirtualNetwork = row("VirtualNetworks_Delete");
export const GetVirtualNetwork = row("VirtualNetworks_Get");
export const UpdateVirtualNetworkTags = row("VirtualNetworks_UpdateTags");
export const CreateOrUpdateVirtualNetwork = row("VirtualNetworks_CreateOrUpdate");
export const CheckIPAddressAvailability = row("VirtualNetworks_CheckIPAddressAvailability");
export const ListSubnets = row("Subnets_List");
export const DeleteSubnet = row("Subnets_Delete");
export const GetSubnet = row("Subnets_Get");
export const CreateOrUpdateSubnet = row("Subnets_CreateOrUpdate");
export const ListVirtualNetworkUsage = row("VirtualNetworks_ListUsage");
export const ListVirtualNetworkPeerings = row("VirtualNetworkPeerings_List");
export const DeleteVirtualNetworkPeering = row("VirtualNetworkPeerings_Delete");
export const GetVirtualNetworkPeering = row("VirtualNetworkPeerings_Get");
export const CreateOrUpdateVirtualNetworkPeering = row("VirtualNetworkPeerings_CreateOrUpdate");
