import { z } from "zod";
import { SqlRenameDatabaseClient, type ClientOptions } from "./client.js";

const resourceMoveDefinitionSchema = z
  .object({
    id: z.string().min(1).describe("The target ID for the resource."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const databaseName = z.string().min(1).describe("The name of the database to rename.");

export const DatabasesRenameInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    databaseName,
    body: resourceMoveDefinitionSchema.describe(
      "The resource move definition for renaming this database."
    ),
  })
  .strict();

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
  const client = new SqlRenameDatabaseClient(options);
  return [
    {
      name: "sql_databases_rename",
      description: "Renames a database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/move",
      operationId: "Databases_Rename",
      inputSchema: DatabasesRenameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesRenameInput.parse(input);
        await client.renameDatabase(parsed);
        return { renamed: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
