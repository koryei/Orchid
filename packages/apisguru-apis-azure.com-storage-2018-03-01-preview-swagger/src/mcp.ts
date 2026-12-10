import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type JsonValue,
  type ListAccountSasResponse,
  type ListServiceSasResponse,
  type OperationListResult,
  type StorageAccount,
  type StorageAccountListKeysResult,
  type StorageAccountListResult,
  type StorageAccountManagementPolicies,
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

/** Semantic MCP server exposing every operation of the Azure Storage RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Storage/operations";
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;
const POLICY_PATH = `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`;

/** Recursive schema for arbitrary JSON payloads (policy rules are free-form). */
const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2018-03-01-preview");

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription (case insensitive)");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the storage account: 3-24 characters, numbers and lower-case letters only");

const managementPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the Storage Account Management Policy. It should always be 'default'");

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value string pairs");

const identitySchema = z
  .object({ type: z.enum(["SystemAssigned"]).describe("The identity type") })
  .describe("Identity for the resource");

const customDomainSchema = z
  .object({
    name: z.string().describe("The custom domain name as the CNAME source"),
    useSubDomainName: z
      .boolean()
      .optional()
      .describe("Whether indirect CName validation is enabled (updates only)"),
  })
  .strict();

const encryptionServiceSchema = z
  .object({ enabled: z.boolean().optional() })
  .describe("Server-side encryption state of one storage service");

const encryptionSchema = z
  .object({
    keySource: z
      .enum(["Microsoft.Storage", "Microsoft.Keyvault"])
      .describe("The encryption key source (provider)"),
    keyvaultproperties: z
      .object({
        keyname: z.string().optional(),
        keyvaulturi: z.string().optional(),
        keyversion: z.string().optional(),
      })
      .optional(),
    services: z
      .object({
        blob: encryptionServiceSchema.optional(),
        file: encryptionServiceSchema.optional(),
        queue: encryptionServiceSchema.optional(),
        table: encryptionServiceSchema.optional(),
      })
      .optional(),
  })
  .strict();

const ipRuleSchema = z.object({
  action: z.enum(["Allow"]).optional().describe("The action of the IP ACL rule"),
  value: z.string().describe("IP or IP range in CIDR format (IPv4 only)"),
});

const virtualNetworkRuleSchema = z.object({
  action: z.enum(["Allow"]).optional(),
  id: z.string().describe("Resource ID of a subnet"),
  state: z
    .enum(["provisioning", "deprovisioning", "succeeded", "failed", "networkSourceDeleted"])
    .optional(),
});

const networkRuleSetSchema = z.object({
  bypass: z
    .enum(["None", "Logging", "Metrics", "AzureServices"])
    .optional()
    .describe("Traffic bypassed for Logging/Metrics/AzureServices"),
  defaultAction: z.enum(["Allow", "Deny"]).describe("Default action when no rule matches"),
  ipRules: z.array(ipRuleSchema).optional(),
  virtualNetworkRules: z.array(virtualNetworkRuleSchema).optional(),
});

const skuSchema = z.object({
  name: z
    .enum(["Standard_LRS", "Standard_GRS", "Standard_RAGRS", "Standard_ZRS", "Premium_LRS"])
    .describe("The SKU name"),
  tier: z.enum(["Standard", "Premium"]).optional(),
  capabilities: z
    .array(z.object({ name: z.string().optional(), value: z.string().optional() }))
    .optional(),
  locations: z.array(z.string()).optional(),
  restrictions: z
    .array(
      z.object({
        type: z.string().optional(),
        values: z.array(z.string()).optional(),
        reasonCode: z.string().optional(),
      })
    )
    .optional(),
  kind: z.string().optional(),
  resourceType: z.string().optional(),
});

const accountPropertiesMutableSchema = z
  .object({
    accessTier: z.enum(["Hot", "Cool"]).optional(),
    customDomain: customDomainSchema.optional(),
    encryption: encryptionSchema.optional(),
    networkAcls: networkRuleSetSchema.optional(),
    supportsHttpsTrafficOnly: z.boolean().optional(),
    isHnsEnabled: z.boolean().optional(),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const subscriptionLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: z.string().min(1).describe("The location of the Azure Storage resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    name: z.string().min(1).describe("The storage account name to check"),
    type: z.literal("Microsoft.Storage/storageAccounts").describe("The type of resource being checked"),
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policySchema = accountSchema
  .extend({ managementPolicyName: managementPolicyNameSchema })
  .strict();

const accountCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    sku: skuSchema,
    kind: z.enum(["Storage", "StorageV2", "BlobStorage"]).describe("The type of storage account"),
    tags: tagsSchema.optional(),
    identity: identitySchema.optional(),
    properties: accountPropertiesMutableSchema.optional(),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    sku: skuSchema.optional(),
    kind: z.enum(["Storage", "StorageV2", "BlobStorage"]).optional(),
    tags: tagsSchema.optional(),
    identity: identitySchema.optional(),
    properties: accountPropertiesMutableSchema.optional(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    keyName: z.enum(["key1", "key2"]).describe("The name of the key to regenerate"),
  })
  .strict();

const accountSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    signedServices: z.string().describe("Signed services, e.g. b (blob), q (queue), t (table), f (file)"),
    signedResourceTypes: z.string().describe("Signed resource types: s, c, o"),
    signedPermission: z.string().describe("Signed permissions: r, d, w, l, a, c, u, p"),
    signedExpiry: z.string().describe("The time at which the SAS becomes invalid (ISO 8601)"),
    signedStart: z.string().optional().describe("The time at which the SAS becomes valid"),
    signedIp: z.string().optional().describe("An IP address or range accepted by the SAS"),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    keyToSign: z.string().optional(),
  })
  .strict();

const serviceSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    canonicalizedResource: z.string().min(1).describe("The canonical path to the signed resource"),
    signedResource: z.enum(["b", "c", "f", "s"]).optional(),
    signedPermission: z.string().optional(),
    signedExpiry: z.string().optional(),
    signedStart: z.string().optional(),
    signedIdentifier: z.string().max(64).optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    startPk: z.string().optional(),
    startRk: z.string().optional(),
    endPk: z.string().optional(),
    endRk: z.string().optional(),
    keyToSign: z.string().optional(),
    rscc: z.string().optional(),
    rscd: z.string().optional(),
    rsce: z.string().optional(),
    rscl: z.string().optional(),
    rsct: z.string().optional(),
  })
  .strict();

const policyRulesSchema = z
  .object({
    policy: z.record(jsonValueSchema).optional(),
  })
  .describe("The Storage Account ManagementPolicies Rules, in JSON format");

const setPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    managementPolicyName: managementPolicyNameSchema,
    apiVersion: apiVersionSchema,
    properties: policyRulesSchema.describe("The data policy rules to set on the storage account"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Storage Rest API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_check_name_availability",
      description: "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: `${SUBSCRIPTION_ROOT}/checkNameAvailability`,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> =>
          client.storageAccountsCheckNameAvailability({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: { name: parsed.name, type: parsed.type },
          })
        ),
    },
    {
      name: "usages_list_by_location",
      description:
        "Gets the current usage count and the limit for the resources of the location under the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/locations/{location}/usages`,
      operationId: "Usages_ListByLocation",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(subscriptionLocationSchema, input, async (parsed): Promise<UsageListResult> =>
          client.usagesListByLocation({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "skus_list",
      description: "Lists the available SKUs supported by Microsoft.Storage for the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/skus`,
      operationId: "Skus_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<StorageSkuListResult> =>
          client.skusList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list",
      description:
        "Lists all the storage accounts available under the subscription. Storage keys are not returned.",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/storageAccounts`,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "usages_list",
      description: "Gets the current usage count and the limit for the resources under the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/usages`,
      operationId: "Usages_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<UsageListResult> =>
          client.usagesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "Lists all the storage accounts available under the given resource group.",
      method: "GET",
      path: ACCOUNTS_PATH,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Returns the properties for the specified storage account including name, SKU name, location and status.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsGetProperties({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_create",
      description:
        "Asynchronously creates a storage account with the specified parameters, or updates it when properties differ.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Create",
      inputSchema: accountCreateSchema,
      handler: (input) =>
        run(accountCreateSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: {
              location: parsed.location,
              sku: parsed.sku,
              kind: parsed.kind,
              tags: parsed.tags,
              identity: parsed.identity,
              properties: parsed.properties,
            },
          })
        ),
    },
    {
      name: "storage_accounts_update",
      description: "Updates the SKU, encryption, access tier, tags or custom domain of a storage account.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Update",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed): Promise<StorageAccount> =>
          client.storageAccountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: {
              sku: parsed.sku,
              kind: parsed.kind,
              tags: parsed.tags,
              identity: parsed.identity,
              properties: parsed.properties,
            },
          })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> =>
          client.storageAccountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "List SAS credentials of a storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/ListAccountSas`,
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(accountSasSchema, input, async (parsed): Promise<ListAccountSasResponse> =>
          client.storageAccountsListAccountSAS({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: {
              signedServices: parsed.signedServices,
              signedResourceTypes: parsed.signedResourceTypes,
              signedPermission: parsed.signedPermission,
              signedExpiry: parsed.signedExpiry,
              signedStart: parsed.signedStart,
              signedIp: parsed.signedIp,
              signedProtocol: parsed.signedProtocol,
              keyToSign: parsed.keyToSign,
            },
          })
        ),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "List service SAS credentials of a specific resource.",
      method: "POST",
      path: `${ACCOUNT_PATH}/ListServiceSas`,
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(serviceSasSchema, input, async (parsed): Promise<ListServiceSasResponse> => {
          const { subscriptionId, resourceGroupName, accountName, apiVersion, ...body } = parsed;
          return client.storageAccountsListServiceSAS({
            subscriptionId,
            resourceGroupName,
            accountName,
            apiVersion,
            body,
          });
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys for the specified storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<StorageAccountListKeysResult> =>
          client.storageAccountsListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_get_management_policies",
      description: "Gets the data policy rules associated with the specified storage account.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "StorageAccounts_GetManagementPolicies",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<StorageAccountManagementPolicies> =>
          client.storageAccountsGetManagementPolicies({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            managementPolicyName: parsed.managementPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_create_or_update_management_policies",
      description: "Sets the data policy rules associated with the specified storage account.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "StorageAccounts_CreateOrUpdateManagementPolicies",
      inputSchema: setPolicySchema,
      handler: (input) =>
        run(setPolicySchema, input, async (parsed): Promise<StorageAccountManagementPolicies> =>
          client.storageAccountsCreateOrUpdateManagementPolicies({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            managementPolicyName: parsed.managementPolicyName,
            apiVersion: parsed.apiVersion,
            body: { properties: parsed.properties },
          })
        ),
    },
    {
      name: "storage_accounts_delete_management_policies",
      description: "Deletes the data policy rules associated with the specified storage account.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "StorageAccounts_DeleteManagementPolicies",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<void> =>
          client.storageAccountsDeleteManagementPolicies({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            managementPolicyName: parsed.managementPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys for the specified storage account.",
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<StorageAccountListKeysResult> =>
          client.storageAccountsRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: { keyName: parsed.keyName },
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
