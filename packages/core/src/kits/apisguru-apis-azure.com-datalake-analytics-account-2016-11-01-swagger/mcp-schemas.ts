/**
 * Strict Zod input schemas of every Data Lake Analytics MCP tool. Bounds are
 * declared per parameter so hostile input is rejected in linear time.
 */
import { z } from "zod";

/** Bounded, non-empty identifier string (caps payload size and keeps matching linear). */
const identifier = (description: string, max = 256): z.ZodString => z.string().min(1).max(max).describe(description);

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
        properties: z.object({ accessKey: z.string().max(1024), suffix: z.string().max(256).optional() }).strict(),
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

/** Every input schema keyed by operation id. */
export const INPUT_SCHEMAS = {
  listOperationsInput,
  listAccountsInput,
  capabilityInput,
  checkNameInput,
  listByGroupInput,
  accountOnlyInput,
  accountUpdateInput,
  accountCreateInput,
  policyKeyInput,
  policyBodyInput,
  adlsKeyInput,
  adlsBodyInput,
  ruleKeyInput,
  ruleBodyInput,
  storageKeyInput,
  storageUpdateInput,
  storageAddInput,
  containerKeyInput,
  linkedListInput,
} as const;
