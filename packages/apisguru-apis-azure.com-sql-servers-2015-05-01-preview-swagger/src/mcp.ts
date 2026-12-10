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

const SERVER_NAME = "apisguru-apis-azure.com-sql-servers-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");

const serverPropertiesSchema: z.ZodType<Server["properties"]> = z
  .object({
    administratorLogin: z
      .string()
      .optional()
      .describe("Administrator username for the server. Once created it cannot be changed."),
    administratorLoginPassword: z
      .string()
      .optional()
      .describe("The administrator login password (required for server creation)."),
    fullyQualifiedDomainName: z
      .string()
      .optional()
      .describe("The fully qualified domain name of the server."),
    state: z.string().optional().describe("The state of the server."),
    version: z.string().optional().describe("The version of the server."),
  })
  .strict();

const identitySchema: z.ZodType<Server["identity"]> = z
  .object({
    principalId: z.string().optional().describe("The Azure Active Directory principal id."),
    tenantId: z.string().optional().describe("The Azure Active Directory tenant id."),
    type: z
      .enum(["SystemAssigned"])
      .optional()
      .describe("The identity type. Set to 'SystemAssigned' to create and assign an AAD principal."),
  })
  .strict();

const serverSchema: z.ZodType<Server> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    kind: z.string().optional().describe("Kind of sql server."),
    identity: identitySchema.optional().describe("Azure Active Directory identity configuration."),
    properties: serverPropertiesSchema.optional().describe("The properties of a server."),
  })
  .strict();

const serverUpdateSchema: z.ZodType<ServerUpdate> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: serverPropertiesSchema.optional().describe("The properties of a server."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const serverKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: serverSchema.describe("The requested server resource state."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: serverUpdateSchema.describe("The requested server resource state."),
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
export function createMcpTools(client: SqlServersClient): readonly McpTool[] {
  return [
    {
      name: "servers_list",
      description: "Gets a list of all servers in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers",
      operationId: "Servers_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ServerListResult> => client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Gets a list of servers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<ServerListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "servers_get",
      description: "Gets a server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Get",
      inputSchema: serverKeySchema,
      handler: (input) =>
        run(
          serverKeySchema,
          input,
          async (parsed): Promise<Server> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "servers_create_or_update",
      description: "Creates or updates a server.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Server> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body
            )
        ),
    },
    {
      name: "servers_update",
      description: "Updates a server.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Server> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body
            )
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes a server.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      operationId: "Servers_Delete",
      inputSchema: serverKeySchema,
      handler: (input) =>
        run(serverKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
          return null;
        }),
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
