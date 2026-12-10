import type {
  BgpPeerStatusListResult,
  ConnectionSharedKey,
  GatewayRouteListResult,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VpnClientParameters,
} from "../src/client";

export const SUB_ID = "subid";
export const RG = "testrg";
export const CONNECTION_NAME = "test-vpn-connection";
export const LOCAL_NAME = "test-local-gateway";
export const GATEWAY_NAME = "test-vpn-gateway-1";
export const API_VERSION = "2017-08-01";

export const CONNECTIONS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/connections`;
export const CONNECTION_PATH = `${CONNECTIONS_PATH}/${CONNECTION_NAME}`;
export const LOCAL_BASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/localNetworkGateways`;
export const LOCAL_PATH = `${LOCAL_BASE_PATH}/${LOCAL_NAME}`;
export const GATEWAY_BASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways`;
export const GATEWAY_PATH = `${GATEWAY_BASE_PATH}/${GATEWAY_NAME}`;

export const RG_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG } as const;
export const CONNECTION_PARAMS = { ...RG_PARAMS, virtualNetworkGatewayConnectionName: CONNECTION_NAME } as const;
export const LOCAL_PARAMS = { ...RG_PARAMS, localNetworkGatewayName: LOCAL_NAME } as const;
export const GATEWAY_PARAMS = { ...RG_PARAMS, virtualNetworkGatewayName: GATEWAY_NAME } as const;

export const GATEWAY: VirtualNetworkGateway = {
  id: GATEWAY_PATH,
  location: "eastus",
  name: GATEWAY_NAME,
  type: "Microsoft.Network/virtualNetworkGateways",
  properties: {
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    enableBgp: true,
    activeActive: false,
    sku: { name: "VpnGw1", tier: "VpnGw1", capacity: 2 },
    ipConfigurations: [
      {
        id: `${GATEWAY_PATH}/ipConfigurations/vnetGatewayConfig0`,
        name: "vnetGatewayConfig0",
        properties: {
          privateIPAllocationMethod: "Dynamic",
          subnet: { id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/vnet/subnets/GatewaySubnet` },
          publicIPAddress: { id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/publicIPAddresses/pip1` },
          provisioningState: "Succeeded",
        },
      },
    ],
    vpnClientConfiguration: {
      vpnClientAddressPool: { addressPrefixes: ["192.168.0.0/24"] },
      vpnClientProtocols: ["IkeV2", "SSTP"],
      radiusServerAddress: "10.0.0.4",
      radiusServerSecret: "secret",
    },
    provisioningState: "Succeeded",
  },
};

export const CONNECTION: VirtualNetworkGatewayConnection = {
  id: CONNECTION_PATH,
  location: "eastus",
  name: CONNECTION_NAME,
  type: "Microsoft.Network/connections",
  properties: {
    connectionType: "Vnet2Vnet",
    enableBgp: true,
    routingWeight: 22,
    usePolicyBasedTrafficSelectors: false,
    virtualNetworkGateway1: GATEWAY,
    provisioningState: "Succeeded",
  },
};

export const CONNECTIONS: VirtualNetworkGatewayConnectionListResult = {
  value: [CONNECTION],
  nextLink: "https://management.azure.com/next",
};

export const SHARED_KEY: ConnectionSharedKey = { value: "abc123" };

export const LOCAL_GATEWAY: LocalNetworkGateway = {
  id: LOCAL_PATH,
  location: "eastus",
  name: LOCAL_NAME,
  type: "Microsoft.Network/localNetworkGateways",
  properties: {
    gatewayIpAddress: "10.1.2.3",
    localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] },
    bgpSettings: { asn: 65000, bgpPeeringAddress: "10.1.2.4", peerWeight: 0 },
    provisioningState: "Succeeded",
  },
};

export const LOCAL_GATEWAYS: LocalNetworkGatewayListResult = { value: [LOCAL_GATEWAY] };

export const GATEWAYS: VirtualNetworkGatewayListResult = { value: [GATEWAY] };

export const GATEWAY_CONNECTIONS: VirtualNetworkGatewayListConnectionsResult = {
  value: [
    {
      id: CONNECTION_PATH,
      name: CONNECTION_NAME,
      type: "Microsoft.Network/connections",
      properties: {
        connectionType: "Vnet2Vnet",
        virtualNetworkGateway1: { id: GATEWAY_PATH },
        routingWeight: 22,
        provisioningState: "Succeeded",
      },
    },
  ],
};

export const ROUTES: GatewayRouteListResult = {
  value: [
    {
      localAddress: "10.0.0.4",
      network: "10.2.0.0/16",
      nextHop: "10.2.0.1",
      sourcePeer: "10.2.0.1",
      origin: "EBgp",
      asPath: "65520",
      weight: 10,
    },
  ],
};

export const BGP_PEERS: BgpPeerStatusListResult = {
  value: [
    {
      localAddress: "10.0.0.4",
      neighbor: "10.2.0.1",
      asn: 65520,
      state: "Connected",
      connectedDuration: "PT1H",
      routesReceived: 2,
      messagesSent: 40,
      messagesReceived: 38,
    },
  ],
};

export const VPN_CLIENT_PARAMS: VpnClientParameters = {
  processorArchitecture: "Amd64",
  authenticationMethod: "EAPTLS",
  clientRootCertificates: ["MIIC5zCCAc+gAwIBAgIQ"],
};

export const CONNECTION_BODY = {
  location: "eastus",
  properties: { connectionType: "Vnet2Vnet" as const, enableBgp: true, routingWeight: 22 },
};
