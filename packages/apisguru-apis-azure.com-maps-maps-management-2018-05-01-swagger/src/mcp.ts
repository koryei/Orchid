import { z } from "zod";
import {
  MapsManagementClient,
  type ClientOptions,
  type MapsAccount,
  type MapsAccountCreateParameters,
  type MapsAccountKeys,
  type MapsAccountUpdateParameters,
  type MapsAccountsList,
  type MapsAccountsMoveRequest,
  type MapsKeySpecification,
  type OperationsList,
} from "./client.js";

const SubscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription id (GUID) that owns the Maps accounts.");

const ResourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the Azure resource group containing the Maps account.");

const AccountName = z.string().min(1).describe("Name of the Azure Maps account.");

const SkuSchema = z
  .object({
    name: z.string().min(1).describe("SKU name, for example S0 or S1."),
  })
  .describe("SKU of the Maps account.");

const TagsSchema = z
  .record(z.string())
  .optional()
  .describe("Key/value tags used for grouping resources.");

export const ListOperationsInput = z.object({}).strict();
export const ListBySubscriptionInput = z.object({ subscriptionId: SubscriptionId }).strict();
export const MoveAccountsInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    targetResourceGroup: z.string().min(1).describe("Destination resource group for the move."),
    resourceIds: z.array(z.string().min(1)).min(1).describe("Resource ids to move."),
  })
  .strict();
export const ListByResourceGroupInput = z
  .object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName })
  .strict();
export const AccountPathInput = z
  .object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, accountName: AccountName })
  .strict();
export const UpdateAccountInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    accountName: AccountName,
    sku: SkuSchema.optional(),
    tags: TagsSchema,
  })
  .strict();
export const CreateOrUpdateAccountInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    accountName: AccountName,
    location: z.string().min(1).describe("Azure region of the Maps account."),
    sku: SkuSchema,
    tags: TagsSchema,
  })
  .strict();
export const RegenerateKeysInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    accountName: AccountName,
    keyType: z.enum(["primary", "secondary"]).describe("Which key to regenerate."),
  })
  .strict();

export type ListOperationsInput = z.infer<typeof ListOperationsInput>;
export type ListBySubscriptionInput = z.infer<typeof ListBySubscriptionInput>;
export type MoveAccountsInput = z.infer<typeof MoveAccountsInput>;
export type ListByResourceGroupInput = z.infer<typeof ListByResourceGroupInput>;
export type AccountPathInput = z.infer<typeof AccountPathInput>;
export type UpdateAccountInput = z.infer<typeof UpdateAccountInput>;
export type CreateOrUpdateAccountInput = z.infer<typeof CreateOrUpdateAccountInput>;
export type RegenerateKeysInput = z.infer<typeof RegenerateKeysInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function client(options: ClientOptions): MapsManagementClient {
  return new MapsManagementClient(options);
}

export function createListOperationsTool(options: ClientOptions = {}): McpTool<ListOperationsInput, OperationsList> {
  return {
    name: "maps_list_operations",
    description: "List the operations exposed by the Azure Maps resource provider.",
    method: "GET",
    path: "/providers/Microsoft.Maps/operations",
    operationId: "Accounts_ListOperations",
    inputSchema: ListOperationsInput,
    handler: async (input: ListOperationsInput): Promise<OperationsList> => {
      ListOperationsInput.parse(input);
      return client(options).listOperations();
    },
  };
}

export function createListBySubscriptionTool(
  options: ClientOptions = {},
): McpTool<ListBySubscriptionInput, MapsAccountsList> {
  return {
    name: "maps_list_accounts_by_subscription",
    description: "List every Azure Maps account inside a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListBySubscription",
    inputSchema: ListBySubscriptionInput,
    handler: async (input: ListBySubscriptionInput): Promise<MapsAccountsList> => {
      const parsed = ListBySubscriptionInput.parse(input);
      return client(options).listAccountsBySubscription({ subscriptionId: parsed.subscriptionId });
    },
  };
}

export function createMoveAccountsTool(
  options: ClientOptions = {},
): McpTool<MoveAccountsInput, Record<string, unknown>> {
  return {
    name: "maps_move_accounts",
    description: "Move Maps accounts from one resource group (or subscription) into another.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
    operationId: "Accounts_Move",
    inputSchema: MoveAccountsInput,
    handler: async (input: MoveAccountsInput): Promise<Record<string, unknown>> => {
      const parsed = MoveAccountsInput.parse(input);
      const body: MapsAccountsMoveRequest = {
        targetResourceGroup: parsed.targetResourceGroup,
        resourceIds: parsed.resourceIds,
      };
      return client(options).moveAccounts(
        { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
        body,
      );
    },
  };
}

export function createListByResourceGroupTool(
  options: ClientOptions = {},
): McpTool<ListByResourceGroupInput, MapsAccountsList> {
  return {
    name: "maps_list_accounts_by_resource_group",
    description: "List every Azure Maps account inside a single resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListByResourceGroup",
    inputSchema: ListByResourceGroupInput,
    handler: async (input: ListByResourceGroupInput): Promise<MapsAccountsList> => {
      const parsed = ListByResourceGroupInput.parse(input);
      return client(options).listAccountsByResourceGroup({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
      });
    },
  };
}

export function createDeleteAccountTool(options: ClientOptions = {}): McpTool<AccountPathInput, boolean> {
  return {
    name: "maps_delete_account",
    description: "Delete an Azure Maps account.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Delete",
    inputSchema: AccountPathInput,
    handler: async (input: AccountPathInput): Promise<boolean> => {
      const parsed = AccountPathInput.parse(input);
      return client(options).deleteAccount(parsed);
    },
  };
}

export function createGetAccountTool(options: ClientOptions = {}): McpTool<AccountPathInput, MapsAccount> {
  return {
    name: "maps_get_account",
    description: "Fetch a single Azure Maps account by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Get",
    inputSchema: AccountPathInput,
    handler: async (input: AccountPathInput): Promise<MapsAccount> => {
      const parsed = AccountPathInput.parse(input);
      return client(options).getAccount(parsed);
    },
  };
}

export function createUpdateAccountTool(options: ClientOptions = {}): McpTool<UpdateAccountInput, MapsAccount> {
  return {
    name: "maps_update_account",
    description: "Update the SKU or tags of an existing Azure Maps account.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Update",
    inputSchema: UpdateAccountInput,
    handler: async (input: UpdateAccountInput): Promise<MapsAccount> => {
      const parsed = UpdateAccountInput.parse(input);
      const body: MapsAccountUpdateParameters = {};
      if (parsed.sku) body.sku = parsed.sku;
      if (parsed.tags) body.tags = parsed.tags;
      return client(options).updateAccount(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
        },
        body,
      );
    },
  };
}

export function createCreateOrUpdateAccountTool(
  options: ClientOptions = {},
): McpTool<CreateOrUpdateAccountInput, MapsAccount> {
  return {
    name: "maps_create_or_update_account",
    description: "Create a new Azure Maps account or replace an existing one.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
    inputSchema: CreateOrUpdateAccountInput,
    handler: async (input: CreateOrUpdateAccountInput): Promise<MapsAccount> => {
      const parsed = CreateOrUpdateAccountInput.parse(input);
      const body: MapsAccountCreateParameters = { location: parsed.location, sku: parsed.sku };
      if (parsed.tags) body.tags = parsed.tags;
      return client(options).createOrUpdateAccount(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
        },
        body,
      );
    },
  };
}

export function createListKeysTool(options: ClientOptions = {}): McpTool<AccountPathInput, MapsAccountKeys> {
  return {
    name: "maps_list_keys",
    description: "List the primary and secondary keys of an Azure Maps account.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
    inputSchema: AccountPathInput,
    handler: async (input: AccountPathInput): Promise<MapsAccountKeys> => {
      const parsed = AccountPathInput.parse(input);
      return client(options).listKeys(parsed);
    },
  };
}

export function createRegenerateKeysTool(
  options: ClientOptions = {},
): McpTool<RegenerateKeysInput, MapsAccountKeys> {
  return {
    name: "maps_regenerate_keys",
    description: "Regenerate the primary or secondary key of an Azure Maps account.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKeys",
    inputSchema: RegenerateKeysInput,
    handler: async (input: RegenerateKeysInput): Promise<MapsAccountKeys> => {
      const parsed = RegenerateKeysInput.parse(input);
      const body: MapsKeySpecification = { keyType: parsed.keyType };
      return client(options).regenerateKeys(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          accountName: parsed.accountName,
        },
        body,
      );
    },
  };
}

export const MCP_TOOLS = [
  createListOperationsTool(),
  createListBySubscriptionTool(),
  createMoveAccountsTool(),
  createListByResourceGroupTool(),
  createDeleteAccountTool(),
  createGetAccountTool(),
  createUpdateAccountTool(),
  createCreateOrUpdateAccountTool(),
  createListKeysTool(),
  createRegenerateKeysTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
