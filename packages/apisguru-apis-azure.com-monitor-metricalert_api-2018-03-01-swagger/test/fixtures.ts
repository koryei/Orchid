import type {
  MetricAlertProperties,
  MetricAlertResource,
  MetricAlertResourceCollection,
  MetricAlertResourcePatch,
  MetricAlertStatusCollection,
} from "../src/client";

export const SUB_ID = "14ddf0c5-77c5-4b53-84f6-e1fa43ad68f7";
export const RESOURCE_GROUP = "gigtest";
export const RULE_NAME = "chiricutin";
export const STATUS_NAME =
  "cmVzb3VyY2VJZD0vc3Vic2NyaXB0aW9ucy8xNGRkZjBjNS03N2M1LTRiNTMtODRmNi1lMWZhNDNhZDY4Zjc";

const VM_SCOPE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/gigwadme`;

export const ALERT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/metricAlerts/${RULE_NAME}`;

export const SUBSCRIPTION_ALERTS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Insights/metricAlerts`;

export const GROUP_ALERTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/metricAlerts`;

export const STATUS_PATH = `${ALERT_PATH}/status`;

export const STATUS_BY_NAME_PATH = `${STATUS_PATH}/${STATUS_NAME}`;

export const RULE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  ruleName: RULE_NAME,
} as const;

export const ALERT_PROPERTIES: MetricAlertProperties = {
  enabled: true,
  description: "This is the description of the rule1",
  severity: 3,
  evaluationFrequency: "Pt1m",
  windowSize: "Pt15m",
  scopes: [VM_SCOPE],
  criteria: {
    "odata.type": "Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria",
    allOf: [
      {
        criterionType: "StaticThresholdCriterion",
        name: "High_CPU_80",
        metricName: "\\Processor(_Total)\\% Processor Time",
        timeAggregation: "Average",
        operator: "GreaterThan",
        threshold: 80.5,
        dimensions: [{ name: "ApiName", operator: "Include", values: ["GetBlob"] }],
      },
    ],
  },
  actions: [
    {
      actionGroupId: `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/microsoft.insights/notificationgroups/group2`,
      webhookProperties: { key11: "value11", key12: "value12" },
    },
  ],
  autoMitigate: false,
};

export const METRIC_ALERT: MetricAlertResource = {
  id: ALERT_PATH,
  location: "global",
  name: RULE_NAME,
  type: "Microsoft.Insights/metricAlerts",
  tags: { environment: "test" },
  properties: ALERT_PROPERTIES,
};

export const DISABLED_PROPERTIES: MetricAlertProperties = {
  ...ALERT_PROPERTIES,
  enabled: false,
};

export const ALERT_PATCH: MetricAlertResourcePatch = {
  properties: DISABLED_PROPERTIES,
  tags: { environment: "test" },
};

export const PATCHED_ALERT: MetricAlertResource = {
  ...METRIC_ALERT,
  properties: DISABLED_PROPERTIES,
};

export const SECOND_ALERT: MetricAlertResource = {
  id: `${ALERT_PATH}-second`,
  location: "global",
  name: "highcpu",
  type: "Microsoft.Insights/metricAlerts",
  properties: {
    ...ALERT_PROPERTIES,
    severity: 4,
    description: "Med cpu alert",
    criteria: {
      "odata.type": "Microsoft.Azure.Monitor.MultipleResourceMultipleMetricCriteria",
      allOf: [
        {
          criterionType: "DynamicThresholdCriterion",
          name: "High_CPU_80",
          metricName: "Percentage CPU",
          timeAggregation: "Average",
          operator: "GreaterOrLessThan",
          alertSensitivity: "Medium",
          failingPeriods: { numberOfEvaluationPeriods: 4, minFailingPeriodsToAlert: 4 },
        },
      ],
    },
  },
};

export const ALERTS_COLLECTION: MetricAlertResourceCollection = {
  value: [METRIC_ALERT, SECOND_ALERT],
};

export const STATUS_COLLECTION: MetricAlertStatusCollection = {
  value: [
    {
      id: ALERT_PATH,
      name: STATUS_NAME,
      type: "Microsoft.Insights/metricAlerts/status",
      properties: {
        dimensions: { resourceId: VM_SCOPE },
        status: "Healthy",
        timestamp: "2018-01-17T20:17:25.6293237Z",
      },
    },
  ],
};

export const ERROR_RESPONSE = { code: "BadRequest", message: "The request was invalid." };
