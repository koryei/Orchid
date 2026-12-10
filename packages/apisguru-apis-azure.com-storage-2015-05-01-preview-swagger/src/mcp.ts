import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type StorageAccount,
  type StorageAccountCreateParameters,
  type StorageAccountKeys,
  type StorageAccountListResult,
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

/** Semantic MCP server exposing every operation of the storage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Storage`;
const ACCOUNTS_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;

const subscriptionIdSchema = z.string().min(1).describe("Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/, "must be 3-24 lower-case letters or digits")
  .describe("Storage account name.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version query parameter, e.g. 2015-05-01-preview");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountTypeSchema = z
  .enum(["Standard_LRS", "Standard_ZRS", "Standard_GRS", "Standard_RAGRS", "Premium_LRS"])
  .describe("Storage account SKU / replication type.");

const customDomainSchema = z
  .object({
    name: z.string().optional().describe("Custom domain name (CNAME source)."),
    useSubDomainName: z.boolean().optional().describe("Indirect CName validation enabled."),
  })
  .strict()
  .describe("The custom domain assigned to a storage account.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const resourceShape = {
  location: z.string().min(1).describe("Resource location."),
  tags: tagsSchema.optional(),
};

const createBodySchema = z
  .object({
    ...resourceShape,
    properties: z.object({ accountType: accountTypeSchema.optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters to provide for the created account.");

const updateBodySchema = z
  .object({
    ...resourceShape,
    properties: z
      .object({ accountType: accountTypeSchema.optional(), customDomain: customDomainSchema.optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters to update on the account.");

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ name: z.string().optional(), type: z.string().optional() })
      .strict()
      .describe("The name of the storage account to check."),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: createBodySchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: updateBodySchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ keyName: z.enum(["key1", "key2"]).optional().describe("Key to regenerate.") })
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
      name: "storage_accounts_check_name_availability",
      description: `Checks that an account name is valid and is not in use. POST ${PROVIDER_PATH}/checkNameAvailability`,
      method: "POST",
      path: `${PROVIDER_PATH}/checkNameAvailability`,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, (parsed): Promise<CheckNameAvailabilityResult> =>
          client.checkNameAvailability({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "storage_accounts_list",
      description: `Lists all storage accounts available under the subscription. GET ${PROVIDER_PATH}/storageAccounts`,
      method: "GET",
      path: `${PROVIDER_PATH}/storageAccounts`,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "usage_list",
      description: `Gets the current usage count and limit for subscription resources. GET ${PROVIDER_PATH}/usages`,
      method: "GET",
      path: `${PROVIDER_PATH}/usages`,
      operationId: "Usage_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<UsageListResult> =>
          client.usageList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: `Lists all storage accounts available under a resource group. GET ${ACCOUNTS_PATH}`,
      method: "GET",
      path: ACCOUNTS_PATH,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<StorageAccountListResult> =>
          client.storageAccountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: `Deletes a storage account. DELETE ${ACCOUNT_PATH}`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountScopeSchema,
      handler: (input) =>
        run(accountScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.storageAccountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "storage_accounts_get_properties",
      description: `Returns the properties of a storage account. GET ${ACCOUNT_PATH}`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountScopeSchema,
      handler: (input) =>
        run(accountScopeSchema, input, (parsed): Promise<StorageAccount> =>
          client.storageAccountsGetProperties({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_update",
      description: `Updates the account type, tags or custom domain of a storage account. PATCH ${ACCOUNT_PATH}`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed): Promise<StorageAccount> =>
          client.storageAccountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as StorageAccountUpdateParameters,
          })
        ),
    },
    {
      name: "storage_accounts_create",
      description: `Asynchronously creates a storage account. PUT ${ACCOUNT_PATH}`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<StorageAccount> =>
          client.storageAccountsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as StorageAccountCreateParameters,
          })
        ),
    },
    {
      name: "storage_accounts_list_keys",
      description: `Lists the access keys of a storage account. POST ${ACCOUNT_PATH}/listKeys`,
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountScopeSchema,
      handler: (input) =>
        run(accountScopeSchema, input, (parsed): Promise<StorageAccountKeys> =>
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
      description: `Regenerates an access key of a storage account. POST ${ACCOUNT_PATH}/regenerateKey`,
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, (parsed): Promise<StorageAccountKeys> =>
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

export { accountTypeSchema, customDomainSchema };
export type { ClientOptions };
