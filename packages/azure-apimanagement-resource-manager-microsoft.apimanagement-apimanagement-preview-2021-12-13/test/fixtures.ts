import type { NetworkStatusContract, NetworkStatusContractByLocation } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const LOCATION_NAME = "westeurope";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const SERVICE_NETWORK_TEMPLATE = `${SERVICE_TEMPLATE}/networkstatus`;
export const LOCATION_NETWORK_TEMPLATE = `${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const SERVICE_NETWORK_PATH = `${SERVICE_PATH}/networkstatus`;
export const LOCATION_NETWORK_PATH = `${SERVICE_PATH}/locations/${LOCATION_NAME}/networkstatus`;

export const NETWORK_STATUS: NetworkStatusContract = {
  dnsServers: ["10.0.0.4", "168.63.129.16"],
  connectivityStatus: [
    {
      name: "storage-orchid.blob.core.windows.net",
      status: "success",
      lastUpdated: "2024-05-01T10:00:00Z",
      lastStatusChange: "2024-04-30T09:15:00Z",
      resourceType: "Storage",
      isOptional: false,
    },
    {
      name: "orchid-db.database.windows.net",
      status: "failure",
      error: "Connection refused",
      lastUpdated: "2024-05-01T10:00:00Z",
      lastStatusChange: "2024-05-01T09:59:00Z",
      resourceType: "SQL",
      isOptional: true,
    },
  ],
};

export const NETWORK_STATUS_BY_LOCATION: readonly NetworkStatusContractByLocation[] = [
  { location: "West Europe", networkStatus: NETWORK_STATUS },
  { location: "East US", networkStatus: { dnsServers: ["8.8.8.8"], connectivityStatus: [] } },
];
