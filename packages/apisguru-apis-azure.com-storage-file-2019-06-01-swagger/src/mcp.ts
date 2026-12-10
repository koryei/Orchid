import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FileServiceItems,
  type FileServiceProperties,
  type FileShare,
  type FileShareItems,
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

/** Semantic MCP server exposing every operation of the Azure Storage File API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-file-2019-06-01-swagger";
const SERVER_VERSION = "2019.6.1";

const SHARES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares";
const FILE_SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}";

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("The ID of the target subscription (defaults to the client subscription).");
const resourceGroupField = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group within the user's subscription.");
const accountField = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the storage account within the specified resource group.");
const shareNameField = z
  .string()
  .min(3)
  .max(63)
  .describe("The name of the file share within the specified storage account.");
const fileServiceNameField = z
  .literal("default")
  .describe('The name of the file Service within the specified storage account. Must be "default".');

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
  })
  .strict();

const shareScopeSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
    shareName: shareNameField,
  })
  .strict();

const fileServiceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
    FileServicesName: fileServiceNameField,
  })
  .strict();

const listSharesSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
    maxpagesize: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Specified maximum number of shares that can be included in the list."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. When specified, only share names starting with the filter will be listed."),
  })
  .strict();

const sharePropertiesSchema = z
  .object({
    lastModifiedTime: z.string().optional().describe("Date and time the share was last modified."),
    metadata: z.record(z.string()).optional().describe("Name-value pairs associated with the share."),
    shareQuota: z
      .number()
      .int()
      .min(1)
      .max(102400)
      .optional()
      .describe("The maximum size of the share, in gigabytes."),
  })
  .strict();

const fileShareSchema = z
  .object({
    etag: z.string().optional().describe("Resource Etag."),
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: sharePropertiesSchema.optional().describe("The properties of the file share."),
  })
  .strict();

const corsRuleSchema = z
  .object({
    allowedHeaders: z.array(z.string()).describe("A list of headers allowed in the request."),
    allowedMethods: z
      .array(z.enum(["DELETE", "GET", "HEAD", "MERGE", "POST", "OPTIONS", "PUT"]))
      .describe("A list of HTTP methods allowed for the origin."),
    allowedOrigins: z.array(z.string()).describe("A list of origin domains allowed via CORS."),
    exposedHeaders: z.array(z.string()).describe("A list of response headers exposed to CORS clients."),
    maxAgeInSeconds: z
      .number()
      .int()
      .min(0)
      .describe("Seconds the client should cache a preflight response."),
  })
  .strict();

const fileServicePropertiesSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        cors: z
          .object({ corsRules: z.array(corsRuleSchema).optional() })
          .strict()
          .optional()
          .describe("CORS rules of the file service."),
        shareDeleteRetentionPolicy: z
          .object({
            days: z.number().int().min(1).max(365).optional(),
            enabled: z.boolean().optional(),
          })
          .strict()
          .optional()
          .describe("Soft-delete retention policy of the file service."),
      })
      .strict()
      .optional()
      .describe("The properties of File services in the storage account."),
    sku: z
      .object({ name: z.string().optional(), tier: z.string().optional() })
      .strict()
      .optional()
      .describe("The SKU of the storage account."),
  })
  .strict();

const shareBodySchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
    shareName: shareNameField,
    body: fileShareSchema,
  })
  .strict();

const fileServiceBodySchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    accountName: accountField,
    FileServicesName: fileServiceNameField,
    body: fileServicePropertiesSchema,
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
      name: "file_services_list",
      description:
        "List all file services in a storage account. Calls GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices",
      operationId: "FileServices_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<FileServiceItems> =>
          client.listFileServices(parsed)
        ),
    },
    {
      name: "file_shares_list",
      description: `Lists all shares. Calls GET ${SHARES_PATH}.`,
      method: "GET",
      path: SHARES_PATH,
      operationId: "FileShares_List",
      inputSchema: listSharesSchema,
      handler: (input) =>
        run(listSharesSchema, input, async (parsed): Promise<FileShareItems> =>
          client.listShares(parsed)
        ),
    },
    {
      name: "file_shares_delete",
      description: `Deletes specified share under its account. Calls DELETE ${SHARES_PATH}/{shareName}.`,
      method: "DELETE",
      path: `${SHARES_PATH}/{shareName}`,
      operationId: "FileShares_Delete",
      inputSchema: shareScopeSchema,
      handler: (input) =>
        run(shareScopeSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteShare(parsed);
          return { deleted: true };
        }),
    },
    {
      name: "file_shares_get",
      description: `Gets properties of a specified share. Calls GET ${SHARES_PATH}/{shareName}.`,
      method: "GET",
      path: `${SHARES_PATH}/{shareName}`,
      operationId: "FileShares_Get",
      inputSchema: shareScopeSchema,
      handler: (input) =>
        run(shareScopeSchema, input, async (parsed): Promise<FileShare> => client.getShare(parsed)),
    },
    {
      name: "file_shares_update",
      description: `Updates share properties as specified in the request body. Calls PATCH ${SHARES_PATH}/{shareName}.`,
      method: "PATCH",
      path: `${SHARES_PATH}/{shareName}`,
      operationId: "FileShares_Update",
      inputSchema: shareBodySchema,
      handler: (input) =>
        run(shareBodySchema, input, async (parsed): Promise<FileShare> =>
          client.updateShare(parsed, parsed.body)
        ),
    },
    {
      name: "file_shares_create",
      description: `Creates a new share under the specified account. Calls PUT ${SHARES_PATH}/{shareName}.`,
      method: "PUT",
      path: `${SHARES_PATH}/{shareName}`,
      operationId: "FileShares_Create",
      inputSchema: shareBodySchema,
      handler: (input) =>
        run(shareBodySchema, input, async (parsed): Promise<FileShare> =>
          client.createShare(parsed, parsed.body)
        ),
    },
    {
      name: "file_services_get_service_properties",
      description: `Gets the properties of file services in storage accounts, including CORS rules. Calls GET ${FILE_SERVICE_PATH}.`,
      method: "GET",
      path: FILE_SERVICE_PATH,
      operationId: "FileServices_GetServiceProperties",
      inputSchema: fileServiceScopeSchema,
      handler: (input) =>
        run(fileServiceScopeSchema, input, async (parsed): Promise<FileServiceProperties> =>
          client.getFileServiceProperties(parsed)
        ),
    },
    {
      name: "file_services_set_service_properties",
      description: `Sets the properties of file services in storage accounts, including CORS rules. Calls PUT ${FILE_SERVICE_PATH}.`,
      method: "PUT",
      path: FILE_SERVICE_PATH,
      operationId: "FileServices_SetServiceProperties",
      inputSchema: fileServiceBodySchema,
      handler: (input) =>
        run(fileServiceBodySchema, input, async (parsed): Promise<FileServiceProperties> =>
          client.setFileServiceProperties(parsed, parsed.body)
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
