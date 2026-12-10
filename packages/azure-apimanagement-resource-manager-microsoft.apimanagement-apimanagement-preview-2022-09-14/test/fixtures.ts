import type { TagResourceCollection } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const PRODUCTS_BY_TAGS_TEMPLATE = `${SERVICE_TEMPLATE}/productsByTags`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const PRODUCTS_BY_TAGS_PATH = `${SERVICE_PATH}/productsByTags`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const TAG_RESOURCE_COLLECTION: TagResourceCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [
    {
      id: "/products/starter",
      name: "Starter",
      type: "Microsoft.ApiManagement/service/products",
      properties: {
        product: {
          id: "/products/starter",
          displayName: "Starter",
          description: "Starter product",
          state: "published",
          subscriptionRequired: true,
          approvalRequired: false,
          subscriptionsLimit: 5,
          terms: "No terms",
        },
        tag: {
          id: "/tags/public",
          name: "public",
          displayName: "Public",
        },
        api: {
          id: "/apis/echo-api",
          name: "Echo API",
          path: "echo",
          revision: 1,
        },
        operation: {
          id: "/apis/echo-api/operations/get-echo",
          name: "Retrieve resource",
          method: "GET",
          urlTemplate: "/resource",
        },
      },
    },
  ],
};

export const EMPTY_COLLECTION: TagResourceCollection = { count: 0, value: [] };
