import type { TagCollection, TagContract } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const TAG_ID = "59306a29e4bbd510dc24e5f9";

export const TAGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
export const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

export const TAGS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tags`;
export const TAG_PATH = `${TAGS_PATH}/${TAG_ID}`;

export const TAG: TagContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tags/${TAG_ID}`,
  name: TAG_ID,
  properties: { displayName: "tag1" },
  type: "Microsoft.ApiManagement/service/tags",
};

export const TAG_PAGE: TagCollection = {
  nextLink: "",
  value: [TAG, { ...TAG, name: "5600b59375ff190048020002", properties: { displayName: "tag2" } }],
};
