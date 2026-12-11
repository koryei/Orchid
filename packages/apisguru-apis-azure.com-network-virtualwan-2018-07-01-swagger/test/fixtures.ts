import type { ListResult, Resource } from "../src/client";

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

export const HUB: Resource = {
  id: HUB_PATH,
  name: HUB_NAME,
  location: "West US",
  type: "Microsoft.Network/virtualHubs",
  etag: "w/etag-hub",
  tags: { env: "test" },
  properties: { addressPrefix: "10.10.1.0/24", provisioningState: "Succeeded" },
};

export const HUB_LIST: ListResult = { nextLink: "https://management.azure.com/next", value: [HUB] };

export const HUB_CONNECTION: Resource = {
  id: HUB_CONNECTION_PATH,
  name: CONNECTION_NAME,
  etag: "w/etag-conn",
  properties: { allowHubToRemoteVnetTransit: true, provisioningState: "Succeeded" },
};

export const HUB_CONNECTION_LIST: ListResult = { value: [HUB_CONNECTION] };

export const WAN: Resource = {
  id: WAN_PATH,
  name: WAN_NAME,
  location: "West US",
  type: "Microsoft.Network/virtualWANs",
  etag: "w/etag-wan",
  properties: { disableVpnEncryption: false, provisioningState: "Succeeded" },
};

export const WAN_LIST: ListResult = { value: [WAN] };

export const GATEWAY: Resource = {
  id: GATEWAY_PATH,
  name: GATEWAY_NAME,
  location: "West US",
  type: "Microsoft.Network/vpnGateways",
  etag: "w/etag-gw",
  properties: { bgpSettings: { asn: 65514 }, provisioningState: "Succeeded" },
};

export const GATEWAY_LIST: ListResult = { value: [GATEWAY] };

export const VPN_CONNECTION: Resource = {
  id: VPN_CONNECTION_PATH,
  name: CONNECTION_NAME,
  etag: "w/etag-vpnc",
  properties: { connectionStatus: "Connected", provisioningState: "Succeeded" },
};

export const VPN_CONNECTION_LIST: ListResult = { value: [VPN_CONNECTION] };

export const SITE: Resource = {
  id: SITE_PATH,
  name: SITE_NAME,
  location: "West US",
  type: "Microsoft.Network/vpnSites",
  etag: "w/etag-site",
  properties: { ipAddress: "10.0.0.0", provisioningState: "Succeeded" },
};

export const SITE_LIST: ListResult = { value: [SITE] };
