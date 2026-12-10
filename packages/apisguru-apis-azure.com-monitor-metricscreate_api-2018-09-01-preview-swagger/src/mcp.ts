import { z } from "zod";
import {
  ApiError,
  AzureMetricsClient,
  type AzureMetricsDocument,
  type AzureMetricsResult,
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

/** Semantic MCP server exposing every operation of the Azure Metrics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-metricscreate_api-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const METRICS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProvider}/{resourceTypeName}/{resourceName}/metrics";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription id.");
const resourceGroupNameSchema = z.string().min(1).describe("The ARM resource group name.");
const resourceProviderSchema = z.string().min(1).describe("The ARM resource provider name.");
const resourceTypeNameSchema = z.string().min(1).describe("The ARM resource type name.");
const resourceNameSchema = z.string().min(1).describe("The ARM resource name.");

const timeSeriesSchema = z
  .object({
    dimValues: z.array(z.string()).optional().describe("Dimension values of the time series."),
    min: z.number().describe("Minimum value observed in the series."),
    max: z.number().describe("Maximum value observed in the series."),
    sum: z.number().describe("Sum of the values observed in the series."),
    count: z.number().int().describe("Number of samples aggregated into the series."),
  })
  .strict();

const baseDataSchema = z
  .object({
    namespace: z.string().min(1).describe("Metric namespace."),
    metric: z.string().min(1).describe("Metric name."),
    dimNames: z.array(z.string()).optional().describe("Optional list of dimension names."),
    series: z.array(timeSeriesSchema).min(1).describe("Time series payload."),
  })
  .strict();

const metricsDocumentSchema: z.ZodType<AzureMetricsDocument> = z
  .object({
    time: z.string().min(1).describe("Timestamp of the metric document (ISO 8601)."),
    data: z
      .object({
        baseData: baseDataSchema.describe("Base metric data."),
      })
      .strict(),
  })
  .strict();

const createMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProvider: resourceProviderSchema,
    resourceTypeName: resourceTypeNameSchema,
    resourceName: resourceNameSchema,
    body: metricsDocumentSchema.describe("The Azure metrics document json payload."),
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
export function createMcpTools(client: AzureMetricsClient): readonly McpTool[] {
  return [
    {
      name: "metrics_create",
      description:
        "Posts metric values for an Azure resource to the Azure metrics publish endpoint.",
      method: "POST",
      path: METRICS_PATH,
      operationId: "Metrics_Create",
      inputSchema: createMetricsSchema,
      handler: (input) =>
        run(
          createMetricsSchema,
          input,
          async (parsed): Promise<AzureMetricsResult> =>
            client.createMetrics(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                resourceProvider: parsed.resourceProvider,
                resourceTypeName: parsed.resourceTypeName,
                resourceName: parsed.resourceName,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AzureMetricsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AzureMetricsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AzureMetricsClient());
