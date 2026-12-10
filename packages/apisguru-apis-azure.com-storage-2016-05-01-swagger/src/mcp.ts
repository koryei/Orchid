import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountSasParameters,
  type ClientOptions,
  type ServiceSasParameters,
} from "./client";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNTS = `${RG}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;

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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group name within the subscription");
const accountName = z
  .string()
  .min(3)
  .max(24)
  .describe("Storage account name (3-24 lower-case letters and numbers)");

const subscriptionScope = z.object({ subscriptionId }).strict();

const resourceGroupScope = z.object({ subscriptionId, resourceGroupName }).strict();

const accountScope = z.object({ subscriptionId, resourceGroupName, accountName }).strict();

const customDomain = z
  .object({
    name: z.string().min(1).describe("CNAME source of the custom domain"),
    useSubDomainName: z.boolean().optional(),
  })
  .strict();

const encryptionService = z.object({ enabled: z.boolean().optional() }).strict();

const encryption = z
  .object({
    keySource: z.enum(["Microsoft.Storage"]),
    services: z.object({ blob: encryptionService.optional() }).strict().optional(),
  })
  .strict();

const accountProperties = z
  .object({
    accessTier: z.enum(["Hot", "Cool"]).optional(),
    customDomain: customDomain.optional(),
    encryption: encryption.optional(),
  })
  .strict();

const sku = z
  .object({
    name: z.enum(["Standard_LRS", "Standard_GRS", "Standard_RAGRS", "Standard_ZRS", "Premium_LRS"]),
    tier: z.enum(["Standard", "Premium"]).optional(),
  })
  .strict();

const tags = z.record(z.string()).optional();

const checkNameAvailability = subscriptionScope
  .extend({
    name: z.string().min(3).max(24).describe("Storage account name to validate"),
    type: z
      .enum(["Microsoft.Storage/storageAccounts"])
      .describe("Resource type the name is checked against"),
  })
  .strict();

const createAccount = accountScope
  .extend({
    location: z.string().min(1).describe("Azure geo region, e.g. westeurope"),
    kind: z.enum(["Storage", "BlobStorage"]),
    sku,
    tags,
    properties: accountProperties.optional(),
  })
  .strict();

const updateAccount = accountScope
  .extend({ sku: sku.optional(), tags, properties: accountProperties.optional() })
  .strict();

const regenerateKey = accountScope
  .extend({ keyName: z.string().min(1).describe("Key to regenerate: key1 or key2") })
  .strict();

const accountSas = accountScope
  .extend({
    signedServices: z.enum(["b", "q", "t", "f"]),
    signedResourceTypes: z.enum(["s", "c", "o"]),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]),
    signedExpiry: z.string().min(1).describe("ISO-8601 expiry time of the SAS"),
    signedStart: z.string().optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    keyToSign: z.string().optional(),
  })
  .strict();

const serviceSas = accountScope
  .extend({
    canonicalizedResource: z.string().min(1).describe("Canonical path of the signed resource"),
    signedResource: z.enum(["b", "c", "f", "s"]),
    signedPermission: z.enum(["r", "d", "w", "l", "a", "c", "u", "p"]).optional(),
    signedExpiry: z.string().optional(),
    signedStart: z.string().optional(),
    signedIp: z.string().optional(),
    signedProtocol: z.enum(["https,http", "https"]).optional(),
    signedIdentifier: z.string().max(64).optional(),
    keyToSign: z.string().optional(),
    startPk: z.string().optional(),
    startRk: z.string().optional(),
    endPk: z.string().optional(),
    endRk: z.string().optional(),
    rscc: z.string().optional(),
    rscd: z.string().optional(),
    rsce: z.string().optional(),
    rscl: z.string().optional(),
    rsct: z.string().optional(),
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
        "Check whether a storage account name is valid and unused (POST .../checkNameAvailability).",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Storage/checkNameAvailability`,
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: checkNameAvailability,
      handler: (input) =>
        run(checkNameAvailability, input, async (parsed) =>
          client.checkNameAvailability(
            { name: parsed.name, type: parsed.type },
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "storage_accounts_list",
      description: "List every storage account in the subscription (GET .../storageAccounts).",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Storage/storageAccounts`,
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed) =>
          client.listStorageAccounts({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "usage_list",
      description: "Get usage counts and limits for storage resources (GET .../usages).",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Storage/usages`,
      operationId: "Usage_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed) =>
          client.listUsages({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description: "List storage accounts inside one resource group (GET .../storageAccounts).",
      method: "GET",
      path: `${RG}/providers/Microsoft.Storage/storageAccounts`,
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, async (parsed) =>
          client.listStorageAccountsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "storage_accounts_delete",
      description: "Delete a storage account (DELETE .../storageAccounts/{accountName}).",
      method: "DELETE",
      path: ACCOUNT,
      operationId: "StorageAccounts_Delete",
      inputSchema: accountScope,
      handler: (input) =>
        run(accountScope, input, async (parsed) =>
          client.deleteStorageAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "storage_accounts_get_properties",
      description: "Read the properties of a storage account (GET .../storageAccounts/{accountName}).",
      method: "GET",
      path: ACCOUNT,
      operationId: "StorageAccounts_GetProperties",
      inputSchema: accountScope,
      handler: (input) =>
        run(accountScope, input, async (parsed) =>
          client.getStorageAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "storage_accounts_update",
      description: "Update SKU, tags, encryption or access tier (PATCH .../storageAccounts/{accountName}).",
      method: "PATCH",
      path: ACCOUNT,
      operationId: "StorageAccounts_Update",
      inputSchema: updateAccount,
      handler: (input) =>
        run(updateAccount, input, async (parsed) =>
          client.updateStorageAccount(
            {
              sku: parsed.sku,
              tags: parsed.tags,
              properties: parsed.properties,
            },
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            }
          )
        ),
    },
    {
      name: "storage_accounts_create",
      description: "Create or replace a storage account (PUT .../storageAccounts/{accountName}).",
      method: "PUT",
      path: ACCOUNT,
      operationId: "StorageAccounts_Create",
      inputSchema: createAccount,
      handler: (input) =>
        run(createAccount, input, async (parsed) =>
          client.createStorageAccount(
            {
              location: parsed.location,
              kind: parsed.kind,
              sku: parsed.sku,
              tags: parsed.tags,
              properties: parsed.properties,
            },
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            }
          )
        ),
    },
    {
      name: "storage_accounts_list_account_sas",
      description: "Create an account SAS token (POST .../storageAccounts/{accountName}/ListAccountSas).",
      method: "POST",
      path: `${ACCOUNT}/ListAccountSas`,
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountSas,
      handler: (input) =>
        run(accountSas, input, async (parsed) => {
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
          return client.listAccountSas(body, {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          });
        }),
    },
    {
      name: "storage_accounts_list_service_sas",
      description: "Create a service SAS token (POST .../storageAccounts/{accountName}/ListServiceSas).",
      method: "POST",
      path: `${ACCOUNT}/ListServiceSas`,
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: serviceSas,
      handler: (input) =>
        run(serviceSas, input, async (parsed) => {
          const body: ServiceSasParameters = {
            canonicalizedResource: parsed.canonicalizedResource,
            signedResource: parsed.signedResource,
            signedPermission: parsed.signedPermission,
            signedExpiry: parsed.signedExpiry,
            signedStart: parsed.signedStart,
            signedIp: parsed.signedIp,
            signedProtocol: parsed.signedProtocol,
            signedIdentifier: parsed.signedIdentifier,
            keyToSign: parsed.keyToSign,
            startPk: parsed.startPk,
            startRk: parsed.startRk,
            endPk: parsed.endPk,
            endRk: parsed.endRk,
            rscc: parsed.rscc,
            rscd: parsed.rscd,
            rsce: parsed.rsce,
            rscl: parsed.rscl,
            rsct: parsed.rsct,
          };
          return client.listServiceSas(body, {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          });
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description: "List the access keys of a storage account (POST .../storageAccounts/{accountName}/listKeys).",
      method: "POST",
      path: `${ACCOUNT}/listKeys`,
      operationId: "StorageAccounts_ListKeys",
      inputSchema: accountScope,
      handler: (input) =>
        run(accountScope, input, async (parsed) =>
          client.listKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description: "Regenerate one access key (POST .../storageAccounts/{accountName}/regenerateKey).",
      method: "POST",
      path: `${ACCOUNT}/regenerateKey`,
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: regenerateKey,
      handler: (input) =>
        run(regenerateKey, input, async (parsed) =>
          client.regenerateKey(
            { keyName: parsed.keyName },
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            }
          )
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
