import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddDataLakeStoreParameters,
  type AddStorageAccountParameters,
  type BlobContainer,
  type ClientOptions,
  type DataLakeAnalyticsAccount,
  type DataLakeAnalyticsAccountListDataLakeStoreResult,
  type DataLakeAnalyticsAccountListResult,
  type DataLakeAnalyticsAccountListStorageAccountsResult,
  type DataLakeStoreAccountInfo,
  type ListBlobContainersResult,
  type ListSasTokensResult,
  type StorageAccountInfo,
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

/** Semantic MCP server exposing every operation of the Data Lake Analytics account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNTS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts";
const ACCOUNT_BASE = `${ACCOUNTS}/{accountName}`;
const ACCOUNT_BY_NAME = `${ACCOUNTS}/{name}`;
const STORE_BASE = `${ACCOUNT_BASE}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`;
const STORAGE_BASE = `${ACCOUNT_BASE}/StorageAccounts/{storageAccountName}`;
const CONTAINER_BASE = `${STORAGE_BASE}/Containers/{containerName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Get subscription credentials which uniquely identify Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version override (defaults to 2015-10-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Azure resource group that contains the Data Lake Analytics account");

const accountNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the Data Lake Analytics account");

const linkedAccountNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the linked Data Lake Store or Azure Storage account");

const containerNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/)
  .describe("The name of the Azure Storage blob container");

const odataQueryFields = {
  $filter: z.string().optional().describe("OData filter. Optional."),
  $top: z.number().int().optional().describe("The number of items to return. Optional."),
  $skip: z.number().int().optional().describe("The number of items to skip over before returning elements."),
  $expand: z.string().optional().describe("OData expansion of related resources."),
  $select: z.string().optional().describe("OData Select statement limiting returned properties."),
  $orderby: z.string().optional().describe("OrderBy clause. One or more comma-separated expressions."),
  $count: z.boolean().optional().describe("Request a count of the matching resources."),
  $search: z.string().optional().describe("A free form search expression."),
  $format: z.string().optional().describe("The desired return format."),
};

const storeAccountInfoPropertiesSchema = z
  .object({
    suffix: z.string().optional().describe("The optional suffix for the Data Lake Store account."),
  })
  .strict();

const storeAccountInfoSchema = z
  .object({
    name: z.string().min(1).describe("The account name of the Data Lake Store account."),
    properties: storeAccountInfoPropertiesSchema.optional(),
  })
  .strict();

const storageAccountPropertiesSchema = z
  .object({
    accessKey: z.string().min(1).describe("The access key associated with this Azure Storage account."),
    suffix: z.string().optional().describe("The optional suffix for the Data Lake account."),
  })
  .strict();

const storageAccountInfoSchema = z
  .object({
    name: z.string().min(1).describe("The account name associated with the Azure storage account."),
    properties: storageAccountPropertiesSchema,
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    dataLakeStoreAccounts: z.array(storeAccountInfoSchema).optional(),
    defaultDataLakeStoreAccount: z.string().optional(),
    maxDegreeOfParallelism: z.number().int().optional(),
    maxJobCount: z.number().int().optional(),
    storageAccounts: z.array(storageAccountInfoSchema).optional(),
  })
  .strict();

const accountSchema = z
  .object({
    location: z.string().min(1).describe("The account regional location."),
    name: z.string().optional().describe("The account name."),
    tags: z.record(z.string()).optional().describe("The value of custom properties."),
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    ...odataQueryFields,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
    ...odataQueryFields,
  })
  .strict();

const accountSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountWithQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
    ...odataQueryFields,
  })
  .strict();

const accountBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: accountSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    dataLakeStoreAccountName: linkedAccountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const addStoreAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    dataLakeStoreAccountName: linkedAccountNameSchema,
    parameters: storeAccountInfoPropertiesSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storageAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    storageAccountName: linkedAccountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const addStorageAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    storageAccountName: linkedAccountNameSchema,
    parameters: storageAccountPropertiesSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    storageAccountName: linkedAccountNameSchema,
    containerName: containerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function pickQuery(parsed: Record<string, unknown>): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  for (const key of Object.keys(odataQueryFields)) {
    const value = parsed[key];
    if (value !== undefined && value !== null) {
      out[key] = value as string | number | boolean;
    }
  }
  return out;
}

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
  const checked = schema.safeParse(input);
  if (!checked.success) {
    return errorResult(checked.error);
  }
  try {
    return textResult(await execute(checked.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "account_list",
      description: "Gets the first page of Data Lake Analytics accounts within the current subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
      operationId: "Account_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listAccounts(pickQuery(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "account_list_by_resource_group",
      description: "Gets the first page of Data Lake Analytics accounts within a specific resource group.",
      method: "GET",
      path: ACCOUNTS,
      operationId: "Account_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<DataLakeAnalyticsAccountListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, pickQuery(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "account_delete",
      description: "Begins the delete process for the Data Lake Analytics account object specified by the account name.",
      method: "DELETE",
      path: ACCOUNT_BASE,
      operationId: "Account_Delete",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteAccount(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_get",
      description: "Gets details of the specified Data Lake Analytics account.",
      method: "GET",
      path: ACCOUNT_BASE,
      operationId: "Account_Get",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.getAccount(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_update",
      description: "Updates the Data Lake Analytics account object specified by the account name (long running).",
      method: "PATCH",
      path: ACCOUNT_BY_NAME,
      operationId: "Account_Update",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(accountBodySchema, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.updateAccount(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            parsed.account,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_create",
      description: "Creates the specified Data Lake Analytics account (long running).",
      method: "PUT",
      path: ACCOUNT_BY_NAME,
      operationId: "Account_Create",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(accountBodySchema, input, async (parsed): Promise<DataLakeAnalyticsAccount> =>
          client.createAccount(
            { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
            parsed.account,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_list_data_lake_store_accounts",
      description: "Gets the first page of Data Lake Store accounts linked to the specified Data Lake Analytics account.",
      method: "GET",
      path: `${ACCOUNT_BASE}/DataLakeStoreAccounts/`,
      operationId: "Account_ListDataLakeStoreAccounts",
      inputSchema: accountWithQuerySchema,
      handler: (input) =>
        run(
          accountWithQuerySchema,
          input,
          async (parsed): Promise<DataLakeAnalyticsAccountListDataLakeStoreResult> =>
            client.listDataLakeStoreAccounts(
              { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
              pickQuery(parsed),
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "account_delete_data_lake_store_account",
      description: "Updates the Data Lake Analytics account to remove the specified Data Lake Store account.",
      method: "DELETE",
      path: STORE_BASE,
      operationId: "Account_DeleteDataLakeStoreAccount",
      inputSchema: storeAccountSchema,
      handler: (input) =>
        run(storeAccountSchema, input, async (parsed): Promise<null> => {
          await client.deleteDataLakeStoreAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              dataLakeStoreAccountName: parsed.dataLakeStoreAccountName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_get_data_lake_store_account",
      description: "Gets the specified Data Lake Store account details in the specified Data Lake Analytics account.",
      method: "GET",
      path: STORE_BASE,
      operationId: "Account_GetDataLakeStoreAccount",
      inputSchema: storeAccountSchema,
      handler: (input) =>
        run(storeAccountSchema, input, async (parsed): Promise<DataLakeStoreAccountInfo> =>
          client.getDataLakeStoreAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              dataLakeStoreAccountName: parsed.dataLakeStoreAccountName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_add_data_lake_store_account",
      description: "Updates the specified Data Lake Analytics account to include the additional Data Lake Store account.",
      method: "PUT",
      path: STORE_BASE,
      operationId: "Account_AddDataLakeStoreAccount",
      inputSchema: addStoreAccountSchema,
      handler: (input) =>
        run(addStoreAccountSchema, input, async (parsed): Promise<null> => {
          const body: AddDataLakeStoreParameters = { properties: parsed.parameters };
          await client.addDataLakeStoreAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              dataLakeStoreAccountName: parsed.dataLakeStoreAccountName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_list_storage_accounts",
      description: "Gets the first page of Azure Storage accounts linked to the specified Data Lake Analytics account.",
      method: "GET",
      path: `${ACCOUNT_BASE}/StorageAccounts/`,
      operationId: "Account_ListStorageAccounts",
      inputSchema: accountWithQuerySchema,
      handler: (input) =>
        run(
          accountWithQuerySchema,
          input,
          async (parsed): Promise<DataLakeAnalyticsAccountListStorageAccountsResult> =>
            client.listStorageAccounts(
              { resourceGroupName: parsed.resourceGroupName, accountName: parsed.accountName },
              pickQuery(parsed),
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "account_delete_storage_account",
      description: "Updates the specified Data Lake Analytics account to remove an Azure Storage account.",
      method: "DELETE",
      path: STORAGE_BASE,
      operationId: "Account_DeleteStorageAccount",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<null> => {
          await client.deleteStorageAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_get_storage_account",
      description: "Gets the specified Azure Storage account linked to the given Data Lake Analytics account.",
      method: "GET",
      path: STORAGE_BASE,
      operationId: "Account_GetStorageAccount",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<StorageAccountInfo> =>
          client.getStorageAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_update_storage_account",
      description: "Updates the Azure Storage blob account details, such as the access key and/or suffix.",
      method: "PATCH",
      path: STORAGE_BASE,
      operationId: "Account_UpdateStorageAccount",
      inputSchema: addStorageAccountSchema,
      handler: (input) =>
        run(addStorageAccountSchema, input, async (parsed): Promise<null> => {
          const body: AddStorageAccountParameters = { properties: parsed.parameters };
          await client.updateStorageAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_add_storage_account",
      description: "Updates the specified Data Lake Analytics account to add an Azure Storage account.",
      method: "PUT",
      path: STORAGE_BASE,
      operationId: "Account_AddStorageAccount",
      inputSchema: addStorageAccountSchema,
      handler: (input) =>
        run(addStorageAccountSchema, input, async (parsed): Promise<null> => {
          const body: AddStorageAccountParameters = { properties: parsed.parameters };
          await client.addStorageAccount(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "account_list_storage_containers",
      description: "Lists the Azure Storage containers associated with the specified accounts combination.",
      method: "GET",
      path: `${STORAGE_BASE}/Containers`,
      operationId: "Account_ListStorageContainers",
      inputSchema: storageAccountSchema,
      handler: (input) =>
        run(storageAccountSchema, input, async (parsed): Promise<ListBlobContainersResult> =>
          client.listStorageContainers(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_get_storage_container",
      description: "Gets the specified Azure Storage container associated with the given accounts.",
      method: "GET",
      path: CONTAINER_BASE,
      operationId: "Account_GetStorageContainer",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed): Promise<BlobContainer> =>
          client.getStorageContainer(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
              containerName: parsed.containerName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_list_sas_tokens",
      description: "Gets the SAS token associated with the specified accounts and container combination.",
      method: "POST",
      path: `${CONTAINER_BASE}/listSasTokens`,
      operationId: "Account_ListSasTokens",
      inputSchema: containerSchema,
      handler: (input) =>
        run(containerSchema, input, async (parsed): Promise<ListSasTokensResult> =>
          client.listSasTokens(
            {
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              storageAccountName: parsed.storageAccountName,
              containerName: parsed.containerName,
            },
            { apiVersion: parsed.apiVersion }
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
