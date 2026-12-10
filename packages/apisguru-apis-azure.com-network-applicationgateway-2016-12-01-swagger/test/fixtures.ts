import type {
  ApplicationGateway,
  ApplicationGatewayBackendHealth,
  ApplicationGatewayListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const GATEWAY_NAME = "testgw";
export const LOCATION = "westus";

export const GATEWAY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationGateways/${GATEWAY_NAME}`;

export const GATEWAY: ApplicationGateway = {
  id: GATEWAY_PATH,
  location: LOCATION,
  name: GATEWAY_NAME,
  type: "Microsoft.Network/applicationGateways",
  tags: { purpose: "test" },
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    operationalState: "Running",
    resourceGuid: "a1b2c3d4-0000-1111-2222-333344445555",
    sku: { name: "Standard_Medium", tier: "Standard", capacity: 2 },
    frontendPorts: [{ id: `${GATEWAY_PATH}/frontendPorts/port80`, name: "port80", properties: { port: 80 } }],
    backendAddressPools: [
      {
        id: `${GATEWAY_PATH}/backendAddressPools/pool1`,
        name: "pool1",
        properties: { backendAddresses: [{ fqdn: "backend.contoso.com" }, { ipAddress: "10.0.0.4" }] },
      },
    ],
    httpListeners: [
      {
        id: `${GATEWAY_PATH}/httpListeners/listener1`,
        name: "listener1",
        properties: { protocol: "Http", hostName: "contoso.com" },
      },
    ],
    sslPolicy: { disabledSslProtocols: ["TLSv1_0"] },
    webApplicationFirewallConfiguration: { enabled: false, firewallMode: "Detection" },
  },
};

export const GATEWAY_LIST: ApplicationGatewayListResult = {
  value: [GATEWAY],
  nextLink: "https://management.azure.com/next?page=2",
};

export const BACKEND_HEALTH: ApplicationGatewayBackendHealth = {
  backendAddressPools: [
    {
      backendAddressPool: {
        id: `${GATEWAY_PATH}/backendAddressPools/pool1`,
        name: "pool1",
        properties: { backendAddresses: [{ ipAddress: "10.0.0.4" }] },
      },
      backendHttpSettingsCollection: [
        {
          backendHttpSettings: {
            id: `${GATEWAY_PATH}/backendHttpSettingsCollection/http1`,
            name: "http1",
            properties: { port: 80, protocol: "Http", cookieBasedAffinity: "Disabled" },
          },
          servers: [{ address: "10.0.0.4", health: "Up" }],
        },
      ],
    },
  ],
};
