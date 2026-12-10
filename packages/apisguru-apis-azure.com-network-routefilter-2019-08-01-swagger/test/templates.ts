export const SUB_FILTERS_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
export const RG_FILTERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
export const FILTER_TEMPLATE = `${RG_FILTERS_TEMPLATE}/{routeFilterName}`;
export const RULE_TEMPLATE = `${FILTER_TEMPLATE}/routeFilterRules/{ruleName}`;
