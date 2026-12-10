export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "rg-orchid";
export const SERVICE_NAME = "orchid-apim";
export const TAG_ID = "tag1";

export const TAGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
export const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

export const TAGS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tags`;
export const TAG_PATH = `${TAGS_PATH}/${TAG_ID}`;

export const TAG = {
  id: `${TAG_PATH}`,
  name: TAG_ID,
  type: "Microsoft.ApiManagement/service/tags",
  properties: { displayName: "tag1" },
} as const;

export const TAG_PAGE = {
  value: [TAG],
  nextLink: "https://management.azure.com/next",
} as const;
