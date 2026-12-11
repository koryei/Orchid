import type { QuotaCounterCollection, QuotaCounterContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const COUNTER_KEY = "calls";
export const PERIOD_KEY = "2023-03-01T00:00:00Z";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const QUOTA_TEMPLATE = `${SERVICE_TEMPLATE}/quotas/{quotaCounterKey}`;
export const PERIOD_TEMPLATE = `${QUOTA_TEMPLATE}/periods/{quotaPeriodKey}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const QUOTA_PATH = `${SERVICE_PATH}/quotas/${COUNTER_KEY}`;
export const PERIOD_PATH = `${QUOTA_PATH}/periods/${encodeURIComponent(PERIOD_KEY)}`;

export const QUOTA_COLLECTION: QuotaCounterCollection = {
  count: 1,
  value: [
    {
      counterKey: COUNTER_KEY,
      periodKey: PERIOD_KEY,
      periodStartTime: "2023-03-01T00:00:00Z",
      periodEndTime: "2023-03-01T00:01:00Z",
      value: { callsCount: 42, kbTransferred: 1.5, lastUpdated: "2023-03-01T00:00:30Z" },
    },
  ],
};

export const PERIOD_CONTRACT: QuotaCounterContract = {
  counterKey: COUNTER_KEY,
  periodKey: PERIOD_KEY,
  periodStartTime: "2023-03-01T00:00:00Z",
  periodEndTime: "2023-03-01T00:01:00Z",
  value: { callsCount: 7, kbTransferred: 0.25, lastUpdated: "2023-03-01T00:00:10Z" },
};

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const COUNTER_PARAMS = { ...SERVICE_PARAMS, quotaCounterKey: COUNTER_KEY } as const;

export const PERIOD_PARAMS = { ...COUNTER_PARAMS, quotaPeriodKey: PERIOD_KEY } as const;

export const UPDATE_BODY = { properties: { callsCount: 0, kbTransferred: 0 } } as const;
