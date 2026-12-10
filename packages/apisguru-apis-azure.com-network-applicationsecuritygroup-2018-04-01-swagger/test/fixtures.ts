import type { ApplicationSecurityGroup, ApplicationSecurityGroupListResult } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const GROUP_NAME = "test-asg";
export const LOCATION = "westus";

export const GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups/${GROUP_NAME}`;

export const GROUP: ApplicationSecurityGroup = {
  id: GROUP_PATH,
  location: LOCATION,
  name: GROUP_NAME,
  type: "Microsoft.Network/applicationSecurityGroups",
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

export const GROUP_LIST: ApplicationSecurityGroupListResult = {
  value: [
    { ...GROUP, name: "asg1" },
    { ...GROUP, name: "asg2" },
  ],
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/applicationSecurityGroups?page=2",
};

export const PARAMS = { resourceGroupName: RESOURCE_GROUP, applicationSecurityGroupName: GROUP_NAME } as const;
