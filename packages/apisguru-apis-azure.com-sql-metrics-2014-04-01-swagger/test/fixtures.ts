import type {
  MetricDefinitionListResult,
  MetricListResult,
} from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlcrudtest-6730";
export const SERVER_NAME = "sqlcrudtest-9007";
export const DATABASE_NAME = "3481";
export const ELASTIC_POOL_NAME = "pool-1";
export const FILTER = "name/value eq 'cpu_percent' and timeGrain eq '00:10:00'";

export const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
export const DATABASE_TEMPLATE = `${SERVER_TEMPLATE}/databases/{databaseName}`;
export const ELASTIC_POOL_TEMPLATE = `${SERVER_TEMPLATE}/elasticPools/{elasticPoolName}`;

export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;
export const DATABASE_PATH = `${SERVER_PATH}/databases/${DATABASE_NAME}`;
export const ELASTIC_POOL_PATH = `${SERVER_PATH}/elasticPools/${ELASTIC_POOL_NAME}`;

export const METRICS: MetricListResult = {
  value: [
    {
      endTime: "2017-06-02T18:55:00Z",
      startTime: "2017-06-02T18:35:00Z",
      timeGrain: "00:10:00",
      unit: "percent",
      name: { localizedValue: "CPU percentage", value: "cpu_percent" },
      metricValues: [
        {
          average: 0,
          count: 1,
          maximum: 0,
          minimum: 0,
          timestamp: "2017-06-02T18:30:01Z",
          total: 0,
        },
      ],
    },
  ],
};

export const METRIC_DEFINITIONS: MetricDefinitionListResult = {
  value: [
    {
      name: { localizedValue: "CPU percentage", value: "cpu_percent" },
      primaryAggregationType: "Average",
      unit: "Percent",
      resourceUri: DATABASE_PATH,
      metricAvailabilities: [{ retention: "P30D", timeGrain: "00:10:00" }],
    },
  ],
};
