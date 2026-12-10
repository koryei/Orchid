import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AclStatusResult,
  type ClientOptions,
  type ContentSummaryResult,
  type FileOperationResult,
  type FileStatusResult,
  type FileStatusesResult,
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

/** Semantic MCP server exposing every operation of the Data Lake Store filesystem API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-store-filesystem-2016-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const WEBHDFS_PATH = "/webhdfs/v1/{path}";
const WEBHDFS_EXT_PATH = "/WebHdfsExt/{path}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version query parameter, e.g. 2016-11-01");

const pathSchema = z.string().min(1).describe("The Data Lake Store path (starting with '/') of the target");

const syncFlagSchema = z.enum(["DATA", "METADATA", "CLOSE"]).optional();

const leaseIdSchema = z.string().uuid().optional();
const fileSessionIdSchema = z.string().uuid().optional();

const base = { path: pathSchema, apiVersion: apiVersionSchema };

const concurrentAppendSchema = z
  .object({
    ...base,
    appendMode: z.enum(["autocreate"]).optional(),
    syncFlag: syncFlagSchema,
    content: z.string().describe("The file contents to append, at most 4MB per call"),
  })
  .strict();

const setFileExpirySchema = z
  .object({
    ...base,
    expiryOption: z.enum(["NeverExpire", "RelativeToNow", "RelativeToCreationDate", "Absolute"]),
    expireTime: z.number().int().optional(),
  })
  .strict();

const checkAccessSchema = z
  .object({
    ...base,
    fsaction: z.string().regex(/^[rwx-]{3}$/).describe("File system operation read/write/execute, e.g. 'rwx'"),
  })
  .strict();

const appendSchema = z
  .object({
    ...base,
    offset: z.number().int().optional(),
    syncFlag: syncFlagSchema,
    leaseId: leaseIdSchema,
    fileSessionId: fileSessionIdSchema,
    content: z.string().describe("The file contents to append, at most 4MB per call"),
  })
  .strict();

const concatSchema = z
  .object({
    ...base,
    sources: z.array(z.string().min(1)).min(1).describe("Source paths to concatenate, in order"),
  })
  .strict();

const createSchema = z
  .object({
    ...base,
    overwrite: z.boolean().optional(),
    syncFlag: syncFlagSchema,
    leaseId: leaseIdSchema,
    permission: z.number().int().optional(),
    content: z.string().optional(),
  })
  .strict();

const deleteSchema = z
  .object({
    ...base,
    recursive: z.boolean().optional(),
  })
  .strict();

const aclStatusSchema = z
  .object({
    ...base,
    tooId: z.boolean().optional(),
  })
  .strict();

const listFileStatusSchema = z
  .object({
    ...base,
    listSize: z.number().int().optional(),
    listAfter: z.string().optional(),
    listBefore: z.string().optional(),
    tooId: z.boolean().optional(),
  })
  .strict();

const mkdirsSchema = z
  .object({
    ...base,
    permission: z.number().int().optional(),
  })
  .strict();

const aclSpecSchema = z
  .object({
    ...base,
    aclspec: z.string().min(1).describe("ACL specification, e.g. 'user:<object-id>:rwx'"),
  })
  .strict();

const msConcatSchema = z
  .object({
    ...base,
    deleteSourceDirectory: z.boolean().optional(),
    sources: z.string().min(1).describe("Comma separated list of source paths, e.g. /a.txt,/b.txt"),
  })
  .strict();

const openSchema = z
  .object({
    ...base,
    length: z.number().int().optional(),
    offset: z.number().int().optional(),
    fileSessionId: fileSessionIdSchema,
  })
  .strict();

const plainSchema = z.object(base).strict();

const renameSchema = z
  .object({
    ...base,
    destination: z.string().min(1).describe("The path to move/rename the file or folder to"),
  })
  .strict();

const setOwnerSchema = z
  .object({
    ...base,
    owner: z.string().optional(),
    group: z.string().optional(),
  })
  .strict();

const setPermissionSchema = z
  .object({
    ...base,
    permission: z.string().optional().describe("Permission string, e.g. 'rwx'"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else if (data instanceof Uint8Array) {
    text = new TextDecoder().decode(data);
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
      name: "concurrent_append",
      description:
        "Appends to a file with multiple concurrent writers, optionally creating it, from POST " +
        `${WEBHDFS_EXT_PATH}?op=CONCURRENTAPPEND.`,
      method: "POST",
      path: WEBHDFS_EXT_PATH,
      operationId: "FileSystem_ConcurrentAppend",
      inputSchema: concurrentAppendSchema,
      handler: (input) =>
        run(concurrentAppendSchema, input, async (parsed): Promise<void> => {
          await client.concurrentAppend(parsed);
        }),
    },
    {
      name: "set_file_expiry",
      description: `Sets or removes the expiration time of a file from PUT ${WEBHDFS_EXT_PATH}?op=SETEXPIRY.`,
      method: "PUT",
      path: WEBHDFS_EXT_PATH,
      operationId: "FileSystem_SetFileExpiry",
      inputSchema: setFileExpirySchema,
      handler: (input) =>
        run(setFileExpirySchema, input, async (parsed): Promise<void> => {
          await client.setFileExpiry(parsed);
        }),
    },
    {
      name: "check_access",
      description: `Checks whether the requested access is available at a path from GET ${WEBHDFS_PATH}?op=CHECKACCESS.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_CheckAccess",
      inputSchema: checkAccessSchema,
      handler: (input) =>
        run(checkAccessSchema, input, async (parsed): Promise<void> => {
          await client.checkAccess(parsed);
        }),
    },
    {
      name: "append",
      description: `Serial append of data to a file from POST ${WEBHDFS_PATH}?op=APPEND.`,
      method: "POST",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Append",
      inputSchema: appendSchema,
      handler: (input) =>
        run(appendSchema, input, async (parsed): Promise<void> => {
          await client.append(parsed);
        }),
    },
    {
      name: "concat",
      description: `Concatenates source files into the destination file from POST ${WEBHDFS_PATH}?op=CONCAT.`,
      method: "POST",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Concat",
      inputSchema: concatSchema,
      handler: (input) =>
        run(concatSchema, input, async (parsed): Promise<void> => {
          await client.concat(parsed);
        }),
    },
    {
      name: "create",
      description: `Creates a file with optional content from PUT ${WEBHDFS_PATH}?op=CREATE.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<void> => {
          await client.create(parsed);
        }),
    },
    {
      name: "delete",
      description: `Deletes a file or directory, optionally recursively, from DELETE ${WEBHDFS_PATH}?op=DELETE.`,
      method: "DELETE",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed): Promise<FileOperationResult> => client.delete(parsed)
        ),
    },
    {
      name: "get_acl_status",
      description: `Gets the ACL entries for a file or directory from GET ${WEBHDFS_PATH}?op=GETACLSTATUS.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_GetAclStatus",
      inputSchema: aclStatusSchema,
      handler: (input) =>
        run(
          aclStatusSchema,
          input,
          async (parsed): Promise<AclStatusResult> => client.getAclStatus(parsed)
        ),
    },
    {
      name: "get_content_summary",
      description: `Gets the content summary of a path from GET ${WEBHDFS_PATH}?op=GETCONTENTSUMMARY.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_GetContentSummary",
      inputSchema: plainSchema,
      handler: (input) =>
        run(
          plainSchema,
          input,
          async (parsed): Promise<ContentSummaryResult> => client.getContentSummary(parsed)
        ),
    },
    {
      name: "get_file_status",
      description: `Gets the status object of a path from GET ${WEBHDFS_PATH}?op=GETFILESTATUS.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_GetFileStatus",
      inputSchema: aclStatusSchema,
      handler: (input) =>
        run(
          aclStatusSchema,
          input,
          async (parsed): Promise<FileStatusResult> => client.getFileStatus(parsed)
        ),
    },
    {
      name: "list_file_status",
      description: `Lists the file status objects of a directory from GET ${WEBHDFS_PATH}?op=LISTSTATUS.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_ListFileStatus",
      inputSchema: listFileStatusSchema,
      handler: (input) =>
        run(
          listFileStatusSchema,
          input,
          async (parsed): Promise<FileStatusesResult> => client.listFileStatus(parsed)
        ),
    },
    {
      name: "mkdirs",
      description: `Creates a directory from PUT ${WEBHDFS_PATH}?op=MKDIRS.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Mkdirs",
      inputSchema: mkdirsSchema,
      handler: (input) =>
        run(
          mkdirsSchema,
          input,
          async (parsed): Promise<FileOperationResult> => client.mkdirs(parsed)
        ),
    },
    {
      name: "modify_acl_entries",
      description: `Modifies existing ACL entries from PUT ${WEBHDFS_PATH}?op=MODIFYACLENTRIES.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_ModifyAclEntries",
      inputSchema: aclSpecSchema,
      handler: (input) =>
        run(aclSpecSchema, input, async (parsed): Promise<void> => {
          await client.modifyAclEntries(parsed);
        }),
    },
    {
      name: "ms_concat",
      description: `Concatenates many source files listed in the body from POST ${WEBHDFS_PATH}?op=MSCONCAT.`,
      method: "POST",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_MsConcat",
      inputSchema: msConcatSchema,
      handler: (input) =>
        run(msConcatSchema, input, async (parsed): Promise<void> => {
          await client.msConcat(parsed);
        }),
    },
    {
      name: "open",
      description: `Opens and reads a byte range of a file from GET ${WEBHDFS_PATH}?op=OPEN.`,
      method: "GET",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Open",
      inputSchema: openSchema,
      handler: (input) =>
        run(openSchema, input, async (parsed): Promise<string> => {
          const bytes = await client.open(parsed);
          return new TextDecoder().decode(bytes);
        }),
    },
    {
      name: "remove_acl",
      description: `Removes the ACL of a path from PUT ${WEBHDFS_PATH}?op=REMOVEACL.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_RemoveAcl",
      inputSchema: plainSchema,
      handler: (input) =>
        run(plainSchema, input, async (parsed): Promise<void> => {
          await client.removeAcl(parsed);
        }),
    },
    {
      name: "remove_acl_entries",
      description: `Removes specific ACL entries from PUT ${WEBHDFS_PATH}?op=REMOVEACLENTRIES.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_RemoveAclEntries",
      inputSchema: aclSpecSchema,
      handler: (input) =>
        run(aclSpecSchema, input, async (parsed): Promise<void> => {
          await client.removeAclEntries(parsed);
        }),
    },
    {
      name: "remove_default_acl",
      description: `Removes the default ACL of a directory from PUT ${WEBHDFS_PATH}?op=REMOVEDEFAULTACL.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_RemoveDefaultAcl",
      inputSchema: plainSchema,
      handler: (input) =>
        run(plainSchema, input, async (parsed): Promise<void> => {
          await client.removeDefaultAcl(parsed);
        }),
    },
    {
      name: "rename",
      description: `Renames a file or directory from PUT ${WEBHDFS_PATH}?op=RENAME.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_Rename",
      inputSchema: renameSchema,
      handler: (input) =>
        run(
          renameSchema,
          input,
          async (parsed): Promise<FileOperationResult> => client.rename(parsed)
        ),
    },
    {
      name: "set_acl",
      description: `Sets the ACL for a file or folder from PUT ${WEBHDFS_PATH}?op=SETACL.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_SetAcl",
      inputSchema: aclSpecSchema,
      handler: (input) =>
        run(aclSpecSchema, input, async (parsed): Promise<void> => {
          await client.setAcl(parsed);
        }),
    },
    {
      name: "set_owner",
      description: `Sets the owner and/or group of a path from PUT ${WEBHDFS_PATH}?op=SETOWNER.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_SetOwner",
      inputSchema: setOwnerSchema,
      handler: (input) =>
        run(setOwnerSchema, input, async (parsed): Promise<void> => {
          await client.setOwner(parsed);
        }),
    },
    {
      name: "set_permission",
      description: `Sets the permission of a path from PUT ${WEBHDFS_PATH}?op=SETPERMISSION.`,
      method: "PUT",
      path: WEBHDFS_PATH,
      operationId: "FileSystem_SetPermission",
      inputSchema: setPermissionSchema,
      handler: (input) =>
        run(setPermissionSchema, input, async (parsed): Promise<void> => {
          await client.setPermission(parsed);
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
