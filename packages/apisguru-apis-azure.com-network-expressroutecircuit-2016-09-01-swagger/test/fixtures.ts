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
export const RESOURCE_GROUP = "TestRG";
export const CIRCUIT_NAME = "circuit1";
export const AUTHORIZATION_NAME = "auth1";
export const PEERING_NAME = "AzurePrivatePeering";
export const DEVICE_PATH = "0";

export const CIRCUIT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;
export const AUTHORIZATION_PATH = `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`;
export const PEERING_PATH = `${CIRCUIT_PATH}/peerings/${PEERING_NAME}`;

export const CIRCUIT: ExpressRouteCircuit = {
  id: CIRCUIT_PATH,
  location: "westus",
  name: CIRCUIT_NAME,
  type: "Microsoft.Network/expressRouteCircuits",
  etag: "W/\"etag-1\"",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  tags: { purpose: "test" },
  properties: {
    allowClassicOperations: false,
    circuitProvisioningState: "Enabled",
    serviceProviderProvisioningState: "Provisioned",
    provisioningState: "Succeeded",
    serviceKey: "service-key-1",
    gatewayManagerEtag: "etag-2",
    serviceProviderProperties: {
      serviceProviderName: "Equinix",
      peeringLocation: "Silicon Valley",
      bandwidthInMbps: 200,
    },
  },
};

export const CIRCUIT_LIST: ExpressRouteCircuitListResult = {
  value: [CIRCUIT],
  nextLink: "https://management.azure.com/next",
};

export const SERVICE_PROVIDERS: ExpressRouteServiceProviderListResult = {
  value: [
    {
      id: "/subscriptions/x/providers/Microsoft.Network/expressRouteServiceProviders/Equinix",
      name: "Equinix",
      type: "Microsoft.Network/expressRouteServiceProviders",
      properties: {
        peeringLocations: ["Silicon Valley"],
        bandwidthsOffered: [{ offerName: "100Mbps", valueInMbps: 100 }],
        provisioningState: "Succeeded",
      },
    },
  ],
};

export const AUTHORIZATION: ExpressRouteCircuitAuthorization = {
  id: AUTHORIZATION_PATH,
  name: AUTHORIZATION_NAME,
  etag: "W/\"etag-3\"",
  properties: {
    authorizationKey: "auth-key",
    authorizationUseStatus: "Available",
    provisioningState: "Succeeded",
  },
};

export const AUTHORIZATIONS: AuthorizationListResult = { value: [AUTHORIZATION] };

export const PEERING: ExpressRouteCircuitPeering = {
  id: PEERING_PATH,
  name: PEERING_NAME,
  etag: "W/\"etag-4\"",
  properties: {
    peeringType: "AzurePrivatePeering",
    state: "Enabled",
    azureASN: 12076,
    peerASN: 65001,
    primaryPeerAddressPrefix: "10.0.0.0/30",
    secondaryPeerAddressPrefix: "10.0.0.4/30",
    primaryAzurePort: "port-1",
    secondaryAzurePort: "port-2",
    sharedKey: "shared-key",
    vlanId: 200,
    microsoftPeeringConfig: {
      advertisedPublicPrefixes: ["203.0.113.0/24"],
      advertisedPublicPrefixesState: "Configured",
      customerASN: 65002,
      routingRegistryName: "ARIN",
    },
    gatewayManagerEtag: "etag-5",
    lastModifiedBy: "Customer",
    provisioningState: "Succeeded",
  },
};

export const PEERINGS: ExpressRouteCircuitPeeringListResult = { value: [PEERING] };

export const ARP_TABLE: ExpressRouteCircuitsArpTableListResult = {
  value: [{ age: 12, interface: "gigabitethernet0", ipAddress: "10.0.0.1", macAddress: "00-1d-70-4f-00-00" }],
};

export const ROUTES_TABLE: ExpressRouteCircuitsRoutesTableListResult = {
  value: [{ network: "10.0.0.0/24", nextHop: "10.0.0.2", locPrf: "100", weight: 0, path: "65001" }],
};

export const ROUTES_TABLE_SUMMARY: ExpressRouteCircuitsRoutesTableSummaryListResult = {
  value: [{ neighbor: "10.0.0.2", v: 4, as: 65001, upDown: "1d2h", statePfxRcd: "Established 12" }],
};

export const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 100,
  primarybytesOut: 200,
  secondarybytesIn: 300,
  secondarybytesOut: 400,
};
