import type {
  RouteFilter,
  RouteFilterListResult,
  RouteFilterRule,
  RouteFilterRuleListResult,
} from "../src/client";

export const SUB_ID = "subid";

export const RESOURCE_GROUP = "rg1";

export const FILTER_NAME = "filterName";

export const RULE_NAME = "ruleName";

export const SUBSCRIPTION_BASE = `/subscriptions/${SUB_ID}`;

export const RESOURCE_GROUP_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/${RESOURCE_GROUP}`;

export const FILTER_PATH = `${RESOURCE_GROUP_BASE}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}`;

export const RULE_PATH = `${FILTER_PATH}/routeFilterRules/${RULE_NAME}`;

export const TEMPLATES = {
  subscriptionFilters: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
  resourceGroupFilters:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
  filter:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
  rules:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
  rule:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
} as const;

export const RULE: RouteFilterRule = {
  id: RULE_PATH,
  name: RULE_NAME,
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

export const FILTER: RouteFilter = {
  id: FILTER_PATH,
  name: FILTER_NAME,
  type: "Microsoft.Network/routeFilters",
  location: "West US",
  tags: { key1: "value1" },
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  properties: {
    peerings: [],
    provisioningState: "Succeeded",
    rules: [RULE],
  },
};

export const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

export const RULE_LIST: RouteFilterRuleListResult = { value: [RULE] };

export const FILTER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  routeFilterName: FILTER_NAME,
} as const;

export const RULE_PARAMS = { ...FILTER_PARAMS, ruleName: RULE_NAME } as const;
