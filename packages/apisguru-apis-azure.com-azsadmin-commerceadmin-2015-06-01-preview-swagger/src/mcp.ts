import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type UsageAggregatePage } from "./client";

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

/** Semantic MCP server exposing every operation of the Commerce Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-commerceadmin-2015-06-01-preview-swagger";
const SERVER_VERSION = "2015.6.1";
const USAGE_AGGREGATES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Commerce/subscriberUsageAggregates";

const subscriberUsageAggregatesListSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription")
      .optional(),
    reportedStartTime: z
      .string()
      .datetime({ offset: true })
      .describe("The reported start time (inclusive), ISO-8601 date-time"),
    reportedEndTime: z
      .string()
      .datetime({ offset: true })
      .describe("The reported end time (exclusive), ISO-8601 date-time"),
    aggregationGranularity: z
      .string()
      .min(1)
      .optional()
      .describe("The aggregation granularity, e.g. Hourly or Daily"),
    subscriberId: z.string().min(1).optional().describe("The tenant subscription identifier"),
    continuationToken: z.string().min(1).optional().describe("The continuation token"),
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
      .optional()
      .describe("Client API version, e.g. 2015-06-01-preview"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscriber_usage_aggregates_list",
      description:
        "Gets a collection of SubscriberUsageAggregates, which are UsageAggregates from direct tenants, from GET " +
        `${USAGE_AGGREGATES_PATH}?api-version=2015-06-01-preview.`,
      method: "GET",
      path: USAGE_AGGREGATES_PATH,
      operationId: "SubscriberUsageAggregates_List",
      inputSchema: subscriberUsageAggregatesListSchema,
      handler: (input) =>
        run(
          subscriberUsageAggregatesListSchema,
          input,
          async (parsed): Promise<UsageAggregatePage> =>
            client.subscriberUsageAggregatesList({
              subscriptionId: parsed.subscriptionId,
              reportedStartTime: parsed.reportedStartTime,
              reportedEndTime: parsed.reportedEndTime,
              aggregationGranularity: parsed.aggregationGranularity,
              subscriberId: parsed.subscriberId,
              continuationToken: parsed.continuationToken,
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
