import type {
  TagCollection,
  TagContract,
  TagCreateUpdateParameters,
  TagDescriptionCollection,
  TagDescriptionContract,
  TagDescriptionCreateParameters,
  TagResourceCollection,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const API_ID = "echo-api";
export const OPERATION_ID = "get-echo";
export const PRODUCT_ID = "starter";
export const TAG_ID = "tag1";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const API_TEMPLATE = `${SERVICE_TEMPLATE}/apis/{apiId}`;
export const OPERATION_TEMPLATE = `${API_TEMPLATE}/operations/{operationId}`;
export const PRODUCT_TEMPLATE = `${SERVICE_TEMPLATE}/products/{productId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const API_PATH = `${SERVICE_PATH}/apis/${API_ID}`;
export const OPERATION_PATH = `${API_PATH}/operations/${OPERATION_ID}`;
export const PRODUCT_PATH = `${SERVICE_PATH}/products/${PRODUCT_ID}`;
export const TAG_PATH = `${SERVICE_PATH}/tags/${TAG_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const API_PARAMS = { ...SERVICE_PARAMS, apiId: API_ID } as const;
export const OPERATION_PARAMS = { ...API_PARAMS, operationId: OPERATION_ID } as const;
export const PRODUCT_PARAMS = { ...SERVICE_PARAMS, productId: PRODUCT_ID } as const;
export const TAG_PARAMS = { ...SERVICE_PARAMS, tagId: TAG_ID } as const;
export const OPERATION_TAG_PARAMS = { ...OPERATION_PARAMS, tagId: TAG_ID } as const;
export const API_TAG_PARAMS = { ...API_PARAMS, tagId: TAG_ID } as const;
export const PRODUCT_TAG_PARAMS = { ...PRODUCT_PARAMS, tagId: TAG_ID } as const;

export const TAG_CONTRACT: TagContract = {
  id: `/tags/${TAG_ID}`,
  name: TAG_ID,
  type: "Microsoft.ApiManagement/service/tags",
  properties: { displayName: "tag1" },
};

export const TAG_COLLECTION: TagCollection = {
  nextLink: "",
  value: [TAG_CONTRACT],
};

export const TAG_CREATE_PARAMS: TagCreateUpdateParameters = {
  properties: { displayName: "tag1" },
};

export const TAG_DESCRIPTION_CONTRACT: TagDescriptionContract = {
  id: `/tags/${TAG_ID}`,
  name: TAG_ID,
  properties: {
    displayName: "tag1",
    description: "operation tag",
    externalDocsDescription: "some additional info",
    externalDocsUrl: "http://some_url.com",
  },
};

export const TAG_DESCRIPTION_COLLECTION: TagDescriptionCollection = {
  nextLink: "",
  value: [TAG_DESCRIPTION_CONTRACT],
};

export const TAG_DESCRIPTION_CREATE_PARAMS: TagDescriptionCreateParameters = {
  properties: {
    description: "operation tag",
    externalDocsDescription: "some additional info",
    externalDocsUrl: "http://some_url.com",
  },
};

export const TAG_RESOURCE_COLLECTION: TagResourceCollection = {
  count: 1,
  value: [
    {
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
      operation: {
        id: "/apis/echo-api/operations/create-resource",
        name: "Create resource",
        method: "POST",
        urlTemplate: "/resource",
        apiName: "Echo API",
        apiRevision: "1",
        description: "A demonstration of a POST call based on the echo backend",
      },
      api: {
        id: `/apis/${API_ID}`,
        name: "Echo API",
        path: "echo",
        protocols: ["https"],
        serviceUrl: "https://echo.example.test",
      },
      product: {
        id: `/products/${PRODUCT_ID}`,
        name: "Starter",
        state: "published",
        subscriptionRequired: true,
      },
    },
  ],
};
