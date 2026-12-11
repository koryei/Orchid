import type { TagResourceCollection } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const TAG_RESOURCES_TEMPLATE = `${SERVICE_TEMPLATE}/tagResources`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const TAG_RESOURCES_PATH = `${SERVICE_PATH}/tagResources`;

export const TAG_RESOURCES: TagResourceCollection = {
  count: 2,
  value: [
    {
      tag: { id: `/tags/production`, name: "production" },
      resource: { id: `/apis/echo`, type: "api", name: "echo-api" },
    },
    {
      tag: { id: `/tags/partner`, name: "partner" },
      resource: { id: `/products/starter`, type: "product", name: "starter" },
    },
  ],
  nextLink: "https://management.azure.com/next-page",
};
