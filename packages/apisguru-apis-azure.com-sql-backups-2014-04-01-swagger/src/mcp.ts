import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RecoverableDatabase,
  type RecoverableDatabaseListResult,
  type RestorableDroppedDatabase,
  type RestorableDroppedDatabaseListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Database Backup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-backups-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2014-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The name of the server");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The name of the recoverable database");

const restorableDroppedDatabaseIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._, -]+$/)
  .describe("The id of the deleted database in the form of databaseName,deletionTimeInFileTimeFormat");

const serverParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const recoverableDatabaseParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const restorableDroppedDatabaseParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    restorableDroppededDatabaseId: restorableDroppedDatabaseIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "recoverable_databases_list_by_server",
      description: "Gets a list of recoverable databases.",
      method: "GET",
      path: `${SERVER_BASE}/recoverableDatabases`,
      operationId: "RecoverableDatabases_ListByServer",
      inputSchema: serverParamsSchema,
      handler: (input) =>
        run(serverParamsSchema, input, async (parsed): Promise<RecoverableDatabaseListResult> =>
          client.listRecoverableDatabases(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recoverable_databases_get",
      description: "Gets a recoverable database, which is a resource representing a database's geo backup.",
      method: "GET",
      path: `${SERVER_BASE}/recoverableDatabases/{databaseName}`,
      operationId: "RecoverableDatabases_Get",
      inputSchema: recoverableDatabaseParamsSchema,
      handler: (input) =>
        run(recoverableDatabaseParamsSchema, input, async (parsed): Promise<RecoverableDatabase> =>
          client.getRecoverableDatabase(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "restorable_dropped_databases_list_by_server",
      description: "Gets a list of deleted databases that can be restored.",
      method: "GET",
      path: `${SERVER_BASE}/restorableDroppedDatabases`,
      operationId: "RestorableDroppedDatabases_ListByServer",
      inputSchema: serverParamsSchema,
      handler: (input) =>
        run(serverParamsSchema, input, async (parsed): Promise<RestorableDroppedDatabaseListResult> =>
          client.listRestorableDroppedDatabases(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "restorable_dropped_databases_get",
      description: "Gets a deleted database that can be restored.",
      method: "GET",
      path: `${SERVER_BASE}/restorableDroppedDatabases/{restorableDroppededDatabaseId}`,
      operationId: "RestorableDroppedDatabases_Get",
      inputSchema: restorableDroppedDatabaseParamsSchema,
      handler: (input) =>
        run(restorableDroppedDatabaseParamsSchema, input, async (parsed): Promise<RestorableDroppedDatabase> =>
          client.getRestorableDroppedDatabase(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              restorableDroppededDatabaseId: parsed.restorableDroppededDatabaseId,
            },
            { apiVersion: parsed.apiVersion }
          )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
