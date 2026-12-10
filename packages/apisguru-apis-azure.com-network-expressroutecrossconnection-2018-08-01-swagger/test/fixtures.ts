import type {
  ExpressRouteCrossConnection,
  ExpressRouteCrossConnectionArpTable,
  ExpressRouteCrossConnectionListResult,
  ExpressRouteCrossConnectionPeering,
  ExpressRouteCrossConnectionPeeringList,
  ExpressRouteCrossConnectionRouteTable,
  ExpressRouteCrossConnectionsRoutesTableSummaryListResult,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "CrossConnection-SiliconValley";
export const CROSS_CONNECTION_NAME = "circuitServiceKey";
export const PEERING_NAME = "AzurePrivatePeering";
export const DEVICE_PATH = "primary";

export const CROSS_CONNECTION_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCrossConnections/${CROSS_CONNECTION_NAME}`;
export const PEERING_PATH = `${CROSS_CONNECTION_PATH}/peerings/${PEERING_NAME}`;

export const PEERING: ExpressRouteCrossConnectionPeering = {
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  id: PEERING_PATH,
  name: PEERING_NAME,
  properties: {
    azureASN: 12076,
    gatewayManagerEtag: "",
    lastModifiedBy: "Customer",
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryAzurePort: "",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    provisioningState: "Succeeded",
    secondaryAzurePort: "",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

export const CROSS_CONNECTION: ExpressRouteCrossConnection = {
  etag: 'W/"c0e6477e-8150-4d4f-9bf6-bb10e6acb63a"',
  id: CROSS_CONNECTION_PATH,
  location: "brazilsouth",
  name: CROSS_CONNECTION_NAME,
  type: "Microsoft.Network/expressRouteCrossConnections",
  tags: { tag1: "value1" },
  properties: {
    bandwidthInMbps: 1000,
    expressRouteCircuit: { id: "/subscriptions/subid/resourceGroups/ertest/providers/Microsoft.Network/expressRouteCircuits/er1" },
    peeringLocation: "SiliconValley",
    peerings: [],
    primaryAzurePort: "bvtazureixp01",
    provisioningState: "Enabled",
    sTag: 2,
    secondaryAzurePort: "bvtazureixp01",
    serviceProviderProvisioningState: "NotProvisioned",
  },
};

export const CROSS_CONNECTION_LIST: ExpressRouteCrossConnectionListResult = {
  value: [CROSS_CONNECTION],
};

export const PEERING_LIST: ExpressRouteCrossConnectionPeeringList = {
  value: [PEERING],
};

export const ARP_TABLE: ExpressRouteCrossConnectionArpTable = {
  value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }],
};

export const ROUTE_TABLE: ExpressRouteCrossConnectionRouteTable = {
  value: [
    { locPrf: "", network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 },
    { locPrf: "", network: "10.7.0.0/16", nextHop: "10.7.1.13", path: "65514", weight: 0 },
  ],
};

export const ROUTE_TABLE_SUMMARY: ExpressRouteCrossConnectionsRoutesTableSummaryListResult = {
  value: [
    { asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" },
    { asn: 65514, neighbor: "10.6.1.113", stateOrPrefixesReceived: "1", upDown: "1d14h" },
  ],
};
