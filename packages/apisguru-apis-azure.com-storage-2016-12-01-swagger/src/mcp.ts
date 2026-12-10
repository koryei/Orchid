import { z } from "zod";
import {
  ApiError,
  StorageManagementClient,
  type RequestOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2016-12-01-swagger";
const SERVER_VERSION = "2016-12-01";

const subscriptionId = z.string().min(1).describe("Azure subscription id (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group name within the subscription");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .describe("Storage account name: 3-24 lowercase letters and numbers");
const jsonObject = z.record(z.string(), z.unknown()).describe("Arbitrary JSON object");

const checkNameSchema = z
  .object({
    subscriptionId,
    name: z.string().min(1).describe("Candidate storage account name"),
    type: z
      .literal("Microsoft.Storage/storageAccounts")
      .describe("Resource type of the checked name"),
  })
  .strict();

const listSchema = z.object({ subscriptionId }).strict();

const listByGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const accountSchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    sku: z
      .object({ name: z.string().optional(), tier: z.string().optional() })
      .describe("Target SKU of the account")
      .optional(),
    tags: z.record(z.string(), z.string()).describe("Resource tags").optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    sku: z
      .object({ name: z.string().min(1), tier: z.string().optional() })
      .describe("SKU, required for creation"),
    kind: z.enum(["Storage", "BlobStorage"]).describe("Kind of storage account"),
    location: z.string().min(1).describe("Azure geo region"),
    tags: z.record(z.string(), z.string()).optional(),
    properties: jsonObject.optional(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    keyName: z.string().min(1).describe("Key to regenerate, e.g. key1 or key2"),
  })
  .strict();

const accountSasSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    signedServices: z.string().min(1),
    signedResourceTypes: z.string().min(1),
    signedPermission: z.string().min(1),
    signedExpiry: z.string().min(1),
    signedStart: z.string().optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.string().optional(),
    keyToSign: z.string().optional(),
  })
  .strict();

const serviceSasSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    canonicalizedResource: z.string().min(1),
    signedResource: z.string().min(1),
    signedExpiry: z.string().optional(),
    signedStart: z.string().optional(),
    signedPermission: z.string().optional(),
    signedIdentifier: z.string().max(64).optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.string().optional(),
    keyToSign: z.string().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: StorageManagementClient,
  options: RequestOptions = {}
): readonly McpTool[] {
  return [
    {
      name: "storage_accounts_check_name_availability",
      description:
        "Check whether a storage account name is valid and not already in use (POST .../checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (p) =>
          client.checkNameAvailability(p.subscriptionId, { name: p.name, type: p.type }, options)
        ),
    },
    {
      name: "storage_accounts_list",
      description: "List every storage account in the subscription (GET .../storageAccounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p) => client.list(p.subscriptionId, options)),
    },
    {
      name: "usage_list",
      description:
        "Get the current usage count and limit for subscription resources (GET .../usages).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages",
      operationId: "Usage_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p) => client.listUsages(p.subscriptionId, options)),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description:
        "List storage accounts in one resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: listByGroupSchema,
      handler: (input) =>
        run(listByGroupSchema, input, async (p) =>
          client.listByResourceGroup(p.subscriptionId, p.resourceGroupName, options)
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Delete a storage account (DELETE .../storageAccounts/{accountName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (p) => {
          await client.delete(p.subscriptionId, p.resourceGroupName, p.accountName, options);
          return { deleted: p.accountName };
        }),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Get name, SKU, location and status properties of a storage account (GET .../storageAccounts/{accountName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (p) =>
          client.getProperties(p.subscriptionId, p.resourceGroupName, p.accountName, options)
        ),
    },
    {
      name: "storage_accounts_update",
      description:
        "Update SKU, tags, encryption, access tier or custom domain of an account (PATCH .../storageAccounts/{accountName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (p) =>
          client.update(
            p.subscriptionId,
            p.resourceGroupName,
            p.accountName,
            { sku: p.sku, tags: p.tags, properties: p.properties },
            options
          )
        ),
    },
    {
      name: "storage_accounts_create",
      description: "Create or update a storage account (PUT .../storageAccounts/{accountName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (p) =>
          client.create(
            p.subscriptionId,
            p.resourceGroupName,
            p.accountName,
            {
              sku: p.sku,
              kind: p.kind,
              location: p.location,
              tags: p.tags,
              properties: p.properties,
            },
            options
          )
        ),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "List SAS credentials of a storage account (POST .../ListAccountSas).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSasSchema,
      handler: (input) =>
        run(accountSasSchema, input, async (p) =>
          client.listAccountSas(
            p.subscriptionId,
            p.resourceGroupName,
            p.accountName,
            {
              signedServices: p.signedServices,
              signedResourceTypes: p.signedResourceTypes,
              signedPermission: p.signedPermission,
              signedExpiry: p.signedExpiry,
              signedStart: p.signedStart,
              signedIp: p.signedIp,
              signedProtocol: p.signedProtocol,
              keyToSign: p.keyToSign,
            },
            options
          )
        ),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "List service SAS credentials of a specific resource (POST .../ListServiceSas).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSasSchema,
      handler: (input) =>
        run(serviceSasSchema, input, async (p) =>
          client.listServiceSas(
            p.subscriptionId,
            p.resourceGroupName,
            p.accountName,
            {
              canonicalizedResource: p.canonicalizedResource,
              signedResource: p.signedResource,
              signedExpiry: p.signedExpiry,
              signedStart: p.signedStart,
              signedPermission: p.signedPermission,
              signedIdentifier: p.signedIdentifier,
              signedIp: p.signedIp,
              signedProtocol: p.signedProtocol,
              keyToSign: p.keyToSign,
            },
            options
          )
        ),
    },
    {
      name: "storage_accounts_list_keys",
      description: "List the access keys of a storage account (POST .../listKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (p) =>
          client.listKeys(p.subscriptionId, p.resourceGroupName, p.accountName, options)
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerate one access key of a storage account (POST .../regenerateKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (p) =>
          client.regenerateKey(
            p.subscriptionId,
            p.resourceGroupName,
            p.accountName,
            { keyName: p.keyName },
            options
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: StorageManagementClient,
  options: RequestOptions = {}
): McpServer {
  const tools = createMcpTools(client, options);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StorageManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StorageManagementClient());
