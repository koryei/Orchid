import type {
  HubVirtualNetworkConnection,
  HubVirtualNetworkConnectionListResult,
  VirtualHub,
  VirtualHubListResult,
  VirtualWan,
  VirtualWanListResult,
  VpnConnection,
  VpnConnectionListResult,
  VpnGateway,
  VpnGatewayListResult,
  VpnSite,
  VpnSiteListResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const HUB_NAME = "hub1";
export const WAN_NAME = "wan1";
export const GATEWAY_NAME = "gateway1";
export const CONNECTION_NAME = "connection1";
export const SITE_NAME = "site1";

export const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
export const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

export const HUB_TEMPLATE = `${GROUP_TEMPLATE}/virtualHubs/{virtualHubName}`;
export const HUB_CONNECTIONS_TEMPLATE = `${HUB_TEMPLATE}/hubVirtualNetworkConnections`;
export const HUB_CONNECTION_TEMPLATE = `${HUB_CONNECTIONS_TEMPLATE}/{connectionName}`;
export const WAN_TEMPLATE = `${GROUP_TEMPLATE}/virtualWans/{VirtualWANName}`;
export const WAN_CONFIGURATION_TEMPLATE = `${GROUP_TEMPLATE}/virtualWans/{virtualWANName}/vpnConfiguration`;
export const GATEWAY_TEMPLATE = `${GROUP_TEMPLATE}/vpnGateways/{gatewayName}`;
export const VPN_CONNECTIONS_TEMPLATE = `${GATEWAY_TEMPLATE}/vpnConnections`;
export const VPN_CONNECTION_TEMPLATE = `${VPN_CONNECTIONS_TEMPLATE}/{connectionName}`;
export const SITE_TEMPLATE = `${GROUP_TEMPLATE}/vpnSites/{vpnSiteName}`;

export const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network`;
export const GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network`;
export const HUB_PATH = `${GROUP_PATH}/virtualHubs/${HUB_NAME}`;
export const HUB_CONNECTION_PATH = `${HUB_PATH}/hubVirtualNetworkConnections/${CONNECTION_NAME}`;
export const WAN_PATH = `${GROUP_PATH}/virtualWans/${WAN_NAME}`;
export const GATEWAY_PATH = `${GROUP_PATH}/vpnGateways/${GATEWAY_NAME}`;
export const VPN_CONNECTION_PATH = `${GATEWAY_PATH}/vpnConnections/${CONNECTION_NAME}`;
export const SITE_PATH = `${GROUP_PATH}/vpnSites/${SITE_NAME}`;

export const SUBSCRIPTION_PARAMS = { subscriptionId: SUB_ID } as const;
export const GROUP_PARAMS = { ...SUBSCRIPTION_PARAMS, resourceGroupName: RESOURCE_GROUP } as const;
export const HUB_PARAMS = { ...GROUP_PARAMS, virtualHubName: HUB_NAME } as const;
export const HUB_CONNECTION_PARAMS = { ...HUB_PARAMS, connectionName: CONNECTION_NAME } as const;
export const WAN_PARAMS = { ...GROUP_PARAMS, virtualWANName: WAN_NAME } as const;
export const GATEWAY_PARAMS = { ...GROUP_PARAMS, gatewayName: GATEWAY_NAME } as const;
export const VPN_CONNECTION_PARAMS = { ...GATEWAY_PARAMS, connectionName: CONNECTION_NAME } as const;
export const SITE_PARAMS = { ...GROUP_PARAMS, vpnSiteName: SITE_NAME } as const;

export const HUB: VirtualHub = {
  id: `${HUB_PATH}`,
  name: HUB_NAME,
  location: "West US",
  type: "Microsoft.Network/virtualHubs",
  etag: "w/etag-hub",
  tags: { env: "test" },
  properties: {
    addressPrefix: "10.10.1.0/24",
    hubVirtualNetworkConnections: [],
    provisioningState: "Succeeded",
    virtualWan: { id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualWans/wan1" },
  },
};

export const HUB_LIST: VirtualHubListResult = {
  nextLink: "https://management.azure.com/next",
  value: [HUB],
};

export const HUB_CONNECTION: HubVirtualNetworkConnection = {
  id: HUB_CONNECTION_PATH,
  name: CONNECTION_NAME,
  etag: "w/etag-conn",
  properties: {
    allowHubToRemoteVnetTransit: true,
    allowRemoteVnetToUseHubVnetGateways: false,
    provisioningState: "Succeeded",
    remoteVirtualNetwork: { id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/spoke" },
  },
};

export const HUB_CONNECTION_LIST: HubVirtualNetworkConnectionListResult = { value: [HUB_CONNECTION] };

export const WAN: VirtualWan = {
  id: WAN_PATH,
  name: WAN_NAME,
  location: "West US",
  type: "Microsoft.Network/virtualWANs",
  etag: "w/etag-wan",
  properties: {
    disableVpnEncryption: false,
    provisioningState: "Succeeded",
    virtualHubs: [{ id: HUB_PATH }],
    vpnSites: [{ id: SITE_PATH }],
  },
};

export const WAN_LIST: VirtualWanListResult = { value: [WAN] };

export const GATEWAY: VpnGateway = {
  id: GATEWAY_PATH,
  name: GATEWAY_NAME,
  location: "West US",
  type: "Microsoft.Network/vpnGateways",
  etag: "w/etag-gw",
  properties: {
    bgpSettings: { asn: 65514, bgpPeeringAddress: "10.0.1.30", peerWeight: 0 },
    connections: [],
    policies: { allowBranchToBranchTraffic: true, allowVnetToVnetTraffic: false },
    provisioningState: "Succeeded",
    virtualHub: { id: HUB_PATH },
  },
};

export const GATEWAY_LIST: VpnGatewayListResult = { value: [GATEWAY] };

export const VPN_CONNECTION: VpnConnection = {
  id: VPN_CONNECTION_PATH,
  name: CONNECTION_NAME,
  etag: "w/etag-vpnc",
  properties: {
    connectionBandwidthInMbps: 100,
    connectionStatus: "Connected",
    enableBgp: false,
    ipsecPolicies: [],
    provisioningState: "Succeeded",
    remoteVpnSite: { id: SITE_PATH },
    routingWeight: 0,
    sharedKey: "shared-key-1",
  },
};

export const VPN_CONNECTION_LIST: VpnConnectionListResult = { value: [VPN_CONNECTION] };

export const SITE: VpnSite = {
  id: SITE_PATH,
  name: SITE_NAME,
  location: "West US",
  type: "Microsoft.Network/vpnSites",
  etag: "w/etag-site",
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    bgpProperties: { asn: 1234, bgpPeeringAddress: "192.168.0.0" },
    deviceProperties: { deviceModel: "model01", deviceVendor: "vendor1", linkSpeedInMbps: 200 },
    ipAddress: "10.0.0.0",
    provisioningState: "Succeeded",
    virtualWAN: { id: WAN_PATH },
  },
};

export const SITE_LIST: VpnSiteListResult = { value: [SITE] };
