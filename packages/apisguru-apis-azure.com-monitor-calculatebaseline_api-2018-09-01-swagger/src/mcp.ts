import { z } from "zod";
import {
  ApiError,
  CalculateBaselineClient,
  type Baseline,
  type CalculateBaselineResponse,
  type TimeSeriesInformation,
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

/** Semantic MCP server exposing every operation of the calculateBaseline API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-calculatebaseline_api-2018-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource: subscriptions/{subscriptionName}/resourceGroups/{resourceGroupName}/providers/{providerName}/{resourceName}."
  );

const timeSeriesInformationSchema: z.ZodType<TimeSeriesInformation> = z
  .object({
    sensitivities: z
      .array(z.string())
      .describe("The list of sensitivities for calculating the baseline."),
    values: z.array(z.number()).describe("The metric values to calculate the baseline."),
    timestamps: z
      .array(z.string())
      .optional()
      .describe("The array of timestamps of the baselines in ISO 8601 format."),
  })
  .strict();

const calculateBaselineSchema = z
  .object({
    resourceUri: resourceUriSchema,
    body: timeSeriesInformationSchema.describe(
      "Information that need to be specified to calculate a baseline on a time series."
    ),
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
export function createMcpTools(client: CalculateBaselineClient): readonly McpTool[] {
  return [
    {
      name: "metric_baseline_calculate_baseline",
      description: "Lists the baseline values for a resource.",
      method: "POST",
      path: "/{resourceUri}/providers/microsoft.insights/calculatebaseline",
      operationId: "MetricBaseline_CalculateBaseline",
      inputSchema: calculateBaselineSchema,
      handler: (input) =>
        run(
          calculateBaselineSchema,
          input,
          async (parsed): Promise<CalculateBaselineResponse> =>
            client.calculateBaseline(parsed.resourceUri, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CalculateBaselineClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CalculateBaselineClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CalculateBaselineClient());

/** Re-exported baseline shape for MCP consumers. */
export type { Baseline };
