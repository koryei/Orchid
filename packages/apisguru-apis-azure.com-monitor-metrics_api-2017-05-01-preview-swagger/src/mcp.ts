import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetricsResponse,
  type ResultType,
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

/** Semantic MCP server exposing every operation of the Monitor Metrics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-metrics_api-2017-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const METRICS_PATH = "/{resourceUri}/providers/microsoft.insights/metrics";

const metricsListSchema = z
  .object({
    resourceUri: z
      .string()
      .min(1)
      .describe(
        "The identifier of the resource, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Storage/storageAccounts/{name}/blobServices/default"
      ),
    timespan: z
      .string()
      .min(1)
      .optional()
      .describe("The timespan of the query as 'startDateTime_ISO/endDateTime_ISO'"),
    interval: z.string().min(1).optional().describe("The interval (i.e. timegrain) of the query, e.g. PT1M"),
    metric: z.string().min(1).optional().describe("The name of the metric to retrieve"),
    aggregation: z
      .string()
      .min(1)
      .optional()
      .describe("The list of aggregation types (comma separated) to retrieve"),
    top: z
      .number()
      .int()
      .optional()
      .describe("The maximum number of records to retrieve; valid only if $filter is specified"),
    orderBy: z
      .string()
      .min(1)
      .optional()
      .describe("The aggregation to use for sorting results and the direction of the sort, e.g. 'sum asc'"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter used to reduce the set of metric data returned"),
    resultType: z
      .enum(["Data", "Metadata"])
      .optional()
      .describe("Reduces the set of data collected"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version query parameter, e.g. 2017-05-01-preview"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "metrics_list",
      description:
        "Lists the metric values for a resource from GET " +
        `${METRICS_PATH}. Supports timespan, interval, metric, aggregation, $top, $orderby, $filter and resultType.`,
      method: "GET",
      path: METRICS_PATH,
      operationId: "Metrics_List",
      inputSchema: metricsListSchema,
      handler: (input) =>
        run(metricsListSchema, input, async (parsed): Promise<MetricsResponse> =>
          client.metricsList({
            resourceUri: parsed.resourceUri,
            timespan: parsed.timespan,
            interval: parsed.interval,
            metric: parsed.metric,
            aggregation: parsed.aggregation,
            top: parsed.top,
            orderBy: parsed.orderBy,
            filter: parsed.filter,
            resultType: parsed.resultType as ResultType | undefined,
            apiVersion: parsed.apiVersion,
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
