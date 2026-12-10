import type { PolicyCollection, PolicyContract } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const POLICY_ID = "policy";

export const POLICIES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policies`;
export const POLICY_PATH = `${POLICIES_PATH}/${POLICY_ID}`;

export const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
export const POLICY_ITEM_TEMPLATE = `${POLICY_TEMPLATE}/{policyId}`;

const POLICY_VALUE =
  "<policies>\r\n  <inbound />\r\n  <backend>\r\n    <forward-request />\r\n  </backend>\r\n  <outbound />\r\n</policies>";

export const POLICY: PolicyContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policies/${POLICY_ID}`,
  name: POLICY_ID,
  type: "Microsoft.ApiManagement/service/policies",
  properties: { value: POLICY_VALUE },
};

export const RAW_POLICY: PolicyContract = {
  ...POLICY,
  properties: { format: "rawxml", value: POLICY_VALUE },
};

export const POLICY_PAGE: PolicyCollection = {
  nextLink: "",
  value: [POLICY],
};

export const NEXT_PAGE: PolicyCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [{ ...POLICY, name: "policy-2" }],
};

export const BASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const ITEM_PARAMS = { ...BASE_PARAMS, policyId: POLICY_ID } as const;
