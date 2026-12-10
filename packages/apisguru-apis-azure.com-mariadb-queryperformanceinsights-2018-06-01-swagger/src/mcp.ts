import { z } from "zod";
import {
  MariaDbQueryPerformanceInsightsClient,
  type ClientOptions,
  type QueryStatisticScope,
  type QueryIdScope,
  type ServerScope,
  type WaitStatisticsScope,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");
const serverName = z.string().min(1).describe("The name of the server.");
const queryIds = z
  .array(z.string().min(1))
  .min(1)
  .describe("The query identifiers.");
const queryId = z.string().min(1).describe("The Query-Store query identifier.");
const queryStatisticId = z.string().min(1).describe("The Query Statistic identifier.");
const waitStatisticsId = z.string().min(1).describe("The Wait Statistic identifier.");

const topQueryStatisticsInputProperties = z
  .object({
    aggregationFunction: z.string().min(1).describe("Aggregation function name."),
    aggregationWindow: z.string().min(1).describe("Aggregation interval type in ISO 8601 format."),
    numberOfTopQueries: z.number().int().describe("Max number of top queries to return."),
    observationEndTime: z.string().min(1).describe("Observation end time."),
    observationStartTime: z.string().min(1).describe("Observation start time."),
    observedMetric: z.string().min(1).describe("Observed metric name."),
  })
  .strict();

export const TopQueryStatisticsInputSchema = z
  .object({
    properties: topQueryStatisticsInputProperties,
  })
  .strict();

const waitStatisticsInputProperties = z
  .object({
    aggregationWindow: z.string().min(1).describe("Aggregation interval type in ISO 8601 format."),
    observationEndTime: z.string().min(1).describe("Observation end time."),
    observationStartTime: z.string().min(1).describe("Observation start time."),
  })
  .strict();

export const WaitStatisticsInputSchema = z
  .object({
    properties: waitStatisticsInputProperties,
  })
  .strict();

const serverScope = { subscriptionId, resourceGroupName, serverName };

export const QueryTextsListByServerInput = z.object({ ...serverScope, queryIds }).strict();
export const QueryTextsGetInput = z.object({ ...serverScope, queryId }).strict();
export const TopQueryStatisticsListByServerInput = z
  .object({ ...serverScope, body: TopQueryStatisticsInputSchema })
  .strict();
export const TopQueryStatisticsGetInput = z.object({ ...serverScope, queryStatisticId }).strict();
export const WaitStatisticsListByServerInput = z
  .object({ ...serverScope, body: WaitStatisticsInputSchema })
  .strict();
export const WaitStatisticsGetInput = z.object({ ...serverScope, waitStatisticsId }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MariaDbQueryPerformanceInsightsClient(options);
  return [
    {
      name: "mariadb_queryperformanceinsights_query_texts_list_by_server",
      description: "Retrieve the Query-Store query texts for specified queryIds.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts",
      operationId: "QueryTexts_ListByServer",
      inputSchema: QueryTextsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QueryTextsListByServerInput.parse(input);
        return client.listQueryTexts(parsed);
      },
    },
    {
      name: "mariadb_queryperformanceinsights_query_texts_get",
      description: "Retrieve the Query-Store query texts for the queryId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts/{queryId}",
      operationId: "QueryTexts_Get",
      inputSchema: QueryTextsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QueryTextsGetInput.parse(input);
        return client.getQueryText(parsed);
      },
    },
    {
      name: "mariadb_queryperformanceinsights_top_query_statistics_list_by_server",
      description: "Retrieve the Query-Store top queries for specified metric and aggregation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics",
      operationId: "TopQueryStatistics_ListByServer",
      inputSchema: TopQueryStatisticsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TopQueryStatisticsListByServerInput.parse(input);
        return client.listTopQueryStatistics(parsed);
      },
    },
    {
      name: "mariadb_queryperformanceinsights_top_query_statistics_get",
      description: "Retrieve the query statistic for specified identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics/{queryStatisticId}",
      operationId: "TopQueryStatistics_Get",
      inputSchema: TopQueryStatisticsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TopQueryStatisticsGetInput.parse(input);
        return client.getTopQueryStatistic(parsed);
      },
    },
    {
      name: "mariadb_queryperformanceinsights_wait_statistics_list_by_server",
      description: "Retrieve wait statistics for specified aggregation window.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics",
      operationId: "WaitStatistics_ListByServer",
      inputSchema: WaitStatisticsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WaitStatisticsListByServerInput.parse(input);
        return client.listWaitStatistics(parsed);
      },
    },
    {
      name: "mariadb_queryperformanceinsights_wait_statistics_get",
      description: "Retrieve wait statistics for specified identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics/{waitStatisticsId}",
      operationId: "WaitStatistics_Get",
      inputSchema: WaitStatisticsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WaitStatisticsGetInput.parse(input);
        return client.getWaitStatistic(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export type {
  QueryIdScope,
  QueryStatisticScope,
  ServerScope,
  WaitStatisticsScope,
};
