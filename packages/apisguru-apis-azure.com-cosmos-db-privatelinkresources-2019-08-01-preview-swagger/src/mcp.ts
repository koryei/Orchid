import { z } from "zod";
import {
  CosmosDbPrivateLinkResourcesClient,
  type ClientOptions,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
} from "./client.js";

const AccountScope = {
  subscriptionId: z.string().min(1).describe("Azure subscription ID that owns the Cosmos DB account."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .describe("Name of the Azure resource group containing the Cosmos DB account."),
  accountName: z.string().min(3).max(50).describe("Cosmos DB database account name."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Azure management API version; defaults to 2019-08-01-preview."),
};

export const ListPrivateLinkResourcesInput = z.object(AccountScope).strict();

export type ListPrivateLinkResourcesInput = z.infer<typeof ListPrivateLinkResourcesInput>;

export const GetPrivateLinkResourceInput = z
  .object({
    ...AccountScope,
    groupName: z
      .string()
      .min(1)
      .describe("The name of the private link resource, for example sql or MongoDB."),
  })
  .strict();

export type GetPrivateLinkResourceInput = z.infer<typeof GetPrivateLinkResourceInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type ListTool = McpTool<ListPrivateLinkResourcesInput, PrivateLinkResourceListResult>;
export type GetTool = McpTool<GetPrivateLinkResourceInput, PrivateLinkResource>;
export type PrivateLinkTool = ListTool | GetTool;

export function createListPrivateLinkResourcesTool(options: ClientOptions = {}): ListTool {
  return {
    name: "private_link_resources_list_by_database_account",
    description:
      "List the private link resources (group ids and required member names) that must exist for a Cosmos DB database account so private endpoints can connect.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByDatabaseAccount",
    inputSchema: ListPrivateLinkResourcesInput,
    handler: async (
      input: ListPrivateLinkResourcesInput
    ): Promise<PrivateLinkResourceListResult> => {
      const parsed = ListPrivateLinkResourcesInput.parse(input);
      const client = new CosmosDbPrivateLinkResourcesClient(options);
      return client.listByDatabaseAccount(parsed);
    },
  };
}

export function createGetPrivateLinkResourceTool(options: ClientOptions = {}): GetTool {
  return {
    name: "private_link_resources_get",
    description:
      "Fetch one private link resource of a Cosmos DB database account by group name, returning its group id and the required member names.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateLinkResources/{groupName}",
    operationId: "PrivateLinkResources_Get",
    inputSchema: GetPrivateLinkResourceInput,
    handler: async (input: GetPrivateLinkResourceInput): Promise<PrivateLinkResource> => {
      const parsed = GetPrivateLinkResourceInput.parse(input);
      const client = new CosmosDbPrivateLinkResourcesClient(options);
      return client.get(parsed);
    },
  };
}

export const MCP_TOOLS: readonly PrivateLinkTool[] = [
  createListPrivateLinkResourcesTool(),
  createGetPrivateLinkResourceTool(),
];

export function findTool(name: string): PrivateLinkTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
