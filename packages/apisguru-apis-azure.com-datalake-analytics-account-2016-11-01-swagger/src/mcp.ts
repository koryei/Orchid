import { z } from "zod";
import {
  ApiError,
  DataLakeAnalyticsClient,
  type CapabilityInformation,
  type ComputePolicy,
  type ComputePolicyListResult,
  type DataLakeAnalyticsAccount,
  type DataLakeAnalyticsAccountListResult,
  type DataLakeStoreAccountInformation,
  type DataLakeStoreAccountInformationListResult,
  type FirewallRule,
  type FirewallRuleListResult,
  type NameAvailabilityInformation,
  type OperationListResult,
  type SasTokenInformationListResult,
  type StorageAccountInformation,
  type StorageAccountInformationListResult,
  type StorageContainer,
  type StorageContainerListResult,
  type UpdateDataLakeAnalyticsAccountParameters,
} from "./client";
import { guardInput, redactSecrets } from "./security";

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

/** Bounded, non-empty identifier string (caps payload size and keeps matching linear). */
const identifier = (description: string, max = 256): z.ZodString =>
  z.string().min(1).max(max).describe(description);

const subscriptionId = identifier("The Azure subscription ID.", 128);
const resourceGroupName = identifier("The name of the Azure resource group.", 128);
const accountName = identifier("The name of the Data Lake Analytics account.", 128);
const location = identifier("The resource location without whitespace.", 64);
const accountKey = { subscriptionId, resourceGroupName, accountName };

const odataFields = {
  filter: z.string().max(1024).optional().describe("OData filter. Optional."),
  top: z.number().int().min(1).optional().describe("The number of items to return. Optional."),
  skip: z.number().int().min(1).optional().describe("The number of items to skip over. Optional."),
  select: z.string().max(1024).optional().describe("OData Select statement. Optional."),
  orderby: z.string().max(1024).optional().describe("OrderBy clause. Optional."),
  count: z.boolean().optional().describe("Request a count of the matching resources. Optional."),
};

const tagMap = z.record(z.string().max(128), z.string().max(1024));

const computePolicyProperties = z
  .object({
    objectId: z.string().max(256).optional().describe("The AAD object identifier."),
    objectType: z.enum(["User", "Group", "ServicePrincipal"]).optional().describe("The AAD object type."),
    maxDegreeOfParallelismPerJob: z.number().int().min(1).optional(),
    minPriorityPerJob: z.number().int().min(1).optional(),
  })
  .strict();

const computePolicyPropertiesRequired = z
  .object({
    objectId: z.string().max(256).describe("The AAD object identifier."),
    objectType: z.enum(["User", "Group", "ServicePrincipal"]).describe("The AAD object type."),
    maxDegreeOfParallelismPerJob: z.number().int().min(1).optional(),
    minPriorityPerJob: z.number().int().min(1).optional(),
  })
  .strict();

const firewallRuleProperties = z
  .object({
    startIpAddress: z.string().max(64).optional().describe("The start IP address for the firewall rule."),
    endIpAddress: z.string().max(64).optional().describe("The end IP address for the firewall rule."),
  })
  .strict();

const firewallRulePropertiesRequired = z
  .object({
    startIpAddress: z.string().max(64).describe("The start IP address for the firewall rule."),
    endIpAddress: z.string().max(64).describe("The end IP address for the firewall rule."),
  })
  .strict();

const dataLakeStoreProperties = z
  .object({ suffix: z.string().max(256).optional().describe("The optional suffix for the account.") })
  .strict();

const storageAccountProperties = z
  .object({
    accessKey: z.string().max(1024).optional().describe("The access key associated with the storage account."),
    suffix: z.string().max(256).optional().describe("The optional suffix for the storage account."),
  })
  .strict();

const storageAccountPropertiesRequired = z
  .object({
    accessKey: z.string().max(1024).describe("The access key associated with the storage account."),
    suffix: z.string().max(256).optional().describe("The optional suffix for the storage account."),
  })
  .strict();

const computePolicyBody = z
  .object({
    id: z.string().max(512).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: computePolicyProperties.optional(),
  })
  .strict();

const firewallRuleBody = z
  .object({
    id: z.string().max(512).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: firewallRuleProperties.optional(),
  })
  .strict();

const accountPropertiesUpdate = z
  .object({
    computePolicies: z
      .array(z.object({ name: z.string().max(256), properties: computePolicyProperties.optional() }).strict())
      .max(100)
      .optional(),
    dataLakeStoreAccounts: z
      .array(z.object({ name: z.string().max(256), properties: dataLakeStoreProperties.optional() }).strict())
      .max(100)
      .optional(),
    firewallRules: z
      .array(z.object({ name: z.string().max(256), properties: firewallRuleProperties.optional() }).strict())
      .max(100)
      .optional(),
    storageAccounts: z
      .array(z.object({ name: z.string().max(256), properties: storageAccountProperties.optional() }).strict())
      .max(100)
      .optional(),
    firewallAllowAzureIps: z.enum(["Enabled", "Disabled"]).optional(),
    firewallState: z.enum(["Enabled", "Disabled"]).optional(),
    maxDegreeOfParallelism: z.number().int().min(1).optional(),
    maxDegreeOfParallelismPerJob: z.number().int().min(1).optional(),
    maxJobCount: z.number().int().min(1).optional(),
    minPriorityPerJob: z.number().int().min(1).optional(),
    newTier: z.string().max(64).optional(),
    queryStoreRetention: z.number().int().min(1).max(180).optional(),
  })
  .strict();

const accountPropertiesCreate = z
  .object({
    defaultDataLakeStoreAccount: z.string().max(256),
    dataLakeStoreAccounts: z
      .array(z.object({ name: z.string().max(256), properties: dataLakeStoreProperties.optional() }).strict())
      .max(100),
    computePolicies: z
      .array(z.object({ name: z.string().max(256), properties: computePolicyPropertiesRequired }).strict())
      .max(100)
      .optional(),
    firewallRules: z
      .array(z.object({ name: z.string().max(256), properties: firewallRulePropertiesRequired }).strict())
      .max(100)
      .optional(),
    storageAccounts: z
      .array(z.object({ name: z.string().max(256), properties: storageAccountPropertiesRequired }).strict())
      .max(100)
      .optional(),
    firewallAllowAzureIps: z.enum(["Enabled", "Disabled"]).optional(),
    firewallState: z.enum(["Enabled", "Disabled"]).optional(),
    maxDegreeOfParallelism: z.number().int().min(1).optional(),
    maxDegreeOfParallelismPerJob: z.number().int().min(1).optional(),
    maxJobCount: z.number().int().min(1).optional(),
    minPriorityPerJob: z.number().int().min(1).optional(),
    newTier: z.string().max(64).optional(),
    queryStoreRetention: z.number().int().min(1).max(180).optional(),
  })
  .strict();

const listOperationsInput = z.object({}).strict();
const listAccountsInput = z.object({ subscriptionId, ...odataFields }).strict();
const capabilityInput = z.object({ subscriptionId, location }).strict();
const checkNameInput = z
  .object({
    subscriptionId,
    location,
    name: identifier("The Data Lake Analytics account name to check."),
    type: z
      .literal("Microsoft.DataLakeAnalytics/accounts")
      .describe("The resource type; constant value Microsoft.DataLakeAnalytics/accounts."),
  })
  .strict();
const listByGroupInput = z.object({ subscriptionId, resourceGroupName, ...odataFields }).strict();
const accountOnlyInput = z.object({ ...accountKey }).strict();
const accountUpdateInput = z
  .object({
    ...accountKey,
    body: z
      .object({
        tags: tagMap.optional(),
        properties: accountPropertiesUpdate.optional(),
      })
      .strict(),
  })
  .strict();
const accountCreateInput = z
  .object({
    ...accountKey,
    body: z
      .object({
        location: z.string().max(64),
        tags: tagMap.optional(),
        properties: accountPropertiesCreate,
      })
      .strict(),
  })
  .strict();
const policyKeyInput = z.object({ ...accountKey, computePolicyName: identifier("The compute policy name.") }).strict();
const policyBodyInput = z
  .object({ ...accountKey, computePolicyName: identifier("The compute policy name."), body: computePolicyBody })
  .strict();
const adlsKeyInput = z
  .object({ ...accountKey, dataLakeStoreAccountName: identifier("The Data Lake Store account name.") })
  .strict();
const adlsBodyInput = z
  .object({
    ...accountKey,
    dataLakeStoreAccountName: identifier("The Data Lake Store account name."),
    body: dataLakeStoreProperties,
  })
  .strict();
const ruleKeyInput = z.object({ ...accountKey, firewallRuleName: identifier("The firewall rule name.") }).strict();
const ruleBodyInput = z
  .object({ ...accountKey, firewallRuleName: identifier("The firewall rule name."), body: firewallRuleBody })
  .strict();
const storageKeyInput = z
  .object({ ...accountKey, storageAccountName: identifier("The Azure Storage account name.") })
  .strict();
const storageUpdateInput = z
  .object({
    ...accountKey,
    storageAccountName: identifier("The Azure Storage account name."),
    body: storageAccountProperties,
  })
  .strict();
const storageAddInput = z
  .object({
    ...accountKey,
    storageAccountName: identifier("The Azure Storage account name."),
    body: z
      .object({
        properties: z
          .object({ accessKey: z.string().max(1024), suffix: z.string().max(256).optional() })
          .strict(),
      })
      .strict(),
  })
  .strict();
const containerKeyInput = z
  .object({
    ...accountKey,
    storageAccountName: identifier("The Azure Storage account name."),
    containerName: identifier("The Azure Storage container name."),
  })
  .strict();
const linkedListInput = z.object({ ...accountKey, ...odataFields }).strict();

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
      inputSchema: listOperationsInput,
      handler: (input) =>
        run(listOperationsInput, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "accounts_list",
      description: "Gets the first page of Data Lake Analytics accounts within the current subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
      operationId: "Accounts_List",
      inputSchema: listAccountsInput,
      handler: (input) =>
        run(listAccountsInput, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listAccounts(parsed.subscriptionId, parsed)
        ),
    },
    {
      name: "locations_get_capability",
      description: "Gets subscription-level properties and limits for Data Lake Analytics by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/capability",
      operationId: "Locations_GetCapability",
      inputSchema: capabilityInput,
      handler: (input) =>
        run(capabilityInput, input, async (parsed): Promise<CapabilityInformation> =>
          client.getCapability(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "accounts_check_name_availability",
      description: "Checks whether the specified account name is available or taken.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/checkNameAvailability",
      operationId: "Accounts_CheckNameAvailability",
      inputSchema: checkNameInput,
      handler: (input) =>
        run(checkNameInput, input, async (parsed): Promise<NameAvailabilityInformation> =>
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
      inputSchema: listByGroupInput,
      handler: (input) =>
        run(listByGroupInput, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listAccountsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed)
        ),
    },
    {
      name: "accounts_delete",
      description: "Begins the delete process for the Data Lake Analytics account object specified by name.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountOnlyInput,
      handler: (input) =>
        run(accountOnlyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: accountOnlyInput,
      handler: (input) =>
        run(accountOnlyInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.getAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "accounts_update",
      description: "Updates the Data Lake Analytics account object specified by accountName.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: accountUpdateInput,
      handler: (input) =>
        run(accountUpdateInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> => {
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
      inputSchema: accountCreateInput,
      handler: (input) =>
        run(accountCreateInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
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
      inputSchema: accountOnlyInput,
      handler: (input) =>
        run(accountOnlyInput, input, async (parsed): Promise<ComputePolicyListResult> =>
          client.listComputePolicies(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "compute_policies_delete",
      description: "Deletes the specified compute policy from the specified Data Lake Analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/computePolicies/{computePolicyName}`,
      operationId: "ComputePolicies_Delete",
      inputSchema: policyKeyInput,
      handler: (input) =>
        run(policyKeyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: policyKeyInput,
      handler: (input) =>
        run(policyKeyInput, input, async (parsed): Promise<ComputePolicy> =>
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
      inputSchema: policyBodyInput,
      handler: (input) =>
        run(policyBodyInput, input, async (parsed): Promise<ComputePolicy> => {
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
      inputSchema: policyBodyInput,
      handler: (input) =>
        run(policyBodyInput, input, async (parsed): Promise<ComputePolicy> => {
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
      inputSchema: linkedListInput,
      handler: (input) =>
        run(linkedListInput, input, async (parsed): Promise<DataLakeStoreAccountInformationListResult> =>
          client.listDataLakeStoreAccounts(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed
          )
        ),
    },
    {
      name: "data_lake_store_accounts_delete",
      description: "Removes the specified Data Lake Store account from the analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`,
      operationId: "DataLakeStoreAccounts_Delete",
      inputSchema: adlsKeyInput,
      handler: (input) =>
        run(adlsKeyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: adlsKeyInput,
      handler: (input) =>
        run(adlsKeyInput, input, async (parsed): Promise<DataLakeStoreAccountInformation> =>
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
      inputSchema: adlsBodyInput,
      handler: (input) =>
        run(adlsBodyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: accountOnlyInput,
      handler: (input) =>
        run(accountOnlyInput, input, async (parsed): Promise<FirewallRuleListResult> =>
          client.listFirewallRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes the specified firewall rule from the specified Data Lake Analytics account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: ruleKeyInput,
      handler: (input) =>
        run(ruleKeyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: ruleKeyInput,
      handler: (input) =>
        run(ruleKeyInput, input, async (parsed): Promise<FirewallRule> =>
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
      inputSchema: ruleBodyInput,
      handler: (input) =>
        run(ruleBodyInput, input, async (parsed): Promise<FirewallRule> => {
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
      inputSchema: ruleBodyInput,
      handler: (input) =>
        run(ruleBodyInput, input, async (parsed): Promise<FirewallRule> => {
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
      inputSchema: linkedListInput,
      handler: (input) =>
        run(linkedListInput, input, async (parsed): Promise<StorageAccountInformationListResult> =>
          client.listStorageAccounts(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed
          )
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Updates the analytics account to remove an Azure Storage account.",
      method: "DELETE",
      path: `${ACCOUNT_PATH}/storageAccounts/{storageAccountName}`,
      operationId: "StorageAccounts_Delete",
      inputSchema: storageKeyInput,
      handler: (input) =>
        run(storageKeyInput, input, async (parsed): Promise<null> => {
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
      inputSchema: storageKeyInput,
      handler: (input) =>
        run(storageKeyInput, input, async (parsed): Promise<StorageAccountInformation> =>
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
      inputSchema: storageUpdateInput,
      handler: (input) =>
        run(storageUpdateInput, input, async (parsed): Promise<null> => {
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
      inputSchema: storageAddInput,
      handler: (input) =>
        run(storageAddInput, input, async (parsed): Promise<null> => {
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
      inputSchema: storageKeyInput,
      handler: (input) =>
        run(storageKeyInput, input, async (parsed): Promise<StorageContainerListResult> =>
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
      inputSchema: containerKeyInput,
      handler: (input) =>
        run(containerKeyInput, input, async (parsed): Promise<StorageContainer> =>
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
      inputSchema: containerKeyInput,
      handler: (input) =>
        run(containerKeyInput, input, async (parsed): Promise<SasTokenInformationListResult> =>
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
