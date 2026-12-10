import { z } from "zod";
import {
  ApiError,
  DataLakeStoreFileSystemClient,
  type AclStatusResult,
  type ContentSummaryResult,
  type FileOperationResult,
  type FileStatusResult,
  type FileStatusesResult,
  type RequestBody,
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

const SERVER_NAME = "apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const pathSchema = z.string().min(1).describe("The Data Lake Store path (starting with '/').");
const contentSchema = z
  .string()
  .describe("The file contents to send, up to 4MB per request; append larger content in chunks.");
const aclSpecSchema = z
  .string()
  .min(1)
  .describe("The ACL specification, e.g. 'user:name:rwx' or 'default:group:grp:r-x'.");
const destinationSchema = z.string().min(1).describe("The path to move or rename the file or folder to.");
const sourcesSchema = z
  .array(z.string().min(1))
  .min(1)
  .describe("The list of source file paths to concatenate, in order.");
const expiryOptionSchema = z
  .enum(["NeverExpire", "RelativeToNow", "RelativeToCreationDate", "Absolute"])
  .describe("The type of expiration to apply to the file.");
const permissionSchema = z
  .string()
  .regex(/^[rwx-]{3}$/)
  .describe("A string representation of the permission, i.e. 'rwx'.");

const concurrentAppendSchema = z
  .object({
    filePath: pathSchema,
    content: contentSchema,
    appendMode: z
      .enum(["autocreate"])
      .optional()
      .describe("Create the file when missing, or open the existing file for append."),
    transferEncoding: z.string().optional().describe("Defaults to 'chunked'."),
  })
  .strict();

const setFileExpirySchema = z
  .object({
    filePath: pathSchema,
    expiryOption: expiryOptionSchema,
    expireTime: z
      .number()
      .int()
      .optional()
      .describe("The expiration time in milliseconds, interpreted per the expiry option."),
  })
  .strict();

const checkAccessSchema = z
  .object({
    path: pathSchema,
    fsaction: z
      .string()
      .regex(/^[rwx-]{3}$/)
      .optional()
      .describe("File system operation read/write/execute in string form, matching '[rwx-]{3}'."),
  })
  .strict();

const pathOnlySchema = z.object({ path: pathSchema }).strict();

const aclFilePathSchema = z.object({ aclFilePath: pathSchema }).strict();

const defaultAclFilePathSchema = z.object({ defaultAclFilePath: pathSchema }).strict();

const concatSchema = z
  .object({ destinationPath: pathSchema, sources: sourcesSchema })
  .strict();

const openSchema = z
  .object({
    directFilePath: pathSchema,
    length: z.number().int().optional().describe("The number of bytes to read."),
    offset: z.number().int().optional().describe("The offset in the stream to begin reading from."),
  })
  .strict();

const appendSchema = z
  .object({
    directFilePath: pathSchema,
    content: contentSchema,
    offset: z.number().int().optional().describe("The offset in the stream to begin the append."),
  })
  .strict();

const createSchema = z
  .object({
    directFilePath: pathSchema,
    content: contentSchema.optional(),
    overwrite: z.boolean().optional().describe("Whether to overwrite an existing file."),
  })
  .strict();

const deleteSchema = z
  .object({
    filePath: pathSchema,
    recursive: z.boolean().optional().describe("Whether the delete should be recursive."),
  })
  .strict();

const flushSchema = z.object({ flushFilePath: pathSchema }).strict();

const getFileStatusSchema = z.object({ getFilePath: pathSchema }).strict();

const listFileStatusSchema = z
  .object({
    listFilePath: pathSchema,
    listSize: z.number().int().optional().describe("The number of items to return."),
    listAfter: z.string().optional().describe("The item or index after which to begin returning results."),
    listBefore: z.string().optional().describe("The item or index before which to begin returning results."),
  })
  .strict();

const modifyAclEntriesSchema = z
  .object({ modifyAclFilePath: pathSchema, aclspec: aclSpecSchema })
  .strict();

const msConcatSchema = z
  .object({
    msConcatDestinationPath: pathSchema,
    content: contentSchema.describe(
      "The source paths formatted as 'sources=<comma separated list>'."
    ),
    deleteSourceDirectory: z
      .boolean()
      .optional()
      .describe("Delete the source folder when all source streams share it."),
  })
  .strict();

const removeAclEntriesSchema = z
  .object({ removeAclFilePath: pathSchema, aclspec: aclSpecSchema })
  .strict();

const renameSchema = z
  .object({ renameFilePath: pathSchema, destination: destinationSchema })
  .strict();

const setAclSchema = z.object({ setAclFilePath: pathSchema, aclspec: aclSpecSchema }).strict();

const setOwnerSchema = z
  .object({
    setOwnerFilePath: pathSchema,
    owner: z.string().optional().describe("The AAD Object ID of the user owner."),
    group: z.string().optional().describe("The AAD Object ID of the group owner."),
  })
  .strict();

const setPermissionSchema = z
  .object({ setPermissionFilePath: pathSchema, permission: permissionSchema.optional() })
  .strict();

const getContentSummarySchema = z.object({ getContentSummaryFilePath: pathSchema }).strict();

function textResult(data: unknown): McpToolResult {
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function asBody(value: string | undefined): RequestBody | undefined {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataLakeStoreFileSystemClient): readonly McpTool[] {
  return [
    {
      name: "filesystem_concurrent_append",
      description:
        "Appends to the specified file supporting multiple concurrent appends. Call flush when finished.",
      method: "POST",
      path: "/WebHdfsExt/{filePath}",
      operationId: "FileSystem_ConcurrentAppend",
      inputSchema: concurrentAppendSchema,
      handler: (input) =>
        run(concurrentAppendSchema, input, async (parsed): Promise<null> => {
          await client.concurrentAppend(
            parsed.filePath,
            parsed.content,
            { appendMode: parsed.appendMode, transferEncoding: parsed.transferEncoding },
            {}
          );
          return null;
        }),
    },
    {
      name: "filesystem_set_file_expiry",
      description: "Sets or removes the expiration time on the specified file.",
      method: "PUT",
      path: "/WebHdfsExt/{filePath}",
      operationId: "FileSystem_SetFileExpiry",
      inputSchema: setFileExpirySchema,
      handler: (input) =>
        run(setFileExpirySchema, input, async (parsed): Promise<null> => {
          await client.setFileExpiry(parsed.filePath, parsed.expiryOption, parsed.expireTime);
          return null;
        }),
    },
    {
      name: "filesystem_check_access",
      description: "Checks if the specified access is available at the given path.",
      method: "GET",
      path: "/webhdfs/v1/{path}",
      operationId: "FileSystem_CheckAccess",
      inputSchema: checkAccessSchema,
      handler: (input) =>
        run(checkAccessSchema, input, async (parsed): Promise<null> => {
          await client.checkAccess(parsed.path, { fsaction: parsed.fsaction });
          return null;
        }),
    },
    {
      name: "filesystem_mkdirs",
      description: "Creates a directory, including any missing parent directories.",
      method: "PUT",
      path: "/webhdfs/v1/{path}",
      operationId: "FileSystem_Mkdirs",
      inputSchema: pathOnlySchema,
      handler: (input) =>
        run(pathOnlySchema, input, async (parsed): Promise<FileOperationResult> =>
          client.mkdirs(parsed.path)
        ),
    },
    {
      name: "filesystem_get_acl_status",
      description: "Gets Access Control List (ACL) entries for the specified file or directory.",
      method: "GET",
      path: "/webhdfs/v1/{aclFilePath}?op=REMOVEACL",
      operationId: "FileSystem_GetAclStatus",
      inputSchema: aclFilePathSchema,
      handler: (input) =>
        run(aclFilePathSchema, input, async (parsed): Promise<AclStatusResult> =>
          client.getAclStatus(parsed.aclFilePath)
        ),
    },
    {
      name: "filesystem_remove_acl",
      description: "Removes the existing Access Control List (ACL) of the specified path.",
      method: "PUT",
      path: "/webhdfs/v1/{aclFilePath}?op=REMOVEACL",
      operationId: "FileSystem_RemoveAcl",
      inputSchema: aclFilePathSchema,
      handler: (input) =>
        run(aclFilePathSchema, input, async (parsed): Promise<null> => {
          await client.removeAcl(parsed.aclFilePath);
          return null;
        }),
    },
    {
      name: "filesystem_remove_default_acl",
      description: "Removes the existing Default Access Control List (ACL) of the specified directory.",
      method: "PUT",
      path: "/webhdfs/v1/{defaultAclFilePath}?op=REMOVEDEFAULTACL",
      operationId: "FileSystem_RemoveDefaultAcl",
      inputSchema: defaultAclFilePathSchema,
      handler: (input) =>
        run(defaultAclFilePathSchema, input, async (parsed): Promise<null> => {
          await client.removeDefaultAcl(parsed.defaultAclFilePath);
          return null;
        }),
    },
    {
      name: "filesystem_concat",
      description:
        "Concatenates the list of source files into the destination file, removing all source files upon success.",
      method: "POST",
      path: "/webhdfs/v1/{destinationPath}?op=CONCAT",
      operationId: "FileSystem_Concat",
      inputSchema: concatSchema,
      handler: (input) =>
        run(concatSchema, input, async (parsed): Promise<null> => {
          await client.concat(parsed.destinationPath, parsed.sources);
          return null;
        }),
    },
    {
      name: "filesystem_open",
      description: "Opens and reads from the specified file, returning the raw bytes as text.",
      method: "GET",
      path: "/webhdfs/v1/{directFilePath}?op=APPEND",
      operationId: "FileSystem_Open",
      inputSchema: openSchema,
      handler: (input) =>
        run(openSchema, input, async (parsed): Promise<string> => {
          const bytes = await client.open(parsed.directFilePath, {
            length: parsed.length,
            offset: parsed.offset,
          });
          return new TextDecoder().decode(bytes);
        }),
    },
    {
      name: "filesystem_append",
      description: "Appends to the specified file without support for concurrent appends.",
      method: "POST",
      path: "/webhdfs/v1/{directFilePath}?op=APPEND",
      operationId: "FileSystem_Append",
      inputSchema: appendSchema,
      handler: (input) =>
        run(appendSchema, input, async (parsed): Promise<null> => {
          await client.append(parsed.directFilePath, parsed.content, { offset: parsed.offset });
          return null;
        }),
    },
    {
      name: "filesystem_create",
      description: "Creates a file with optionally specified content.",
      method: "PUT",
      path: "/webhdfs/v1/{directFilePath}?op=APPEND",
      operationId: "FileSystem_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<null> => {
          await client.create(parsed.directFilePath, asBody(parsed.content), {
            overwrite: parsed.overwrite,
          });
          return null;
        }),
    },
    {
      name: "filesystem_delete",
      description: "Deletes the requested file or directory, optionally recursively.",
      method: "DELETE",
      path: "/webhdfs/v1/{filePath}?op=DELETE",
      operationId: "FileSystem_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<FileOperationResult> =>
          client.delete(parsed.filePath, { recursive: parsed.recursive })
        ),
    },
    {
      name: "filesystem_flush",
      description: "Flushes the specified file to the store, finalizing metadata after concurrent appends.",
      method: "POST",
      path: "/webhdfs/v1/{flushFilePath}?op=APPEND;append=true;flush=true",
      operationId: "FileSystem_Flush",
      inputSchema: flushSchema,
      handler: (input) =>
        run(flushSchema, input, async (parsed): Promise<null> => {
          await client.flush(parsed.flushFilePath);
          return null;
        }),
    },
    {
      name: "filesystem_get_file_status",
      description: "Gets the file status object specified by the file path.",
      method: "GET",
      path: "/webhdfs/v1/{getFilePath}?op=MSGETFILESTATUS",
      operationId: "FileSystem_GetFileStatus",
      inputSchema: getFileStatusSchema,
      handler: (input) =>
        run(getFileStatusSchema, input, async (parsed): Promise<FileStatusResult> =>
          client.getFileStatus(parsed.getFilePath)
        ),
    },
    {
      name: "filesystem_list_file_status",
      description: "Lists the file status objects of a directory with optional pagination.",
      method: "GET",
      path: "/webhdfs/v1/{listFilePath}?op=MSLISTSTATUS",
      operationId: "FileSystem_ListFileStatus",
      inputSchema: listFileStatusSchema,
      handler: (input) =>
        run(listFileStatusSchema, input, async (parsed): Promise<FileStatusesResult> =>
          client.listFileStatus(parsed.listFilePath, {
            listSize: parsed.listSize,
            listAfter: parsed.listAfter,
            listBefore: parsed.listBefore,
          })
        ),
    },
    {
      name: "filesystem_modify_acl_entries",
      description: "Modifies existing Access Control List (ACL) entries on a file or folder.",
      method: "PUT",
      path: "/webhdfs/v1/{modifyAclFilePath}?op=MODIFYACLENTRIES",
      operationId: "FileSystem_ModifyAclEntries",
      inputSchema: modifyAclEntriesSchema,
      handler: (input) =>
        run(modifyAclEntriesSchema, input, async (parsed): Promise<null> => {
          await client.modifyAclEntries(parsed.modifyAclFilePath, parsed.aclspec);
          return null;
        }),
    },
    {
      name: "filesystem_ms_concat",
      description: "Concatenates many source files into the destination file, deleting sources on success.",
      method: "POST",
      path: "/webhdfs/v1/{msConcatDestinationPath}?op=MSCONCAT",
      operationId: "FileSystem_MsConcat",
      inputSchema: msConcatSchema,
      handler: (input) =>
        run(msConcatSchema, input, async (parsed): Promise<null> => {
          await client.msConcat(parsed.msConcatDestinationPath, parsed.content, {
            deleteSourceDirectory: parsed.deleteSourceDirectory,
          });
          return null;
        }),
    },
    {
      name: "filesystem_remove_acl_entries",
      description: "Removes existing Access Control List (ACL) entries for a file or folder.",
      method: "PUT",
      path: "/webhdfs/v1/{removeAclFilePath}?op=REMOVEACLENTRIES",
      operationId: "FileSystem_RemoveAclEntries",
      inputSchema: removeAclEntriesSchema,
      handler: (input) =>
        run(removeAclEntriesSchema, input, async (parsed): Promise<null> => {
          await client.removeAclEntries(parsed.removeAclFilePath, parsed.aclspec);
          return null;
        }),
    },
    {
      name: "filesystem_rename",
      description: "Renames a file or directory.",
      method: "PUT",
      path: "/webhdfs/v1/{renameFilePath}?op=RENAME",
      operationId: "FileSystem_Rename",
      inputSchema: renameSchema,
      handler: (input) =>
        run(renameSchema, input, async (parsed): Promise<FileOperationResult> =>
          client.rename(parsed.renameFilePath, parsed.destination)
        ),
    },
    {
      name: "filesystem_set_acl",
      description: "Sets the Access Control List (ACL) for a file or folder.",
      method: "PUT",
      path: "/webhdfs/v1/{setAclFilePath}?op=SETACL",
      operationId: "FileSystem_SetAcl",
      inputSchema: setAclSchema,
      handler: (input) =>
        run(setAclSchema, input, async (parsed): Promise<null> => {
          await client.setAcl(parsed.setAclFilePath, parsed.aclspec);
          return null;
        }),
    },
    {
      name: "filesystem_set_owner",
      description: "Sets the owner and/or group of a file or directory.",
      method: "PUT",
      path: "/webhdfs/v1/{setOwnerFilePath}?op=SETOWNER",
      operationId: "FileSystem_SetOwner",
      inputSchema: setOwnerSchema,
      handler: (input) =>
        run(setOwnerSchema, input, async (parsed): Promise<null> => {
          await client.setOwner(parsed.setOwnerFilePath, { owner: parsed.owner, group: parsed.group });
          return null;
        }),
    },
    {
      name: "filesystem_set_permission",
      description: "Sets the permission of the file or folder.",
      method: "PUT",
      path: "/webhdfs/v1/{setPermissionFilePath}?op=SETPERMISSION",
      operationId: "FileSystem_SetPermission",
      inputSchema: setPermissionSchema,
      handler: (input) =>
        run(setPermissionSchema, input, async (parsed): Promise<null> => {
          await client.setPermission(parsed.setPermissionFilePath, { permission: parsed.permission });
          return null;
        }),
    },
    {
      name: "filesystem_get_content_summary",
      description: "Gets the file content summary object specified by the file path.",
      method: "GET",
      path: "/webhdfs/va/{getContentSummaryFilePath}?op=GETCONTENTSUMMARY",
      operationId: "FileSystem_GetContentSummary",
      inputSchema: getContentSummarySchema,
      handler: (input) =>
        run(getContentSummarySchema, input, async (parsed): Promise<ContentSummaryResult> =>
          client.getContentSummary(parsed.getContentSummaryFilePath)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataLakeStoreFileSystemClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataLakeStoreFileSystemClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataLakeStoreFileSystemClient());
