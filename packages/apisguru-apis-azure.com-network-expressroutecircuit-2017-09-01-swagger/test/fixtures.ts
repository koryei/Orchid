import type {
  AuthorizationListResult,
  ExpressRouteCircuit,
  ExpressRouteCircuitAuthorization,
  ExpressRouteCircuitListResult,
  ExpressRouteCircuitPeering,
  ExpressRouteCircuitPeeringListResult,
  ExpressRouteCircuitStats,
  ExpressRouteCircuitsArpTableListResult,
  ExpressRouteCircuitsRoutesTableListResult,
  ExpressRouteCircuitsRoutesTableSummaryListResult,
  ExpressRouteServiceProviderListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const CIRCUIT = "circuitName";
export const PEERING = "AzurePrivatePeering";
export const AUTHORIZATION = "authorizationName";
export const DEVICE_PATH = "primary";

export const SUB_CIRCUITS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteCircuits`;
export const SUB_PROVIDERS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteServiceProviders`;
export const GROUP_CIRCUITS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits`;
export const CIRCUIT_PATH = `${GROUP_CIRCUITS_PATH}/${CIRCUIT}`;
export const AUTH_PATH = `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION}`;
export const PEERING_PATH = `${CIRCUIT_PATH}/peerings/${PEERING}`;

export const CIRCUIT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  circuitName: CIRCUIT,
} as const;

export const PEERING_PARAMS = { ...CIRCUIT_PARAMS, peeringName: PEERING } as const;

export const CIRCUIT_RESOURCE: ExpressRouteCircuit = {
  id: CIRCUIT_PATH,
  name: CIRCUIT,
  type: "Microsoft.Network/expressRouteCircuits",
  location: "brazilsouth",
  tags: { tag1: "value1" },
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    serviceKey: "0b392c2e-1e9d-46d7-b5e0-9ce90ca6b60c",
    serviceProviderProvisioningState: "NotProvisioned",
    circuitProvisioningState: "Enabled",
    allowClassicOperations: false,
    serviceProviderProperties: {
      serviceProviderName: "Equinix",
      peeringLocation: "Silicon Valley",
      bandwidthInMbps: 1000,
    },
  },
};

export const CIRCUIT_LIST: ExpressRouteCircuitListResult = { value: [CIRCUIT_RESOURCE] };

export const PROVIDER_LIST: ExpressRouteServiceProviderListResult = {
  value: [
    {
      id: `${SUB_PROVIDERS_PATH}/Equinix`,
      name: "Equinix",
      properties: {
        peeringLocations: ["Silicon Valley", "Amsterdam"],
        bandwidthsOffered: [{ offerName: "100Mbps", valueInMbps: 100 }],
        provisioningState: "Succeeded",
      },
    },
  ],
};

export const AUTHORIZATION_RESOURCE: ExpressRouteCircuitAuthorization = {
  id: AUTH_PATH,
  name: AUTHORIZATION,
  properties: { authorizationKey: "key-123", authorizationUseStatus: "Available" },
};

export const AUTHORIZATION_LIST: AuthorizationListResult = { value: [AUTHORIZATION_RESOURCE] };

export const PEERING_RESOURCE: ExpressRouteCircuitPeering = {
  id: PEERING_PATH,
  name: PEERING,
  properties: {
    peeringType: "AzurePrivatePeering",
    state: "Enabled",
    azureASN: 12076,
    peerASN: 200,
    vlanId: 200,
    primaryPeerAddressPrefix: "10.0.0.0/30",
    secondaryPeerAddressPrefix: "10.0.1.0/30",
    primaryAzurePort: "bri-csh-02",
    secondaryAzurePort: "bri-csh-03",
  },
};

export const PEERING_LIST: ExpressRouteCircuitPeeringListResult = { value: [PEERING_RESOURCE] };

export const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 20,
  primarybytesOut: 1,
  secondarybytesIn: 2,
  secondarybytesOut: 10,
};

export const ARP_TABLE: ExpressRouteCircuitsArpTableListResult = {
  value: [{ age: 10, interface: "Microsoft", ipAddress: "10.0.0.1", macAddress: "00-11-22-33-44-55" }],
};

export const ROUTES_TABLE: ExpressRouteCircuitsRoutesTableListResult = {
  value: [{ network: "10.0.0.0/24", nextHop: "10.0.0.2", path: "65001 65002", weight: 0, locPrf: "100" }],
};

export const ROUTES_SUMMARY: ExpressRouteCircuitsRoutesTableSummaryListResult = {
  value: [{ as: 65001, neighbor: "10.0.0.2", upDown: "1d2h", statePfxRcd: "Active", v: 4 }],
};

export const TAGS_BODY = { tags: { tag1: "value1", tag2: "value2" } };

export const CIRCUIT_BODY: ExpressRouteCircuit = {
  location: "brazilsouth",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    serviceProviderProperties: {
      serviceProviderName: "Equinix",
      peeringLocation: "Silicon Valley",
      bandwidthInMbps: 1000,
    },
  },
};
