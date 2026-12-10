import { z } from "zod";
import {
  ApiError,
  SqlServersClient,
  type CheckNameAvailabilityResponse,
  type LongRunningResult,
  type Server,
  type ServerListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-sql-servers-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");

const privateEndpointPropertySchema = z
  .object({ id: z.string().optional().describe("Resource id of the private endpoint.") })
  .strict();

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionsRequired: z.enum(["None"]).optional().describe("The actions required for private link service connection."),
    description: z.string().describe("The private link service connection description."),
    status: z
      .enum(["Approved", "Pending", "Rejected", "Disconnected"])
      .describe("The private link service connection status."),
  })
  .strict();

const privateEndpointConnectionPropertiesSchema = z
  .object({
    privateEndpoint: privateEndpointPropertySchema.optional(),
    privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema.optional(),
    provisioningState: z
      .enum(["Approving", "Ready", "Dropping", "Failed", "Rejecting"])
      .optional()
      .describe("State of the private endpoint connection."),
  })
  .strict();

const serverPrivateEndpointConnectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    properties: privateEndpointConnectionPropertiesSchema.optional(),
  })
  .strict();

const serverPropertiesSchema = z
  .object({
    administratorLogin: z
      .string()
      .optional()
      .describe("Administrator username for the server. Once created it cannot be changed."),
    administratorLoginPassword: z
      .string()
      .optional()
      .describe("The administrator login password (required for server creation)."),
    fullyQualifiedDomainName: z.string().optional().describe("The fully qualified domain name of the server."),
    privateEndpointConnections: z
      .array(serverPrivateEndpointConnectionSchema)
      .optional()
      .describe("List of private endpoint connections on a server."),
    state: z.string().optional().describe("The state of the server."),
    version: z.string().optional().describe("The version of the server."),
  })
  .strict();

const resourceIdentitySchema = z
  .object({
    principalId: z.string().optional().describe("The Azure Active Directory principal id."),
    tenantId: z.string().optional().describe("The Azure Active Directory tenant id."),
    type: z
      .enum(["SystemAssigned"])
      .optional()
      .describe("The identity type. Set this to 'SystemAssigned' to create and assign a principal."),
  })
  .strict();

const serverSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    identity: resourceIdentitySchema.optional(),
    kind: z.string().optional().describe("Kind of sql server."),
    properties: serverPropertiesSchema.optional(),
  })
  .strict();

const serverUpdateSchema = z
  .object({
    properties: serverPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const checkNameAvailabilityRequestSchema = z
  .object({
    name: z.string().min(1).describe("The name to validate."),
    type: z.literal("Microsoft.Sql/servers").describe("The resource type the name is checked against."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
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

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: checkNameAvailabilityRequestSchema.describe("The name availability request parameters."),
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
      name: "servers_check_name_availability",
      description: "Determines whether a SQL server resource can be created with the specified name.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability",
      operationId: "Servers_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResponse> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "servers_list",
      description: "Gets a list of all servers in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers",
      operationId: "Servers_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ServerListResult> =>
          client.listServers(parsed.subscriptionId)
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Gets a list of servers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ServerListResult> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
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
        run(serverKeySchema, input, async (parsed): Promise<LongRunningResult> =>
          client.deleteServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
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
        run(serverKeySchema, input, async (parsed): Promise<Server> =>
          client.getServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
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
        run(updateSchema, input, async (parsed): Promise<Server | LongRunningResult> =>
          client.updateServer(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.body
          )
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
        run(createOrUpdateSchema, input, async (parsed): Promise<Server | LongRunningResult> =>
          client.createOrUpdateServer(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.body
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
