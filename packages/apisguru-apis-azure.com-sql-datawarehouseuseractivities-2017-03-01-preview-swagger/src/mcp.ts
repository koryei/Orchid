import { z } from "zod";
import {
  ApiError,
  SqlDataWarehouseUserActivitiesClient,
  type DataWarehouseUserActivities,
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

/** Semantic MCP server exposing every operation of the data warehouse user activities API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-datawarehouseuseractivities-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/dataWarehouseUserActivities/{dataWarehouseUserActivityName}";

const getUserActivitiesSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription ID."),
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group that contains the resource."),
    serverName: z.string().min(1).describe("The name of the server."),
    databaseName: z.string().min(1).describe("The name of the database."),
    dataWarehouseUserActivityName: z
      .enum(["current"])
      .describe("The activity name of the data warehouse."),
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
export function createMcpTools(
  client: SqlDataWarehouseUserActivitiesClient
): readonly McpTool[] {
  return [
    {
      name: "data_warehouse_user_activities_get",
      description:
        "Gets the user activities of a data warehouse, including the count of running and suspended queries.",
      method: "GET",
      path: PATH,
      operationId: "DataWarehouseUserActivities_Get",
      inputSchema: getUserActivitiesSchema,
      handler: (input) =>
        run(
          getUserActivitiesSchema,
          input,
          async (parsed): Promise<DataWarehouseUserActivities> =>
            client.getUserActivities(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlDataWarehouseUserActivitiesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new SqlDataWarehouseUserActivitiesClient()
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlDataWarehouseUserActivitiesClient());
