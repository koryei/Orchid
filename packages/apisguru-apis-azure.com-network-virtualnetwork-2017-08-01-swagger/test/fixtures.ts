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
export const RG = "rg1";
export const VNET = "test-vnet";
export const SUBNET = "subnet1";
export const PEERING = "peer";
export const IP = "10.0.1.4";
export const API_VERSION = "2017-08-01";

export const VNET_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/${VNET}`;
export const VNETS_RG_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks`;
export const VNETS_SUB_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualNetworks`;
export const SUBNET_PATH = `${VNET_PATH}/subnets/${SUBNET}`;
export const PEERING_PATH = `${VNET_PATH}/virtualNetworkPeerings/${PEERING}`;

export const VNET_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  virtualNetworkName: VNET,
} as const;

export const SUBNET_PARAMS = { ...VNET_PARAMS, subnetName: SUBNET } as const;
export const PEERING_PARAMS = { ...VNET_PARAMS, virtualNetworkPeeringName: PEERING } as const;

export const SUBNET_RESOURCE: Subnet = {
  id: SUBNET_PATH,
  name: SUBNET,
  properties: { addressPrefix: "10.0.0.0/24", provisioningState: "Succeeded" },
};

export const VIRTUAL_NETWORK: VirtualNetwork = {
  id: VNET_PATH,
  location: "westus",
  name: VNET,
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    dhcpOptions: { dnsServers: [] },
    provisioningState: "Succeeded",
    subnets: [SUBNET_RESOURCE],
    virtualNetworkPeerings: [],
  },
  tags: { env: "test" },
  type: "Microsoft.Network/virtualNetworks",
};

export const VIRTUAL_NETWORKS: VirtualNetworkListResult = {
  value: [VIRTUAL_NETWORK],
  nextLink: "https://management.azure.com/next",
};

export const SUBNETS: SubnetListResult = { value: [SUBNET_RESOURCE] };

export const USAGES: VirtualNetworkListUsageResult = {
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

export const PEERING_RESOURCE: VirtualNetworkPeering = {
  id: PEERING_PATH,
  name: PEERING,
  properties: {
    allowForwardedTraffic: true,
    allowGatewayTransit: false,
    allowVirtualNetworkAccess: true,
    peeringState: "Initiated",
    provisioningState: "Succeeded",
    remoteVirtualNetwork: { id: "/subscriptions/subid/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet2" },
    useRemoteGateways: false,
  },
};

export const PEERINGS: VirtualNetworkPeeringListResult = { value: [PEERING_RESOURCE] };

export const IP_AVAILABILITY: IPAddressAvailabilityResult = {
  available: false,
  availableIPAddresses: ["10.0.1.5", "10.0.1.6"],
};
