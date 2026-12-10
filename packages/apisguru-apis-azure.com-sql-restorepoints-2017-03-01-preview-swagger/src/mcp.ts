import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreateDatabaseRestorePointDefinition,
  type RestorePoint,
  type RestorePointListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL restore points API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-restorepoints-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/restorePoints";
const RESTORE_POINT_BASE = `${DATABASE_BASE}/{restorePointName}`;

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
  .describe("Client API version override (defaults to 2017-03-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal"
  );

const serverNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9-]*$/i)
  .describe("The name of the server");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-\w.]+$/)
  .describe("The name of the database");

const restorePointNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the restore point");

const databaseSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const restorePointSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    restorePointName: restorePointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createRestorePointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    parameters: z
      .object({
        restorePointLabel: z.string().min(1).max(256).describe("The restore point label to apply"),
      })
      .strict()
      .describe("The definition for creating the restore point of this database"),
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
      name: "restore_points_list_by_database",
      description: "Gets a list of database restore points.",
      method: "GET",
      path: DATABASE_BASE,
      operationId: "RestorePoints_ListByDatabase",
      inputSchema: databaseSchemaInput,
      handler: (input) =>
        run(databaseSchemaInput, input, async (parsed): Promise<RestorePointListResult> =>
          client.listByDatabase(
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
      name: "restore_points_create",
      description: "Creates a restore point for a data warehouse (long running operation).",
      method: "POST",
      path: DATABASE_BASE,
      operationId: "RestorePoints_Create",
      inputSchema: createRestorePointSchema,
      handler: (input) =>
        run(createRestorePointSchema, input, async (parsed): Promise<RestorePoint> => {
          const body: CreateDatabaseRestorePointDefinition = parsed.parameters;
          return client.create(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "restore_points_delete",
      description: "Deletes a restore point.",
      method: "DELETE",
      path: RESTORE_POINT_BASE,
      operationId: "RestorePoints_Delete",
      inputSchema: restorePointSchemaInput,
      handler: (input) =>
        run(restorePointSchemaInput, input, async (parsed): Promise<null> => {
          await client.delete(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              restorePointName: parsed.restorePointName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "restore_points_get",
      description: "Gets a restore point.",
      method: "GET",
      path: RESTORE_POINT_BASE,
      operationId: "RestorePoints_Get",
      inputSchema: restorePointSchemaInput,
      handler: (input) =>
        run(restorePointSchemaInput, input, async (parsed): Promise<RestorePoint> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              restorePointName: parsed.restorePointName,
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
