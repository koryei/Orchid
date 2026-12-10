/**
 * Semantic MCP server for Amazon SageMaker Metrics (2022-09-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SageMakerMetricsClient,
  type BatchPutMetricsRequest,
  type JsonObject,
} from "./client";

const experimentEntityNameSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9](-*[a-zA-Z0-9]){0,119}$/)
  .describe("The name of the Trial Component to associate with the metrics.");

const metricNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/.+/)
  .describe("The name of the metric.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("The time that the metric was recorded (ISO-8601 date-time).");

const stepSchema = z
  .number()
  .int()
  .min(0)
  .describe("The metric step (epoch).");

const valueSchema = z.number().describe("The metric value.");

const rawMetricDataSchema = z
  .object({
    MetricName: metricNameSchema,
    Timestamp: timestampSchema,
    Step: stepSchema.optional(),
    Value: valueSchema,
  })
  .describe("The raw metric data to associate with the resource.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SageMakerMetricsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SageMakerMetricsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SageMakerMetricsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SageMakerMetricsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SageMakerMetricsClient {
  if (sharedClient === null) {
    sharedClient = new SageMakerMetricsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SageMakerMetricsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchPutMetrics",
    description:
      "Used to ingest training metrics into SageMaker. These metrics can be visualized in SageMaker Studio and retrieved with the GetMetrics API.",
    method: "PUT",
    path: "/BatchPutMetrics",
    inputSchema: z.object({
      TrialComponentName: experimentEntityNameSchema,
      MetricData: z
        .array(rawMetricDataSchema)
        .min(1)
        .max(10)
        .describe("A list of raw metric values to put."),
    }),
    handler: (input, client) => client.batchPutMetrics(input as BatchPutMetricsRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SageMakerMetricsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
