import { z } from "zod";
import { SqlUsagesClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const databaseName = z.string().min(1).describe("The name of the database.");

export const DatabaseUsagesListInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();
export const ServerUsagesListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SqlUsagesClient(options);
  return [
    {
      name: "sql_database_usages_list",
      description: "Returns database usages for an Azure SQL database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/usages",
      operationId: "DatabaseUsages_ListByDatabase",
      inputSchema: DatabaseUsagesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabaseUsagesListInput.parse(input);
        return client.listDatabaseUsages(parsed);
      },
    },
    {
      name: "sql_server_usages_list",
      description: "Returns server usages for an Azure SQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/usages",
      operationId: "ServerUsages_ListByServer",
      inputSchema: ServerUsagesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerUsagesListInput.parse(input);
        return client.listServerUsages(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
