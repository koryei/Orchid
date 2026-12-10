import type {
  ExpressRouteConnection,
  ExpressRouteConnectionList,
  ExpressRouteGateway,
  ExpressRouteGatewayList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const GATEWAY_NAME = "gateway-2";
export const CONNECTION_NAME = "connectionName";

export const GATEWAY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteGateways/${GATEWAY_NAME}`;
export const CONNECTION_PATH = `${GATEWAY_PATH}/expressRouteConnections/${CONNECTION_NAME}`;

export const CIRCUIT_PEERING_ID = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering`;
export const VIRTUAL_HUB_ID = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualHubs/virtualHubName`;

export const CONNECTION: ExpressRouteConnection = {
  id: CONNECTION_PATH,
  name: CONNECTION_NAME,
  properties: {
    authorizationKey: "authorizationKey",
    expressRouteCircuitPeering: { id: CIRCUIT_PEERING_ID },
    provisioningState: "Succeeded",
    routingWeight: 1,
  },
};

export const GATEWAY: ExpressRouteGateway = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: GATEWAY_PATH,
  location: "westus",
  name: GATEWAY_NAME,
  type: "Microsoft.Network/expressRouteGateways",
  properties: {
    autoScaleConfiguration: { bounds: { min: 3 } },
    expressRouteConnections: [CONNECTION],
    provisioningState: "Succeeded",
    virtualHub: { id: VIRTUAL_HUB_ID },
  },
};

export const GATEWAY_LIST: ExpressRouteGatewayList = { value: [GATEWAY] };

export const CONNECTION_LIST: ExpressRouteConnectionList = { value: [CONNECTION] };
