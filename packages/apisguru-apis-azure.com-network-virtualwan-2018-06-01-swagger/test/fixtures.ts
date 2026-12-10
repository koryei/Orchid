import type {
  HubVirtualNetworkConnection,
  ListVirtualHubsResult,
  ListVirtualWANsResult,
  ListVpnConnectionsResult,
  ListVpnGatewaysResult,
  ListVpnSitesResult,
  VirtualHub,
  VirtualWAN,
  VpnConnection,
  VpnGateway,
  VpnSite,
} from "../src/client";

export const SUB_ID = "subid";
export const RG = "rg1";
export const HUB_NAME = "virtualHub1";
export const WAN_NAME = "wan1";
export const GATEWAY_NAME = "gateway1";
export const CONNECTION_NAME = "vpnConnection1";
export const SITE_NAME = "vpnSite1";
export const CONNECTION_ID = "connection1";

export const NETWORK = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
export const RG_NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
export const HUB_TEMPLATE = `${RG_NETWORK}/virtualHubs/{virtualHubName}`;
export const WAN_TEMPLATE = `${RG_NETWORK}/virtualWans/{VirtualWANName}`;
export const WAN_CONFIG_TEMPLATE = `${RG_NETWORK}/virtualWans/{virtualWANName}/vpnConfiguration`;
export const GATEWAY_TEMPLATE = `${RG_NETWORK}/vpnGateways/{gatewayName}`;
export const VPN_CONNECTION_TEMPLATE = `${GATEWAY_TEMPLATE}/vpnConnections/{connectionName}`;
export const SITE_TEMPLATE = `${RG_NETWORK}/vpnSites/{vpnSiteName}`;

export const SUB_HUBS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualHubs`;
export const SUB_WANS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualWans`;
export const SUB_GATEWAYS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/vpnGateways`;
export const SUB_SITES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/vpnSites`;
export const RG_HUBS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs`;
export const RG_WANS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualWans`;
export const RG_GATEWAYS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/vpnGateways`;
export const RG_SITES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/vpnSites`;
export const HUB_PATH = `${RG_HUBS_PATH}/${HUB_NAME}`;
export const WAN_PATH = `${RG_WANS_PATH}/${WAN_NAME}`;
export const WAN_CONFIG_PATH = `${RG_WANS_PATH}/${WAN_NAME}/vpnConfiguration`;
export const GATEWAY_PATH = `${RG_GATEWAYS_PATH}/${GATEWAY_NAME}`;
export const VPN_CONNECTION_PATH = `${GATEWAY_PATH}/vpnConnections/${CONNECTION_NAME}`;
export const SITE_PATH = `${RG_SITES_PATH}/${SITE_NAME}`;

export const HUB: VirtualHub = {
  id: HUB_PATH,
  location: "West US",
  name: HUB_NAME,
  properties: {
    addressPrefix: "10.10.1.0/24",
    hubVirtualNetworkConnections: [],
    provisioningState: "Succeeded",
    virtualWan: { id: WAN_PATH },
  },
  type: "Microsoft.Network/virtualHubs",
};

export const HUBS: ListVirtualHubsResult = { value: [HUB] };

export const WAN: VirtualWAN = {
  id: WAN_PATH,
  location: "West US",
  name: WAN_NAME,
  properties: {
    disableVpnEncryption: false,
    provisioningState: "Succeeded",
    virtualHubs: [{ id: HUB_PATH }],
    vpnSites: [{ id: SITE_PATH }],
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/virtualWANs",
};

export const WANS: ListVirtualWANsResult = { value: [WAN] };

export const GATEWAY: VpnGateway = {
  id: GATEWAY_PATH,
  location: "West US",
  name: GATEWAY_NAME,
  properties: {
    bgpSettings: { asn: 65514, bgpPeeringAddress: "10.0.1.30", peerWeight: 0 },
    policies: { allowBranchToBranchTraffic: true, allowVnetToVnetTraffic: false },
    provisioningState: "Succeeded",
    virtualHub: { id: HUB_PATH },
  },
  type: "Microsoft.Network/vpnGateways",
};

export const GATEWAYS: ListVpnGatewaysResult = { value: [GATEWAY] };

export const VPN_CONNECTION: VpnConnection = {
  id: VPN_CONNECTION_PATH,
  name: CONNECTION_NAME,
  properties: {
    connectionBandwidthInMbps: 100,
    connectionStatus: "Connected",
    enableBgp: false,
    provisioningState: "Succeeded",
    remoteVpnSite: { id: SITE_PATH },
    routingWeight: 0,
    sharedKey: "key",
  },
};

export const VPN_CONNECTIONS: ListVpnConnectionsResult = { value: [VPN_CONNECTION] };

export const SITE: VpnSite = {
  id: SITE_PATH,
  location: "West US",
  name: SITE_NAME,
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    bgpProperties: { asn: 1234, bgpPeeringAddress: "192.168.0.0" },
    deviceProperties: { deviceModel: "model01", deviceVendor: "vendor1", linkSpeedInMbps: 200 },
    ipAddress: "10.0.0.0",
    provisioningState: "Succeeded",
    virtualWAN: { id: WAN_PATH },
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/vpnSites",
};

export const SITES: ListVpnSitesResult = { value: [SITE] };

export const HUB_CONNECTION: HubVirtualNetworkConnection = {
  id: `${HUB_PATH}/hubVirtualNetworkConnections/${CONNECTION_ID}`,
  name: CONNECTION_ID,
  properties: {
    allowHubToRemoteVnetTransit: true,
    allowRemoteVnetToUseHubVnetGateways: false,
    provisioningState: "Succeeded",
    remoteVirtualNetwork: { id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1" },
  },
};

export const TAGS_BODY = { tags: { key1: "value1", key2: "value2" } };
