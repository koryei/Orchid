import type { DdosProtectionPlan, DdosProtectionPlanListResult } from "../src/client";

export const SUB_ID = "subid";
export const RG = "rg1";
export const PLAN_NAME = "test-plan";
export const API_VERSION = "2018-07-01";

export const PLAN_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans/${PLAN_NAME}`;
export const RG_PLANS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans`;
export const SUB_PLANS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/ddosProtectionPlans`;

export const PLAN: DdosProtectionPlan = {
  id: PLAN_PATH,
  location: "westus",
  name: PLAN_NAME,
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
    virtualNetworks: [
      { id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/test-vnet` },
    ],
  },
  type: "Microsoft.Network/ddosProtectionPlans",
};

export const PLANS: DdosProtectionPlanListResult = {
  value: [
    { ...PLAN, name: "plan1" },
    { ...PLAN, name: "plan2" },
  ],
};

export const PLAN_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  ddosProtectionPlanName: PLAN_NAME,
} as const;

export const CREATE_BODY: DdosProtectionPlan = {
  location: "westus",
  properties: { virtualNetworks: [] },
};
