import type { ApplicationGateway, ApplicationGatewayListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const GATEWAY_NAME = "testgw";
export const API_VERSION = "2015-06-15";

export const GATEWAY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways/${GATEWAY_NAME}`;
export const RG_GATEWAYS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`;
export const SUB_GATEWAYS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGateways`;

export const GATEWAY: ApplicationGateway = {
  id: GATEWAY_PATH,
  location: "westus",
  name: GATEWAY_NAME,
  type: "Microsoft.Network/applicationGateways",
  tags: { testKey: "testValue" },
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  properties: {
    provisioningState: "Succeeded",
    operationalState: "Running",
    resourceGuid: "00000000-0000-0000-0000-000000000001",
    sku: { name: "Standard_Medium", tier: "Standard", capacity: 2 },
    gatewayIPConfigurations: [{ id: `${GATEWAY_PATH}/gatewayIPConfigurations/gwip`, name: "gwip" }],
    frontendIPConfigurations: [{ id: `${GATEWAY_PATH}/frontendIPConfigurations/fip`, name: "fip" }],
    frontendPorts: [{ id: `${GATEWAY_PATH}/frontendPorts/port80`, name: "port80", properties: { port: 80 } }],
    probes: [{ id: `${GATEWAY_PATH}/probes/probe1`, name: "probe1", properties: { path: "/health" } }],
    backendAddressPools: [
      {
        id: `${GATEWAY_PATH}/backendAddressPools/pool1`,
        name: "pool1",
        properties: { backendAddresses: [{ fqdn: "backend.example.com" }] },
      },
    ],
    backendHttpSettingsCollection: [
      {
        id: `${GATEWAY_PATH}/backendHttpSettingsCollection/http1`,
        name: "http1",
        properties: { port: 80, protocol: "Http", cookieBasedAffinity: "Disabled" },
      },
    ],
    httpListeners: [{ id: `${GATEWAY_PATH}/httpListeners/listener1`, name: "listener1" }],
    requestRoutingRules: [
      {
        id: `${GATEWAY_PATH}/requestRoutingRules/rule1`,
        name: "rule1",
        properties: { ruleType: "Basic" },
      },
    ],
  },
};

export const GATEWAYS: ApplicationGatewayListResult = { value: [GATEWAY] };

export const GATEWAY_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  applicationGatewayName: GATEWAY_NAME,
} as const;

export const CREATE_BODY: ApplicationGateway = {
  location: "westus",
  tags: { env: "test" },
  properties: {
    sku: { name: "Standard_Small", tier: "Standard", capacity: 1 },
    frontendPorts: [{ name: "port80", properties: { port: 80 } }],
  },
};
