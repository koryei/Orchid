import { z } from "zod";
import { SqlClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const databaseName = z.string().min(1).describe("The name of the database.");

const databaseScopeShape = {
  subscriptionId,
  resourceGroupName,
  serverName,
  databaseName,
};

export const ExtensionsListByDatabaseInput = z.object(databaseScopeShape).strict();
export const ExtensionsGetInput = z
  .object({
    ...databaseScopeShape,
    extensionName: z
      .enum(["import"])
      .describe("The name of the extension to get. The only supported value is import."),
  })
  .strict();
export const TransparentDataEncryptionConfigurationsListByDatabaseInput = z
  .object({
    ...databaseScopeShape,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe(
        "A comma separated list of child objects to expand in the response. Possible properties: serviceTierAdvisors, transparentDataEncryption."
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
  const client = new SqlClient(options);
  return [
    {
      name: "sql_extensions_list_by_database",
      description: "Gets database extensions for a database. This API is deprecated and should not be used.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extensions",
      operationId: "Extensions_ListByDatabase",
      inputSchema: ExtensionsListByDatabaseInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExtensionsListByDatabaseInput.parse(input);
        return client.listExtensions(parsed);
      },
    },
    {
      name: "sql_extensions_get",
      description: "Gets a database extension. This API is deprecated and should not be used.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extensions/{extensionName}",
      operationId: "Extensions_Get",
      inputSchema: ExtensionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExtensionsGetInput.parse(input);
        return client.getExtension(parsed);
      },
    },
    {
      name: "sql_transparent_data_encryption_configurations_list_by_database",
      description:
        "Gets a list of a database's transparent data encryption configurations. There is only ever one element, named 'current'.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption",
      operationId: "TransparentDataEncryptionConfigurations_ListByDatabase",
      inputSchema: TransparentDataEncryptionConfigurationsListByDatabaseInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TransparentDataEncryptionConfigurationsListByDatabaseInput.parse(input);
        return client.listTransparentDataEncryptionConfigurations(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
