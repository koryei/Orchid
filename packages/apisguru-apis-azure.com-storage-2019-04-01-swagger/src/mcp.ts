import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListAccountSasResponse,
  type ListServiceSasResponse,
  type ManagementPolicy,
  type OperationListResult,
  type StorageAccount,
  type StorageAccountListKeysResult,
  type StorageAccountListResult,
  type StorageSkuListResult,
  type UsageListResult,
} from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .describe("The name of the resource group within the user's subscription. Case insensitive."),
  })
  .strict();

const storageAccountSchema = resourceGroupSchema
  .extend({
    accountName: z
      .string()
      .min(3)
      .max(24)
      .describe("The storage account name: 3-24 chars, numbers and lower-case letters only."),
  })
  .strict();

const managementPolicySchema = storageAccountSchema
  .extend({
    managementPolicyName: z.literal("default").describe("The management policy name, always 'default'."),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum([
      "Standard_LRS",
      "Standard_GRS",
      "Standard_RAGRS",
      "Standard_ZRS",
      "Premium_LRS",
      "Premium_ZRS",
      "Standard_GZRS",
      "Standard_RAGZRS",
    ]),
    tier: z.enum(["Standard", "Premium"]).optional(),
  })
  .strict();

const identitySchema = z.object({ type: z.literal("SystemAssigned") }).strict();

const kindSchema = z.enum(["Storage", "StorageV2", "BlobStorage", "FileStorage", "BlockBlobStorage"]);

const checkNameSchema = subscriptionSchema
  .extend({
    name: z.string().min(1).describe("The storage account name to check."),
    type: z.literal("Microsoft.Storage/storageAccounts"),
  })
  .strict();

const createSchema = storageAccountSchema
  .extend({
    sku: skuSchema,
    kind: kindSchema,
    location: z.string().min(1).describe("Azure geo region for the account, e.g. eastus2."),
    tags: z.record(z.string()).optional(),
    identity: identitySchema.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const updateSchema = storageAccountSchema
  .extend({
    sku: skuSchema.optional(),
    kind: kindSchema.optional(),
    tags: z.record(z.string()).optional(),
    identity: identitySchema.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const getPropertiesSchema = storageAccountSchema
  .extend({
    expand: z
      .enum(["geoReplicationStats"])
      .optional()
      .describe("Expand account properties; only geoReplicationStats is supported."),
  })
  .strict();

const listKeysSchema = storageAccountSchema
  .extend({
    expand: z.enum(["kerb"]).optional().describe("Specifies the type of key to list: kerb."),
  })
  .strict();

const accountSasSchema = storageAccountSchema
  .extend({
    signedServices: z.enum(["b", "q", "t", "f"]),
    signedResourceTypes: z.enum(["s", "c", "o"]),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]),
    signedExpiry: z.string().min(1).describe("ISO-8601 date-time when the SAS becomes invalid."),
    signedStart: z.string().optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    keyToSign: z.string().optional(),
  })
  .strict();

const serviceSasSchema = storageAccountSchema
  .extend({
    canonicalizedResource: z.string().min(1).describe("The canonical path to the signed resource."),
    signedResource: z.enum(["b", "c", "f", "s"]).optional(),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]).optional(),
    signedExpiry: z.string().optional(),
    signedStart: z.string().optional(),
    signedIdentifier: z.string().max(64).optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    keyToSign: z.string().optional(),
    startPk: z.string().optional(),
    endPk: z.string().optional(),
    startRk: z.string().optional(),
    endRk: z.string().optional(),
    rscc: z.string().optional(),
    rscd: z.string().optional(),
    rsce: z.string().optional(),
    rscl: z.string().optional(),
    rsct: z.string().optional(),
  })
  .strict();

const regenerateKeySchema = storageAccountSchema
  .extend({
    keyName: z.string().min(1).describe("Key to regenerate: key1, key2, kerb1 or kerb2."),
  })
  .strict();

const managementPolicyBodySchema = managementPolicySchema
  .extend({
    properties: z
      .object({
        policy: z.object({ rules: z.array(z.record(z.unknown())) }).strict(),
        lastModifiedTime: z.string().optional(),
      })
      .strict()
      .describe("The management policy definition to apply."),
  })
  .strict();

const usageLocationSchema = subscriptionSchema
  .extend({
    location: z.string().min(1).describe("The location of the Azure Storage resource, e.g. eastus2(stage)."),
  })
  .strict();

const emptySchema = z.object({}).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Storage Rest API operations.",
      method: "GET",
      path: "/providers/Microsoft.Storage/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "storage_accounts_check_name_availability",
      description: "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> =>
          client.storageAccountsCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId },
            { name: parsed.name, type: parsed.type }
          )
        ),
    },
    {
      name: "usages_list_by_location",
      description:
        "Gets the current usage count and the limit for the resources of the location under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      operationId: "Usages_ListByLocation",
      inputSchema: usageLocationSchema,
      handler: (input) =>
        run(usageLocationSchema, input, async (parsed): Promise<UsageListResult> =>
          client.usagesListByLocation({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
          })
        ),
    },
    {
      name: "skus_list",
      description: "Lists the available SKUs supported by Microsoft.Storage for given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      operationId: "Skus_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<StorageSkuListResult> =>
          client.skusList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "storage_accounts_list",
      description: "Lists all the storage accounts available under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "Lists all the storage accounts available under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Delete",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<void> =>
          client.storageAccountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Returns the properties for the specified storage account including name, SKU name, location and status.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_GetProperties",
      inputSchema: getPropertiesSchema,
      handler: (input) =>
        run(getPropertiesSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsGetProperties(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "storage_accounts_update",
      description: "Updates the SKU, encryption, access tier, tags or custom domain of a storage account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            {
              sku: parsed.sku,
              kind: parsed.kind,
              tags: parsed.tags,
              identity: parsed.identity,
              properties: parsed.properties,
            }
          )
        ),
    },
    {
      name: "storage_accounts_create",
      description: "Asynchronously creates a new storage account with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            {
              sku: parsed.sku,
              kind: parsed.kind,
              location: parsed.location,
              tags: parsed.tags,
              identity: parsed.identity,
              properties: parsed.properties,
            }
          )
        ),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "List SAS credentials of a storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(accountSasSchema, input, async (parsed): Promise<ListAccountSasResponse> =>
          client.storageAccountsListAccountSas(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            {
              signedServices: parsed.signedServices,
              signedResourceTypes: parsed.signedResourceTypes,
              signedPermission: parsed.signedPermission,
              signedExpiry: parsed.signedExpiry,
              signedStart: parsed.signedStart,
              signedIp: parsed.signedIp,
              signedProtocol: parsed.signedProtocol,
              keyToSign: parsed.keyToSign,
            }
          )
        ),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "List service SAS credentials of a specific resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(serviceSasSchema, input, async (parsed): Promise<ListServiceSasResponse> =>
          client.storageAccountsListServiceSas(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            {
              canonicalizedResource: parsed.canonicalizedResource,
              signedResource: parsed.signedResource,
              signedPermission: parsed.signedPermission,
              signedExpiry: parsed.signedExpiry,
              signedStart: parsed.signedStart,
              signedIdentifier: parsed.signedIdentifier,
              signedIp: parsed.signedIp,
              signedProtocol: parsed.signedProtocol,
              keyToSign: parsed.keyToSign,
              startPk: parsed.startPk,
              endPk: parsed.endPk,
              startRk: parsed.startRk,
              endRk: parsed.endRk,
              rscc: parsed.rscc,
              rscd: parsed.rscd,
              rsce: parsed.rsce,
              rscl: parsed.rscl,
              rsct: parsed.rsct,
            }
          )
        ),
    },
    {
      name: "storage_accounts_failover",
      description:
        "Triggers a failover for a storage account in case of availability issues, promoting the secondary cluster.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
      operationId: "StorageAccounts_Failover",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<void> =>
          client.storageAccountsFailover({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys or Kerberos keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      operationId: "StorageAccounts_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(listKeysSchema, input, async (parsed): Promise<StorageAccountListKeysResult> =>
          client.storageAccountsListKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "management_policies_delete",
      description: "Deletes the management policy associated with the specified storage account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      operationId: "ManagementPolicies_Delete",
      inputSchema: managementPolicySchema,
      handler: (input) =>
        run(managementPolicySchema, input, async (parsed): Promise<void> =>
          client.managementPoliciesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            managementPolicyName: parsed.managementPolicyName,
          })
        ),
    },
    {
      name: "management_policies_get",
      description: "Gets the management policy associated with the specified storage account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      operationId: "ManagementPolicies_Get",
      inputSchema: managementPolicySchema,
      handler: (input) =>
        run(managementPolicySchema, input, async (parsed): Promise<ManagementPolicy> =>
          client.managementPoliciesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            managementPolicyName: parsed.managementPolicyName,
          })
        ),
    },
    {
      name: "management_policies_create_or_update",
      description: "Sets the management policy to the specified storage account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      operationId: "ManagementPolicies_CreateOrUpdate",
      inputSchema: managementPolicyBodySchema,
      handler: (input) =>
        run(managementPolicyBodySchema, input, async (parsed): Promise<ManagementPolicy> =>
          client.managementPoliciesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              managementPolicyName: parsed.managementPolicyName,
            },
            { properties: { policy: parsed.properties.policy, lastModifiedTime: parsed.properties.lastModifiedTime } }
          )
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys or Kerberos keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<StorageAccountListKeysResult> =>
          client.storageAccountsRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { keyName: parsed.keyName }
          )
        ),
    },
    {
      name: "storage_accounts_revoke_user_delegation_keys",
      description: "Revoke user delegation keys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/revokeUserDelegationKeys",
      operationId: "StorageAccounts_RevokeUserDelegationKeys",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<void> =>
          client.storageAccountsRevokeUserDelegationKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
