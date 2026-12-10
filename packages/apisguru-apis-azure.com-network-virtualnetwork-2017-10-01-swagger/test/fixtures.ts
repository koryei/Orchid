import type {
  IPAddressAvailabilityResult,
  Subnet,
  SubnetListResult,
  VirtualNetwork,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const VNET_NAME = "orchid-vnet";
export const SUBNET_NAME = "orchid-subnet";
export const PEERING_NAME = "orchid-peering";

export const VNET_COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
export const VNET_TEMPLATE = `${VNET_COLLECTION_TEMPLATE}/{virtualNetworkName}`;
export const SUBNET_TEMPLATE = `${VNET_TEMPLATE}/subnets/{subnetName}`;
export const PEERING_TEMPLATE = `${VNET_TEMPLATE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

export const VNET_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/${VNET_NAME}`;
export const SUBNET_PATH = `${VNET_PATH}/subnets/${SUBNET_NAME}`;
export const PEERING_PATH = `${VNET_PATH}/virtualNetworkPeerings/${PEERING_NAME}`;

export const VIRTUAL_NETWORK: VirtualNetwork = {
  id: VNET_PATH,
  name: VNET_NAME,
  location: "westus",
  type: "Microsoft.Network/virtualNetworks",
  tags: { env: "test" },
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    dhcpOptions: { dnsServers: ["8.8.8.8"] },
    provisioningState: "Succeeded",
    subnets: [],
    virtualNetworkPeerings: [],
  },
};

export const VIRTUAL_NETWORK_LIST: VirtualNetworkListResult = {
  value: [VIRTUAL_NETWORK],
};

export const SUBNET: Subnet = {
  id: SUBNET_PATH,
  name: SUBNET_NAME,
  properties: {
    addressPrefix: "10.0.1.0/24",
    provisioningState: "Succeeded",
    serviceEndpoints: [{ service: "Microsoft.Storage", locations: ["westus"], provisioningState: "Succeeded" }],
  },
};

export const SUBNET_LIST: SubnetListResult = { value: [SUBNET] };

export const PEERING: VirtualNetworkPeering = {
  id: PEERING_PATH,
  name: PEERING_NAME,
  properties: {
    allowForwardedTraffic: true,
    allowVirtualNetworkAccess: true,
    peeringState: "Initiated",
    provisioningState: "Succeeded",
    remoteAddressSpace: { addressPrefixes: ["12.0.0.0/8"] },
  },
};

export const PEERING_LIST: VirtualNetworkPeeringListResult = { value: [PEERING] };

export const USAGE_LIST: VirtualNetworkListUsageResult = {
  value: [
    {
      currentValue: 2,
      id: `${VNET_PATH}/subnets/${SUBNET_NAME}`,
      limit: 3,
      name: { localizedValue: "Subnet size and usage", value: "SubnetSpace" },
      unit: "Count",
    },
  ],
};

export const IP_AVAILABILITY: IPAddressAvailabilityResult = {
  available: false,
  availableIPAddresses: ["10.0.1.5", "10.0.1.6"],
};
