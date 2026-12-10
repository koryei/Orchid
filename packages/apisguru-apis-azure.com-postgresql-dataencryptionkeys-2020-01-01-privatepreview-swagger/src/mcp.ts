import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServerKey,
  type ServerKeyListResult,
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

/** Semantic MCP server exposing every operation of the PostgreSQL keys API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger";
const SERVER_VERSION = "2020-01-01-privatepreview";
const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .optional()
  .describe("Resource group containing the PostgreSQL server (defaults to the client one)");
const serverName = z
  .string()
  .min(1)
  .optional()
  .describe("PostgreSQL server name (defaults to the client one)");
const keyName = z.string().min(1).describe("The name of the PostgreSQL Server key");
const serverKey = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: z.string().optional(),
    properties: z
      .object({
        creationDate: z.string().optional(),
        serverKeyType: z.enum(["AzureKeyVault"]),
        uri: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
const keySchema = z.object({ subscriptionId, resourceGroupName, serverName, keyName }).strict();
const createSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, keyName, body: serverKey })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "server_keys_list_by_instance",
      description: "Gets a list of Server keys for a PostgreSQL server.",
      method: "GET",
      path: KEYS_PATH,
      operationId: "ServerKeys_ListByInstance",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ServerKeyListResult> =>
          client.listServerKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
          })
        ),
    },
    {
      name: "server_keys_get",
      description: "Gets a PostgreSQL Server key.",
      method: "GET",
      path: `${KEYS_PATH}/{keyName}`,
      operationId: "ServerKeys_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<ServerKey> =>
          client.getServerKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            keyName: parsed.keyName,
          })
        ),
    },
    {
      name: "server_keys_create_or_update",
      description: "Creates or updates a PostgreSQL Server key.",
      method: "PUT",
      path: `${KEYS_PATH}/{keyName}`,
      operationId: "ServerKeys_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ServerKey> =>
          client.createOrUpdateServerKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            keyName: parsed.keyName,
            body: parsed.body as ServerKey,
          })
        ),
    },
    {
      name: "server_keys_delete",
      description: "Deletes the PostgreSQL Server key with the given name.",
      method: "DELETE",
      path: `${KEYS_PATH}/{keyName}`,
      operationId: "ServerKeys_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<void> => {
          await client.deleteServerKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            keyName: parsed.keyName,
          });
        }),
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
