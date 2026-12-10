import type {
  AsyncOperationStatus,
  OperationEntityListResult,
  PaginatedWebServicesList,
  WebService,
  WebServiceKeys,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const WS_NAME = "TargetWebServiceName";
export const REGION = "Southeast Asia";
export const SKIP_TOKEN = "next-page-token";

export const OPERATIONS_PATH = "/providers/Microsoft.MachineLearning/operations";
export const SUB_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearning/webServices`;
export const RG_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.MachineLearning/webServices`;
export const WS_PATH = `${RG_BASE}/${WS_NAME}`;

export const WEB_SERVICE: WebService = {
  id: WS_PATH,
  location: "West US",
  name: WS_NAME,
  properties: {
    packageType: "Graph",
    title: "Web Service Title",
    description: "Web Service Description",
    diagnostics: { level: "None" },
    exposeSampleData: true,
    provisioningState: "Succeeded",
    readOnly: false,
    realtimeConfiguration: { maxConcurrentCalls: 4 },
    storageAccount: { name: "Storage_Name" },
    swaggerLocation:
      "https://ussouthcentral.services.azureml.net/subscriptions/subscriptionId/services/serviceId/swagger.json",
  },
  tags: { tag1: "value1" },
  type: "Microsoft.MachineLearning/webServices",
};

export const PAGINATED: PaginatedWebServicesList = {
  nextLink: "https://the.next/link",
  value: [WEB_SERVICE],
};

export const OPERATIONS: OperationEntityListResult = {
  value: [
    {
      name: "Microsoft.MachineLearning/webServices/read",
      display: {
        operation: "Read",
        provider: "Microsoft Machine Learning",
        resource: "webServices",
        description: "Read a web service.",
      },
    },
  ],
};

export const KEYS: WebServiceKeys = { primary: "The Primary key", secondary: "The Secondary key" };

export const ASYNC_STATUS: AsyncOperationStatus = {
  id: "operation-id",
  name: "provisioning",
  provisioningState: "Succeeded",
  percentComplete: 100,
  startTime: "2024-01-01T00:00:00Z",
  endTime: "2024-01-01T00:05:00Z",
};

export const WS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  webServiceName: WS_NAME,
} as const;

export const RG_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
} as const;
