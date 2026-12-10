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

/** Semantic MCP server exposing every operation of the MariaDB keys RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-dataencryptionkeys-2020-01-01-privatepreview-swagger";
const SERVER_VERSION = "0.0.1";

const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys";
const KEY_PATH = `${KEYS_PATH}/{keyName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );

const serverNameSchema = z.string().min(1).describe("The name of the server");

const keyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the MariaDB Server key, e.g. someVault_someKey_01234567890123456789012345678901");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2020-01-01-privatepreview");

const serverKeyPropertiesSchema = z
  .object({
    creationDate: z.string().optional().describe("The key creation date."),
    serverKeyType: z.enum(["AzureKeyVault"]).describe("The key type like 'AzureKeyVault'."),
    uri: z.string().optional().describe("The URI of the key."),
  })
  .strict();

const serverKeySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    kind: z.string().optional().describe("Kind of encryption protector."),
    properties: serverKeyPropertiesSchema.optional(),
  })
  .strict()
  .describe("A MariaDB Server key resource state.");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const keySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    keyName: keyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    keyName: keyNameSchema,
    apiVersion: apiVersionSchema,
    body: serverKeySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Gets a list of Server keys from GET ${KEYS_PATH}.`,
      method: "GET",
      path: KEYS_PATH,
      operationId: "ServerKeys_ListByInstance",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<ServerKeyListResult> =>
            client.serverKeysListByInstance({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "server_keys_get",
      description: `Gets a MariaDB Server key from GET ${KEY_PATH}.`,
      method: "GET",
      path: KEY_PATH,
      operationId: "ServerKeys_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(
          keySchema,
          input,
          async (parsed): Promise<ServerKey> =>
            client.serverKeysGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              keyName: parsed.keyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "server_keys_create_or_update",
      description: `Creates or updates a MariaDB Server key via PUT ${KEY_PATH}.`,
      method: "PUT",
      path: KEY_PATH,
      operationId: "ServerKeys_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ServerKey | undefined> =>
            client.serverKeysCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              keyName: parsed.keyName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "server_keys_delete",
      description: `Deletes the MariaDB Server key with the given name via DELETE ${KEY_PATH}.`,
      method: "DELETE",
      path: KEY_PATH,
      operationId: "ServerKeys_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<void> => {
          await client.serverKeysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            keyName: parsed.keyName,
            apiVersion: parsed.apiVersion,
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
