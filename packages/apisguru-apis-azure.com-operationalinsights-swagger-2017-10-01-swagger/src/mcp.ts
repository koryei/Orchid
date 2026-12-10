import { z } from "zod";
import {
  LogAnalyticsClient,
  ApiError,
  type QueryResults,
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

/** Semantic MCP server exposing every operation of the Log Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-operationalinsights-swagger-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const QUERY_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/query";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group name must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group to get. The name is case insensitive.");
const workspaceNameSchema = z.string().min(1).describe("Name of the Log Analytics workspace.");
const querySchema = z
  .string()
  .min(1)
  .describe(
    "The Analytics query. Learn more about the Analytics query syntax at https://azure.microsoft.com/documentation/articles/app-insights-analytics-reference/"
  );
const timespanSchema = z
  .string()
  .min(1)
  .describe(
    "Optional. The timespan over which to query data as an ISO8601 time period value. Applied in addition to any timespan specified in the query expression."
  );
const workspacesSchema = z
  .array(z.string().min(1))
  .describe("Workspace IDs to include in cross-workspace queries.");

const queryGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    query: querySchema,
    timespan: timespanSchema.optional(),
  })
  .strict();

const queryExecuteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    query: querySchema,
    timespan: timespanSchema.optional(),
    workspaces: workspacesSchema.optional(),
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
export function createMcpTools(client: LogAnalyticsClient): readonly McpTool[] {
  return [
    {
      name: "query_get",
      description:
        "Executes an Analytics query for data supplied through the query string parameters.",
      method: "GET",
      path: QUERY_PATH,
      operationId: "Query_Get",
      inputSchema: queryGetSchema,
      handler: (input) =>
        run(
          queryGetSchema,
          input,
          async (parsed): Promise<QueryResults> =>
            client.queryGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.workspaceName, {
              query: parsed.query,
              timespan: parsed.timespan,
            })
        ),
    },
    {
      name: "query_execute",
      description:
        "Executes an Analytics query for data supplied as a JSON body, optionally across multiple workspaces.",
      method: "POST",
      path: QUERY_PATH,
      operationId: "Query_Execute",
      inputSchema: queryExecuteSchema,
      handler: (input) =>
        run(
          queryExecuteSchema,
          input,
          async (parsed): Promise<QueryResults> =>
            client.queryExecute(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.workspaceName,
              {
                query: parsed.query,
                timespan: parsed.timespan,
                workspaces: parsed.workspaces,
              }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LogAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LogAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LogAnalyticsClient());
