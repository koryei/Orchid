/**
 * Semantic MCP server for the Azure Monitor Baseline API (2018-09-01).
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  API_VERSION,
  DEFAULT_BASE_URL,
  MonitorBaselineClient,
  type BaselineQuery,
  type BaselineResponse,
  type ClientConfig,
} from "./client.js";

const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, e.g. subscriptions/{subscriptionName}/resourceGroups/{resourceGroupName}/providers/{providerName}/{resourceName}."
  );

const metricNameSchema = z.string().min(1).describe("The name of the metric to retrieve the baseline for.");

const commonQueryShape = {
  metricNames: z.string().min(1).optional().describe("The names of the metrics (comma separated) to retrieve."),
  timespan: z
    .string()
    .min(1)
    .optional()
    .describe("The timespan of the query in the format 'startDateTime_ISO/endDateTime_ISO'."),
  interval: z
    .string()
    .min(1)
    .optional()
    .describe("The interval (i.e. timegrain) of the query, an ISO 8601 duration such as PT1H."),
  aggregation: z.string().min(1).optional().describe("The aggregation type of the metric to retrieve the baseline for."),
  sensitivities: z.string().min(1).optional().describe("The list of sensitivities (comma separated) to retrieve."),
  resultType: z
    .enum(["Data", "Metadata"])
    .optional()
    .describe("Allows retrieving only metadata of the baseline. On data request all information is retrieved."),
  apiVersion: z.string().min(1).optional().describe(`Client API version. Defaults to ${API_VERSION}.`),
  metricNamespace: z.string().min(1).optional().describe("Metric namespace to query metric definitions for."),
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("Describes a set of dimensions with their concrete values which produce a specific metric's time series."),
};

const baselineInputSchema = z.object({ resourceUri: resourceUriSchema, ...commonQueryShape });

const metricBaselineInputSchema = z.object({
  resourceUri: resourceUriSchema,
  metricName: metricNameSchema,
  ...commonQueryShape,
});

export type BaselineToolInput = z.infer<typeof baselineInputSchema>;
export type MetricBaselineToolInput = z.infer<typeof metricBaselineInputSchema>;

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  method: string;
  path: string;
  operationId: string;
  handler: (input: unknown) => Promise<McpToolResult>;
}

export const BASELINE_PATH = "/{resourceUri}/providers/microsoft.insights/baseline";
export const METRIC_BASELINE_PATH = "/{resourceUri}/providers/microsoft.insights/baseline/{metricName}";

function toResult(payload: BaselineResponse): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(payload) }] };
}

function toErrorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function toQuery(input: BaselineToolInput): BaselineQuery {
  return {
    metricNames: input.metricNames,
    timespan: input.timespan,
    interval: input.interval,
    aggregation: input.aggregation,
    sensitivities: input.sensitivities,
    resultType: input.resultType,
    apiVersion: input.apiVersion,
    metricNamespace: input.metricNamespace,
    filter: input.filter,
  };
}

export const BASELINE_TOOL_NAME = "monitor_baseline_get";
export const METRIC_BASELINE_TOOL_NAME = "monitor_metric_baseline_get";

/** Creates the MCP tool manifest bound to a client configuration. */
export function createMcpTools(config: ClientConfig = {}): McpTool[] {
  const client = new MonitorBaselineClient(config);

  const baselineTool: McpTool = {
    name: BASELINE_TOOL_NAME,
    description: "**Gets the baseline values for a resource**.",
    inputSchema: baselineInputSchema,
    method: "GET",
    path: BASELINE_PATH,
    operationId: "Baseline_Get",
    async handler(rawInput) {
      const input = baselineInputSchema.parse(rawInput);
      try {
        const payload = await client.getBaseline(input.resourceUri, toQuery(input));
        return toResult(payload);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  };

  const metricBaselineTool: McpTool = {
    name: METRIC_BASELINE_TOOL_NAME,
    description: "**Gets the baseline values for a specific metric**.",
    inputSchema: metricBaselineInputSchema,
    method: "GET",
    path: METRIC_BASELINE_PATH,
    operationId: "MetricBaseline_Get",
    async handler(rawInput) {
      const input = metricBaselineInputSchema.parse(rawInput);
      try {
        const payload = await client.getMetricBaseline(input.resourceUri, input.metricName, toQuery(input));
        return toResult(payload);
      } catch (error) {
        return toErrorResult(error);
      }
    },
  };

  return [baselineTool, metricBaselineTool];
}

/** Static MCP tool manifest using the public Azure endpoint. */
export const MCP_TOOLS: McpTool[] = createMcpTools({ baseUrl: DEFAULT_BASE_URL });

export interface McpServerOptions extends ClientConfig {
  name?: string;
  version?: string;
}

export interface McpServer {
  name: string;
  version: string;
  tools: McpTool[];
  listTools: () => Array<{ name: string; description: string; inputSchema: z.ZodType }>;
  callTool: (name: string, args: unknown) => Promise<McpToolResult>;
}

/** Creates a semantic MCP server exposing the baseline tools. */
export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const tools = createMcpTools(options);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: options.name ?? "azure-monitor-baseline",
    version: options.version ?? API_VERSION,
    tools,
    listTools() {
      return tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
    },
    async callTool(name, args) {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(args);
    },
  };
}
