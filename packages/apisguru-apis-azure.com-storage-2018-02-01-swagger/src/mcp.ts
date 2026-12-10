import { z } from "zod";
import { StorageClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the storage account within the specified resource group.");
const location = z.string().min(1).describe("The location of the Azure Storage resource.");

const accountScopeShape = { subscriptionId, resourceGroupName, accountName };

const jsonObject = z.record(z.string(), z.unknown());

export const OperationsListInput = z.object({}).strict();
export const StorageAccountsCheckNameAvailabilityInput = z
  .object({
    subscriptionId,
    body: z
      .object({
        name: z.string().min(1).describe("The storage account name."),
        type: z
          .literal("Microsoft.Storage/storageAccounts")
          .describe("The type of resource, Microsoft.Storage/storageAccounts."),
      })
      .strict()
      .describe("The name of the storage account to check."),
  })
  .strict();
export const UsageListByLocationInput = z.object({ subscriptionId, location }).strict();
export const SkusListInput = z.object({ subscriptionId }).strict();
export const StorageAccountsListInput = z.object({ subscriptionId }).strict();
export const UsageListInput = z.object({ subscriptionId }).strict();
export const StorageAccountsListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const StorageAccountsDeleteInput = z.object(accountScopeShape).strict();
export const StorageAccountsGetPropertiesInput = z.object(accountScopeShape).strict();
export const StorageAccountsUpdateInput = z
  .object({ ...accountScopeShape, body: jsonObject.describe("The parameters to provide for the updated account.") })
  .strict();
export const StorageAccountsCreateInput = z
  .object({ ...accountScopeShape, body: jsonObject.describe("The parameters to provide for the created account.") })
  .strict();
export const StorageAccountsListAccountSasInput = z
  .object({
    ...accountScopeShape,
    body: jsonObject.describe("The parameters to provide to list SAS credentials for the storage account."),
  })
  .strict();
export const StorageAccountsListServiceSasInput = z
  .object({
    ...accountScopeShape,
    body: jsonObject.describe("The parameters to provide to list service SAS credentials."),
  })
  .strict();
export const StorageAccountsListKeysInput = z.object(accountScopeShape).strict();
export const StorageAccountsRegenerateKeyInput = z
  .object({
    ...accountScopeShape,
    body: z
      .object({ keyName: z.string().min(1).describe("The name of storage key to regenerate: key1 or key2.") })
      .strict()
      .describe("Specifies name of the key which should be regenerated."),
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
  const client = new StorageClient(options);
  return [
    {
      name: "storage_operations_list",
      description: "Lists all of the available Storage Rest API operations.",
      method: "GET",
      path: "/providers/Microsoft.Storage/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "storage_accounts_check_name_availability",
      description: "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: StorageAccountsCheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsCheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "usage_list_by_location",
      description:
        "Gets the current usage count and the limit for the resources of the location under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      operationId: "Usage_ListByLocation",
      inputSchema: UsageListByLocationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UsageListByLocationInput.parse(input);
        return client.listUsagesByLocation(parsed);
      },
    },
    {
      name: "skus_list",
      description: "Lists the available SKUs supported by Microsoft.Storage for given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      operationId: "Skus_List",
      inputSchema: SkusListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SkusListInput.parse(input);
        return client.listSkus(parsed);
      },
    },
    {
      name: "storage_accounts_list",
      description: "Lists all the storage accounts available under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: StorageAccountsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsListInput.parse(input);
        return client.listAccounts(parsed);
      },
    },
    {
      name: "usage_list",
      description: "Gets the current usage count and the limit for the resources under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages",
      operationId: "Usage_List",
      inputSchema: UsageListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UsageListInput.parse(input);
        return client.listUsages(parsed);
      },
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "Lists all the storage accounts available under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: StorageAccountsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsListByResourceGroupInput.parse(input);
        return client.listAccountsByResourceGroup(parsed);
      },
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Delete",
      inputSchema: StorageAccountsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsDeleteInput.parse(input);
        await client.deleteAccount(parsed);
        return { deleted: true };
      },
    },
    {
      name: "storage_accounts_get_properties",
      description: "Returns the properties for the specified storage account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_GetProperties",
      inputSchema: StorageAccountsGetPropertiesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsGetPropertiesInput.parse(input);
        return client.getAccount(parsed);
      },
    },
    {
      name: "storage_accounts_update",
      description: "Updates the SKU, encryption, access tier or tags for a storage account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Update",
      inputSchema: StorageAccountsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsUpdateInput.parse(input);
        return client.updateAccount(parsed);
      },
    },
    {
      name: "storage_accounts_create",
      description: "Asynchronously creates a new storage account with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Create",
      inputSchema: StorageAccountsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsCreateInput.parse(input);
        return client.createAccount(parsed);
      },
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "List SAS credentials of a storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: StorageAccountsListAccountSasInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsListAccountSasInput.parse(input);
        return client.listAccountSas(parsed);
      },
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "List service SAS credentials of a specific resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: StorageAccountsListServiceSasInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsListServiceSasInput.parse(input);
        return client.listServiceSas(parsed);
      },
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      operationId: "StorageAccounts_ListKeys",
      inputSchema: StorageAccountsListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsListKeysInput.parse(input);
        return client.listKeys(parsed);
      },
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: StorageAccountsRegenerateKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StorageAccountsRegenerateKeyInput.parse(input);
        return client.regenerateKey(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
