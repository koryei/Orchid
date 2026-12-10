import type {
  RouteFilter,
  RouteFilterListResult,
  RouteFilterRule,
  RouteFilterRuleListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const FILTER_NAME = "filterName";
export const RULE_NAME = "ruleName";

export const FILTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}`;
export const RULE_PATH = `${FILTER_PATH}/routeFilterRules/${RULE_NAME}`;

export const RULE: RouteFilterRule = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: RULE_PATH,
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

export const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

export const RULE_LIST: RouteFilterRuleListResult = { value: [RULE] };
