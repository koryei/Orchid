import type { QuotaCounterCollection, QuotaCounterContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const QUOTA_COUNTER_KEY = "quota-counter-a";
export const QUOTA_PERIOD_KEY = "period-2024-01";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const QUOTAS_TEMPLATE = `${SERVICE_TEMPLATE}/quotas/{quotaCounterKey}`;
export const QUOTA_PERIOD_TEMPLATE = `${QUOTAS_TEMPLATE}/{quotaPeriodKey}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const QUOTAS_PATH = `${SERVICE_PATH}/quotas/${QUOTA_COUNTER_KEY}`;
export const QUOTA_PERIOD_PATH = `${QUOTAS_PATH}/${QUOTA_PERIOD_KEY}`;

export const QUOTA_COUNTER: QuotaCounterContract = {
  counterKey: QUOTA_COUNTER_KEY,
  periodKey: QUOTA_PERIOD_KEY,
  periodStartTime: "2024-01-01T00:00:00Z",
  periodEndTime: "2024-02-01T00:00:00Z",
  callsCount: 42,
  kbTransferred: 12.5,
};

export const QUOTA_COUNTERS: QuotaCounterCollection = {
  count: 1,
  value: [QUOTA_COUNTER],
};

export const QUOTA_PAYLOAD = {
  callsCount: 7,
  kbTransferred: 1.25,
};
