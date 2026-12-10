import { z } from "zod";
import {
  ApiError,
  MetricBaselineClient,
  type BaselineResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Metric Baseline API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-baseline_api-2017-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource: subscriptions/{subscriptionName}/resourceGroups/{resourceGroupName}/providers/{providerName}/{resourceName}."
  );
const metricNameSchema = z.string().min(1).describe("The name of the metric to retrieve the baseline for.");

const getBaselineSchema = z
  .object({
    resourceUri: resourceUriSchema,
    metricName: metricNameSchema,
    timespan: z
      .string()
      .optional()
      .describe("The timespan of the query, 'startDateTime_ISO/endDateTime_ISO'."),
    interval: z.string().optional().describe("The interval (i.e. timegrain) of the query, e.g. PT1H."),
    aggregation: z.string().optional().describe("The aggregation type of the metric."),
    sensitivities: z
      .string()
      .optional()
      .describe("The list of sensitivities (comma separated) to retrieve, e.g. Low,Medium."),
    resultType: z
      .enum(["Data", "Metadata"])
      .optional()
      .describe("Allows retrieving only metadata of the baseline. On data request all information is retrieved."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MetricBaselineClient): readonly McpTool[] {
  return [
    {
      name: "metric_baseline_get",
      description: "Gets the baseline values for a specific metric of an Azure resource.",
      method: "GET",
      path: "/{resourceUri}/providers/microsoft.insights/baseline/{metricName}",
      operationId: "MetricBaseline_Get",
      inputSchema: getBaselineSchema,
      handler: (input) =>
        run(
          getBaselineSchema,
          input,
          async (parsed): Promise<BaselineResponse> =>
            client.getBaseline({
              resourceUri: parsed.resourceUri,
              metricName: parsed.metricName,
              timespan: parsed.timespan,
              interval: parsed.interval,
              aggregation: parsed.aggregation,
              sensitivities: parsed.sensitivities,
              resultType: parsed.resultType,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MetricBaselineClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MetricBaselineClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MetricBaselineClient());
