import type { PagedReportCollection, PagedRequestReportCollection } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";

export const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const BY_API_PATH = `${SERVICE_ROOT}/reports/byApi`;
export const BY_GEO_PATH = `${SERVICE_ROOT}/reports/byGeo`;
export const BY_OPERATION_PATH = `${SERVICE_ROOT}/reports/byOperation`;
export const BY_PRODUCT_PATH = `${SERVICE_ROOT}/reports/byProduct`;
export const BY_REQUEST_PATH = `${SERVICE_ROOT}/reports/byRequest`;
export const BY_SUBSCRIPTION_PATH = `${SERVICE_ROOT}/reports/bySubscription`;
export const BY_TIME_PATH = `${SERVICE_ROOT}/reports/byTime`;
export const BY_USER_PATH = `${SERVICE_ROOT}/reports/byUser`;

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
};

/** Substitute the fixture values into an OpenAPI path template. */
export function resolvePath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string) => PATH_VALUES[key] ?? match);
}

export const FILTER = "timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'";

export const BASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  filter: FILTER,
} as const;

export const REPORT_PAGE: PagedReportCollection = {
  count: 1,
  nextLink: "",
  value: [
    {
      apiId: "/apis/57a03a13e4bbd5119c8b19e9",
      apiTimeAvg: 1015.7607923076923,
      bandwidth: 11019,
      callCountBlocked: 1,
      callCountSuccess: 13,
      callCountTotal: 14,
      interval: "PT15M",
      name: "httpbin",
      timestamp: "2017-06-03T00:15:00Z",
    },
  ],
};

export const GEO_PAGE: PagedReportCollection = {
  nextLink: "",
  value: [{ country: "US", region: "WA", zip: "98052", callCountTotal: 14, bandwidth: 11019 }],
};

export const REQUEST_PAGE: PagedRequestReportCollection = {
  count: 1,
  value: [
    {
      apiId: "/apis/5931a75ae4bbd512a88c680b",
      apiRegion: "East Asia",
      method: "GET",
      responseCode: 404,
      requestId: "63e7119c-26aa-433c-96d7-f6f3267ff52f",
      timestamp: "2017-06-03T00:17:00.1649134Z",
      url: "https://apimService1.azure-api.net/echo/resource?param1=sample",
    },
  ],
};
