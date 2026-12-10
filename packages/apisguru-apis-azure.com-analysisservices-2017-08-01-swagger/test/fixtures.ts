import type {
  AnalysisServicesServer,
  AnalysisServicesServers,
  CheckServerNameAvailabilityResult,
  GatewayListStatusLive,
  OperationListResult,
  OperationStatus,
  SkuEnumerationForExistingResourceResult,
  SkuEnumerationForNewResourceResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const SERVER_NAME = "azsdktest";
export const LOCATION = "West US";
export const OPERATION_ID = "00000000000000000000000000000000";

export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.AnalysisServices/servers/${SERVER_NAME}`;
export const OPERATIONS_PATH = "/providers/Microsoft.AnalysisServices/operations";
export const RG_SERVERS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.AnalysisServices/servers`;
export const SUB_SERVERS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/servers`;
export const SUB_SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/skus`;
export const LOCATION_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/locations/${encodeURIComponent(LOCATION)}`;

export const SERVER: AnalysisServicesServer = {
  id: SERVER_PATH,
  location: LOCATION,
  name: SERVER_NAME,
  properties: {
    asAdministrators: { members: ["azsdktest@microsoft.com"] },
    provisioningState: "Succeeded",
    serverFullName: "asazure://nightly1.asazure-int.windows.net/azsdktest",
    state: "Succeeded",
  },
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  tags: { testKey: "testValue" },
  type: "Microsoft.AnalysisServices/servers",
};

export const SERVERS: AnalysisServicesServers = { value: [SERVER] };

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.AnalysisServices/servers/read",
      display: { operation: "Read", provider: "Microsoft Analysis Services", resource: "servers" },
    },
  ],
};

export const NAME_AVAILABILITY: CheckServerNameAvailabilityResult = {
  nameAvailable: false,
  message: "Server name is already taken.",
  reason: "AlreadyExists",
};

export const OPERATION_STATUS: OperationStatus = {
  id: OPERATION_ID,
  name: "provisioning",
  status: "Succeeded",
  startTime: "2024-01-01T00:00:00Z",
  endTime: "2024-01-01T00:05:00Z",
};

export const GATEWAY_STATUS: GatewayListStatusLive = { status: "Live" };

export const SKUS_NEW: SkuEnumerationForNewResourceResult = {
  value: [{ name: "S0" }, { name: "S1" }, { name: "B1" }],
};

export const SKUS_EXISTING: SkuEnumerationForExistingResourceResult = {
  value: [{ sku: { name: "S1", tier: "Standard" } }, { sku: { name: "B1", tier: "Basic" } }],
};

export const SERVER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  serverName: SERVER_NAME,
} as const;

export const UPDATE_BODY = {
  sku: { name: "S1", tier: "Standard" as const },
  tags: { testKey: "testValue" },
  properties: { asAdministrators: { members: ["azsdktest2@microsoft.com"] } },
};
