/**
 * Semantic MCP server exposing every operation of the Data Lake Analytics
 * account API as one strict, validated tool.
 */
import type { z } from "zod";
import { ApiError, DataLakeAnalyticsClient } from "./client";
import { guardInput, redactSecrets } from "./security";
import { INPUT_SCHEMAS as S } from "./mcp-schemas";
import type {
  CapabilityInformation,
  ComputePolicy,
  ComputePolicyListResult,
  DataLakeAnalyticsAccount,
  DataLakeAnalyticsAccountListResult,
  DataLakeStoreAccountInformation,
  DataLakeStoreAccountInformationListResult,
  FirewallRule,
  FirewallRuleListResult,
  NameAvailabilityInformation,
  OperationListResult,
  SasTokenInformationListResult,
  StorageAccountInformation,
  StorageAccountInformationListResult,
  StorageContainer,
  StorageContainerListResult,
  UpdateDataLakeAnalyticsAccountParameters,
} from "./models";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Data Lake Analytics account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<T>(
  schema: z.ZodType<T>,
  input: unknown,
  execute: (parsed: T) => Promise<unknown>
): Promise<McpToolResult> {
  const guard = guardInput(input);
  if (guard !== null) {
    return errorResult(new Error(guard));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataLakeAnalyticsClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Data Lake Analytics REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DataLakeAnalytics/operations",
      operationId: "Operations_List",
      inputSchema: S.listOperationsInput,
      handler: (input) =>
        run(S.listOperationsInput, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "accounts_list",
      description: "Gets the first page of Data Lake Analytics accounts within the current subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
      operationId: "Accounts_List",
      inputSchema: S.listAccountsInput,
      handler: (input) =>
        run(S.listAccountsInput, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listAccounts(parsed.subscriptionId, parsed)
        ),
    },
    {
      name: "locations_get_capability",
      description: "Gets subscription-level properties and limits for Data Lake Analytics by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/capability",
      operationId: "Locations_GetCapability",
      inputSchema: S.capabilityInput,
      handler: (input) =>
        run(S.capabilityInput, input, async (parsed): Promise<CapabilityInformation> =>
          client.getCapability(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "accounts_check_name_availability",
      description: "Checks whether the specified account name is available or taken.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/checkNameAvailability",
      operationId: "Accounts_CheckNameAvailability",
      inputSchema: S.checkNameInput,
      handler: (input) =>
        run(S.checkNameInput, input, async (parsed): Promise<NameAvailabilityInformation> =>
          client.checkNameAvailability(parsed.subscriptionId, parsed.location, {
            name: parsed.name,
            type: parsed.type,
          })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: "Gets the first page of Data Lake Analytics accounts within a specific resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts",
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: S.listByGroupInput,
      handler: (input) =>
        run(S.listByGroupInput, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listAccountsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed)
        ),
    },
    {
      name: "accounts_delete",
      description: "Begins the delete process for the Data Lake Analytics account object specified by name.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: S.accountOnlyInput,
      handler: (input) =>
        run(S.accountOnlyInput, input, async (parsed): Promise<null> => {
          await client.deleteAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName);
          return null;
        }),
    },
    {
      name: "accounts_get",
      description: "Gets details of the specified Data Lake Analytics account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: S.accountOnlyInput,
      handler: (input) =>
        run(S.accountOnlyInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.getAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "accounts_update",
      description: "Updates the Data Lake Analytics account object specified by accountName.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: S.accountUpdateInput,
      handler: (input) =>
        run(S.accountUpdateInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> => {
          const body: UpdateDataLakeAnalyticsAccountParameters = {
            tags: parsed.body.tags,
            properties: parsed.body.properties,
          };
          return client.updateAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName, body);
        }),
    },
    {
      name: "accounts_create",
      description: "Creates the specified Data Lake Analytics account, supplying computation services.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Create",
      inputSchema: S.accountCreateInput,
      handler: (input) =>
        run(S.accountCreateInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.createAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName, {
            location: parsed.body.location,
            tags: parsed.body.tags,
            properties: parsed.body.properties,
          })
        ),
    },
    {
      name: "compute_policies_list_by_account",
      description: "Lists the compute policies within the specified Data Lake Analytics account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/computePolicies`,
      operationId: "ComputePolicies_ListByAccount",
      inputSchema: S.accountOnlyInput,
      handler: (input) =>
        run(S.accountOnlyInput, input, async (parsed): Promise<ComputePolicyListResult> =>
          client.listComputePolicies(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "compute_policies_delete",
      description: "Deletes the specified compute policy from the specified Data Lake Analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/computePolicies/{computePolicyName}`,
      operationId: "ComputePolicies_Delete",
      inputSchema: S.policyKeyInput,
      handler: (input) =>
        run(S.policyKeyInput, input, async (parsed): Promise<null> => {
          await client.deleteComputePolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.computePolicyName
          );
          return null;
        }),
    },
    {
      name: "compute_policies_get",
      description: "Gets the specified Data Lake Analytics compute policy.",
      method: "GET",
      path: `${ACCOUNT_PATH}/computePolicies/{computePolicyName}`,
      operationId: "ComputePolicies_Get",
      inputSchema: S.policyKeyInput,
      handler: (input) =>
        run(S.policyKeyInput, input, async (parsed): Promise<ComputePolicy> =>
          client.getComputePolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.computePolicyName
          )
        ),
    },
    {
      name: "compute_policies_update",
      description: "Updates the specified compute policy.",
      method: "PATCH",
      path: `${ACCOUNT_PATH}/computePolicies/{computePolicyName}`,
      operationId: "ComputePolicies_Update",
      inputSchema: S.policyBodyInput,
      handler: (input) =>
        run(S.policyBodyInput, input, async (parsed): Promise<ComputePolicy> => {
          const props = parsed.body.properties;
          return client.updateComputePolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.computePolicyName,
            {
              properties: props
                ? {
                    objectId: props.objectId,
                    objectType: props.objectType,
                    maxDegreeOfParallelismPerJob: props.maxDegreeOfParallelismPerJob,
                    minPriorityPerJob: props.minPriorityPerJob,
                  }
                : undefined,
            }
          );
        }),
    },
    {
      name: "compute_policies_create_or_update",
      description: "Creates or updates the specified compute policy, replacing it on update.",
      method: "PUT",
      path: `${ACCOUNT_PATH}/computePolicies/{computePolicyName}`,
      operationId: "ComputePolicies_CreateOrUpdate",
      inputSchema: S.policyBodyInput,
      handler: (input) =>
        run(S.policyBodyInput, input, async (parsed): Promise<ComputePolicy> => {
          const props = parsed.body.properties;
          if (!props || !props.objectId || !props.objectType) {
            throw new Error("properties.objectId and properties.objectType are required");
          }
          return client.createOrUpdateComputePolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.computePolicyName,
            {
              properties: {
                objectId: props.objectId,
                objectType: props.objectType,
                maxDegreeOfParallelismPerJob: props.maxDegreeOfParallelismPerJob,
                minPriorityPerJob: props.minPriorityPerJob,
              },
            }
          );
        }),
    },
    {
      name: "data_lake_store_accounts_list_by_account",
      description: "Gets the first page of Data Lake Store accounts linked to the analytics account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/dataLakeStoreAccounts`,
      operationId: "DataLakeStoreAccounts_ListByAccount",
      inputSchema: S.linkedListInput,
      handler: (input) =>
        run(S.linkedListInput, input, async (parsed): Promise<DataLakeStoreAccountInformationListResult> =>
          client.listDataLakeStoreAccounts(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName, parsed)
        ),
    },
    {
      name: "data_lake_store_accounts_delete",
      description: "Removes the specified Data Lake Store account from the analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`,
      operationId: "DataLakeStoreAccounts_Delete",
      inputSchema: S.adlsKeyInput,
      handler: (input) =>
        run(S.adlsKeyInput, input, async (parsed): Promise<null> => {
          await client.deleteDataLakeStoreAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.dataLakeStoreAccountName
          );
          return null;
        }),
    },
    {
      name: "data_lake_store_accounts_get",
      description: "Gets the specified Data Lake Store account details in the analytics account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`,
      operationId: "DataLakeStoreAccounts_Get",
      inputSchema: S.adlsKeyInput,
      handler: (input) =>
        run(S.adlsKeyInput, input, async (parsed): Promise<DataLakeStoreAccountInformation> =>
          client.getDataLakeStoreAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.dataLakeStoreAccountName
          )
        ),
    },
    {
      name: "data_lake_store_accounts_add",
      description: "Updates the analytics account to include the additional Data Lake Store account.",
      method: "PUT",
      path: `${ACCOUNT_PATH}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`,
      operationId: "DataLakeStoreAccounts_Add",
      inputSchema: S.adlsBodyInput,
      handler: (input) =>
        run(S.adlsBodyInput, input, async (parsed): Promise<null> => {
          await client.addDataLakeStoreAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.dataLakeStoreAccountName,
            { properties: parsed.body }
          );
          return null;
        }),
    },
    {
      name: "firewall_rules_list_by_account",
      description: "Lists the Data Lake Analytics firewall rules within the specified account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/firewallRules`,
      operationId: "FirewallRules_ListByAccount",
      inputSchema: S.accountOnlyInput,
      handler: (input) =>
        run(S.accountOnlyInput, input, async (parsed): Promise<FirewallRuleListResult> =>
          client.listFirewallRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes the specified firewall rule from the specified Data Lake Analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: S.ruleKeyInput,
      handler: (input) =>
        run(S.ruleKeyInput, input, async (parsed): Promise<null> => {
          await client.deleteFirewallRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName
          );
          return null;
        }),
    },
    {
      name: "firewall_rules_get",
      description: "Gets the specified Data Lake Analytics firewall rule.",
      method: "GET",
      path: `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Get",
      inputSchema: S.ruleKeyInput,
      handler: (input) =>
        run(S.ruleKeyInput, input, async (parsed): Promise<FirewallRule> =>
          client.getFirewallRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName
          )
        ),
    },
    {
      name: "firewall_rules_update",
      description: "Updates the specified firewall rule.",
      method: "PATCH",
      path: `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Update",
      inputSchema: S.ruleBodyInput,
      handler: (input) =>
        run(S.ruleBodyInput, input, async (parsed): Promise<FirewallRule> => {
          const props = parsed.body.properties;
          return client.updateFirewallRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName,
            {
              properties: props
                ? { startIpAddress: props.startIpAddress, endIpAddress: props.endIpAddress }
                : undefined,
            }
          );
        }),
    },
    {
      name: "firewall_rules_create_or_update",
      description: "Creates or updates the specified firewall rule, replacing it on update.",
      method: "PUT",
      path: `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: S.ruleBodyInput,
      handler: (input) =>
        run(S.ruleBodyInput, input, async (parsed): Promise<FirewallRule> => {
          const props = parsed.body.properties;
          if (!props || !props.startIpAddress || !props.endIpAddress) {
            throw new Error("properties.startIpAddress and properties.endIpAddress are required");
          }
          return client.createOrUpdateFirewallRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName,
            { properties: { startIpAddress: props.startIpAddress, endIpAddress: props.endIpAddress } }
          );
        }),
    },
    {
      name: "storage_accounts_list_by_account",
      description: "Gets the first page of Azure Storage accounts linked to the analytics account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/storageAccounts`,
      operationId: "StorageAccounts_ListByAccount",
      inputSchema: S.linkedListInput,
      handler: (input) =>
        run(S.linkedListInput, input, async (parsed): Promise<StorageAccountInformationListResult> =>
          client.listStorageAccounts(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName, parsed)
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Updates the analytics account to remove an Azure Storage account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}`,
      operationId: "StorageAccounts_Delete",
      inputSchema: S.storageKeyInput,
      handler: (input) =>
        run(S.storageKeyInput, input, async (parsed): Promise<null> => {
          await client.deleteStorageAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName
          );
          return null;
        }),
    },
    {
      name: "storage_accounts_get",
      description: "Gets the specified Azure Storage account linked to the analytics account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}`,
      operationId: "StorageAccounts_Get",
      inputSchema: S.storageKeyInput,
      handler: (input) =>
        run(S.storageKeyInput, input, async (parsed): Promise<StorageAccountInformation> =>
          client.getStorageAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName
          )
        ),
    },
    {
      name: "storage_accounts_update",
      description: "Replaces Azure Storage blob account details, such as the access key and suffix.",
      method: "PATCH",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}`,
      operationId: "StorageAccounts_Update",
      inputSchema: S.storageUpdateInput,
      handler: (input) =>
        run(S.storageUpdateInput, input, async (parsed): Promise<null> => {
          await client.updateStorageAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName,
            { properties: parsed.body }
          );
          return null;
        }),
    },
    {
      name: "storage_accounts_add",
      description: "Updates the analytics account to add an Azure Storage account.",
      method: "PUT",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}`,
      operationId: "StorageAccounts_Add",
      inputSchema: S.storageAddInput,
      handler: (input) =>
        run(S.storageAddInput, input, async (parsed): Promise<null> => {
          await client.addStorageAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName,
            { properties: parsed.body.properties }
          );
          return null;
        }),
    },
    {
      name: "storage_accounts_list_storage_containers",
      description: "Lists the Azure Storage containers associated with the analytics and storage accounts.",
      method: "GET",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}/containers`,
      operationId: "StorageAccounts_ListStorageContainers",
      inputSchema: S.storageKeyInput,
      handler: (input) =>
        run(S.storageKeyInput, input, async (parsed): Promise<StorageContainerListResult> =>
          client.listStorageContainers(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName
          )
        ),
    },
    {
      name: "storage_accounts_get_storage_container",
      description: "Gets the specified Azure Storage container for the given analytics and storage accounts.",
      method: "GET",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      operationId: "StorageAccounts_GetStorageContainer",
      inputSchema: S.containerKeyInput,
      handler: (input) =>
        run(S.containerKeyInput, input, async (parsed): Promise<StorageContainer> =>
          client.getStorageContainer(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName,
            parsed.containerName
          )
        ),
    },
    {
      name: "storage_accounts_list_sas_tokens",
      description: "Gets the SAS token for the storage account and container combination.",
      method: "POST",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}/containers/{containerName}/listSasTokens`,
      operationId: "StorageAccounts_ListSasTokens",
      inputSchema: S.containerKeyInput,
      handler: (input) =>
        run(S.containerKeyInput, input, async (parsed): Promise<SasTokenInformationListResult> =>
          client.listSasTokens(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.storageAccountName,
            parsed.containerName
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataLakeAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataLakeAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataLakeAnalyticsClient());
