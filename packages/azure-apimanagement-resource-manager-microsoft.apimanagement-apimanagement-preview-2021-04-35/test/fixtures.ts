import type { QuotaCounterCollection, QuotaCounterContract } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const COUNTER_KEY = "ba";
export const PERIOD_KEY = "0_P3Y6M4DT12H30M5S";

export const QUOTA_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/quotas/${COUNTER_KEY}`;
export const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/${PERIOD_KEY}`;

export const QUOTA_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
export const QUOTA_PERIOD_TEMPLATE = `${QUOTA_TEMPLATE}/periods/{quotaPeriodKey}`;

export const QUOTA_COUNTER: QuotaCounterContract = {
  counterKey: COUNTER_KEY,
  periodEndTime: "2018-02-08T16:54:40Z",
  periodKey: PERIOD_KEY,
  periodStartTime: "2014-08-04T04:24:35Z",
  value: { callsCount: 0, kbTransferred: 2.5625 },
};

export const QUOTA_PAGE: QuotaCounterCollection = {
  count: 1,
  nextLink: "",
  value: [
    {
      counterKey: COUNTER_KEY,
      periodEndTime: "2018-02-08T16:54:40Z",
      periodKey: PERIOD_KEY,
      periodStartTime: "2014-08-04T04:24:35Z",
      value: { callsCount: 5, kbTransferred: 2.5830078125 },
    },
  ],
};

export const NEXT_PAGE: QuotaCounterCollection = {
  count: 2,
  nextLink: "https://management.azure.com/next-page",
  value: [{ ...QUOTA_COUNTER, counterKey: "counter-2" }],
};

export const COUNTER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  quotaCounterKey: COUNTER_KEY,
} as const;

export const PERIOD_PARAMS = { ...COUNTER_PARAMS, quotaPeriodKey: PERIOD_KEY } as const;

export const QUOTA_BODY = { properties: { callsCount: 3, kbTransferred: 1.5 } } as const;
