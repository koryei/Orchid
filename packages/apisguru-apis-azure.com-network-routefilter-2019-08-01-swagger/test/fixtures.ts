import type {
  RouteFilter,
  RouteFilterListResult,
  RouteFilterRule,
  RouteFilterRuleListResult,
} from "../src/client";
import { FILTER_TEMPLATE, RULE_TEMPLATE } from "./templates";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "rg1";
export const FILTER_NAME = "filterName";
export const RULE_NAME = "ruleName";

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => values[key] ?? key);
}

export const SUB_FILTERS_PATH = "/subscriptions/613192d7-503f-477a-9cfe-4efc3ee2bd60/providers/Microsoft.Network/routeFilters";
export const RG_FILTERS_PATH = fill(
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
  { subscriptionId: SUB_ID, resourceGroupName: RG }
);
export const FILTER_PATH = fill(FILTER_TEMPLATE, {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  routeFilterName: FILTER_NAME,
});
export const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
export const RULE_PATH = fill(RULE_TEMPLATE, {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  routeFilterName: FILTER_NAME,
  ruleName: RULE_NAME,
});

export const RULE: RouteFilterRule = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: RULE_PATH,
  location: "West US",
  name: RULE_NAME,
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

export const FILTER: RouteFilter = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: FILTER_PATH,
  location: "West US",
  name: FILTER_NAME,
  properties: {
    peerings: [],
    provisioningState: "Succeeded",
    rules: [RULE],
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
};

export const FILTERS: RouteFilterListResult = {
  nextLink: "https://management.azure.com/next",
  value: [FILTER],
};

export const RULES: RouteFilterRuleListResult = { value: [RULE] };

export const FILTER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  routeFilterName: FILTER_NAME,
} as const;

export const RULE_PARAMS = { ...FILTER_PARAMS, ruleName: RULE_NAME } as const;

export const FILTER_BODY = {
  location: "West US",
  tags: { key1: "value1" },
  properties: { rules: [RULE] },
};

export const RULE_BODY = {
  location: "West US",
  properties: {
    access: "Allow" as const,
    communities: ["12076:5030"],
    routeFilterRuleType: "Community" as const,
  },
};
