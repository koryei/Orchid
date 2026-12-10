import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountSasParameters,
  type ClientOptions,
  type ServiceSasParameters,
  type StorageAccountCheckNameAvailabilityParameters,
  type StorageAccountCreateParameters,
  type StorageAccountRegenerateKeyParameters,
  type StorageAccountUpdateParameters,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");

const accountPathSchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90).describe("Name of the resource group"),
    accountName: z.string().min(3).max(24).describe("Name of the storage account"),
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const subscriptionPathSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const emptySchema = z.object({}).strict();

const checkNameSchema = z
  .object({
    name: z.string().min(1).describe("Storage account name to validate"),
    type: z.literal("Microsoft.Storage/storageAccounts").optional(),
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().min(1),
    tier: z.string().min(1).optional(),
    kind: z.string().min(1).optional(),
    locations: z.array(z.string()).optional(),
    resourceType: z.string().optional(),
  })
  .passthrough();

const tagsSchema = z.record(z.string()).optional();

const createAccountSchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90),
    accountName: z.string().min(3).max(24),
    subscriptionId: subscriptionIdSchema,
    location: z.string().min(1).describe("Azure region of the storage account"),
    kind: z.enum(["Storage", "BlobStorage"]),
    sku: skuSchema,
    tags: tagsSchema,
    identity: z.record(z.unknown()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const updateAccountSchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90),
    accountName: z.string().min(3).max(24),
    subscriptionId: subscriptionIdSchema,
    sku: skuSchema.optional(),
    tags: tagsSchema,
    identity: z.record(z.unknown()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const accountSasSchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90),
    accountName: z.string().min(3).max(24),
    subscriptionId: subscriptionIdSchema,
    signedServices: z.enum(["b", "q", "t", "f"]),
    signedResourceTypes: z.enum(["s", "c", "o"]),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]),
    signedExpiry: z.string().min(1).describe("ISO-8601 expiry time of the SAS"),
    signedStart: z.string().min(1).optional(),
    signedIp: z.string().min(1).optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    keyToSign: z.string().min(1).optional(),
  })
  .strict();

const serviceSasSchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90),
    accountName: z.string().min(3).max(24),
    subscriptionId: subscriptionIdSchema,
    canonicalizedResource: z.string().min(1),
    signedResource: z.enum(["b", "c", "f", "s"]),
    signedExpiry: z.string().min(1).optional(),
    signedStart: z.string().min(1).optional(),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]).optional(),
    signedIp: z.string().min(1).optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    signedIdentifier: z.string().max(64).optional(),
    keyToSign: z.string().min(1).optional(),
    rscc: z.string().optional(),
    rscd: z.string().optional(),
    rsce: z.string().optional(),
    rscl: z.string().optional(),
    rsct: z.string().optional(),
    startPk: z.string().optional(),
    endPk: z.string().optional(),
    startRk: z.string().optional(),
    endRk: z.string().optional(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    resourceGroupName: z.string().min(1).max(90),
    accountName: z.string().min(3).max(24),
    subscriptionId: subscriptionIdSchema,
    keyName: z.string().min(1).describe("Key to regenerate: key1 or key2"),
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
      name: "operations_list",
      description: "Lists all of the available Storage Rest API operations.",
      method: "GET",
      path: "/providers/Microsoft.Storage/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.operationsList()),
    },
    {
      name: "storage_accounts_check_name_availability",
      description: "Checks that the storage account name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed) => {
          const body: StorageAccountCheckNameAvailabilityParameters = {
            name: parsed.name,
            type: parsed.type ?? "Microsoft.Storage/storageAccounts",
          };
          return client.storageAccountsCheckNameAvailability(body, { subscriptionId: parsed.subscriptionId });
        }),
    },
    {
      name: "skus_list",
      description: "Lists the available SKUs supported by Microsoft.Storage for given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      operationId: "Skus_List",
      inputSchema: subscriptionPathSchema,
      handler: (input) =>
        run(subscriptionPathSchema, input, async (parsed) => client.skusList({ subscriptionId: parsed.subscriptionId })),
    },
    {
      name: "storage_accounts_list",
      description:
        "Lists all the storage accounts available under the subscription. Storage keys are not returned; use listKeys for those.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionPathSchema,
      handler: (input) =>
        run(subscriptionPathSchema, input, async (parsed) =>
          client.storageAccountsList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "usage_list",
      description: "Gets the current usage count and the limit for the resources under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages",
      operationId: "Usage_List",
      inputSchema: subscriptionPathSchema,
      handler: (input) =>
        run(subscriptionPathSchema, input, async (parsed) => client.usageList({ subscriptionId: parsed.subscriptionId })),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "Lists all the storage accounts available under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: z.object({ resourceGroupName: z.string().min(1).max(90), subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName: z.string().min(1).max(90), subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed) =>
            client.storageAccountsListByResourceGroup({
              resourceGroupName: parsed.resourceGroupName,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Deletes a storage account in Microsoft Azure.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Delete",
      inputSchema: accountPathSchema,
      handler: (input) => run(accountPathSchema, input, async (parsed) => client.storageAccountsDelete(parsed)),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Returns the properties for the specified storage account including name, SKU name, location and account status.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountPathSchema,
      handler: (input) => run(accountPathSchema, input, async (parsed) => client.storageAccountsGetProperties(parsed)),
    },
    {
      name: "storage_accounts_update",
      description: "Updates the SKU, encryption, access tier, tags or custom domain of a storage account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed) => {
          const body: StorageAccountUpdateParameters = {
            sku: parsed.sku,
            tags: parsed.tags,
            identity: parsed.identity,
            properties: parsed.properties,
          };
          return client.storageAccountsUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              subscriptionId: parsed.subscriptionId,
            },
            body
          );
        }),
    },
    {
      name: "storage_accounts_create",
      description: "Asynchronously creates a new storage account with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed) => {
          const body: StorageAccountCreateParameters = {
            sku: parsed.sku,
            kind: parsed.kind,
            location: parsed.location,
            tags: parsed.tags,
            identity: parsed.identity,
            properties: parsed.properties,
          };
          return client.storageAccountsCreate(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              subscriptionId: parsed.subscriptionId,
            },
            body
          );
        }),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "List SAS credentials of a storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(accountSasSchema, input, async (parsed) => {
          const body: AccountSasParameters = {
            signedServices: parsed.signedServices,
            signedResourceTypes: parsed.signedResourceTypes,
            signedPermission: parsed.signedPermission,
            signedExpiry: parsed.signedExpiry,
            signedStart: parsed.signedStart,
            signedIp: parsed.signedIp,
            signedProtocol: parsed.signedProtocol,
            keyToSign: parsed.keyToSign,
          };
          return client.storageAccountsListAccountSAS(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              subscriptionId: parsed.subscriptionId,
            },
            body
          );
        }),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "List service SAS credentials of a specific resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(serviceSasSchema, input, async (parsed) => {
          const body: ServiceSasParameters = {
            canonicalizedResource: parsed.canonicalizedResource,
            signedResource: parsed.signedResource,
            signedExpiry: parsed.signedExpiry,
            signedStart: parsed.signedStart,
            signedPermission: parsed.signedPermission,
            signedIp: parsed.signedIp,
            signedProtocol: parsed.signedProtocol,
            signedIdentifier: parsed.signedIdentifier,
            keyToSign: parsed.keyToSign,
            rscc: parsed.rscc,
            rscd: parsed.rscd,
            rsce: parsed.rsce,
            rscl: parsed.rscl,
            rsct: parsed.rsct,
            startPk: parsed.startPk,
            endPk: parsed.endPk,
            startRk: parsed.startRk,
            endRk: parsed.endRk,
          };
          return client.storageAccountsListServiceSAS(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              subscriptionId: parsed.subscriptionId,
            },
            body
          );
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description: "Lists the access keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountPathSchema,
      handler: (input) => run(accountPathSchema, input, async (parsed) => client.storageAccountsListKeys(parsed)),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerates one of the access keys for the specified storage account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed) => {
          const body: StorageAccountRegenerateKeyParameters = { keyName: parsed.keyName };
          return client.storageAccountsRegenerateKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              subscriptionId: parsed.subscriptionId,
            },
            body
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
