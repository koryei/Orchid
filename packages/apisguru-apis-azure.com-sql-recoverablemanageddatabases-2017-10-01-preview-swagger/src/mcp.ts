import { z } from "zod";
import {
  ApiError,
  RecoverableManagedDatabasesClient,
  type RecoverableManagedDatabase,
  type RecoverableManagedDatabaseListResult,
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

/** Semantic MCP server exposing every operation of the recoverable managed databases API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-recoverablemanageddatabases-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );
const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance.");
const recoverableDatabaseNameSchema = z.string().min(1).describe("The name of the recoverable managed database.");

const listByInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    recoverableDatabaseName: recoverableDatabaseNameSchema,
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
export function createMcpTools(client: RecoverableManagedDatabasesClient): readonly McpTool[] {
  return [
    {
      name: "recoverable_managed_databases_list_by_instance",
      description: "Gets a list of recoverable managed databases.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/recoverableDatabases",
      operationId: "RecoverableManagedDatabases_ListByInstance",
      inputSchema: listByInstanceSchema,
      handler: (input) =>
        run(
          listByInstanceSchema,
          input,
          async (parsed): Promise<RecoverableManagedDatabaseListResult> =>
            client.listByInstance(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName
            )
        ),
    },
    {
      name: "recoverable_managed_databases_get",
      description: "Gets a recoverable managed database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/recoverableDatabases/{recoverableDatabaseName}",
      operationId: "RecoverableManagedDatabases_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<RecoverableManagedDatabase> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.recoverableDatabaseName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RecoverableManagedDatabasesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RecoverableManagedDatabasesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RecoverableManagedDatabasesClient());
