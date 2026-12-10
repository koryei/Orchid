import { z } from "zod";
import {
  ApiError,
  OPERATIONS_PATH,
  OrchidClient,
  SUBSCRIBER_USAGE_AGGREGATES_PATH,
  UPDATE_ENCRYPTION_PATH,
  type ClientOptions,
  type OperationList,
  type UsageAggregatePage,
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

/** Semantic MCP server exposing every operation of the Commerce Admin provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version, defaults to 2015-06-01-preview");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials identifying the Azure subscription, for example a UUID");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionField,
  })
  .strict();

const subscriberUsageAggregatesListSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    reportedStartTime: z
      .string()
      .min(1)
      .describe("The reported start time (inclusive), ISO-8601 date-time"),
    reportedEndTime: z
      .string()
      .min(1)
      .describe("The reported end time (exclusive), ISO-8601 date-time"),
    aggregationGranularity: z.string().optional().describe("The aggregation granularity"),
    subscriberId: z.string().optional().describe("The tenant subscription identifier"),
    continuationToken: z.string().optional().describe("The continuation token"),
    apiVersion: apiVersionField,
  })
  .strict();

const updateEncryptionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "operations_list",
      description:
        "Returns the list of supported REST operations " + `from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriber_usage_aggregates_list",
      description:
        "Gets a collection of SubscriberUsageAggregates, which are UsageAggregates from users, " +
        `from GET ${SUBSCRIBER_USAGE_AGGREGATES_PATH}.`,
      method: "GET",
      path: SUBSCRIBER_USAGE_AGGREGATES_PATH,
      operationId: "SubscriberUsageAggregates_List",
      inputSchema: subscriberUsageAggregatesListSchema,
      handler: (input) =>
        run(subscriberUsageAggregatesListSchema, input, (parsed): Promise<UsageAggregatePage> =>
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
    {
      name: "update_encryption",
      description:
        "Updates the encryption used to protect data in storage " +
        `via POST ${UPDATE_ENCRYPTION_PATH}.`,
      method: "POST",
      path: UPDATE_ENCRYPTION_PATH,
      operationId: "UpdateEncryption",
      inputSchema: updateEncryptionSchema,
      handler: (input) =>
        run(updateEncryptionSchema, input, async (parsed): Promise<string> => {
          await client.updateEncryption({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return "updated";
        }),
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
