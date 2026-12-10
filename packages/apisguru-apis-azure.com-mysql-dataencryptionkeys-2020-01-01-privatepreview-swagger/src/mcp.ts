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

/** Semantic MCP server exposing every operation of the MySQL Server Keys API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-dataencryptionkeys-2020-01-01-privatepreview-swagger";
const SERVER_VERSION = "2020-01-01-privatepreview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The resource group that contains the MySQL server");
const serverName = z.string().min(1).describe("The MySQL server name");
const keyName = z
  .string()
  .min(1)
  .describe("The server key name, e.g. someVault_someKey_01234567890123456789012345678901");

const serverKeyProperties = z
  .object({
    creationDate: z.string().optional().describe("The key creation date (read only)"),
    serverKeyType: z.enum(["AzureKeyVault"]).describe("The key type, only 'AzureKeyVault' is supported"),
    uri: z.string().optional().describe("The URI of the key"),
  })
  .strict();

const serverKey = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: z.string().optional(),
    properties: serverKeyProperties.optional(),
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
      description:
        "List the encryption keys configured on a MySQL server (GET .../servers/{serverName}/keys), following the x-ms-pageable nextLink contract.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys",
      operationId: "ServerKeys_ListByInstance",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<ServerKeyListResult> =>
            client.listByInstance({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            })
        ),
    },
    {
      name: "server_keys_delete",
      description:
        "Delete the MySQL Server key with the given name (DELETE .../servers/{serverName}/keys/{keyName}); long-running, returns 200, 202 or 204.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
      operationId: "ServerKeys_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<void> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            keyName: parsed.keyName,
          });
        }),
    },
    {
      name: "server_keys_get",
      description: "Get a single MySQL Server key by name (GET .../servers/{serverName}/keys/{keyName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
      operationId: "ServerKeys_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(
          keySchema,
          input,
          async (parsed): Promise<ServerKey> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              keyName: parsed.keyName,
            })
        ),
    },
    {
      name: "server_keys_create_or_update",
      description:
        "Create or update a MySQL Server key pointing at an Azure Key Vault URI (PUT .../servers/{serverName}/keys/{keyName}); long-running, returns 200 or 202.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
      operationId: "ServerKeys_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<ServerKey> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              keyName: parsed.keyName,
              body: parsed.body,
            })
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
