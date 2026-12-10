import type { PolicyDefinition, PolicyDefinitionListResult } from "../src/client";

export const SUB_ID = "ae640e6b-ba3e-4256-9d62-2993eecfa6f2";
export const MG_ID = "MyManagementGroup";
export const POLICY_NAME = "ResourceNaming";
export const BUILT_IN_NAME = "7433c107-6db4-4ad1-b57a-a76dce0154a1";

export const BUILT_IN_BASE = "/providers/Microsoft.Authorization/policyDefinitions";
export const MG_BASE = `/providers/Microsoft.Management/managementgroups/${MG_ID}/providers/Microsoft.Authorization/policyDefinitions`;
export const SUB_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.Authorization/policyDefinitions`;

export const POLICY: PolicyDefinition = {
  id: `${SUB_BASE}/${POLICY_NAME}`,
  name: POLICY_NAME,
  type: "Microsoft.Authorization/policyDefinitions",
  properties: {
    description: "Force resource names to begin with 'prefix' and end with 'suffix'",
    displayName: "Naming Convention",
    metadata: { category: "Naming" },
    mode: "All",
    parameters: {
      prefix: { type: "String", metadata: { displayName: "Prefix" } },
      suffix: { type: "String", metadata: { displayName: "Suffix" } },
    },
    policyRule: { if: { not: { field: "name", like: "[concat(parameters('prefix'), '*', parameters('suffix'))]" } }, then: { effect: "deny" } },
    policyType: "Custom",
  },
};

export const POLICY_LIST: PolicyDefinitionListResult = {
  value: [POLICY],
  nextLink: "https://management.azure.com/next",
};

export const BUILT_IN_POLICY: PolicyDefinition = {
  id: `${BUILT_IN_BASE}/${BUILT_IN_NAME}`,
  name: BUILT_IN_NAME,
  type: "Microsoft.Authorization/policyDefinitions",
  properties: {
    description: "This policy enables you to specify a set of storage account SKUs.",
    displayName: "Allowed storage account SKUs",
    mode: "All",
    policyType: "BuiltIn",
  },
};

export const CREATE_BODY: PolicyDefinition = {
  properties: {
    displayName: "Naming Convention",
    mode: "All",
    policyRule: { if: { field: "name", equals: "x" }, then: { effect: "deny" } },
  },
};
