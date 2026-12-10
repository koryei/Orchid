import type { PolicyCollection, PolicyContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const POLICY_ID = "policy";
export const ETAG = "\"AAAAAAAAClo=\"";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const POLICIES_TEMPLATE = `${SERVICE_TEMPLATE}/policies`;
export const POLICY_TEMPLATE = `${POLICIES_TEMPLATE}/{policyId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const POLICIES_PATH = `${SERVICE_PATH}/policies`;
export const POLICY_PATH = `${POLICIES_PATH}/${POLICY_ID}`;

export const POLICY: PolicyContract = {
  id: `${POLICY_PATH}`,
  name: "policy",
  type: "Microsoft.ApiManagement/service/policies",
  properties: {
    format: "xml",
    value: "<policies><inbound><base /></inbound></policies>",
  },
};

export const POLICIES: PolicyCollection = { value: [POLICY] };

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const POLICY_PARAMS = { ...SERVICE_PARAMS, policyId: POLICY_ID } as const;
