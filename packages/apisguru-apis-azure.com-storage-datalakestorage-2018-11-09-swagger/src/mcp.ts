import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreatePathParams,
  type FilesystemParams,
  type LeasePathParams,
  type ListFilesystemsParams,
  type ListPathsParams,
  type PathBody,
  type PathParams,
  type ResponseHeaders,
  type UpdatePathParams,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-datalakestorage-2018-11-09-swagger";
const SERVER_VERSION = "0.0.1";
const ROOT_PATH = "/";
const FILESYSTEM_PATH = "/{filesystem}";
const PATH_PATH = "/{filesystem}/{path}";

const filesystemSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[$a-z0-9][-a-z0-9]{1,61}[a-z0-9]$/)
  .describe("The filesystem identifier");

const pathParamSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The file or directory path");

const commonShape = {
  timeout: z.number().int().min(1).optional().describe("An optional operation timeout value in seconds"),
  xMsVersion: z.string().min(1).optional().describe("Overrides the x-ms-version header"),
  clientRequestId: z.string().uuid().optional().describe("A UUID recorded in the analytics logs"),
  xMsDate: z.string().min(1).optional().describe("The Coordinated Universal Time (UTC) for the request"),
};

const conditionalShape = {
  ifMatch: z.string().min(1).optional().describe("Performs the operation only if the ETag matches"),
  ifNoneMatch: z.string().min(1).optional().describe("Performs the operation only if the ETag does not match"),
  ifModifiedSince: z.string().min(1).optional().describe("Performs the operation only if modified since"),
  ifUnmodifiedSince: z.string().min(1).optional().describe("Performs the operation only if not modified since"),
};

const accountOptionsSchema = z.object({ ...commonShape }).strict();

const filesystemOptionsSchema = z
  .object({
    filesystem: filesystemSchema,
    properties: z.string().optional().describe("User-defined properties as a comma-separated name=value list"),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const listFilesystemsSchema = z
  .object({
    prefix: z.string().optional().describe("Filters results to filesystems within the specified prefix"),
    continuation: z.string().optional().describe("Continuation token from a previous invocation"),
    maxResults: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    ...commonShape,
  })
  .strict();

const listPathsSchema = z
  .object({
    filesystem: filesystemSchema,
    directory: z.string().optional().describe("Filters results to paths within the specified directory"),
    recursive: z.boolean().describe("If true, all paths are listed"),
    continuation: z.string().optional().describe("Continuation token from a previous invocation"),
    maxResults: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    upn: z.boolean().optional().describe("Return user principal names instead of object ids"),
    ...commonShape,
  })
  .strict();

const createPathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    resource: z.enum(["directory", "file"]).optional().describe("The resource type to create"),
    continuation: z.string().optional().describe("Continuation token for directory rename"),
    mode: z.enum(["legacy", "posix"]).optional().describe("Behavior of the rename operation"),
    cacheControl: z.string().optional(),
    contentEncoding: z.string().optional(),
    contentLanguage: z.string().optional(),
    contentDisposition: z.string().optional(),
    renameSource: z.string().optional().describe("An optional file or directory to be renamed"),
    leaseId: z.string().uuid().optional().describe("A lease ID for the path specified in the URI"),
    sourceLeaseId: z.string().uuid().optional().describe("A lease ID for the source path"),
    properties: z.string().optional().describe("User-defined properties for the file or directory"),
    permissions: z.string().optional().describe("POSIX access permissions"),
    umask: z.string().optional().describe("Restricts the permissions of the created path"),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const readPathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    range: z.string().optional().describe("The HTTP Range request header"),
    leaseId: z.string().uuid().optional().describe("The lease ID for the path"),
    rangeGetContentMd5: z.boolean().optional().describe("Return the MD5 hash for the range"),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const deletePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    recursive: z.boolean().optional().describe("If true, all paths beneath the directory are deleted"),
    continuation: z.string().optional().describe("Continuation token for a recursive delete"),
    leaseId: z.string().uuid().optional(),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const getPathPropertiesSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    action: z
      .enum(["getAccessControl", "getStatus"])
      .optional()
      .describe("getStatus returns system properties, getAccessControl returns the ACL"),
    upn: z.boolean().optional().describe("Return user principal names instead of object ids"),
    leaseId: z.string().uuid().optional(),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const updatePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    action: z.enum(["append", "flush", "setProperties", "setAccessControl"]).describe("The update action"),
    position: z.number().int().min(0).optional().describe("Position where data is appended"),
    retainUncommittedData: z.boolean().optional().describe("Retain uncommitted data after flush"),
    close: z.boolean().optional().describe("Marks the file stream as closed"),
    contentLength: z.number().int().min(0).optional().describe("Length of the request content in bytes"),
    contentMd5: z.string().optional().describe("An MD5 hash of the request content"),
    leaseId: z.string().uuid().optional(),
    cacheControl: z.string().optional(),
    contentType: z.string().optional(),
    contentDisposition: z.string().optional(),
    contentEncoding: z.string().optional(),
    contentLanguage: z.string().optional(),
    contentMd5Header: z.string().optional().describe("Stored MD5 of the file content"),
    properties: z.string().optional(),
    owner: z.string().optional().describe("Sets the owner of the file or directory"),
    group: z.string().optional().describe("Sets the owning group of the file or directory"),
    permissions: z.string().optional().describe("POSIX access permissions"),
    acl: z.string().optional().describe("POSIX access control list"),
    body: z
      .string()
      .optional()
      .describe("Data to upload and append (UTF-8 text, valid only for append operations)"),
    ...conditionalShape,
    ...commonShape,
  })
  .strict();

const leasePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathParamSchema,
    action: z
      .enum(["acquire", "break", "change", "renew", "release"])
      .describe("The lease action to perform on the path"),
    duration: z.number().int().optional().describe("The lease duration in seconds, or -1 for infinite"),
    breakPeriod: z.number().int().min(0).max(60).optional().describe("The lease break period in seconds"),
    leaseId: z.string().uuid().optional(),
    proposedLeaseId: z.string().uuid().optional(),
    ...conditionalShape,
    ...commonShape,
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

function commonOptions(parsed: z.infer<typeof accountOptionsSchema>): {
  timeout?: number;
  xMsVersion?: string;
  clientRequestId?: string;
  xMsDate?: string;
} {
  return {
    timeout: parsed.timeout,
    xMsVersion: parsed.xMsVersion,
    clientRequestId: parsed.clientRequestId,
    xMsDate: parsed.xMsDate,
  };
}

function headerSummary(headers: ResponseHeaders): Record<string, string> {
  return headers;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "filesystem_list",
      description: "List filesystems and their properties in the given account.",
      method: "GET",
      path: ROOT_PATH,
      operationId: "Filesystem_List",
      inputSchema: listFilesystemsSchema,
      handler: (input) =>
        run(listFilesystemsSchema, input, async (parsed) => {
          const params: ListFilesystemsParams = {
            prefix: parsed.prefix,
            continuation: parsed.continuation,
            maxResults: parsed.maxResults,
            ...commonOptions(parsed),
          };
          return client.listFilesystems(params);
        }),
    },
    {
      name: "filesystem_create",
      description: "Create a filesystem rooted at the specified location.",
      method: "PUT",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Create",
      inputSchema: filesystemOptionsSchema,
      handler: (input) =>
        run(filesystemOptionsSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: FilesystemParams = {
            properties: parsed.properties,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          return headerSummary(await client.createFilesystem(parsed.filesystem, params));
        }),
    },
    {
      name: "filesystem_delete",
      description: "Mark the filesystem for deletion.",
      method: "DELETE",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Delete",
      inputSchema: filesystemOptionsSchema,
      handler: (input) =>
        run(filesystemOptionsSchema, input, async (parsed): Promise<null> => {
          await client.deleteFilesystem(parsed.filesystem, {
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          });
          return null;
        }),
    },
    {
      name: "filesystem_get_properties",
      description: "Get all system and user-defined properties of a filesystem.",
      method: "HEAD",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_GetProperties",
      inputSchema: z.object({ filesystem: filesystemSchema, ...commonShape }).strict(),
      handler: (input) =>
        run(
          z.object({ filesystem: filesystemSchema, ...commonShape }).strict(),
          input,
          async (parsed): Promise<ResponseHeaders> =>
            headerSummary(await client.getFilesystemProperties(parsed.filesystem, commonOptions(parsed)))
        ),
    },
    {
      name: "filesystem_set_properties",
      description: "Set properties for the filesystem.",
      method: "PATCH",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_SetProperties",
      inputSchema: filesystemOptionsSchema,
      handler: (input) =>
        run(filesystemOptionsSchema, input, async (parsed): Promise<ResponseHeaders> => {
          return headerSummary(
            await client.setFilesystemProperties(parsed.filesystem, {
              properties: parsed.properties,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              ifModifiedSince: parsed.ifModifiedSince,
              ifUnmodifiedSince: parsed.ifUnmodifiedSince,
              ...commonOptions(parsed),
            })
          );
        }),
    },
    {
      name: "path_list",
      description: "List filesystem paths and their properties.",
      method: "GET",
      path: FILESYSTEM_PATH,
      operationId: "Path_List",
      inputSchema: listPathsSchema,
      handler: (input) =>
        run(listPathsSchema, input, async (parsed) => {
          const params: ListPathsParams = {
            recursive: parsed.recursive,
            directory: parsed.directory,
            continuation: parsed.continuation,
            maxResults: parsed.maxResults,
            upn: parsed.upn,
            ...commonOptions(parsed),
          };
          return client.listPaths(parsed.filesystem, params);
        }),
    },
    {
      name: "path_create",
      description: "Create a file or directory, or rename an existing path.",
      method: "PUT",
      path: PATH_PATH,
      operationId: "Path_Create",
      inputSchema: createPathSchema,
      handler: (input) =>
        run(createPathSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: CreatePathParams = {
            resource: parsed.resource,
            continuation: parsed.continuation,
            mode: parsed.mode,
            cacheControl: parsed.cacheControl,
            contentEncoding: parsed.contentEncoding,
            contentLanguage: parsed.contentLanguage,
            contentDisposition: parsed.contentDisposition,
            renameSource: parsed.renameSource,
            leaseId: parsed.leaseId,
            sourceLeaseId: parsed.sourceLeaseId,
            properties: parsed.properties,
            permissions: parsed.permissions,
            umask: parsed.umask,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          return headerSummary(await client.createPath(parsed.filesystem, parsed.path, params));
        }),
    },
    {
      name: "path_delete",
      description: "Delete the file or directory.",
      method: "DELETE",
      path: PATH_PATH,
      operationId: "Path_Delete",
      inputSchema: deletePathSchema,
      handler: (input) =>
        run(deletePathSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: PathParams = {
            recursive: parsed.recursive,
            continuation: parsed.continuation,
            leaseId: parsed.leaseId,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          return headerSummary(await client.deletePath(parsed.filesystem, parsed.path, params));
        }),
    },
    {
      name: "path_read",
      description: "Read the contents of a file.",
      method: "GET",
      path: PATH_PATH,
      operationId: "Path_Read",
      inputSchema: readPathSchema,
      handler: (input) =>
        run(readPathSchema, input, async (parsed): Promise<string> => {
          const params: PathParams = {
            range: parsed.range,
            leaseId: parsed.leaseId,
            rangeGetContentMd5: parsed.rangeGetContentMd5,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          const bytes = await client.readPath(parsed.filesystem, parsed.path, params);
          return new TextDecoder().decode(bytes);
        }),
    },
    {
      name: "path_get_properties",
      description: "Get properties, status or access control list for a path.",
      method: "HEAD",
      path: PATH_PATH,
      operationId: "Path_GetProperties",
      inputSchema: getPathPropertiesSchema,
      handler: (input) =>
        run(getPathPropertiesSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: PathParams = {
            action: parsed.action,
            upn: parsed.upn,
            leaseId: parsed.leaseId,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          return headerSummary(await client.getPathProperties(parsed.filesystem, parsed.path, params));
        }),
    },
    {
      name: "path_update",
      description: "Append data, flush data, set properties or set access control for a path.",
      method: "PATCH",
      path: PATH_PATH,
      operationId: "Path_Update",
      inputSchema: updatePathSchema,
      handler: (input) =>
        run(updatePathSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: UpdatePathParams = {
            action: parsed.action,
            position: parsed.position,
            retainUncommittedData: parsed.retainUncommittedData,
            close: parsed.close,
            contentLength: parsed.contentLength,
            contentMd5: parsed.contentMd5,
            leaseId: parsed.leaseId,
            cacheControl: parsed.cacheControl,
            contentType: parsed.contentType,
            contentDisposition: parsed.contentDisposition,
            contentEncoding: parsed.contentEncoding,
            contentLanguage: parsed.contentLanguage,
            contentMd5Header: parsed.contentMd5Header,
            properties: parsed.properties,
            owner: parsed.owner,
            group: parsed.group,
            permissions: parsed.permissions,
            acl: parsed.acl,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          const body: PathBody | undefined = parsed.body;
          return headerSummary(await client.updatePath(parsed.filesystem, parsed.path, params, body));
        }),
    },
    {
      name: "path_lease",
      description: "Create and manage a lease to restrict write and delete access to the path.",
      method: "POST",
      path: PATH_PATH,
      operationId: "Path_Lease",
      inputSchema: leasePathSchema,
      handler: (input) =>
        run(leasePathSchema, input, async (parsed): Promise<ResponseHeaders> => {
          const params: LeasePathParams = {
            action: parsed.action,
            duration: parsed.duration,
            breakPeriod: parsed.breakPeriod,
            leaseId: parsed.leaseId,
            proposedLeaseId: parsed.proposedLeaseId,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            ifModifiedSince: parsed.ifModifiedSince,
            ifUnmodifiedSince: parsed.ifUnmodifiedSince,
            ...commonOptions(parsed),
          };
          return headerSummary(await client.leasePath(parsed.filesystem, parsed.path, params));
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
