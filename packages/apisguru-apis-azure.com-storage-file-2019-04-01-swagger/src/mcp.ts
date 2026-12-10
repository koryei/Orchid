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

/** Semantic MCP server exposing every operation of the Storage File RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-file-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const FILE_SERVICES_PATH = `${ACCOUNT_PATH}/fileServices`;
const SHARES_PATH = `${FILE_SERVICES_PATH}/default/shares`;
const SHARE_PATH = `${SHARES_PATH}/{shareName}`;
const FILE_SERVICE_PATH = `${FILE_SERVICES_PATH}/{FileServicesName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2019-04-01");

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group within the user's subscription. Case insensitive");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe(
    "The name of the storage account within the specified resource group (3-24 chars, numbers and lower-case letters)"
  );

const shareNameSchema = z
  .string()
  .min(3)
  .max(63)
  .describe(
    "The name of the file share within the specified storage account (3-63 chars, numbers, lower-case letters and dash)"
  );

const fileServicesNameSchema = z
  .literal("default")
  .describe('The name of the file Service within the specified storage account. Must be "default"');

const resourceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const shareFields = {
  ...resourceFields,
  shareName: shareNameSchema,
};

const corsRuleSchema = z
  .object({
    allowedHeaders: z.array(z.string()).describe("Headers allowed to be part of the cross-origin request"),
    allowedMethods: z
      .array(z.enum(["DELETE", "GET", "HEAD", "MERGE", "POST", "OPTIONS", "PUT"]))
      .describe("HTTP methods allowed to be executed by the origin"),
    allowedOrigins: z
      .array(z.string())
      .describe('Origin domains allowed via CORS, or "*" to allow all domains'),
    exposedHeaders: z.array(z.string()).describe("Response headers to expose to CORS clients"),
    maxAgeInSeconds: z
      .number()
      .int()
      .describe("Number of seconds the client/browser should cache a preflight response"),
  })
  .strict();

const fileServicePropertiesBodySchema = z
  .object({
    properties: z
      .object({
        cors: z
          .object({
            corsRules: z.array(corsRuleSchema).max(5).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const fileShareBodySchema = z
  .object({
    properties: z
      .object({
        metadata: z.record(z.string()).optional(),
        shareQuota: z.number().int().min(1).max(5120).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const fileServicesListSchema = z.object({ ...resourceFields }).strict();

const fileSharesListSchema = z
  .object({
    ...resourceFields,
    skipToken: z.string().optional().describe("Optional continuation token for the list operation"),
    maxPageSize: z
      .string()
      .optional()
      .describe("Optional maximum number of shares to include in the list"),
    filter: z.string().optional().describe("Optional prefix filter on share names"),
  })
  .strict();

const fileShareGetSchema = z.object({ ...shareFields }).strict();

const fileShareWriteSchema = z
  .object({
    ...shareFields,
    body: fileShareBodySchema.describe("Properties of the file share to send"),
  })
  .strict();

const fileServicePropertiesSchema = z
  .object({
    ...resourceFields,
    fileServicesName: fileServicesNameSchema,
  })
  .strict();

const fileServiceSetSchema = z
  .object({
    ...resourceFields,
    fileServicesName: fileServicesNameSchema,
    body: fileServicePropertiesBodySchema.describe(
      "The properties of file services in storage accounts, including CORS rules"
    ),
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

type ResourceInput = z.infer<typeof fileServicesListSchema>;
type ShareInput = z.infer<typeof fileShareGetSchema>;
type ShareWriteInput = z.infer<typeof fileShareWriteSchema>;
type ServiceInput = z.infer<typeof fileServicePropertiesSchema>;
type ServiceSetInput = z.infer<typeof fileServiceSetSchema>;

function resourceParams(parsed: ResourceInput): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion: string | undefined;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
    apiVersion: parsed.apiVersion,
  };
}

function shareParams(parsed: ShareInput) {
  return { ...resourceParams(parsed), shareName: parsed.shareName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "file_services_list",
      description: `Lists all file services in storage accounts from GET ${FILE_SERVICES_PATH}.`,
      method: "GET",
      path: FILE_SERVICES_PATH,
      operationId: "FileServices_List",
      inputSchema: fileServicesListSchema,
      handler: (input) =>
        run(fileServicesListSchema, input, async (parsed): Promise<FileServiceItems> =>
          client.fileServicesList(resourceParams(parsed))
        ),
    },
    {
      name: "file_shares_list",
      description: `Lists all shares from GET ${SHARES_PATH}, optionally paged or filtered.`,
      method: "GET",
      path: SHARES_PATH,
      operationId: "FileShares_List",
      inputSchema: fileSharesListSchema,
      handler: (input) =>
        run(fileSharesListSchema, input, async (parsed): Promise<FileShareItems> =>
          client.fileSharesList({
            ...resourceParams(parsed),
            skipToken: parsed.skipToken,
            maxPageSize: parsed.maxPageSize,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "file_shares_get",
      description: `Gets properties of a specified share from GET ${SHARE_PATH}.`,
      method: "GET",
      path: SHARE_PATH,
      operationId: "FileShares_Get",
      inputSchema: fileShareGetSchema,
      handler: (input) =>
        run(fileShareGetSchema, input, async (parsed): Promise<FileShare> =>
          client.fileSharesGet(shareParams(parsed))
        ),
    },
    {
      name: "file_shares_create",
      description: `Creates a new share under the specified account from PUT ${SHARE_PATH}.`,
      method: "PUT",
      path: SHARE_PATH,
      operationId: "FileShares_Create",
      inputSchema: fileShareWriteSchema,
      handler: (input) =>
        run(fileShareWriteSchema, input, async (parsed: ShareWriteInput): Promise<FileShare> =>
          client.fileSharesCreate(shareParams(parsed), parsed.body)
        ),
    },
    {
      name: "file_shares_update",
      description: `Updates share properties as specified in the request body from PATCH ${SHARE_PATH}.`,
      method: "PATCH",
      path: SHARE_PATH,
      operationId: "FileShares_Update",
      inputSchema: fileShareWriteSchema,
      handler: (input) =>
        run(fileShareWriteSchema, input, async (parsed: ShareWriteInput): Promise<FileShare> =>
          client.fileSharesUpdate(shareParams(parsed), parsed.body)
        ),
    },
    {
      name: "file_shares_delete",
      description: `Deletes the specified share under its account from DELETE ${SHARE_PATH}.`,
      method: "DELETE",
      path: SHARE_PATH,
      operationId: "FileShares_Delete",
      inputSchema: fileShareGetSchema,
      handler: (input) =>
        run(fileShareGetSchema, input, async (parsed): Promise<FileShare | undefined> =>
          client.fileSharesDelete(shareParams(parsed))
        ),
    },
    {
      name: "file_services_get_service_properties",
      description: `Gets the properties of file services including CORS rules from GET ${FILE_SERVICE_PATH}.`,
      method: "GET",
      path: FILE_SERVICE_PATH,
      operationId: "FileServices_GetServiceProperties",
      inputSchema: fileServicePropertiesSchema,
      handler: (input) =>
        run(
          fileServicePropertiesSchema,
          input,
          async (parsed: ServiceInput): Promise<FileServiceProperties> =>
            client.fileServicesGetServiceProperties({
              ...resourceParams(parsed),
              fileServicesName: parsed.fileServicesName,
            })
        ),
    },
    {
      name: "file_services_set_service_properties",
      description: `Sets the properties of file services including CORS rules from PUT ${FILE_SERVICE_PATH}.`,
      method: "PUT",
      path: FILE_SERVICE_PATH,
      operationId: "FileServices_SetServiceProperties",
      inputSchema: fileServiceSetSchema,
      handler: (input) =>
        run(
          fileServiceSetSchema,
          input,
          async (parsed: ServiceSetInput): Promise<FileServiceProperties> =>
            client.fileServicesSetServiceProperties(
              { ...resourceParams(parsed), fileServicesName: parsed.fileServicesName },
              parsed.body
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
