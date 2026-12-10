import { z } from "zod";
import {
  ApiError,
  SqlServersClient,
  type Server,
  type ServerListResult,
  type ServerUpdate,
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

/** Semantic MCP server exposing every operation of the Azure SQL servers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-servers-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");

const serverPropertiesSchema = z
  .object({
    administratorLogin: z
      .string()
      .optional()
      .describe("Administrator username for the server, only settable on creation."),
    administratorLoginPassword: z
      .string()
      .optional()
      .describe("The administrator login password (required for server creation)."),
    externalAdministratorLogin: z
      .string()
      .optional()
      .describe("Display name of the Azure Active Directory admin of this server."),
    externalAdministratorSid: z
      .string()
      .optional()
      .describe("Object ID of the Azure Active Directory admin of this server."),
    fullyQualifiedDomainName: z
      .string()
      .optional()
      .describe("The fully qualified domain name of the server."),
    state: z.string().optional().describe("The state of the server: Ready or Disabled."),
    version: z.string().optional().describe("The version of the server: 2.0 or 12.0."),
  })
  .strict();

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a map of string keys to string values.");

const serverUpdateBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: serverPropertiesSchema.optional().describe("The properties of the server."),
    tags: tagsSchema,
  })
  .strict();

const serverBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().min(1).describe("Resource location, for example japaneast."),
    tags: tagsSchema,
    kind: z
      .string()
      .optional()
      .describe("Kind of SQL server, metadata used by the Azure portal experience."),
    properties: serverPropertiesSchema.optional().describe("The properties of the server."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const byResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const serverKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const serverWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: serverBodySchema.describe("The required parameters for creating or updating a server."),
  })
  .strict();

const serverWithUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: serverUpdateBodySchema.describe("The required parameters for updating a server."),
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
export function createMcpTools(client: SqlServersClient): readonly McpTool[] {
  return [
    {
      name: "servers_list",
      description:
        "Returns every Azure SQL server of a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers",
      operationId: "Servers_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ServerListResult> => client.listServers(parsed.subscriptionId)
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description:
        "Returns the Azure SQL servers inside one resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(
          byResourceGroupSchema,
          input,
          async (parsed): Promise<ServerListResult> =>
            client.listServersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "servers_delete",
      description:
        "Deletes an Azure SQL server and everything it hosts (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Delete",
      inputSchema: serverKeySchema,
      handler: (input) =>
        run(serverKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteServer(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName
          );
          return null;
        }),
    },
    {
      name: "servers_get",
      description:
        "Gets one Azure SQL server by resource group and name (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Get",
      inputSchema: serverKeySchema,
      handler: (input) =>
        run(
          serverKeySchema,
          input,
          async (parsed): Promise<Server> =>
            client.getServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "servers_update",
      description:
        "Updates an existing Azure SQL server, for example its tags or administrator password (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Update",
      inputSchema: serverWithUpdateSchema,
      handler: (input) =>
        run(
          serverWithUpdateSchema,
          input,
          async (parsed): Promise<Server> =>
            client.updateServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body as ServerUpdate
            )
        ),
    },
    {
      name: "servers_create_or_update",
      description:
        "Creates a new Azure SQL server or replaces an existing one; location is required (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_CreateOrUpdate",
      inputSchema: serverWithBodySchema,
      handler: (input) =>
        run(
          serverWithBodySchema,
          input,
          async (parsed): Promise<Server> =>
            client.createOrUpdateServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body as Server
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlServersClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlServersClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlServersClient());
