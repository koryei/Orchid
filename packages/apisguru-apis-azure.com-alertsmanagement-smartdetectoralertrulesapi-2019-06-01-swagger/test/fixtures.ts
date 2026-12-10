import type { AlertRule, AlertRuleProperties, AlertRulesList } from "../src/client";

export const SUB_ID = "b368ca2f-e298-46b7-b0ab-012281956afa";
export const RESOURCE_GROUP = "MyAlertRules";
export const RULE_NAME = "MyAlertRule";

export const RULE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.alertsManagement/smartDetectorAlertRules/${RULE_NAME}`;

export const SUBSCRIPTION_RULES_PATH = `/subscriptions/${SUB_ID}/providers/microsoft.alertsManagement/smartDetectorAlertRules`;

export const GROUP_RULES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.alertsManagement/smartDetectorAlertRules`;

export const RULE_PROPERTIES: AlertRuleProperties = {
  state: "Enabled",
  severity: "Sev3",
  frequency: "PT5M",
  detector: { id: "VMMemoryLeak" },
  scope: [`/subscriptions/${SUB_ID}/resourceGroups/MyVms/providers/Microsoft.Compute/virtualMachines/vm1`],
  actionGroups: {
    groupIds: [
      `/subscriptions/${SUB_ID}/resourcegroups/MyActionGroups/providers/microsoft.insights/actionGroups/MyActionGroup`,
    ],
  },
  description: "Sample smart detector alert rule description",
  throttling: { duration: "PT20M" },
};

export const ALERT_RULE: AlertRule = {
  id: RULE_PATH,
  location: "global",
  name: RULE_NAME,
  tags: {},
  type: "Microsoft.AlertsManagement/smartDetectorAlertRules",
  properties: RULE_PROPERTIES,
};

export const DISABLED_RULE: AlertRule = {
  id: `${RULE_PATH}-second`,
  location: "global",
  name: "MySecondAlertRule",
  tags: {},
  type: "Microsoft.AlertsManagement/smartDetectorAlertRules",
  properties: {
    state: "Disabled",
    severity: "Sev2",
    frequency: "PT15M",
    detector: { id: "VMMemoryLeak" },
    scope: [`/subscriptions/${SUB_ID}/resourceGroups/MyVms/providers/Microsoft.Compute/virtualMachines/vm2`],
    actionGroups: { groupIds: RULE_PROPERTIES.actionGroups.groupIds },
    description: "Sample smart detector alert rule description",
  },
};

export const RULES_LIST: AlertRulesList = {
  value: [ALERT_RULE, DISABLED_RULE],
};

export const PAGED_RULES_LIST: AlertRulesList = {
  value: [ALERT_RULE],
  nextLink: "https://management.azure.com/subscriptions/page2",
};

export const ERROR_RESPONSE = { code: "NotFound", message: "The alert rule was not found." };

export const RULE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  alertRuleName: RULE_NAME,
} as const;
