import { z } from "zod";
import {
  ApiError,
  MetricDefinitionsClient,
  type MetricDefinitionCollection,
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

/** Semantic MCP server exposing every operation of the metric definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-metricdefinitions_api-2017-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const METRIC_DEFINITIONS_PATH = "/{resourceUri}/providers/microsoft.insights/metricDefinitions";

const listMetricDefinitionsSchema = z
  .object({
    resourceUri: z
      .string()
      .min(1)
      .describe(
        "Fully qualified Azure Resource Manager identifier of the resource, for example /subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Web/sites/{name}."
      ),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version; defaults to 2017-05-01-preview."),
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
export function createMcpTools(client: MetricDefinitionsClient): readonly McpTool[] {
  return [
    {
      name: "metric_definitions_list",
      description:
        "Lists the metric definitions available for an Azure resource, including units, aggregation types, dimensions and retention time grains.",
      method: "GET",
      path: METRIC_DEFINITIONS_PATH,
      operationId: "MetricDefinitions_List",
      inputSchema: listMetricDefinitionsSchema,
      handler: (input) =>
        run(
          listMetricDefinitionsSchema,
          input,
          async (parsed): Promise<MetricDefinitionCollection> =>
            client.listMetricDefinitions({
              resourceUri: parsed.resourceUri,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MetricDefinitionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MetricDefinitionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MetricDefinitionsClient());
