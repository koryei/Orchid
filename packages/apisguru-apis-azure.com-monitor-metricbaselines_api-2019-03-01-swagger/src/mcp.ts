import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetricBaselinesResponse,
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

/** Semantic MCP server exposing every operation of the Metric Baselines API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-metricbaselines_api-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const baselinesListSchema = z
  .object({
    resourceUri: z
      .string()
      .min(1)
      .describe(
        "The identifier of the resource, e.g. subscriptions/<id>/resourceGroups/<rg>/providers/Microsoft.Compute/virtualMachines/vm1"
      ),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-03-01"),
    metricnames: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated metric names to retrieve"),
    metricnamespace: z
      .string()
      .min(1)
      .optional()
      .describe("Metric namespace to query metric definitions for"),
    timespan: z
      .string()
      .min(1)
      .optional()
      .describe("Timespan of the query as startDateTime_ISO/endDateTime_ISO"),
    interval: z.string().min(1).optional().describe("The interval (timegrain) of the query, e.g. PT1H"),
    aggregation: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated aggregation types to retrieve"),
    sensitivities: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated sensitivities to retrieve, e.g. Low,Medium"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("The $filter expression used to reduce the set of metric data returned"),
    resultType: z
      .enum(["Data", "Metadata"])
      .optional()
      .describe("Allows retrieving only metadata of the baseline (Metadata) or all data (Data)"),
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "baselines_list",
      description:
        "Lists the metric baseline values for a resource from GET /{resourceUri}/providers/microsoft.insights/metricBaselines.",
      method: "GET",
      path: "/{resourceUri}/providers/microsoft.insights/metricBaselines",
      operationId: "Baselines_List",
      inputSchema: baselinesListSchema,
      handler: (input) =>
        run(baselinesListSchema, input, async (parsed): Promise<MetricBaselinesResponse> =>
          client.listMetricBaselines({
            resourceUri: parsed.resourceUri,
            apiVersion: parsed.apiVersion,
            metricnames: parsed.metricnames,
            metricnamespace: parsed.metricnamespace,
            timespan: parsed.timespan,
            interval: parsed.interval,
            aggregation: parsed.aggregation,
            sensitivities: parsed.sensitivities,
            filter: parsed.filter,
            resultType: parsed.resultType,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
