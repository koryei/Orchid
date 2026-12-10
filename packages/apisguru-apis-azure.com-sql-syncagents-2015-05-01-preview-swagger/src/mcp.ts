import { z } from "zod";
import {
  ApiError,
  SyncAgentsClient,
  type SyncAgent,
  type SyncAgentKeyProperties,
  type SyncAgentLinkedDatabaseListResult,
  type SyncAgentListResult,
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

/** Semantic MCP server exposing every operation of the sync agents API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-syncagents-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server on which the sync agent is hosted.");
const syncAgentNameSchema = z.string().min(1).describe("The name of the sync agent.");

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const syncAgentScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    syncAgentName: syncAgentNameSchema,
  })
  .strict();

const syncAgentPropertiesSchema = z
  .object({
    expiryTime: z.string().optional().describe("Expiration time of the sync agent version."),
    isUpToDate: z.boolean().optional().describe("If the sync agent version is up to date."),
    lastAliveTime: z.string().optional().describe("Last alive time of the sync agent."),
    name: z.string().optional().describe("Name of the sync agent."),
    state: z.string().optional().describe("State of the sync agent."),
    syncDatabaseId: z
      .string()
      .optional()
      .describe("ARM resource id of the sync database in the sync agent."),
    version: z.string().optional().describe("Version of the sync agent."),
  })
  .strict();

const syncAgentSchema: z.ZodType<SyncAgent> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: syncAgentPropertiesSchema
      .optional()
      .describe("Properties of an Azure SQL Database sync agent."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    syncAgentName: syncAgentNameSchema,
    body: syncAgentSchema.describe("The requested sync agent resource state."),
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
export function createMcpTools(client: SyncAgentsClient): readonly McpTool[] {
  return [
    {
      name: "sync_agents_list_by_server",
      description: "Lists sync agents in a server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents",
      operationId: "SyncAgents_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<SyncAgentListResult> => client.listByServer(parsed)
        ),
    },
    {
      name: "sync_agents_delete",
      description: "Deletes a sync agent.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents/{syncAgentName}",
      operationId: "SyncAgents_Delete",
      inputSchema: syncAgentScopeSchema,
      handler: (input) =>
        run(syncAgentScopeSchema, input, async (parsed) => {
          const result = await client.deleteAgent(parsed);
          return { status: result.status };
        }),
    },
    {
      name: "sync_agents_get",
      description: "Gets a sync agent.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents/{syncAgentName}",
      operationId: "SyncAgents_Get",
      inputSchema: syncAgentScopeSchema,
      handler: (input) =>
        run(
          syncAgentScopeSchema,
          input,
          async (parsed): Promise<SyncAgent> => client.get(parsed)
        ),
    },
    {
      name: "sync_agents_create_or_update",
      description: "Creates or updates a sync agent.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents/{syncAgentName}",
      operationId: "SyncAgents_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<SyncAgent> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                syncAgentName: parsed.syncAgentName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "sync_agents_generate_key",
      description: "Generates a sync agent key.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents/{syncAgentName}/generateKey",
      operationId: "SyncAgents_GenerateKey",
      inputSchema: syncAgentScopeSchema,
      handler: (input) =>
        run(
          syncAgentScopeSchema,
          input,
          async (parsed): Promise<SyncAgentKeyProperties> => client.generateKey(parsed)
        ),
    },
    {
      name: "sync_agents_list_linked_databases",
      description: "Lists databases linked to a sync agent.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents/{syncAgentName}/linkedDatabases",
      operationId: "SyncAgents_ListLinkedDatabases",
      inputSchema: syncAgentScopeSchema,
      handler: (input) =>
        run(
          syncAgentScopeSchema,
          input,
          async (parsed): Promise<SyncAgentLinkedDatabaseListResult> =>
            client.listLinkedDatabases(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SyncAgentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SyncAgentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SyncAgentsClient());
