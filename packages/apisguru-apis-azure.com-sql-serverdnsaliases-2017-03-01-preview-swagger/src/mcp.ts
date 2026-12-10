import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServerDnsAlias,
  type ServerDnsAliasAcquisition,
  type ServerDnsAliasListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Server DNS Aliases API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-serverdnsaliases-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const ALIASES_PATH = `${SERVER_BASE}/dnsAliases`;
const ALIAS_PATH = `${ALIASES_PATH}/{dnsAliasName}`;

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
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the server that the alias is pointing to");

const dnsAliasNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the server DNS alias");

const serverSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const aliasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    dnsAliasName: dnsAliasNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const acquireSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    dnsAliasName: dnsAliasNameSchema,
    oldServerDnsAliasId: z
      .string()
      .min(1)
      .describe("The id of the server alias that will be acquired to point to this server instead"),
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
      name: "server_dns_aliases_list_by_server",
      description: "Gets a list of server DNS aliases for a server.",
      method: "GET",
      path: ALIASES_PATH,
      operationId: "ServerDnsAliases_ListByServer",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<ServerDnsAliasListResult> =>
          client.listByServer(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "server_dns_aliases_get",
      description: "Gets a server DNS alias.",
      method: "GET",
      path: ALIAS_PATH,
      operationId: "ServerDnsAliases_Get",
      inputSchema: aliasSchema,
      handler: (input) =>
        run(aliasSchema, input, async (parsed): Promise<ServerDnsAlias> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              dnsAliasName: parsed.dnsAliasName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "server_dns_aliases_create_or_update",
      description: "Creates a server DNS alias (long running operation).",
      method: "PUT",
      path: ALIAS_PATH,
      operationId: "ServerDnsAliases_CreateOrUpdate",
      inputSchema: aliasSchema,
      handler: (input) =>
        run(aliasSchema, input, async (parsed): Promise<ServerDnsAlias> =>
          client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              dnsAliasName: parsed.dnsAliasName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "server_dns_aliases_delete",
      description: "Deletes the server DNS alias with the given name (long running operation).",
      method: "DELETE",
      path: ALIAS_PATH,
      operationId: "ServerDnsAliases_Delete",
      inputSchema: aliasSchema,
      handler: (input) =>
        run(aliasSchema, input, async (parsed): Promise<null> => {
          await client.deleteAlias(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              dnsAliasName: parsed.dnsAliasName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "server_dns_aliases_acquire",
      description: "Acquires a server DNS alias from another server (long running operation).",
      method: "POST",
      path: `${ALIAS_PATH}/acquire`,
      operationId: "ServerDnsAliases_Acquire",
      inputSchema: acquireSchema,
      handler: (input) =>
        run(acquireSchema, input, async (parsed): Promise<null> => {
          const body: ServerDnsAliasAcquisition = { oldServerDnsAliasId: parsed.oldServerDnsAliasId };
          await client.acquire(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              dnsAliasName: parsed.dnsAliasName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return null;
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
