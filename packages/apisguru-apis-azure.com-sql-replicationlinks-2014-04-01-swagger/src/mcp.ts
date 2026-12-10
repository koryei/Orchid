import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ReplicationLink,
  type ReplicationLinkListResult,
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

/** Semantic MCP server exposing every operation of the replication links API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");
const serverName = z.string().min(1).describe("The name of the SQL server");
const databaseName = z.string().min(1).describe("The name of the database");
const linkId = z.string().min(1).describe("The ID of the replication link");

const databaseScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();

const linkScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, linkId })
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
      name: "replication_links_list_by_database",
      description:
        "Lists a database's replication links via GET on the database replicationLinks collection.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks",
      operationId: "ReplicationLinks_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<ReplicationLinkListResult> => client.listReplicationLinks(parsed)
        ),
    },
    {
      name: "replication_links_delete",
      description:
        "Deletes a database replication link via DELETE on a single replication link. Cannot be done during failover.",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}",
      operationId: "ReplicationLinks_Delete",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.deleteReplicationLink(parsed);
          return undefined;
        }),
    },
    {
      name: "replication_links_get",
      description: "Gets a database replication link via GET on a single replication link.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}",
      operationId: "ReplicationLinks_Get",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(
          linkScopeSchema,
          input,
          async (parsed): Promise<ReplicationLink> => client.getReplicationLink(parsed)
        ),
    },
    {
      name: "replication_links_failover",
      description:
        "Sets which replica database is primary by failing over from the current primary replica database.",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/failover",
      operationId: "ReplicationLinks_Failover",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.failoverReplicationLink(parsed);
          return undefined;
        }),
    },
    {
      name: "replication_links_failover_allow_data_loss",
      description:
        "Sets which replica database is primary by failing over from the current primary replica database. This operation might result in data loss.",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/forceFailoverAllowDataLoss",
      operationId: "ReplicationLinks_FailoverAllowDataLoss",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.failoverAllowDataLossReplicationLink(parsed);
          return undefined;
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
