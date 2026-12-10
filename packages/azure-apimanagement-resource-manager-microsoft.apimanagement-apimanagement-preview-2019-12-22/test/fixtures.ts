import type { PolicyCollection, PolicyContract } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const POLICY_ID = "policy";

export const POLICIES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
export const POLICY_TEMPLATE = `${POLICIES_TEMPLATE}/{policyId}`;

export const POLICIES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policies`;
export const POLICY_PATH = `${POLICIES_PATH}/${POLICY_ID}`;

export const POLICY_VALUE =
  '<policies><inbound><base /></inbound><backend><base /></backend><outbound><base /></outbound><on-error><base /></on-error></policies>';

export const POLICY: PolicyContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policies/${POLICY_ID}`,
  name: POLICY_ID,
  type: "Microsoft.ApiManagement/service/policies",
  properties: { value: POLICY_VALUE, format: "xml" },
};

export const POLICY_PAGE: PolicyCollection = {
  nextLink: "",
  value: [POLICY],
};
