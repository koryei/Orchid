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

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const VNET_NAME = "test-vnet";
export const SUBNET_NAME = "subnet1";
export const PEERING_NAME = "peer";

export const VNET_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/${VNET_NAME}`;
export const SUBNET_PATH = `${VNET_PATH}/subnets/${SUBNET_NAME}`;
export const PEERING_PATH = `${VNET_PATH}/virtualNetworkPeerings/${PEERING_NAME}`;

export const VIRTUAL_NETWORK: VirtualNetwork = {
  id: VNET_PATH,
  etag: "W/\"etag-vnet\"",
  location: "westus",
  name: VNET_NAME,
  type: "Microsoft.Network/virtualNetworks",
  tags: { env: "test" },
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    dhcpOptions: { dnsServers: ["8.8.8.8"] },
    enableDdosProtection: false,
    enableVmProtection: false,
    provisioningState: "Succeeded",
    resourceGuid: "guid-vnet",
    subnets: [
      {
        id: SUBNET_PATH,
        name: SUBNET_NAME,
        properties: { addressPrefix: "10.0.1.0/24", provisioningState: "Succeeded" },
      },
    ],
    virtualNetworkPeerings: [],
  },
};

export const VIRTUAL_NETWORK_LIST: VirtualNetworkListResult = {
  value: [VIRTUAL_NETWORK],
  nextLink: "https://management.azure.com/next?page=2",
};

export const SUBNET: Subnet = {
  id: SUBNET_PATH,
  etag: "W/\"etag-subnet\"",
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
  etag: "W/\"etag-peer\"",
  name: PEERING_NAME,
  properties: {
    allowForwardedTraffic: true,
    allowGatewayTransit: false,
    allowVirtualNetworkAccess: true,
    peeringState: "Connected",
    provisioningState: "Succeeded",
    remoteAddressSpace: { addressPrefixes: ["12.0.0.0/8"] },
    remoteVirtualNetwork: { id: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Network/virtualNetworks/vnet2" },
    useRemoteGateways: false,
  },
};

export const PEERING_LIST: VirtualNetworkPeeringListResult = { value: [PEERING] };

export const USAGE_LIST: VirtualNetworkListUsageResult = {
  value: [
    {
      currentValue: 2,
      id: `${VNET_PATH}/subnets/newSubnet`,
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
