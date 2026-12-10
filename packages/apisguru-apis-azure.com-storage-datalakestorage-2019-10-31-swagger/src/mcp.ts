import { z } from "zod";
import {
  ApiError,
  DataLakeStorageClient,
  type ClientOptions,
  type FilesystemList,
  type HeadResult,
  type PathList,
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

/** Semantic MCP server exposing every operation of Azure Data Lake Storage. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** A file read rendered as base64 text so the payload survives the MCP transport. */
export interface FileContentResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly contentBase64: string;
}

const SERVER_NAME = "apisguru-apis-azure.com-storage-datalakestorage-2019-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const ROOT_PATH = "/";
const FILESYSTEM_PATH = "/{filesystem}";
const PATH_ITEM_PATH = "/{filesystem}/{path}";

const versionSchema = z
  .string()
  .optional()
  .describe(
    "Specifies the version of the REST protocol used for processing the request (x-ms-version)"
  );

const clientRequestIdSchema = z
  .string()
  .optional()
  .describe("A UUID recorded in the analytics logs for troubleshooting and correlation");

const xMsDateSchema = z
  .string()
  .optional()
  .describe(
    "The Coordinated Universal Time (UTC) for the request, required for shared key authorization"
  );

const timeoutSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("An optional operation timeout value in seconds");

const filesystemSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("The filesystem identifier, 3-63 lowercase letters, numbers and single dashes");

const pathSchema = z.string().min(1).describe("The file or directory path inside the filesystem");

const ifModifiedSinceSchema = z
  .string()
  .optional()
  .describe(
    "Perform the operation only if the resource has been modified since the given date and time"
  );

const ifUnmodifiedSinceSchema = z
  .string()
  .optional()
  .describe(
    "Perform the operation only if the resource has not been modified since the given date and time"
  );

const ifMatchSchema = z
  .string()
  .optional()
  .describe("Perform the operation only if the resource ETag matches the value specified");

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("Perform the operation only if the resource ETag does not match the value specified");

const leaseIdSchema = z
  .string()
  .optional()
  .describe("The lease ID, required when there is an active lease on the path");

const propertiesSchema = z
  .string()
  .optional()
  .describe('User-defined properties as "n1=v1, n2=v2" with base64 encoded values');

const bodySchema = z
  .union([z.string(), z.instanceof(ArrayBuffer), z.instanceof(Blob)])
  .optional()
  .describe("The data to append to the file (append action only)");

const commonShape = {
  version: versionSchema,
  clientRequestId: clientRequestIdSchema,
  xMsDate: xMsDateSchema,
  timeout: timeoutSchema,
};

const pathShape = {
  filesystem: filesystemSchema,
  path: pathSchema,
};

const filesystemListSchema = z
  .object({
    resource: z
      .literal("account")
      .optional()
      .describe('The value must be "account" for all account operations'),
    prefix: z
      .string()
      .optional()
      .describe("Filters results to filesystems within the specified prefix"),
    continuation: z
      .string()
      .optional()
      .describe("Continuation token returned by a previous invocation of the list operation"),
    maxResults: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("The maximum number of items to return, up to 5,000"),
    ...commonShape,
  })
  .strict();

const filesystemDeleteSchema = z
  .object({
    filesystem: filesystemSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const pathListSchema = z
  .object({
    filesystem: filesystemSchema,
    directory: z
      .string()
      .optional()
      .describe("Filters results to paths within the specified directory"),
    recursive: z
      .boolean()
      .describe('If "true", all paths are listed; otherwise only paths at the filesystem root'),
    continuation: z
      .string()
      .optional()
      .describe("Continuation token returned by a previous invocation of the list operation"),
    maxResults: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("The maximum number of items to return, up to 5,000"),
    upn: z
      .boolean()
      .optional()
      .describe("Transforms owner/group values from Azure AD Object IDs to User Principal Names"),
    ...commonShape,
  })
  .strict();

const filesystemGetPropertiesSchema = z
  .object({
    filesystem: filesystemSchema,
    ...commonShape,
  })
  .strict();

const filesystemSetPropertiesSchema = z
  .object({
    filesystem: filesystemSchema,
    properties: propertiesSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const filesystemCreateSchema = z
  .object({
    filesystem: filesystemSchema,
    properties: propertiesSchema,
    ...commonShape,
  })
  .strict();

const pathDeleteSchema = z
  .object({
    ...pathShape,
    recursive: z
      .boolean()
      .optional()
      .describe('Valid only for directories: if "true", all paths beneath are deleted'),
    continuation: z.string().optional().describe("Continuation token for a large directory delete"),
    leaseId: leaseIdSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const pathReadSchema = z
  .object({
    ...pathShape,
    range: z.string().optional().describe("The HTTP Range request header for a byte range"),
    leaseId: leaseIdSchema,
    rangeGetContentMd5: z
      .boolean()
      .optional()
      .describe("Returns the MD5 hash for the range when set to true together with Range"),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const pathGetPropertiesSchema = z
  .object({
    ...pathShape,
    action: z
      .enum(["getAccessControl", "getStatus", "checkAccess"])
      .optional()
      .describe("Selects which properties are returned"),
    upn: z
      .boolean()
      .optional()
      .describe("Transforms owner/group values from Azure AD Object IDs to User Principal Names"),
    fsAction: z
      .string()
      .optional()
      .describe("Required for checkAccess: read/write/execute in string form, e.g. rwx"),
    leaseId: leaseIdSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const pathUpdateSchema = z
  .object({
    ...pathShape,
    action: z
      .enum(["append", "flush", "setProperties", "setAccessControl"])
      .describe("The update action to perform"),
    position: z
      .number()
      .int()
      .optional()
      .describe("The position where data is appended or flushed"),
    retainUncommittedData: z
      .boolean()
      .optional()
      .describe("Retains uncommitted data after a flush operation"),
    close: z.boolean().optional().describe("Signals the final flush of a file stream"),
    contentLength: z.number().int().min(0).optional().describe("The Content-Length of the body"),
    contentMd5: z.string().optional().describe("An MD5 hash of the request content"),
    leaseId: leaseIdSchema,
    cacheControl: z.string().optional().describe("The x-ms-cache-control header"),
    contentType: z.string().optional().describe("The x-ms-content-type header"),
    contentDisposition: z.string().optional().describe("The x-ms-content-disposition header"),
    contentEncoding: z.string().optional().describe("The x-ms-content-encoding header"),
    contentLanguage: z.string().optional().describe("The x-ms-content-language header"),
    propertiesMd5: z.string().optional().describe("The x-ms-content-md5 header"),
    properties: propertiesSchema,
    owner: z.string().optional().describe("The x-ms-owner header"),
    group: z.string().optional().describe("The x-ms-group header"),
    permissions: z.string().optional().describe("The x-ms-permissions header"),
    acl: z.string().optional().describe("The x-ms-acl header"),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    body: bodySchema,
    ...commonShape,
  })
  .strict();

const pathLeaseSchema = z
  .object({
    ...pathShape,
    leaseAction: z
      .enum(["acquire", "break", "change", "renew", "release"])
      .describe("The lease action to perform"),
    leaseDuration: z
      .number()
      .int()
      .optional()
      .describe("The lease duration in seconds, between 15 and 60 or -1 for an infinite lease"),
    leaseBreakPeriod: z
      .number()
      .int()
      .optional()
      .describe("The lease break period in seconds, between 0 and 60"),
    leaseId: leaseIdSchema,
    proposedLeaseId: z.string().optional().describe("The proposed lease ID for acquire and change"),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    ...commonShape,
  })
  .strict();

const pathCreateSchema = z
  .object({
    ...pathShape,
    resource: z
      .enum(["directory", "file"])
      .optional()
      .describe('Required for create file and create directory: "file" or "directory"'),
    continuation: z.string().optional().describe("Continuation token for a large directory rename"),
    mode: z.enum(["legacy", "posix"]).optional().describe("The behavior of the rename operation"),
    cacheControl: z.string().optional().describe("The Cache-Control header"),
    contentEncoding: z.string().optional().describe("The Content-Encoding header"),
    contentLanguage: z.string().optional().describe("The Content-Language header"),
    contentDisposition: z.string().optional().describe("The Content-Disposition header"),
    msCacheControl: z.string().optional().describe("The x-ms-cache-control header"),
    msContentType: z.string().optional().describe("The x-ms-content-type header"),
    msContentEncoding: z.string().optional().describe("The x-ms-content-encoding header"),
    msContentLanguage: z.string().optional().describe("The x-ms-content-language header"),
    msContentDisposition: z.string().optional().describe("The x-ms-content-disposition header"),
    renameSource: z
      .string()
      .optional()
      .describe('The source of a rename operation in the format "/{filesystem}/{path}"'),
    leaseId: leaseIdSchema,
    sourceLeaseId: z.string().optional().describe("The lease ID for the source path of a rename"),
    properties: propertiesSchema,
    permissions: z.string().optional().describe("The x-ms-permissions header"),
    umask: z.string().optional().describe("The x-ms-umask header"),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    sourceIfMatch: z.string().optional().describe("The x-ms-source-if-match header"),
    sourceIfNoneMatch: z.string().optional().describe("The x-ms-source-if-none-match header"),
    sourceIfModifiedSince: z.string().optional().describe("The x-ms-source-if-modified-since header"),
    sourceIfUnmodifiedSince: z
      .string()
      .optional()
      .describe("The x-ms-source-if-unmodified-since header"),
    ...commonShape,
  })
  .strict();

type FilesystemListInput = z.infer<typeof filesystemListSchema>;
type FilesystemDeleteInput = z.infer<typeof filesystemDeleteSchema>;
type PathListInput = z.infer<typeof pathListSchema>;
type FilesystemGetPropertiesInput = z.infer<typeof filesystemGetPropertiesSchema>;
type FilesystemSetPropertiesInput = z.infer<typeof filesystemSetPropertiesSchema>;
type FilesystemCreateInput = z.infer<typeof filesystemCreateSchema>;
type PathDeleteInput = z.infer<typeof pathDeleteSchema>;
type PathReadInput = z.infer<typeof pathReadSchema>;
type PathGetPropertiesInput = z.infer<typeof pathGetPropertiesSchema>;
type PathUpdateInput = z.infer<typeof pathUpdateSchema>;
type PathLeaseInput = z.infer<typeof pathLeaseSchema>;
type PathCreateInput = z.infer<typeof pathCreateSchema>;

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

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
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
export function createMcpTools(client: DataLakeStorageClient): readonly McpTool[] {
  return [
    {
      name: "filesystem_list",
      description: `List filesystems and their properties in the account via GET ${ROOT_PATH}.`,
      method: "GET",
      path: ROOT_PATH,
      operationId: "Filesystem_List",
      inputSchema: filesystemListSchema,
      handler: (input) =>
        run(
          filesystemListSchema,
          input,
          async (parsed: FilesystemListInput): Promise<FilesystemList> =>
            client.filesystemList({ ...parsed })
        ),
    },
    {
      name: "filesystem_delete",
      description: `Mark a filesystem for deletion via DELETE ${FILESYSTEM_PATH}.`,
      method: "DELETE",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Delete",
      inputSchema: filesystemDeleteSchema,
      handler: (input) =>
        run(filesystemDeleteSchema, input, async (parsed: FilesystemDeleteInput): Promise<void> =>
          client.filesystemDelete({ ...parsed })
        ),
    },
    {
      name: "path_list",
      description: `List filesystem paths and their properties via GET ${FILESYSTEM_PATH}.`,
      method: "GET",
      path: FILESYSTEM_PATH,
      operationId: "Path_List",
      inputSchema: pathListSchema,
      handler: (input) =>
        run(pathListSchema, input, async (parsed: PathListInput): Promise<PathList> =>
          client.pathList({ ...parsed })
        ),
    },
    {
      name: "filesystem_get_properties",
      description: `Read all system and user-defined filesystem properties via HEAD ${FILESYSTEM_PATH}.`,
      method: "HEAD",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_GetProperties",
      inputSchema: filesystemGetPropertiesSchema,
      handler: (input) =>
        run(
          filesystemGetPropertiesSchema,
          input,
          async (parsed: FilesystemGetPropertiesInput): Promise<HeadResult> =>
            client.filesystemGetProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_set_properties",
      description: `Set properties for a filesystem via PATCH ${FILESYSTEM_PATH}.`,
      method: "PATCH",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_SetProperties",
      inputSchema: filesystemSetPropertiesSchema,
      handler: (input) =>
        run(
          filesystemSetPropertiesSchema,
          input,
          async (parsed: FilesystemSetPropertiesInput): Promise<void> =>
            client.filesystemSetProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_create",
      description: `Create a filesystem rooted at the specified location via PUT ${FILESYSTEM_PATH}.`,
      method: "PUT",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Create",
      inputSchema: filesystemCreateSchema,
      handler: (input) =>
        run(filesystemCreateSchema, input, async (parsed: FilesystemCreateInput): Promise<void> =>
          client.filesystemCreate({ ...parsed })
        ),
    },
    {
      name: "path_delete",
      description: `Delete a file or directory via DELETE ${PATH_ITEM_PATH}.`,
      method: "DELETE",
      path: PATH_ITEM_PATH,
      operationId: "Path_Delete",
      inputSchema: pathDeleteSchema,
      handler: (input) =>
        run(pathDeleteSchema, input, async (parsed: PathDeleteInput): Promise<void> =>
          client.pathDelete({ ...parsed })
        ),
    },
    {
      name: "path_read",
      description: `Read the contents of a file via GET ${PATH_ITEM_PATH}; bytes are returned base64 encoded.`,
      method: "GET",
      path: PATH_ITEM_PATH,
      operationId: "Path_Read",
      inputSchema: pathReadSchema,
      handler: (input) =>
        run(pathReadSchema, input, async (parsed: PathReadInput): Promise<FileContentResult> => {
          const result = await client.pathRead({ ...parsed });
          return {
            status: result.status,
            headers: result.headers,
            contentBase64: toBase64(result.content),
          };
        }),
    },
    {
      name: "path_get_properties",
      description: `Get properties, status or access control list of a path via HEAD ${PATH_ITEM_PATH}.`,
      method: "HEAD",
      path: PATH_ITEM_PATH,
      operationId: "Path_GetProperties",
      inputSchema: pathGetPropertiesSchema,
      handler: (input) =>
        run(
          pathGetPropertiesSchema,
          input,
          async (parsed: PathGetPropertiesInput): Promise<HeadResult> =>
            client.pathGetProperties({ ...parsed })
        ),
    },
    {
      name: "path_update",
      description: `Append data, flush data, set properties or set access control via PATCH ${PATH_ITEM_PATH}.`,
      method: "PATCH",
      path: PATH_ITEM_PATH,
      operationId: "Path_Update",
      inputSchema: pathUpdateSchema,
      handler: (input) =>
        run(pathUpdateSchema, input, async (parsed: PathUpdateInput): Promise<HeadResult> =>
          client.pathUpdate({ ...parsed })
        ),
    },
    {
      name: "path_lease",
      description: `Create and manage a lease to restrict write and delete access via POST ${PATH_ITEM_PATH}.`,
      method: "POST",
      path: PATH_ITEM_PATH,
      operationId: "Path_Lease",
      inputSchema: pathLeaseSchema,
      handler: (input) =>
        run(pathLeaseSchema, input, async (parsed: PathLeaseInput): Promise<HeadResult> =>
          client.pathLease({ ...parsed })
        ),
    },
    {
      name: "path_create",
      description: `Create or rename a file or directory via PUT ${PATH_ITEM_PATH}.`,
      method: "PUT",
      path: PATH_ITEM_PATH,
      operationId: "Path_Create",
      inputSchema: pathCreateSchema,
      handler: (input) =>
        run(pathCreateSchema, input, async (parsed: PathCreateInput): Promise<HeadResult> =>
          client.pathCreate({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataLakeStorageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataLakeStorageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataLakeStorageClient());

export type { ClientOptions };
