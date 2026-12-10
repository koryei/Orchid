import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Storage Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";

const subscription = z.object({ subscriptionId: z.string().min(1) }).strict();
const account = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    accountName: z.string().min(3).max(24),
  })
  .strict();
const policy = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    accountName: z.string().min(3).max(24),
    managementPolicyName: z.literal("default"),
  })
  .strict();
const jsonObject = z.record(z.string(), z.unknown());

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

function defineTool<Schema extends z.ZodTypeAny>(def: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "List all available Azure Storage REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Storage/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      execute: () => client.listOperations(),
    }),
    defineTool({
      name: "storage_accounts_check_name_availability",
      description: "Check that a storage account name is valid and not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: subscription
        .extend({
          name: z.string().min(3).max(24),
          type: z.literal("Microsoft.Storage/storageAccounts"),
        })
        .strict(),
      execute: (input) =>
        client.checkNameAvailability(input.subscriptionId, { name: input.name, type: input.type }),
    }),
    defineTool({
      name: "usages_list_by_location",
      description: "Get the current usage count and limit for the storage resources of a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      operationId: "Usages_ListByLocation",
      inputSchema: subscription.extend({ location: z.string().min(1) }).strict(),
      execute: (input) => client.listUsages(input.subscriptionId, input.location),
    }),
    defineTool({
      name: "skus_list",
      description: "List the storage SKUs supported by Microsoft.Storage for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      operationId: "Skus_List",
      inputSchema: subscription,
      execute: (input) => client.listSkus(input.subscriptionId),
    }),
    defineTool({
      name: "storage_accounts_list",
      description: "List every storage account available under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: subscription,
      execute: (input) => client.listStorageAccounts(input.subscriptionId),
    }),
    defineTool({
      name: "storage_accounts_list_by_resource_group",
      description: "List every storage account available under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: subscription.extend({ resourceGroupName: z.string().min(1) }).strict(),
      execute: (input) => client.listStorageAccountsByResourceGroup(input.subscriptionId, input.resourceGroupName),
    }),
    defineTool({
      name: "storage_accounts_delete",
      description: "Delete a storage account.",
      method: "DELETE",
      path: ACCOUNT,
      operationId: "StorageAccounts_Delete",
      inputSchema: account,
      execute: (input) => client.deleteStorageAccount(input.subscriptionId, input.resourceGroupName, input.accountName),
    }),
    defineTool({
      name: "storage_accounts_get_properties",
      description: "Get the properties of a storage account, optionally expanding geo-replication stats.",
      method: "GET",
      path: ACCOUNT,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: account.extend({ expand: z.enum(["geoReplicationStats"]).optional() }).strict(),
      execute: (input) =>
        client.getStorageAccountProperties(
          input.subscriptionId,
          input.resourceGroupName,
          input.accountName,
          { expand: input.expand }
        ),
    }),
    defineTool({
      name: "storage_accounts_update",
      description: "Update the SKU, encryption, access tier, tags or custom domain of a storage account.",
      method: "PATCH",
      path: ACCOUNT,
      operationId: "StorageAccounts_Update",
      inputSchema: account.extend({ body: jsonObject }).strict(),
      execute: (input) =>
        client.updateStorageAccount(input.subscriptionId, input.resourceGroupName, input.accountName, input.body),
    }),
    defineTool({
      name: "storage_accounts_create",
      description: "Create (or update) a storage account with the given parameters.",
      method: "PUT",
      path: ACCOUNT,
      operationId: "StorageAccounts_Create",
      inputSchema: account.extend({ body: jsonObject }).strict(),
      execute: (input) =>
        client.createStorageAccount(input.subscriptionId, input.resourceGroupName, input.accountName, input.body),
    }),
    defineTool({
      name: "storage_accounts_list_account_sas",
      description: "List the account SAS credentials of a storage account.",
      method: "POST",
      path: `${ACCOUNT}/ListAccountSas`,
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: account.extend({ body: jsonObject }).strict(),
      execute: (input) =>
        client.listAccountSas(input.subscriptionId, input.resourceGroupName, input.accountName, input.body),
    }),
    defineTool({
      name: "storage_accounts_list_service_sas",
      description: "List the service SAS credentials of a specific storage resource.",
      method: "POST",
      path: `${ACCOUNT}/ListServiceSas`,
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: account.extend({ body: jsonObject }).strict(),
      execute: (input) =>
        client.listServiceSas(input.subscriptionId, input.resourceGroupName, input.accountName, input.body),
    }),
    defineTool({
      name: "storage_accounts_failover",
      description: "Trigger a failover of a storage account from the primary to the secondary cluster.",
      method: "POST",
      path: `${ACCOUNT}/failover`,
      operationId: "StorageAccounts_Failover",
      inputSchema: account,
      execute: (input) => client.failoverStorageAccount(input.subscriptionId, input.resourceGroupName, input.accountName),
    }),
    defineTool({
      name: "storage_accounts_list_keys",
      description: "List the access keys of a storage account.",
      method: "POST",
      path: `${ACCOUNT}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: account,
      execute: (input) => client.listKeys(input.subscriptionId, input.resourceGroupName, input.accountName),
    }),
    defineTool({
      name: "management_policies_delete",
      description: "Delete the management policy associated with a storage account.",
      method: "DELETE",
      path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      operationId: "ManagementPolicies_Delete",
      inputSchema: policy,
      execute: (input) =>
        client.deleteManagementPolicy(
          input.subscriptionId,
          input.resourceGroupName,
          input.accountName,
          input.managementPolicyName
        ),
    }),
    defineTool({
      name: "management_policies_get",
      description: "Get the management policy associated with a storage account.",
      method: "GET",
      path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      operationId: "ManagementPolicies_Get",
      inputSchema: policy,
      execute: (input) =>
        client.getManagementPolicy(
          input.subscriptionId,
          input.resourceGroupName,
          input.accountName,
          input.managementPolicyName
        ),
    }),
    defineTool({
      name: "management_policies_create_or_update",
      description: "Set the management policy of a storage account.",
      method: "PUT",
      path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      operationId: "ManagementPolicies_CreateOrUpdate",
      inputSchema: policy.extend({ body: jsonObject }).strict(),
      execute: (input) =>
        client.setManagementPolicy(
          input.subscriptionId,
          input.resourceGroupName,
          input.accountName,
          input.managementPolicyName,
          input.body
        ),
    }),
    defineTool({
      name: "storage_accounts_regenerate_key",
      description: "Regenerate one of the access keys (key1 or key2) of a storage account.",
      method: "POST",
      path: `${ACCOUNT}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: account.extend({ keyName: z.string().min(1) }).strict(),
      execute: (input) =>
        client.regenerateKey(input.subscriptionId, input.resourceGroupName, input.accountName, {
          keyName: input.keyName,
        }),
    }),
    defineTool({
      name: "storage_accounts_revoke_user_delegation_keys",
      description: "Revoke the user delegation keys of a storage account.",
      method: "POST",
      path: `${ACCOUNT}/revokeUserDelegationKeys`,
      operationId: "StorageAccounts_RevokeUserDelegationKeys",
      inputSchema: account,
      execute: (input) =>
        client.revokeUserDelegationKeys(input.subscriptionId, input.resourceGroupName, input.accountName),
    }),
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
