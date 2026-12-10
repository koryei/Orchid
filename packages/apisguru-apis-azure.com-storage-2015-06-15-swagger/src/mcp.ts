import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type StorageAccount,
  type StorageAccountCheckNameAvailabilityParameters,
  type StorageAccountCreateParameters,
  type StorageAccountKeys,
  type StorageAccountListResult,
  type StorageAccountRegenerateKeyParameters,
  type StorageAccountUpdateParameters,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-06-15)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/)
  .describe(
    "The name of the storage account within the specified resource group. Storage account names must be between 3 and 24 characters in length and use numbers and lower-case letters only."
  );

const accountTypeSchema = z
  .enum(["Standard_LRS", "Standard_ZRS", "Standard_GRS", "Standard_RAGRS", "Premium_LRS"])
  .describe("The type of the storage account");

const customDomainSchema = z
  .object({
    name: z.string().min(1).describe("The custom domain name. Name is the CNAME source."),
    useSubDomainName: z
      .boolean()
      .optional()
      .describe("Indicates whether indirect CName validation is enabled. Default value is false."),
  })
  .strict();

const createPropertiesSchema = z
  .object({
    accountType: accountTypeSchema,
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    accountType: accountTypeSchema.optional(),
    customDomain: customDomainSchema.optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("A list of key value pairs that describe the resource");

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: z
      .object({
        location: z.string().min(1).describe("The location of the resource."),
        properties: createPropertiesSchema.optional(),
        tags: tagsSchema.optional(),
      })
      .strict()
      .describe("The parameters to provide for the created account."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: z
      .object({
        properties: updatePropertiesSchema.optional(),
        tags: tagsSchema.optional(),
      })
      .strict()
      .describe("The parameters to provide for the updated account."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    keyName: z.string().min(1).describe("The name of the key which should be regenerated -- key1 or key2."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).describe("The storage account name to check."),
    type: z.string().min(1).optional().describe("The resource type, e.g. Microsoft.Storage/storageAccounts."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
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

const accountOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "storage_accounts_check_name_availability",
      description:
        "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/checkNameAvailability`,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: StorageAccountCheckNameAvailabilityParameters = {
            name: parsed.name,
            type: parsed.type,
          };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "storage_accounts_list",
      description:
        "Lists all the storage accounts available under the subscription. Storage keys are not returned; use the listKeys operation for this.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/storageAccounts`,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.listStorageAccounts({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usage_list",
      description: "Lists the current usage count and the limit for the resources under the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/usages`,
      operationId: "Usage_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<UsageListResult> =>
          client.listUsages({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description:
        "Lists all the storage accounts available under the given resource group. Storage keys are not returned; use the listKeys operation for this.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<StorageAccountListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: ACCOUNT_BASE,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountOnlySchema,
      handler: (input) =>
        run(accountOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Returns the properties for the specified storage account including but not limited to name, SKU name, location, and account status.",
      method: "GET",
      path: ACCOUNT_BASE,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountOnlySchema,
      handler: (input) =>
        run(accountOnlySchema, input, async (parsed): Promise<StorageAccount> =>
          client.getProperties(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "storage_accounts_update",
      description:
        "Updates the SKU, encryption, access tier, or tags for a storage account, and maps the account to a custom domain.",
      method: "PATCH",
      path: ACCOUNT_BASE,
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed): Promise<StorageAccount> => {
          const parameters: StorageAccountUpdateParameters = parsed.parameters;
          return client.update(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "storage_accounts_create",
      description:
        "Asynchronously creates a new storage account with the specified parameters, or updates an existing account when the properties differ.",
      method: "PUT",
      path: ACCOUNT_BASE,
      operationId: "StorageAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<StorageAccount> => {
          const body: StorageAccountCreateParameters = parsed.account;
          return client.create(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys for the specified storage account.",
      method: "POST",
      path: `${ACCOUNT_BASE}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountOnlySchema,
      handler: (input) =>
        run(accountOnlySchema, input, async (parsed): Promise<StorageAccountKeys> =>
          client.listKeys(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys for the specified storage account.",
      method: "POST",
      path: `${ACCOUNT_BASE}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<StorageAccountKeys> => {
          const body: StorageAccountRegenerateKeyParameters = { keyName: parsed.keyName };
          return client.regenerateKey(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
