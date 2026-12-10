import type { PolicySnippetsCollection, RegionListResult } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const REGIONS_TEMPLATE = `${SERVICE_TEMPLATE}/regions`;
export const SNIPPETS_TEMPLATE = `${SERVICE_TEMPLATE}/policySnippets`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const REGIONS: RegionListResult = {
  value: [
    { name: "West US", isMasterRegion: true },
    { name: "East US", isMasterRegion: false },
  ],
};

export const POLICY_SNIPPETS: PolicySnippetsCollection = {
  value: [
    {
      name: "Rate limit",
      content: "<rate-limit calls=\"5\" renewal-period=\"60\" />",
      scope: "Tenant",
      toolTip: "Limits the number of calls per renewal period",
    },
    {
      name: "CORS",
      content: "<cors allow-credentials=\"true\" />",
      scope: "Operation",
      toolTip: "Adds cross-origin resource sharing headers",
    },
  ],
};
