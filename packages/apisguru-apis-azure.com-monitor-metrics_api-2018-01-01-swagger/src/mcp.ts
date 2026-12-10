import { z } from "zod";
import { MonitorMetricsClient, type ClientOptions } from "./client.js";

const resourceUri = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, for example subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Storage/storageAccounts/{account}."
  );

export const MetricsListInput = z
  .object({
    resourceUri,
    timespan: z
      .string()
      .min(1)
      .optional()
      .describe("The timespan of the query: 'startDateTime_ISO/endDateTime_ISO'."),
    interval: z.string().min(1).optional().describe("The interval (timegrain) of the query, e.g. PT1M."),
    metricnames: z.string().min(1).optional().describe("The names of the metrics (comma separated) to retrieve."),
    aggregation: z
      .string()
      .min(1)
      .optional()
      .describe("The list of aggregation types (comma separated) to retrieve, e.g. Average,count."),
    top: z.number().int().positive().optional().describe("The maximum number of records to retrieve."),
    orderby: z
      .string()
      .min(1)
      .optional()
      .describe("The aggregation to sort by and its direction, e.g. 'Average asc'. Only one order allowed."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("The $filter expression reducing the set of metric data returned, e.g. \"BlobType eq '*'\"."),
    resultType: z
      .enum(["Data", "Metadata"])
      .optional()
      .describe("Reduces the set of data collected: 'Data' for metric values, 'Metadata' for metric metadata."),
    metricnamespace: z.string().min(1).optional().describe("Metric namespace to query metric definitions for."),
  })
  .strict();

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
  const client = new MonitorMetricsClient(options);
  return [
    {
      name: "monitor_metrics_list",
      description:
        "Lists the metric values (or metric metadata when resultType is Metadata) for an Azure resource.",
      method: "GET",
      path: "/{resourceUri}/providers/microsoft.insights/metrics",
      operationId: "Metrics_List",
      inputSchema: MetricsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MetricsListInput.parse(input);
        return client.listMetrics(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
