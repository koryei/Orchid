import type {
  ExpressRouteCircuit,
  ExpressRouteCircuitAuthorization,
  ExpressRouteCircuitConnection,
  ExpressRouteCircuitPeering,
  ExpressRouteCircuitStats,
  ExpressRouteCircuitsArpTableListResult,
  ExpressRouteCircuitsRoutesTableListResult,
  ExpressRouteCircuitsRoutesTableSummaryListResult,
  ExpressRouteCircuitListResult,
  ExpressRouteServiceProviderListResult,
  AuthorizationListResult,
  ExpressRouteCircuitPeeringListResult,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const CIRCUIT_NAME = "circuitName";
export const PEERING_NAME = "AzurePrivatePeering";
export const AUTHORIZATION_NAME = "authorizationName";
export const CONNECTION_NAME = "circuitConnectionUSAUS";
export const DEVICE_PATH = "devicePath";
export const LOCATION = "westus";

export const CIRCUIT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;
export const PEERING_PATH = `${CIRCUIT_PATH}/peerings/${PEERING_NAME}`;
export const CONNECTION_PATH = `${PEERING_PATH}/connections/${CONNECTION_NAME}`;

export const CIRCUIT: ExpressRouteCircuit = {
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  id: CIRCUIT_PATH,
  location: LOCATION,
  name: CIRCUIT_NAME,
  properties: {
    allowClassicOperations: false,
    authorizations: [],
    circuitProvisioningState: "Enabled",
    peerings: [],
    provisioningState: "Succeeded",
    serviceKey: "a1410692-0000-4ceb-b94a-b90b94d398d1",
    serviceProviderProperties: {
      bandwidthInMbps: 200,
      peeringLocation: "peeringLocation",
      serviceProviderName: "providerName",
    },
    serviceProviderProvisioningState: "NotProvisioned",
  },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  type: "Microsoft.Network/expressRouteCircuits",
};

export const CIRCUIT_LIST: ExpressRouteCircuitListResult = { value: [CIRCUIT] };

export const SERVICE_PROVIDER_LIST: ExpressRouteServiceProviderListResult = {
  value: [
    {
      id: "/subscriptions//resourceGroups//providers/Microsoft.Network/expressRouteServiceProviders/",
      name: "providerName",
      properties: {
        bandwidthsOffered: [{ offerName: "50Mbps", valueInMbps: 50 }],
        peeringLocations: ["peeringLocation1"],
        provisioningState: "Succeeded",
      },
      type: "Microsoft.Network/expressRouteServiceProviders",
    },
  ],
};

export const AUTHORIZATION: ExpressRouteCircuitAuthorization = {
  etag: 'W/"e33c875f-48df-4a91-b7d3-eb95b5ddbb89"',
  id: `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`,
  name: AUTHORIZATION_NAME,
  properties: {
    authorizationKey: "authKey",
    authorizationUseStatus: "Available",
    provisioningState: "Succeeded",
  },
};

export const AUTHORIZATION_LIST: AuthorizationListResult = { value: [AUTHORIZATION] };

export const PEERING: ExpressRouteCircuitPeering = {
  etag: 'W/"b2a25b98-2e6d-4d46-87f2-089de5f6fdf9"',
  id: PEERING_PATH,
  name: PEERING_NAME,
  properties: {
    azureASN: 12076,
    peerASN: 100,
    peeringType: "AzurePrivatePeering",
    primaryAzurePort: "A51-TEST-06GMR-CIS-1-PRI-A",
    primaryPeerAddressPrefix: "10.0.0.0/30",
    provisioningState: "Succeeded",
    secondaryAzurePort: "A51-TEST-06GMR-CIS-2-SEC-A",
    secondaryPeerAddressPrefix: "10.0.0.4/30",
    state: "Enabled",
    vlanId: 200,
  },
};

export const PEERING_LIST: ExpressRouteCircuitPeeringListResult = { value: [PEERING] };

export const CONNECTION: ExpressRouteCircuitConnection = {
  etag: 'w/"00000000-0000-0000-0000-000000000000"',
  id: CONNECTION_PATH,
  name: CONNECTION_NAME,
  properties: {
    addressPrefix: "10.0.0.0/24",
    authorizationKey: "946a1918-b7a2-4917-b43c-8c4cdaee006a",
    circuitConnectionStatus: "Connected",
    provisioningState: "Succeeded",
  },
};

export const ARP_TABLE: ExpressRouteCircuitsArpTableListResult = {
  value: [{ age: 0, interface: "Microsoft", ipAddress: "IPAddress", macAddress: "macAddress" }],
};

export const ROUTES_TABLE: ExpressRouteCircuitsRoutesTableListResult = {
  value: [{ locPrf: "", network: "", nextHop: "", path: "", weight: 0 }],
};

export const ROUTES_TABLE_SUMMARY: ExpressRouteCircuitsRoutesTableSummaryListResult = {
  value: [{ as: 9583, neighbor: "100.65.171.1", statePfxRcd: "Idle", upDown: "never", v: 4 }],
};

export const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
};
