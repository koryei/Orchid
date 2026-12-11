import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SecurityError,
  assertNoPrototypePollution,
  redact,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ListAccountSasResponse,
  type ListServiceSasResponse,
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

/** Semantic MCP server exposing every operation of the Azure Storage RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Largest serialized tool input accepted before schema validation. */
const MAX_INPUT_BYTES = 64 * 1024;

const OPERATIONS_PATH = "/providers/Microsoft.Storage/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability";
const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus";
const SUBSCRIPTION_ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts";
const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages";
const GROUP_ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT_PATH = `${GROUP_ACCOUNTS_PATH}/{accountName}`;
const ACCOUNT_SAS_PATH = `${ACCOUNT_PATH}/ListAccountSas`;
const SERVICE_SAS_PATH = `${ACCOUNT_PATH}/ListServiceSas`;
const LIST_KEYS_PATH = `${ACCOUNT_PATH}/listKeys`;
const REGENERATE_KEY_PATH = `${ACCOUNT_PATH}/regenerateKey`;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "api-version must look like 2017-10-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-\w.]+$/, "Subscription ids allow letters, digits, '-', '_' and '.'")
  .describe("Gets subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group names allow letters, digits, '-', '_', '.', '(', ')'")
  .describe("The name of the resource group within the user's subscription (case insensitive)");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/, "Storage account names allow lower-case letters and digits only")
  .describe("The storage account name: 3-24 characters, numbers and lower-case letters only");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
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

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 64, "At most 64 tags are allowed")
  .describe("Key/value tags describing the resource");

const skuSchema = z
  .object({
    name: z.enum(["Standard_LRS", "Standard_GRS", "Standard_RAGRS", "Standard_ZRS", "Premium_LRS"]),
    tier: z.enum(["Standard", "Premium"]).optional(),
    kind: z.enum(["Storage", "StorageV2", "BlobStorage"]).optional(),
    locations: z.array(z.string().max(128)).max(64).optional(),
    capabilities: z
      .array(z.object({ name: z.string().max(128).optional(), value: z.string().max(128).optional() }))
      .max(64)
      .optional(),
    restrictions: z
      .array(
        z.object({
          reasonCode: z.enum(["QuotaId", "NotAvailableForSubscription"]).optional(),
          type: z.string().max(128).optional(),
          values: z.array(z.string().max(128)).max(64).optional(),
        })
      )
      .max(64)
      .optional(),
    resourceType: z.string().max(128).optional(),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned"]),
    principalId: z.string().max(128).optional(),
    tenantId: z.string().max(128).optional(),
  })
  .strict();

const encryptionServiceSchema = z
  .object({
    enabled: z.boolean().optional(),
    lastEnabledTime: z.string().max(64).optional(),
  })
  .strict();

const encryptionSchema = z
  .object({
    keySource: z.enum(["Microsoft.Storage", "Microsoft.Keyvault"]),
    keyvaultproperties: z
      .object({
        keyname: z.string().max(128).optional(),
        keyvaulturi: z.string().max(256).optional(),
        keyversion: z.string().max(128).optional(),
      })
      .strict()
      .optional(),
    services: z
      .object({
        blob: encryptionServiceSchema.optional(),
        file: encryptionServiceSchema.optional(),
        queue: encryptionServiceSchema.optional(),
        table: encryptionServiceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const customDomainSchema = z
  .object({
    name: z.string().min(1).max(253),
    useSubDomainName: z.boolean().optional(),
  })
  .strict();

const ipRuleSchema = z
  .object({
    action: z.enum(["Allow"]).optional(),
    value: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[0-9a-fA-F.:]+(?:\/\d{1,3})?$/, "IP rules accept only an IPv4/IPv6 address or CIDR range")
      .describe("IP or IP range in CIDR format"),
  })
  .strict();

const virtualNetworkRuleSchema = z
  .object({
    action: z.enum(["Allow"]).optional(),
    id: z.string().min(1).max(512).describe("Resource ID of a subnet"),
    state: z.enum(["provisioning", "deprovisioning", "succeeded", "failed", "networkSourceDeleted"]).optional(),
  })
  .strict();

const networkRuleSetSchema = z
  .object({
    bypass: z.enum(["None", "Logging", "Metrics", "AzureServices"]).optional(),
    defaultAction: z.enum(["Allow", "Deny"]),
    ipRules: z.array(ipRuleSchema).max(128).optional(),
    virtualNetworkRules: z.array(virtualNetworkRuleSchema).max(128).optional(),
  })
  .strict();

const accessTierSchema = z.enum(["Hot", "Cool"]).describe("Required when kind = BlobStorage");

const baseAccountPropertiesSchema = {
  accessTier: accessTierSchema.optional(),
  customDomain: customDomainSchema.optional(),
  encryption: encryptionSchema.optional(),
  networkAcls: networkRuleSetSchema.optional(),
  supportsHttpsTrafficOnly: z.boolean().optional(),
};

const kindSchema = z.enum(["Storage", "StorageV2", "BlobStorage"]);

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        name: accountNameSchema.describe("The storage account name"),
        type: z.enum(["Microsoft.Storage/storageAccounts"]),
      })
      .strict(),
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        sku: skuSchema,
        kind: kindSchema,
        location: z.string().min(1).max(128).describe("Azure region, e.g. eastus"),
        tags: tagsSchema.optional(),
        identity: identitySchema.optional(),
        properties: z.object(baseAccountPropertiesSchema).strict().optional(),
      })
      .strict(),
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        sku: skuSchema.optional(),
        kind: kindSchema.optional(),
        tags: tagsSchema.optional(),
        identity: identitySchema.optional(),
        properties: z.object(baseAccountPropertiesSchema).strict().optional(),
      })
      .strict(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        keyName: z.enum(["key1", "key2"]).describe("The storage key to regenerate"),
      })
      .strict(),
  })
  .strict();

const permissionsSchema = z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]);
const protocolSchema = z.enum(["https,http", "https"]);
const timestampSchema = z.string().max(64).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/);

const accountSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        signedServices: z.enum(["b", "q", "t", "f"]),
        signedResourceTypes: z.enum(["s", "c", "o"]),
        signedPermission: permissionsSchema,
        signedExpiry: timestampSchema.describe("ISO-8601 expiry timestamp"),
        signedStart: timestampSchema.optional(),
        signedIp: z.string().max(64).optional(),
        signedProtocol: protocolSchema.optional(),
        keyToSign: z.string().max(128).optional(),
      })
      .strict(),
  })
  .strict();

const serviceSasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        canonicalizedResource: z.string().min(1).max(1024).describe("The canonical path to the signed resource"),
        signedResource: z.enum(["b", "c", "f", "s"]),
        signedPermission: permissionsSchema.optional(),
        signedExpiry: timestampSchema.optional(),
        signedStart: timestampSchema.optional(),
        signedIdentifier: z.string().max(64).optional(),
        signedIp: z.string().max(64).optional(),
        signedProtocol: protocolSchema.optional(),
        keyToSign: z.string().max(128).optional(),
        startPk: z.string().max(128).optional(),
        startRk: z.string().max(128).optional(),
        endPk: z.string().max(128).optional(),
        endRk: z.string().max(128).optional(),
        rscc: z.string().max(128).optional(),
        rscd: z.string().max(128).optional(),
        rsce: z.string().max(128).optional(),
        rscl: z.string().max(128).optional(),
        rsct: z.string().max(128).optional(),
      })
      .strict(),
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

/** Build an error envelope; messages are always redacted and never echo secrets. */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.slice(0, 8).map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  if (error instanceof SecurityError) {
    return { content: [{ type: "text", text: `Refused (${error.code}): ${error.message}` }], isError: true };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject oversized, deeply nested or prototype-polluting input before parsing. */
function screenInput(input: unknown): void {
  assertNoPrototypePollution(input);
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new SecurityError("UNSERIALIZABLE_INPUT", "Tool input must be JSON-serializable");
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    throw new SecurityError("PAYLOAD_TOO_LARGE", "Tool input exceeds the maximum accepted size");
  }
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    screenInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      description: `Lists all of the available Storage Rest API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_check_name_availability",
      description: `Checks that the storage account name is valid and is not already in use from POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.storageAccountsCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "skus_list",
      description: `Lists the available SKUs supported by Microsoft.Storage for the subscription from GET ${SKUS_PATH}.`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "Skus_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<StorageSkuListResult> =>
            client.skusList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list",
      description: `Lists all storage accounts available under the subscription from GET ${SUBSCRIPTION_ACCOUNTS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_ACCOUNTS_PATH,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<StorageAccountListResult> =>
            client.storageAccountsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usage_list",
      description: `Gets the current usage count and limit for the resources under the subscription from GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usage_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<UsageListResult> =>
            client.usageList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: `Lists all storage accounts available under the resource group from GET ${GROUP_ACCOUNTS_PATH}.`,
      method: "GET",
      path: GROUP_ACCOUNTS_PATH,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<StorageAccountListResult> =>
            client.storageAccountsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "storage_accounts_get_properties",
      description: `Returns the properties for the specified storage account from GET ${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountSchema,
      handler: (input) =>
        run(
          accountSchema,
          input,
          async (parsed): Promise<StorageAccount> =>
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
      description: `Asynchronously creates a new storage account with the specified parameters from PUT ${ACCOUNT_PATH}.`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(
          createAccountSchema,
          input,
          async (parsed): Promise<StorageAccount> =>
            client.storageAccountsCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "storage_accounts_update",
      description: `Updates the SKU, encryption, access tier or tags of a storage account from PATCH ${ACCOUNT_PATH}.`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(
          updateAccountSchema,
          input,
          async (parsed): Promise<StorageAccount> =>
            client.storageAccountsUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: `Deletes a storage account in Microsoft Azure from DELETE ${ACCOUNT_PATH}.`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(
          accountSchema,
          input,
          async (parsed): Promise<undefined> =>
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
      description: `Lists SAS credentials of a storage account from POST ${ACCOUNT_SAS_PATH}.`,
      method: "POST",
      path: ACCOUNT_SAS_PATH,
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(
          accountSasSchema,
          input,
          async (parsed): Promise<ListAccountSasResponse> =>
            client.storageAccountsListAccountSas({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: `Lists service SAS credentials of a specific resource from POST ${SERVICE_SAS_PATH}.`,
      method: "POST",
      path: SERVICE_SAS_PATH,
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(
          serviceSasSchema,
          input,
          async (parsed): Promise<ListServiceSasResponse> =>
            client.storageAccountsListServiceSas({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "storage_accounts_list_keys",
      description: `Lists the access keys for the specified storage account from POST ${LIST_KEYS_PATH}.`,
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(
          accountSchema,
          input,
          async (parsed): Promise<StorageAccountListKeysResult> =>
            client.storageAccountsListKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: `Regenerates one of the access keys for the storage account from POST ${REGENERATE_KEY_PATH}.`,
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(
          regenerateKeySchema,
          input,
          async (parsed): Promise<StorageAccountListKeysResult> =>
            client.storageAccountsRegenerateKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
