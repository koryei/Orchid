import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServerKey,
  type ServerKeyListResult,
  type ServerKeyType,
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

/** Semantic MCP server exposing every operation of the Azure SQL Server Keys API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-serverkeys-2015-05-01-preview-swagger";
const SERVER_VERSION = "2015-05-01-preview";

const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/keys";
const KEY_PATH = `${KEYS_PATH}/{keyName}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the server."),
};

const keyNameSchema = z
  .string()
  .min(1)
  .describe("The server key name, formatted as 'vault_key_version'.");

const scopeSchema = z.object(scopeShape).strict();

const keySchema = z.object({ ...scopeShape, keyName: keyNameSchema }).strict();

const serverKeyPropertiesSchema = z
  .object({
    creationDate: z.string().optional().describe("The server key creation date."),
    serverKeyType: z
      .enum(["ServiceManaged", "AzureKeyVault"])
      .describe("The server key type like 'ServiceManaged', 'AzureKeyVault'."),
    subregion: z.string().optional().describe("Subregion of the server key."),
    thumbprint: z.string().optional().describe("Thumbprint of the server key."),
    uri: z.string().optional().describe("The URI of the server key."),
  })
  .strict();

const serverKeySchema = z
  .object({
    kind: z.string().optional().describe("Kind of encryption protector."),
    properties: serverKeyPropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({ ...scopeShape, keyName: keyNameSchema, serverKey: serverKeySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : JSON.stringify(data);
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

function toServerKey(input: {
  kind?: string | undefined;
  properties?:
    | {
        creationDate?: string | undefined;
        serverKeyType: ServerKeyType;
        subregion?: string | undefined;
        thumbprint?: string | undefined;
        uri?: string | undefined;
      }
    | undefined;
}): ServerKey {
  const key: ServerKey = {
    ...(input.kind === undefined ? {} : { kind: input.kind }),
    ...(input.properties === undefined ? {} : { properties: input.properties }),
  };
  return key;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "server_keys_list_by_server",
      description: "Gets a list of server keys for an Azure SQL server (GET on the keys collection).",
      method: "GET",
      path: KEYS_PATH,
      operationId: "ServerKeys_ListByServer",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<ServerKeyListResult> =>
          client.listByServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
          })
        ),
    },
    {
      name: "server_keys_delete",
      description: "Deletes the server key with the given name from an Azure SQL server.",
      method: "DELETE",
      path: KEY_PATH,
      operationId: "ServerKeys_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<null> => {
          await client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            parsed.keyName
          );
          return null;
        }),
    },
    {
      name: "server_keys_get",
      description: "Gets a server key by name from an Azure SQL server.",
      method: "GET",
      path: KEY_PATH,
      operationId: "ServerKeys_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<ServerKey> =>
          client.get(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            parsed.keyName
          )
        ),
    },
    {
      name: "server_keys_create_or_update",
      description: "Creates or updates a server key on an Azure SQL server (PUT on the key resource).",
      method: "PUT",
      path: KEY_PATH,
      operationId: "ServerKeys_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ServerKey> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            parsed.keyName,
            toServerKey(parsed.serverKey)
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
