import type { DdosProtectionPlan, DdosProtectionPlanListResult } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const PLAN_NAME = "test-plan";
export const API_VERSION = "2018-12-01";

export const PLAN_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ddosProtectionPlans/${PLAN_NAME}`;
export const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ddosProtectionPlans`;
export const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/ddosProtectionPlans`;

export const PLAN: DdosProtectionPlan = {
  id: PLAN_PATH,
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  location: "westus",
  name: PLAN_NAME,
  type: "Microsoft.Network/ddosProtectionPlans",
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
    virtualNetworks: [
      { id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/test-vnet` },
    ],
  },
};

export const PLAN_LIST: DdosProtectionPlanListResult = {
  value: [PLAN],
  nextLink: "https://management.azure.com/next",
};
