import type {
  AnalysisServicesServer,
  AnalysisServicesServers,
  CheckServerNameAvailabilityResult,
  OperationStatus,
  SkuEnumerationForExistingResourceResult,
  SkuEnumerationForNewResourceResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const SERVER_NAME = "azsdktest";
export const LOCATION = "westus";

export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AnalysisServices/servers/${SERVER_NAME}`;

export const SERVER: AnalysisServicesServer = {
  id: SERVER_PATH,
  location: LOCATION,
  name: SERVER_NAME,
  type: "Microsoft.AnalysisServices/servers",
  sku: { name: "S1", tier: "Standard" },
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    serverFullName: `asazure://${LOCATION}.asazure.windows.net/${SERVER_NAME}`,
    state: "Succeeded",
    asAdministrators: { members: ["admin@contoso.com"] },
    backupBlobContainerUri: "https://storage.blob.core.windows.net/backups",
  },
};

export const SERVER_LIST: AnalysisServicesServers = { value: [SERVER] };

export const NAME_CHECK: CheckServerNameAvailabilityResult = {
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "The server name is already taken.",
};

export const OPERATION_STATUS: OperationStatus = {
  id: "/subscriptions/op/1",
  name: "Microsoft.AnalysisServices/servers/write",
  status: "Succeeded",
  startTime: "2024-01-01T00:00:00Z",
  endTime: "2024-01-01T00:05:00Z",
};

export const SKUS_NEW: SkuEnumerationForNewResourceResult = {
  value: [{ name: "B1" }, { name: "S0", tier: "Standard" }],
};

export const SKUS_EXISTING: SkuEnumerationForExistingResourceResult = {
  value: [{ sku: { name: "S1", tier: "Standard" } }, { sku: { name: "B2", tier: "Basic" } }],
};
