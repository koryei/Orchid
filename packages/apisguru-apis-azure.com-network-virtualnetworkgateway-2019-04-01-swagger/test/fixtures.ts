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
  VpnClientConnectionHealthDetailListResult,
  VpnClientIPsecParameters,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const CONNECTION_NAME = "connS2S";
export const LOCAL_GATEWAY_NAME = "localgw";
export const VPN_GATEWAY_NAME = "vpngw";
export const API_VERSION = "2019-04-01";

export const NETWORK_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network`;
export const CONNECTION_PATH = `${NETWORK_BASE}/connections/${CONNECTION_NAME}`;
export const LOCAL_GATEWAY_PATH = `${NETWORK_BASE}/localNetworkGateways/${LOCAL_GATEWAY_NAME}`;
export const VPN_GATEWAY_PATH = `${NETWORK_BASE}/virtualNetworkGateways/${VPN_GATEWAY_NAME}`;

export const CONNECTION: VirtualNetworkGatewayConnection = {
  id: CONNECTION_PATH,
  name: CONNECTION_NAME,
  location: "centralus",
  type: "Microsoft.Network/connections",
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  tags: { env: "test" },
  properties: {
    connectionType: "IPsec",
    connectionProtocol: "IKEv2",
    connectionStatus: "Connected",
    enableBgp: false,
    routingWeight: 0,
    sharedKey: "Abc123",
    usePolicyBasedTrafficSelectors: false,
    virtualNetworkGateway1: {
      location: "centralus",
      properties: { gatewayType: "Vpn", vpnType: "RouteBased", enableBgp: false },
    },
  },
};

export const CONNECTION_LIST: VirtualNetworkGatewayConnectionListResult = { value: [CONNECTION] };

export const CONNECTION_SHARED_KEY: ConnectionSharedKey = { value: "AzureAbc123" };

export const LOCAL_GATEWAY: LocalNetworkGateway = {
  id: LOCAL_GATEWAY_PATH,
  name: LOCAL_GATEWAY_NAME,
  location: "centralus",
  type: "Microsoft.Network/localNetworkGateways",
  properties: {
    gatewayIpAddress: "x.x.x.x",
    localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] },
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

export const LOCAL_GATEWAY_LIST: LocalNetworkGatewayListResult = { value: [LOCAL_GATEWAY] };

export const VPN_GATEWAY: VirtualNetworkGateway = {
  id: VPN_GATEWAY_PATH,
  name: VPN_GATEWAY_NAME,
  location: "centralus",
  type: "Microsoft.Network/virtualNetworkGateways",
  properties: {
    activeActive: false,
    enableBgp: false,
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    provisioningState: "Succeeded",
    sku: { capacity: 2, name: "VpnGw1", tier: "VpnGw1" },
  },
};

export const VPN_GATEWAY_LIST: VirtualNetworkGatewayListResult = { value: [VPN_GATEWAY] };

export const GATEWAY_ROUTES: GatewayRouteListResult = {
  value: [
    {
      asPath: "65515",
      localAddress: "10.0.0.4",
      network: "10.0.0.0/24",
      nextHop: "10.0.0.14",
      origin: "EBgp",
      sourcePeer: "10.0.0.14",
      weight: 32768,
    },
  ],
};

export const BGP_PEERS: BgpPeerStatusListResult = {
  value: [
    {
      asn: 65515,
      connectedDuration: "PT1H",
      localAddress: "10.0.0.4",
      messagesReceived: 12,
      messagesSent: 12,
      neighbor: "10.0.0.14",
      routesReceived: 2,
      state: "Connected",
    },
  ],
};

export const VPN_CLIENT_HEALTH: VpnClientConnectionHealthDetailListResult = {
  value: [
    {
      egressBytesTransferred: 33420,
      ingressBytesTransferred: 33420,
      maxBandwidth: 240000000,
      maxPacketsPerSecond: 4,
      privateIpAddress: "192.168.210.2",
      publicIpAddress: "167.220.2.232:45522",
      vpnConnectionDuration: 900,
      vpnConnectionId: "IKEv2_1e1cfe59",
      vpnConnectionTime: "2019-05-02T22:26:22",
      vpnUserName: "gwp2schildcert",
    },
  ],
};

export const IPSEC_PARAMETERS: VpnClientIPsecParameters = {
  dhGroup: "DHGroup2",
  ikeEncryption: "AES256",
  ikeIntegrity: "SHA384",
  ipsecEncryption: "AES256",
  ipsecIntegrity: "SHA256",
  pfsGroup: "PFS2",
  saDataSizeKilobytes: 429497,
  saLifeTimeSeconds: 86473,
};

export const SUPPORTED_DEVICES =
  '<?xml version="1.0" encoding="utf-8"?><RpVpnDeviceList version="1.0"><Vendor name="Cisco" /></RpVpnDeviceList>';

export const DEVICE_SCRIPT =
  "! Sample VPN tunnel configuration template for IOS-based devices\r\ncrypto ikev2 proposal SwaggerS2S-proposal\r\n";
