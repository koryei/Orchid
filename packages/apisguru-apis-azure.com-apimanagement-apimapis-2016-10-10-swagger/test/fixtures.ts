import type {
  ApiCollection,
  ApiContract,
  ApiExportResult,
  OperationCollection,
  OperationContract,
  ProductCollection,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const API_ID = "echo-api";
export const OPERATION_ID = "get-echo";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const APIS_TEMPLATE = `${SERVICE_TEMPLATE}/apis`;
export const API_TEMPLATE = `${APIS_TEMPLATE}/{apiId}`;
export const OPERATIONS_TEMPLATE = `${API_TEMPLATE}/operations`;
export const OPERATION_TEMPLATE = `${OPERATIONS_TEMPLATE}/{operationId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const API_PATH = `${SERVICE_PATH}/apis/${API_ID}`;
export const OPERATION_PATH = `${API_PATH}/operations/${OPERATION_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const API_PARAMS = { ...SERVICE_PARAMS, apiId: API_ID } as const;
export const OPERATION_PARAMS = { ...API_PARAMS, operationId: OPERATION_ID } as const;

export const API_CONTRACT: ApiContract = {
  id: `/apis/${API_ID}`,
  name: "Echo API",
  path: "echo",
  serviceUrl: "https://echo.example.test",
  protocols: ["Https"],
  description: "A simple echo API",
  type: "Http",
};

export const API_COLLECTION: ApiCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [API_CONTRACT],
};

export const OPERATION_CONTRACT: OperationContract = {
  id: `/apis/${API_ID}/operations/${OPERATION_ID}`,
  name: "Retrieve resource",
  method: "GET",
  urlTemplate: "/resource",
  description: "Returns the resource",
  templateParameters: [{ name: "id", type: "string", required: true }],
  responses: [{ statusCode: 200, description: "OK" }],
};

export const OPERATION_COLLECTION: OperationCollection = {
  count: 1,
  value: [OPERATION_CONTRACT],
};

export const PRODUCT_COLLECTION: ProductCollection = {
  count: 1,
  value: [
    {
      id: "/products/starter",
      name: "Starter",
      state: "Published",
      subscriptionRequired: true,
      approvalRequired: false,
      subscriptionsLimit: 5,
      description: "Starter product",
    },
  ],
};

export const EXPORT_RESULT: ApiExportResult = {
  requestId: "0f8c1a52-6e39-4c9a-9c2f-1d3a7b6c5e40",
  statusCode: "OK",
  content: "ewogICJzd2FnZ2VyIjogIjIuMCIKfQ==",
};

export const POLICY_XML =
  '<policies><inbound><base /><rate-limit calls="5" renewal-period="60" /></inbound><backend><base /></backend><outbound><base /></outbound></policies>';
