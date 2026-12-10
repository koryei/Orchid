import { z } from "zod";
import {
  RestorableDroppedManagedDatabasesClient,
  type ClientOptions,
  type RestorableDroppedManagedDatabase,
  type RestorableDroppedManagedDatabaseListResult,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );
const managedInstanceName = z.string().min(1).describe("The name of the managed instance.");

export const ListByInstanceInput = z.object({ subscriptionId, resourceGroupName, managedInstanceName }).strict();

export const GetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    managedInstanceName,
    restorableDroppedDatabaseId: z
      .string()
      .min(1)
      .describe('The restorable dropped database identifier, for example "testdb,131403269876900000".'),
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

export function createTools(
  options: ClientOptions = {}
): McpTool<unknown, unknown>[] {
  const client = new RestorableDroppedManagedDatabasesClient(options);
  return [
    {
      name: "sql_restorable_dropped_managed_databases_list_by_instance",
      description: "Gets a list of restorable dropped managed databases.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases",
      operationId: "RestorableDroppedManagedDatabases_ListByInstance",
      inputSchema: ListByInstanceInput,
      handler: async (input: unknown): Promise<RestorableDroppedManagedDatabaseListResult | undefined> => {
        const parsed = ListByInstanceInput.parse(input);
        return client.listByInstance(parsed);
      },
    },
    {
      name: "sql_restorable_dropped_managed_databases_get",
      description: "Gets a restorable dropped managed database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}",
      operationId: "RestorableDroppedManagedDatabases_Get",
      inputSchema: GetInput,
      handler: async (input: unknown): Promise<RestorableDroppedManagedDatabase | undefined> => {
        const parsed = GetInput.parse(input);
        return client.get(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
