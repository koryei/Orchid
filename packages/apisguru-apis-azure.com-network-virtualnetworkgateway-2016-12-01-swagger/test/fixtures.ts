import type {
  BgpPeerStatusListResult,
  ConnectionSharedKey,
  GatewayRouteListResult,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const CONNECTION_NAME = "conn1";
export const LOCAL_GATEWAY_NAME = "localgw";
export const GATEWAY_NAME = "vng1";
export const LOCATION = "westus";

export const CONNECTIONS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/connections`;
export const CONNECTION_PATH = `${CONNECTIONS_PATH}/${CONNECTION_NAME}`;
export const LOCAL_GATEWAYS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/localNetworkGateways`;
export const LOCAL_GATEWAY_PATH = `${LOCAL_GATEWAYS_PATH}/${LOCAL_GATEWAY_NAME}`;
export const GATEWAYS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworkGateways`;
export const GATEWAY_PATH = `${GATEWAYS_PATH}/${GATEWAY_NAME}`;

export const VIRTUAL_NETWORK_GATEWAY: VirtualNetworkGateway = {
  id: GATEWAY_PATH,
  location: LOCATION,
  name: GATEWAY_NAME,
  type: "Microsoft.Network/virtualNetworkGateways",
  tags: { purpose: "test" },
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "a1b2c3d4-0000-1111-2222-333344445555",
    enableBgp: true,
    activeActive: false,
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    sku: { name: "Standard", tier: "Standard", capacity: 2 },
    bgpSettings: { asn: 65515, bgpPeeringAddress: "10.0.0.254", peerWeight: 0 },
    ipConfigurations: [
      {
        id: `${GATEWAY_PATH}/ipConfigurations/vnetGatewayConfig0`,
        name: "vnetGatewayConfig0",
        properties: {
          privateIPAllocationMethod: "Dynamic",
          publicIPAddress: { id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/publicIPAddresses/ip1" },
          subnet: { id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/vnet/subnets/GatewaySubnet" },
        },
      },
    ],
    vpnClientConfiguration: {
      vpnClientAddressPool: { addressPrefixes: ["172.16.201.0/24"] },
      vpnClientRootCertificates: [
        {
          id: `${GATEWAY_PATH}/vpnClientRootCertificates/root1`,
          name: "root1",
          properties: { publicCertData: "MIIC5zCCAc+gAwIBAgIQ==" },
        },
      ],
      vpnClientRevokedCertificates: [
        {
          id: `${GATEWAY_PATH}/vpnClientRevokedCertificates/revoked1`,
          name: "revoked1",
          properties: { thumbprint: "1A2B3C" },
        },
      ],
    },
  },
};

export const VIRTUAL_NETWORK_GATEWAY_LIST: VirtualNetworkGatewayListResult = {
  value: [VIRTUAL_NETWORK_GATEWAY],
  nextLink: "https://management.azure.com/next?page=2",
};

export const LOCAL_NETWORK_GATEWAY: LocalNetworkGateway = {
  id: LOCAL_GATEWAY_PATH,
  location: LOCATION,
  name: LOCAL_GATEWAY_NAME,
  type: "Microsoft.Network/localNetworkGateways",
  properties: {
    provisioningState: "Succeeded",
    gatewayIpAddress: "203.0.113.10",
    localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] },
    bgpSettings: { asn: 65001, bgpPeeringAddress: "10.1.0.1", peerWeight: 5 },
  },
};

export const LOCAL_NETWORK_GATEWAY_LIST: LocalNetworkGatewayListResult = {
  value: [LOCAL_NETWORK_GATEWAY],
};

export const CONNECTION: VirtualNetworkGatewayConnection = {
  id: CONNECTION_PATH,
  location: LOCATION,
  name: CONNECTION_NAME,
  type: "Microsoft.Network/connections",
  properties: {
    provisioningState: "Succeeded",
    connectionType: "Vnet2Vnet",
    connectionStatus: "Connected",
    enableBgp: true,
    routingWeight: 0,
    sharedKey: "abc123",
    virtualNetworkGateway1: VIRTUAL_NETWORK_GATEWAY,
    localNetworkGateway2: LOCAL_NETWORK_GATEWAY,
    ingressBytesTransferred: 1024,
    egressBytesTransferred: 2048,
    tunnelConnectionStatus: [
      {
        tunnel: "tunnel0",
        connectionStatus: "Connected",
        ingressBytesTransferred: 1024,
        egressBytesTransferred: 2048,
        lastConnectionEstablishedUtcTime: "2024-01-01T00:00:00Z",
      },
    ],
  },
};

export const CONNECTION_LIST: VirtualNetworkGatewayConnectionListResult = {
  value: [CONNECTION],
};

export const SHARED_KEY: ConnectionSharedKey = { value: "abc123" };

export const BGP_PEER_STATUS: BgpPeerStatusListResult = {
  value: [
    {
      neighbor: "10.0.0.1",
      asn: 65515,
      state: "Connected",
      connectedDuration: "1.02:03:04",
      routesReceived: 12,
      messagesSent: 340,
      messagesReceived: 350,
      localAddress: "10.0.0.254",
    },
  ],
};

export const ROUTE_LIST: GatewayRouteListResult = {
  value: [
    {
      network: "10.2.0.0/16",
      nextHop: "10.0.0.1",
      origin: "EBgp",
      asPath: "65001",
      sourcePeer: "10.0.0.1",
      localAddress: "10.0.0.254",
      weight: 5,
    },
  ],
};
