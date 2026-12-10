import type {
  ApplicationSecurityGroup,
  ApplicationSecurityGroupListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const ASG_NAME = "test-asg";
export const LOCATION = "westus";

export const GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups/${ASG_NAME}`;
export const GROUP_LIST_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups`;
export const SUBSCRIPTION_LIST_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationSecurityGroups`;

export const ASG: ApplicationSecurityGroup = {
  id: GROUP_PATH,
  location: LOCATION,
  name: ASG_NAME,
  type: "Microsoft.Network/applicationSecurityGroups",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

export const ASG_LIST: ApplicationSecurityGroupListResult = {
  value: [ASG, { ...ASG, name: "asg2", id: `${GROUP_LIST_PATH}/asg2` }],
  nextLink: "https://management.azure.com/subscriptions/next?page=2",
};
