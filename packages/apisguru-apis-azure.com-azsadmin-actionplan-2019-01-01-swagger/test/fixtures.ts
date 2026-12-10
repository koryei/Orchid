import type { ActionPlanList, ActionPlanResourceEntity } from "../src/client";

export const SUB_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
export const PLAN_ID = "5f7d40b0-c504-4ebe-9db2-6f906d0faf6e";

export const ACTION_PLANS_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans";
export const ACTION_PLAN_TEMPLATE = `${ACTION_PLANS_TEMPLATE}/{planId}`;

export const ACTION_PLANS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans`;
export const ACTION_PLAN_PATH = `${ACTION_PLANS_PATH}/${PLAN_ID}`;

export const ACTION_PLAN: ActionPlanResourceEntity = {
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Deployment.Admin/locations/global/actionplans/${PLAN_ID}`,
  name: `global/${PLAN_ID}`,
  type: "Microsoft.Deployment.Admin/locations/actionplans",
  properties: {
    actionPlanUri: "https://deploymentrp.blob.example.test/Deployment/DeploymentPlan.json",
    endTime: "2019-10-15T19:36:29.5214075Z",
    parameters: {},
    provisioningState: "Succeeded",
    resourceGroupName: "Microsoft.NullProvider",
    startTime: "2019-10-15T19:29:22.6861068Z",
    subscriptionId: "ca13578c-6d3b-4478-b63e-a65c89601d86",
  },
};

export const ACTION_PLAN_LIST: ActionPlanList = {
  value: [ACTION_PLAN],
  nextLink: "https://management.azure.com/subscriptions/next-page",
};

export const NOT_FOUND: { readonly error: { readonly code: string; readonly message: string } } = {
  error: { code: "NotFound", message: "The action plan was not found." },
};
