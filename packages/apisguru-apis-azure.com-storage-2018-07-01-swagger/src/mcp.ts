import { z } from "zod";
import { ApiError, StorageClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-storage-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const jsonObject = z.record(z.unknown()).describe("JSON request body");

const subscriptionOnly = z.object({ subscriptionId: z.string().min(1).describe("Target subscription ID") }).strict();

const subscriptionLocation = z
  .object({
    subscriptionId: z.string().min(1).describe("Target subscription ID"),
    location: z.string().min(1).describe("Azure location, e.g. eastus2"),
  })
  .strict();

const resourceGroup = z
  .object({
    subscriptionId: z.string().min(1).describe("Target subscription ID"),
    resourceGroupName: z.string().min(1).max(90).describe("Resource group name (case insensitive)"),
  })
  .strict();

const account = z
  .object({
    subscriptionId: z.string().min(1).describe("Target subscription ID"),
    resourceGroupName: z.string().min(1).max(90).describe("Resource group name (case insensitive)"),
    accountName: z.string().min(3).max(24).describe("Storage account name (3-24 lower-case alphanumeric)"),
  })
  .strict();

const accountWithBody = account
  .extend({ body: jsonObject })
  .strict();

const getProperties = account
  .extend({ expand: z.literal("geoReplicationStats").optional().describe("Expand account properties") })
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
export function createMcpTools(client: StorageClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Storage Rest API operations. GET /providers/Microsoft.Storage/operations",
      method: "GET",
      path: "/providers/Microsoft.Storage/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) => run(z.object({}).strict(), input, async () => client.operationsList()),
    },
    {
      name: "storage_accounts_check_name_availability",
      description:
        "Checks that the storage account name is valid and is not already in use. POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      operationId: "StorageAccounts_CheckNameAvailability",
      inputSchema: subscriptionOnly.extend({ body: jsonObject }).strict(),
      handler: (input) =>
        run(
          subscriptionOnly.extend({ body: jsonObject }).strict(),
          input,
          async (parsed) => client.storageAccountsCheckNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "usages_list_by_location",
      description:
        "Gets the current usage count and the limit for the resources of the location under the subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      operationId: "Usages_ListByLocation",
      inputSchema: subscriptionLocation,
      handler: (input) =>
        run(subscriptionLocation, input, async (parsed) =>
          client.usagesListByLocation(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "skus_list",
      description:
        "Lists the available SKUs supported by Microsoft.Storage for the given subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      operationId: "Skus_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed) => client.skusList(parsed.subscriptionId)),
    },
    {
      name: "storage_accounts_list",
      description:
        "Lists all the storage accounts available under the subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed) => client.storageAccountsList(parsed.subscriptionId)),
    },
    {
      name: "storage_accounts_list_by_resource_group",
      description:
        "Lists all the storage accounts available under the given resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      operationId: "StorageAccounts_ListByResourceGroup",
      inputSchema: resourceGroup,
      handler: (input) =>
        run(resourceGroup, input, async (parsed) =>
          client.storageAccountsListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "storage_accounts_delete",
      description:
        "Deletes a storage account in Microsoft Azure. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Delete",
      inputSchema: account,
      handler: (input) =>
        run(account, input, async (parsed) => {
          await client.storageAccountsDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName
          );
          return undefined;
        }),
    },
    {
      name: "storage_accounts_get_properties",
      description:
        "Returns the properties for the specified storage account including name, SKU name, location and account status. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_GetProperties",
      inputSchema: getProperties,
      handler: (input) =>
        run(getProperties, input, async (parsed) =>
          client.storageAccountsGetProperties(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "storage_accounts_update",
      description:
        "Updates SKU, encryption, access tier, tags or custom domain of a storage account. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Update",
      inputSchema: accountWithBody,
      handler: (input) =>
        run(accountWithBody, input, async (parsed) =>
          client.storageAccountsUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          )
        ),
    },
    {
      name: "storage_accounts_create",
      description:
        "Asynchronously creates a new storage account with the specified parameters. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      operationId: "StorageAccounts_Create",
      inputSchema: accountWithBody,
      handler: (input) =>
        run(accountWithBody, input, async (parsed) =>
          client.storageAccountsCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          )
        ),
    },
    {
      name: "storage_accounts_list_account_sas",
      description:
        "Lists SAS credentials of a storage account. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      operationId: "StorageAccounts_ListAccountSAS",
      inputSchema: accountWithBody,
      handler: (input) =>
        run(accountWithBody, input, async (parsed) =>
          client.storageAccountsListAccountSas(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          )
        ),
    },
    {
      name: "storage_accounts_list_service_sas",
      description:
        "Lists service SAS credentials of a specific resource. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      operationId: "StorageAccounts_ListServiceSAS",
      inputSchema: accountWithBody,
      handler: (input) =>
        run(accountWithBody, input, async (parsed) =>
          client.storageAccountsListServiceSas(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          )
        ),
    },
    {
      name: "storage_accounts_failover",
      description:
        "Triggers failover for a storage account in case of availability issues. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
      operationId: "StorageAccounts_Failover",
      inputSchema: account,
      handler: (input) =>
        run(account, input, async (parsed) => {
          await client.storageAccountsFailover(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName
          );
          return undefined;
        }),
    },
    {
      name: "storage_accounts_list_keys",
      description:
        "Lists the access keys for the specified storage account. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      operationId: "StorageAccounts_ListKeys",
      inputSchema: account,
      handler: (input) =>
        run(account, input, async (parsed) =>
          client.storageAccountsListKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "storage_accounts_regenerate_key",
      description:
        "Regenerates one of the access keys for the specified storage account. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      operationId: "StorageAccounts_RegenerateKey",
      inputSchema: accountWithBody,
      handler: (input) =>
        run(accountWithBody, input, async (parsed) =>
          client.storageAccountsRegenerateKey(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StorageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StorageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StorageClient());

export type { ClientOptions };
