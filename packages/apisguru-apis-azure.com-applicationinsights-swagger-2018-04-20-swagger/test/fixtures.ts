import type { EventsResults, MetricsResult, QueryResults } from "../src/client";

export const SUB_ID = "c512b59c-4005-40e2-b13d-ac29cfb46af4";
export const RESOURCE_GROUP = "test-rg";
export const APP_NAME = "azure-insights";
export const API_VERSION = "2018-04-20";

export const APP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}";

export const APP_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/components/${APP_NAME}`;

export const APP_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  applicationName: APP_NAME,
} as const;

export const METADATA_XML =
  '<?xml version="1.0" encoding="utf-8"?><edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"></edmx:Edmx>';

export const EVENTS: EventsResults = {
  "@odata.context": `https://api.applicationinsights.io/v1/apps/DEMO_APP/events/$metadata#traces`,
  value: [
    {
      id: "dc76df01-0141-11e8-9894-e3e7c1eeabad",
      timestamp: "2018-01-24T20:04:32.243Z",
      type: "trace",
      count: 1,
      ai: { appId: "cf58dcfd-0683-487c-bc84-048789bca8e5", appName: "fabrikamprod" },
      client: { city: "London", countryOrRegion: "United Kingdom", type: "PC" },
      trace: { message: "New Request Received", severityLevel: 0 },
      operation: { id: "HPFy1bNlyQ0=", name: "GET /FabrikamProd/Employees/Create" },
    },
  ],
};

export const SINGLE_EVENT: EventsResults = {
  "@odata.context": `https://api.applicationinsights.io/v1/apps/DEMO_APP/events/traces/$metadata#traces`,
  value: [
    {
      id: "dc76df01-0141-11e8-9894-e3e7c1eeabad",
      type: "trace",
      trace: { message: "New Request Received", severityLevel: 0 },
    },
  ],
};

export const METRIC_METADATA: Record<string, unknown> = {
  metrics: { "requests/count": { displayName: "Server requests", defaultAggregation: "sum" } },
  dimensions: { "client/city": { displayName: "City" } },
};

export const METRIC: MetricsResult = {
  value: {
    start: "2016-01-01T02:00:00.000Z",
    end: "2016-01-03T02:00:00.000Z",
    interval: "P1D",
    segments: [{ start: "2016-01-01T02:00:00.000Z", end: "2016-01-02T02:00:00.000Z" }],
  },
};

export const QUERY_RESULT: QueryResults = {
  tables: [
    {
      name: "PrimaryResult",
      columns: [
        { name: "timestamp", type: "datetime" },
        { name: "name", type: "string" },
      ],
      rows: [["2018-02-01T17:33:09.788Z", "GET Reports/Index"]],
    },
  ],
};

export const ERROR_BODY = {
  error: {
    code: "BadArgumentError",
    message: "The request had some invalid properties",
    innererror: { code: "SemanticError", message: "Query could not be parsed" },
  },
};
