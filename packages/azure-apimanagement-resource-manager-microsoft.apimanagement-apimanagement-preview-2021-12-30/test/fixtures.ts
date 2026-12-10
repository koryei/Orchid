import type { TagCollection, TagContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const TAG_ID = "tag-alpha";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const TAGS_TEMPLATE = `${SERVICE_TEMPLATE}/tags`;
export const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const TAGS_PATH = `${SERVICE_PATH}/tags`;
export const TAG_PATH = `${TAGS_PATH}/${TAG_ID}`;

export const TAG: TagContract = {
  id: `${TAG_PATH}`,
  name: TAG_ID,
  type: "Microsoft.ApiManagement/service/tags",
  properties: { displayName: "Production" },
};

export const TAG_LIST: TagCollection = {
  value: [TAG, { id: "tag-beta", name: "tag-beta", properties: { displayName: "Staging" } }],
  count: 2,
  nextLink: "https://management.azure.com/next-page",
};
