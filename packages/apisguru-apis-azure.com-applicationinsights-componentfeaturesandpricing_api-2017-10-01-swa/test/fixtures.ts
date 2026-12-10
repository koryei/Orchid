export const SUB_ID = "subid";
export const RG = "my-resource-group";
export const RESOURCE_NAME = "my-component";
export const API_VERSION = "2017-10-01";

export const PRICING_PLAN_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/pricingPlans/current";

export const PRICING_PLAN_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/microsoft.insights/components/${RESOURCE_NAME}/pricingPlans/current`;

export const COMPONENT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  resourceName: RESOURCE_NAME,
};

export const PRICING_PLAN = {
  id: PRICING_PLAN_PATH,
  name: "current",
  type: "microsoft.insights/components/pricingPlans",
  properties: {
    cap: 500,
    maxHistoryCap: 500,
    planType: "Basic",
    resetHour: 16,
    stopSendNotificationWhenHitCap: false,
    stopSendNotificationWhenHitThreshold: false,
    warningThreshold: 90,
  },
};

export const UPDATE_BODY = {
  properties: {
    cap: 1000,
    planType: "Application Insights Enterprise",
    stopSendNotificationWhenHitCap: true,
  },
};

export const ERROR_BODY = { code: "NotFound", message: "component not found" };
