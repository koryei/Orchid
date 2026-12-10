import type { ReportCollection, ReportRecordContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const AGGREGATION = "byApi";
export const API_VERSION = "2016-10-10";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const REPORTS_TEMPLATE = `${SERVICE_TEMPLATE}/reports/{aggregation}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const REPORTS_PATH = `${SERVICE_PATH}/reports/${AGGREGATION}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const REPORT_PARAMS = { ...SERVICE_PARAMS, aggregation: AGGREGATION } as const;

export const REPORT_RECORD: ReportRecordContract = {
  apiId: "/apis/echo-api",
  apiRegion: "West Europe",
  apiTimeAvg: 12.5,
  apiTimeMax: 40,
  apiTimeMin: 3,
  bandwidth: 2048,
  cacheHitCount: 7,
  cacheMissCount: 3,
  callCountBlocked: 1,
  callCountFailed: 2,
  callCountOther: 4,
  callCountSuccess: 93,
  callCountTotal: 100,
  country: "Netherlands",
  interval: 900,
  name: "Echo API",
  operationId: "/apis/echo-api/operations/get-echo",
  productId: "/products/starter",
  region: "West Europe",
  serviceTimeAvg: 8.25,
  serviceTimeMax: 30,
  serviceTimeMin: 2,
  subscriptionId: "/subscriptions/starter",
  timestamp: "2024-05-01T00:00:00Z",
  userId: "/users/ada",
  zip: "1012AB",
};

export const REPORT_COLLECTION: ReportCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next-page?api-version=2016-10-10",
  value: [REPORT_RECORD],
};

export const SECOND_PAGE: ReportCollection = {
  count: 2,
  value: [{ ...REPORT_RECORD, callCountTotal: 50, callCountSuccess: 50, bandwidth: 1024 }],
};
