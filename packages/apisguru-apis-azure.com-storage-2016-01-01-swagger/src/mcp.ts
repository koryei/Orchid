import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type StorageAccount,
  type StorageAccountListKeysResult,
  type StorageAccountListResult,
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

/** Semantic MCP server exposing every operation of the Storage Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2016-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const STORAGE_PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Storage`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const ACCOUNT_COLLECTION_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_PATH = `${ACCOUNT_COLLECTION_PATH}/{accountName}`;
const CHECK_NAME_PATH = `${STORAGE_PROVIDER_PATH}/checkNameAvailability`;
const SUBSCRIPTION_ACCOUNTS_PATH = `${STORAGE_PROVIDER_PATH}/storageAccounts`;
const USAGES_PATH = `${STORAGE_PROVIDER_PATH}/usages`;
const LIST_KEYS_PATH = `${ACCOUNT_PATH}/listKeys`;
const REGENERATE_KEY_PATH = `${ACCOUNT_PATH}/regenerateKey`;

const SKU_NAMES = [
  "Standard_LRS",
  "Standard_GRS",
  "Standard_RAGRS",
  "Standard_ZRS",
  "Premium_LRS",
] as const;

const ACCOUNT_KINDS = ["Storage", "BlobStorage"] as const;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, e.g. 2016-01-01");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the user's subscription");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe(
    "The name of the storage account within the specified resource group. Storage account names must be between 3 and 24 characters in length and use numbers and lower-case letters only"
  );

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Key value pairs that describe the resource for viewing and grouping");

const customDomainSchema = z
  .object({
    name: z.string().describe("The custom domain name assigned to the storage account (CNAME source)"),
    useSubDomainName: z
      .boolean()
      .optional()
      .describe("Indicates whether indirect CName validation is enabled"),
  })
  .strict();

const encryptionServiceSchema = z
  .object({
    enabled: z.boolean().optional().describe("Whether the service encrypts data as it is stored"),
    lastEnabledTime: z
      .string()
      .optional()
      .describe("Rough estimate of when encryption was last enabled by the user"),
  })
  .strict();

const encryptionSchema = z
  .object({
    keySource: z
      .enum(["Microsoft.Storage"])
      .describe("The encryption keySource (provider)"),
    services: z
      .object({ blob: encryptionServiceSchema.optional() })
      .strict()
      .optional()
      .describe("A list of services that support encryption"),
  })
  .strict();

const accountPropertiesCreateSchema = z
  .object({
    accessTier: z
      .enum(["Hot", "Cool"])
      .optional()
      .describe("Required for storage accounts where kind = BlobStorage"),
    customDomain: customDomainSchema.optional(),
    encryption: encryptionSchema.optional(),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(SKU_NAMES).describe("Gets or sets the sku name"),
    tier: z
      .enum(["Standard", "Premium"])
      .optional()
      .describe("Gets the sku tier, based on the SKU name"),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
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

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        name: z.string().describe("The storage account name to validate"),
        type: z
          .enum(["Microsoft.Storage/storageAccounts"])
          .describe("The resource type the name refers to"),
      })
      .strict()
      .describe("The name of the storage account to check"),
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
        kind: z.enum(ACCOUNT_KINDS).describe("Required. Indicates the type of storage account"),
        location: z.string().describe("Required. The supported Azure geo region of the resource"),
        properties: accountPropertiesCreateSchema.optional(),
        sku: skuSchema,
        tags: tagsSchema,
      })
      .strict()
      .describe("The parameters to provide for the created account"),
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
        properties: accountPropertiesCreateSchema.optional(),
        sku: skuSchema.optional(),
        tags: tagsSchema,
      })
      .strict()
      .describe("The parameters to provide for the updated account"),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ keyName: z.string().min(1).describe("The key to regenerate, key1 or key2") })
      .strict()
      .describe("Specifies name of the key which should be regenerated"),
  })
  .strict();

type SubscriptionInput = z.infer<typeof subscriptionOnlySchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupSchema>;
type AccountInput = z.infer<typeof accountSchema>;
type CheckNameAvailabilityInput = z.infer<typeof checkNameAvailabilitySchema>;
type CreateAccountInput = z.infer<typeof createAccountSchema>;
type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
type RegenerateKeyInput = z.infer<typeof regenerateKeySchema>;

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "check_name_availability",
      description: `Checks that the storage account name is valid and is not already in use via POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed: CheckNameAvailabilityInput): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "list_storage_accounts",
      description: `Lists all the storage accounts available under the subscription via GET ${SUBSCRIPTION_ACCOUNTS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_ACCOUNTS_PATH,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed: SubscriptionInput): Promise<StorageAccountListResult> =>
            client.listStorageAccounts({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_usages",
      description: `Gets the current usage count and the limit for the resources under the subscription via GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usage_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed: SubscriptionInput): Promise<UsageListResult> =>
            client.listUsages({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_storage_accounts_by_resource_group",
      description: `Lists all the storage accounts available under the given resource group via GET ${ACCOUNT_COLLECTION_PATH}.`,
      method: "GET",
      path: ACCOUNT_COLLECTION_PATH,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed: ResourceGroupInput): Promise<StorageAccountListResult> =>
            client.listStorageAccountsByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_storage_account",
      description: `Deletes a storage account in Microsoft Azure via DELETE ${ACCOUNT_PATH}.`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed: AccountInput): Promise<void> =>
          client.deleteStorageAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_storage_account_properties",
      description: `Returns the properties for the specified storage account via GET ${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed: AccountInput): Promise<StorageAccount> =>
          client.getStorageAccountProperties({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_storage_account",
      description: `Updates the SKU, encryption, access tier or tags of a storage account via PATCH ${ACCOUNT_PATH}.`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed: UpdateAccountInput): Promise<StorageAccount> =>
          client.updateStorageAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "create_storage_account",
      description: `Asynchronously creates a new storage account with the specified parameters via PUT ${ACCOUNT_PATH}.`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(
          createAccountSchema,
          input,
          async (parsed: CreateAccountInput): Promise<StorageAccount | undefined> =>
            client.createStorageAccount({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "list_keys",
      description: `Lists the access keys for the specified storage account via POST ${LIST_KEYS_PATH}.`,
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed: AccountInput): Promise<StorageAccountListKeysResult> =>
          client.listKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "regenerate_key",
      description: `Regenerates one of the access keys for the specified storage account via POST ${REGENERATE_KEY_PATH}.`,
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(
          regenerateKeySchema,
          input,
          async (parsed: RegenerateKeyInput): Promise<StorageAccountListKeysResult> =>
            client.regenerateKey({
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
