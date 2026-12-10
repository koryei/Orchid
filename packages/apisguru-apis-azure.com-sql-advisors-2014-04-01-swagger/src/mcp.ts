import { z } from "zod";
import { ApiError, SqlAdvisorsClient, type Advisor, type AdvisorListResult } from "./client";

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

/** Semantic MCP server exposing every operation of the SQL advisors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-advisors-2014-04-01-swagger";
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
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const advisorNameSchema = z.string().min(1).describe("The name of the advisor.");

const advisorPropertiesSchema = z
  .object({
    advisorStatus: z
      .enum(["GA", "PublicPreview", "LimitedPublicPreview", "PrivatePreview"])
      .optional()
      .describe("The status of availability of this advisor to customers."),
    autoExecuteValue: z
      .enum(["Enabled", "Disabled", "Default"])
      .describe("The auto-execute status of this advisor."),
    lastChecked: z
      .string()
      .optional()
      .describe("The time when the current resource was analyzed for recommendations."),
    recommendationsStatus: z
      .string()
      .optional()
      .describe("The status of recommendations for this advisor."),
  })
  .strict();

const advisorSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    kind: z.string().optional().describe("Resource kind."),
    location: z.string().optional().describe("Resource location."),
    properties: advisorPropertiesSchema.optional().describe("The advisor properties."),
  })
  .strict();

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const serverAdvisorSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    advisorName: advisorNameSchema,
  })
  .strict();

const serverAdvisorBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    advisorName: advisorNameSchema,
    body: advisorSchema.describe("The requested advisor resource state."),
  })
  .strict();

const databaseScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
  })
  .strict();

const databaseAdvisorSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    advisorName: advisorNameSchema,
  })
  .strict();

const databaseAdvisorBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    advisorName: advisorNameSchema,
    body: advisorSchema.describe("The requested advisor resource state."),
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
export function createMcpTools(client: SqlAdvisorsClient): readonly McpTool[] {
  return [
    {
      name: "server_advisors_list_by_server",
      description: "Gets a list of server advisors.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors",
      operationId: "ServerAdvisors_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<AdvisorListResult> =>
            client.listServerAdvisors(parsed.resourceGroupName, parsed.serverName, {
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "server_advisors_get",
      description: "Gets a server advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      operationId: "ServerAdvisors_Get",
      inputSchema: serverAdvisorSchema,
      handler: (input) =>
        run(
          serverAdvisorSchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.getServerAdvisor(parsed.resourceGroupName, parsed.serverName, parsed.advisorName, {
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "server_advisors_update",
      description: "Updates a server advisor.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      operationId: "ServerAdvisors_Update",
      inputSchema: serverAdvisorBodySchema,
      handler: (input) =>
        run(
          serverAdvisorBodySchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.updateServerAdvisor(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.advisorName,
              parsed.body,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "server_advisors_create_or_update",
      description: "Creates or updates a server advisor.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      operationId: "ServerAdvisors_CreateOrUpdate",
      inputSchema: serverAdvisorBodySchema,
      handler: (input) =>
        run(
          serverAdvisorBodySchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.createOrUpdateServerAdvisor(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.advisorName,
              parsed.body,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "database_advisors_list_by_database",
      description: "Returns a list of database advisors.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors",
      operationId: "DatabaseAdvisors_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<AdvisorListResult> =>
            client.listDatabaseAdvisors(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "database_advisors_get",
      description: "Returns details of a database advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
      operationId: "DatabaseAdvisors_Get",
      inputSchema: databaseAdvisorSchema,
      handler: (input) =>
        run(
          databaseAdvisorSchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.getDatabaseAdvisor(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.advisorName,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "database_advisors_create_or_update",
      description: "Creates or updates a database advisor.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
      operationId: "DatabaseAdvisors_CreateOrUpdate",
      inputSchema: databaseAdvisorBodySchema,
      handler: (input) =>
        run(
          databaseAdvisorBodySchema,
          input,
          async (parsed): Promise<Advisor> =>
            client.createOrUpdateDatabaseAdvisor(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.advisorName,
              parsed.body,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlAdvisorsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlAdvisorsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlAdvisorsClient());
