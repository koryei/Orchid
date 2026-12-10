import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type StorageAccount,
  type StorageAccountList,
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

/** Semantic MCP server exposing every operation of the storage accounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountId}`;

const subscriptionIdSchema = z.string().min(1).describe("Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const farmIdSchema = z.string().min(1).describe("Farm Id.");
const accountIdSchema = z
  .string()
  .min(1)
  .describe("Internal storage account ID, which is not visible to tenant.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version query parameter, e.g. 2015-12-01-preview");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    summary: z
      .boolean()
      .describe("Switch for whether summary or detailed information is returned."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    accountId: accountIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationStatusSchema = z
  .enum(["Available", "Unavailable"])
  .describe("Status indicating whether the primary location of the storage account is available.");

const storageAccountStateSchema = z
  .enum(["Creating", "Succeeded", "Suspended"])
  .describe("Storage account state.");

const storageAccountStatusSchema = z
  .enum(["Active", "Deleted", "OutOfRetentionPeriod", "Recycled"])
  .describe("The state of storage account in WAC.");

const storageAccountTypeSchema = z
  .enum(["Standard_LRS", "Standard_GRS", "Standard_ZRS", "Standard_RAGRS", "Premium_LRS"])
  .describe("Storage account type.");

const storageAccountOperationSchema = z
  .enum(["None", "Create", "Update", "Suspend", "Delete", "Undelete"])
  .describe("The permissions of storage account in WAC.");

const wacAccountPermissionsSchema = z
  .enum(["Empty", "None", "Read", "Delete", "Write", "Full"])
  .describe("Current operation being performed on Storage Account.");

const wacAccountStatesSchema = z
  .enum(["None", "Active", "Deleted", "AboveQuota", "Suspended", "All"])
  .describe("Current state of Storage Account in WAC.");

const storageAccountPropertiesSchema = z
  .object({
    accountId: z.string().optional(),
    accountStatus: storageAccountStatusSchema.optional(),
    accountType: storageAccountTypeSchema.optional(),
    acquisitionOperationCount: z.number().int().optional(),
    alternateName: z.string().optional(),
    creationTime: z.string().optional(),
    currentOperation: storageAccountOperationSchema.optional(),
    customDomain: z.string().optional(),
    deletedTime: z.string().optional(),
    permissions: wacAccountPermissionsSchema.optional(),
    primaryEndpoints: z.record(z.string()).optional(),
    primaryLocation: z.string().optional(),
    provisioningState: storageAccountStateSchema.optional(),
    recoveredTime: z.string().optional(),
    recycledTime: z.string().optional(),
    resourceAdminApiVersion: z.string().optional(),
    statusOfPrimary: locationStatusSchema.optional(),
    tenantResourceGroupName: z.string().optional(),
    tenantStorageAccountName: z.string().optional(),
    tenantSubscriptionId: z.string().optional(),
    tenantViewId: z.string().optional(),
    wacInternalState: wacAccountStatesSchema.optional(),
  })
  .strict()
  .describe("Properties of a storage account.");

const storageAccountSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: storageAccountPropertiesSchema.optional(),
  })
  .strict()
  .describe("Properties of the storage account.");

const storageAccountListSchema = z
  .object({ nextLink: z.string().optional(), value: z.array(storageAccountSchema).optional() })
  .strict()
  .describe("Pageable list of storage accounts.");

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
      name: "storage_accounts_list",
      description: `Returns a list of storage accounts. GET ${ACCOUNTS_PATH}`,
      method: "GET",
      path: ACCOUNTS_PATH,
      operationId: "StorageAccounts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<StorageAccountList> =>
          client.storageAccountsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            summary: parsed.summary,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_get",
      description: `Returns the requested storage account. GET ${ACCOUNT_PATH}`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, (parsed): Promise<StorageAccount> =>
          client.storageAccountsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            accountId: parsed.accountId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_accounts_undelete",
      description: `Undelete a deleted storage account. POST ${ACCOUNT_PATH}`,
      method: "POST",
      path: ACCOUNT_PATH,
      operationId: "StorageAccounts_Undelete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, (parsed): Promise<unknown> =>
          client.storageAccountsUndelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            accountId: parsed.accountId,
            apiVersion: parsed.apiVersion,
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

export {
  accountSchema,
  listSchema,
  storageAccountListSchema,
  storageAccountSchema,
};
export type { ClientOptions };
