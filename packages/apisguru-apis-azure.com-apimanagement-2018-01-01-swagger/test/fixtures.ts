import type {
  PolicyCollection,
  PolicyContract,
  PolicySnippetsCollection,
  RegionListResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  policies:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies",
  policy:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
  policySnippets:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policySnippets",
  regions:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/regions",
} as const;

export const POLICY_PATH = `${SERVICE_BASE}/policies/policy`;

export const POLICY: PolicyContract = {
  id: POLICY_PATH,
  name: "policy",
  type: "Microsoft.ApiManagement/service/policies",
  properties: {
    contentFormat: "xml",
    policyContent: "<policies>\r\n  <inbound />\r\n  <backend>\r\n    <forward-request />\r\n  </backend>\r\n  <outbound />\r\n</policies>",
  },
};

export const POLICY_COLLECTION: PolicyCollection = {
  nextLink: "",
  value: [POLICY],
};

export const SNIPPETS: PolicySnippetsCollection = {
  value: [
    {
      content: '<authentication-basic username="username" password="password" />',
      name: "Authenticate with Basic",
      scope: 268435471,
      toolTip: "Authenticate with the backend service using Basic authentication.",
    },
  ],
};

export const REGIONS: RegionListResult = {
  count: 1,
  nextLink: "",
  value: [{ isDeleted: false, isMasterRegion: true, name: "West US" }],
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;
