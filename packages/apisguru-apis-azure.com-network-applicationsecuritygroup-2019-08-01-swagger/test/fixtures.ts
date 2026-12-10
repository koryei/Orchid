import type { ApplicationSecurityGroup, ApplicationSecurityGroupListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const ASG_NAME = "test-asg";

export const SUBSCRIPTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
export const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
export const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{applicationSecurityGroupName}`;

export const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationSecurityGroups`;
export const COLLECTION_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups`;
export const ITEM_PATH = `${COLLECTION_PATH}/${ASG_NAME}`;

export const ASG: ApplicationSecurityGroup = {
  id: ITEM_PATH,
  location: "westus",
  name: ASG_NAME,
  type: "Microsoft.Network/applicationSecurityGroups",
  etag: "etag-1",
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

export const ASG_LIST: ApplicationSecurityGroupListResult = {
  value: [ASG],
  nextLink: "https://management.azure.com/next?page=2",
};
