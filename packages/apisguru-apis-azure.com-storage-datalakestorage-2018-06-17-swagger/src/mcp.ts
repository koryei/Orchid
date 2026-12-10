import { z } from "zod";
import {
  ApiError,
  DataLakeStorageClient,
  type FileContent,
  type FilesystemList,
  type MetadataResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-storage-datalakestorage-2018-06-17-swagger";
const SERVER_VERSION = "0.0.1";

const ROOT_PATH = "/";
const FILESYSTEM_PATH = "/{filesystem}";
const PATH_PATH = "/{filesystem}/{path}";

const filesystemSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("The filesystem identifier (3-63 lowercase letters, numbers and single dashes)");

const pathSchema = z.string().min(1).describe("The file or directory path");

const versionSchema = z.string().optional().describe("x-ms-version header override");
const clientRequestIdSchema = z
  .string()
  .optional()
  .describe("A UUID recorded in the analytics logs for troubleshooting");
const dateSchema = z
  .string()
  .optional()
  .describe("Coordinated Universal Time (UTC) of the request (x-ms-date header)");
const timeoutSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Operation timeout in seconds");

const commonShape = {
  version: versionSchema,
  clientRequestId: clientRequestIdSchema,
  date: dateSchema,
  timeout: timeoutSchema,
};

const conditionalShape = {
  ifMatch: z.string().optional().describe("If-Match conditional header"),
  ifNoneMatch: z.string().optional().describe("If-None-Match conditional header"),
  ifModifiedSince: z.string().optional().describe("If-Modified-Since conditional header"),
  ifUnmodifiedSince: z.string().optional().describe("If-Unmodified-Since conditional header"),
};

const leaseIdSchema = z.string().optional().describe("x-ms-lease-id header");
const propertiesSchema = z
  .string()
  .optional()
  .describe("x-ms-properties: base64 encoded comma separated name=value pairs");

const listFilesystemsSchema = z
  .object({
    resource: z.literal("account").optional().describe('Must be "account" for account operations'),
    prefix: z.string().optional().describe("Filters results to filesystems within the prefix"),
    continuation: z.string().optional().describe("Continuation token returned by a previous page"),
    maxResults: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    ...commonShape,
  })
  .strict();

const filesystemSchemaObject = z
  .object({
    filesystem: filesystemSchema,
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const filesystemWriteSchema = z
  .object({
    filesystem: filesystemSchema,
    properties: propertiesSchema,
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const listPathsSchema = z
  .object({
    filesystem: filesystemSchema,
    recursive: z.boolean().describe("If true, all paths are listed; otherwise only the root"),
    directory: z.string().optional().describe("Filters results to paths within the directory"),
    continuation: z.string().optional().describe("Continuation token returned by a previous page"),
    maxResults: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    ...commonShape,
  })
  .strict();

const deletePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    recursive: z.boolean().optional().describe("Deletes every path beneath a directory"),
    continuation: z
      .string()
      .optional()
      .describe("Continuation token for a partially deleted directory"),
    leaseId: leaseIdSchema,
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const readFileSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    range: z.string().optional().describe("HTTP Range header for partial reads"),
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const getPathPropertiesSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    action: z
      .literal("getAccessControl")
      .optional()
      .describe("When set, the access control list is returned in the response headers"),
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const updatePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    action: z
      .enum(["append", "flush", "setProperties", "setAccessControl"])
      .describe("The update action to perform"),
    position: z
      .number()
      .int()
      .optional()
      .describe("Position where the data is appended or flushed"),
    retainUncommittedData: z
      .boolean()
      .optional()
      .describe("Retains uncommitted data after a flush operation"),
    contentLength: z.string().optional().describe("Content-Length of the appended payload"),
    leaseAction: z.enum(["renew", "release"]).optional().describe("Lease action"),
    leaseId: leaseIdSchema,
    cacheControl: z.string().optional().describe("x-ms-cache-control header"),
    contentType: z.string().optional().describe("x-ms-content-type header"),
    contentDisposition: z.string().optional().describe("x-ms-content-disposition header"),
    contentEncoding: z.string().optional().describe("x-ms-content-encoding header"),
    contentLanguage: z.string().optional().describe("x-ms-content-language header"),
    properties: propertiesSchema,
    owner: z.string().optional().describe("Sets the owner of the file or directory"),
    group: z.string().optional().describe("Sets the owning group of the file or directory"),
    permissions: z
      .string()
      .optional()
      .describe("POSIX permissions in symbolic or 4-digit octal notation"),
    acl: z.string().optional().describe("POSIX access control list"),
    body: z.string().optional().describe("Data appended to the file"),
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const leasePathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    leaseAction: z
      .enum(["acquire", "break", "change", "renew", "release"])
      .describe("The lease action"),
    leaseDuration: z
      .number()
      .int()
      .optional()
      .describe("Lease duration in seconds (15-60) or -1 for an infinite lease"),
    leaseBreakPeriod: z.number().int().min(0).max(60).optional().describe("Break period in seconds"),
    leaseId: leaseIdSchema,
    proposedLeaseId: z.string().optional().describe("Proposed lease ID for acquire/change"),
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

const createPathSchema = z
  .object({
    filesystem: filesystemSchema,
    path: pathSchema,
    resource: z.enum(["file", "directory"]).optional().describe("Resource type to create"),
    continuation: z
      .string()
      .optional()
      .describe("Continuation token while renaming a directory"),
    mode: z.enum(["legacy", "posix"]).optional().describe("Rename behaviour"),
    cacheControl: z.string().optional().describe("Cache-Control header"),
    contentEncoding: z.string().optional().describe("Content-Encoding header"),
    contentLanguage: z.string().optional().describe("Content-Language header"),
    contentDisposition: z.string().optional().describe("Content-Disposition header"),
    msCacheControl: z.string().optional().describe("x-ms-cache-control header"),
    msContentType: z.string().optional().describe("x-ms-content-type header"),
    msContentEncoding: z.string().optional().describe("x-ms-content-encoding header"),
    msContentLanguage: z.string().optional().describe("x-ms-content-language header"),
    msContentDisposition: z.string().optional().describe("x-ms-content-disposition header"),
    renameSource: z
      .string()
      .optional()
      .describe('Source to rename from, formatted as "/{filesystem}/{path}"'),
    leaseId: leaseIdSchema,
    proposedLeaseId: z.string().optional().describe("Proposed lease ID for the new resource"),
    sourceLeaseId: z.string().optional().describe("Lease ID of the rename source path"),
    properties: propertiesSchema,
    permissions: z.string().optional().describe("POSIX access permissions"),
    sourceIfMatch: z.string().optional().describe("x-ms-source-if-match header"),
    sourceIfNoneMatch: z.string().optional().describe("x-ms-source-if-none-match header"),
    sourceIfModifiedSince: z.string().optional().describe("x-ms-source-if-modified-since header"),
    sourceIfUnmodifiedSince: z
      .string()
      .optional()
      .describe("x-ms-source-if-unmodified-since header"),
    ...commonShape,
    ...conditionalShape,
  })
  .strict();

type ListFilesystemsInput = z.infer<typeof listFilesystemsSchema>;
type FilesystemInput = z.infer<typeof filesystemSchemaObject>;
type FilesystemWriteInput = z.infer<typeof filesystemWriteSchema>;
type ListPathsInput = z.infer<typeof listPathsSchema>;
type DeletePathInput = z.infer<typeof deletePathSchema>;
type ReadFileInput = z.infer<typeof readFileSchema>;
type GetPathPropertiesInput = z.infer<typeof getPathPropertiesSchema>;
type UpdatePathInput = z.infer<typeof updatePathSchema>;
type LeasePathInput = z.infer<typeof leasePathSchema>;
type CreatePathInput = z.infer<typeof createPathSchema>;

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

function parseInput<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown
): { ok: true; value: z.infer<Schema> } | { ok: false; result: McpToolResult } {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, value: parsed.data };
  }
  return { ok: false, result: errorResult(parsed.error) };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = parseInput(schema, input);
  if (!parsed.ok) {
    return parsed.result;
  }
  try {
    return textResult(await execute(parsed.value));
  } catch (error) {
    return errorResult(error);
  }
}

function fileContentResult(file: FileContent): McpToolResult {
  return textResult({
    status: file.status,
    headers: file.headers,
    body: new TextDecoder().decode(file.body),
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataLakeStorageClient): readonly McpTool[] {
  return [
    {
      name: "filesystem_list",
      description: `List filesystems and their properties in the account (GET ${ROOT_PATH}).`,
      method: "GET",
      path: ROOT_PATH,
      operationId: "Filesystem_List",
      inputSchema: listFilesystemsSchema,
      handler: (input) =>
        run(
          listFilesystemsSchema,
          input,
          async (parsed: ListFilesystemsInput): Promise<FilesystemList> =>
            client.listFilesystems({ ...parsed })
        ),
    },
    {
      name: "filesystem_delete",
      description: `Mark a filesystem for deletion (DELETE ${FILESYSTEM_PATH}).`,
      method: "DELETE",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Delete",
      inputSchema: filesystemSchemaObject,
      handler: (input) =>
        run(
          filesystemSchemaObject,
          input,
          async (parsed: FilesystemInput): Promise<MetadataResult> =>
            client.deleteFilesystem({ ...parsed })
        ),
    },
    {
      name: "path_list",
      description: `List filesystem paths and their properties (GET ${FILESYSTEM_PATH}).`,
      method: "GET",
      path: FILESYSTEM_PATH,
      operationId: "Path_List",
      inputSchema: listPathsSchema,
      handler: (input) =>
        run(listPathsSchema, input, async (parsed: ListPathsInput): Promise<PathList> =>
          client.listPaths({ ...parsed })
        ),
    },
    {
      name: "filesystem_get_properties",
      description: `Get system and user-defined filesystem properties (HEAD ${FILESYSTEM_PATH}).`,
      method: "HEAD",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_GetProperties",
      inputSchema: filesystemSchemaObject,
      handler: (input) =>
        run(
          filesystemSchemaObject,
          input,
          async (parsed: FilesystemInput): Promise<MetadataResult> =>
            client.getFilesystemProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_set_properties",
      description: `Set properties for the filesystem (PATCH ${FILESYSTEM_PATH}).`,
      method: "PATCH",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_SetProperties",
      inputSchema: filesystemWriteSchema,
      handler: (input) =>
        run(
          filesystemWriteSchema,
          input,
          async (parsed: FilesystemWriteInput): Promise<MetadataResult> =>
            client.setFilesystemProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_create",
      description: `Create a filesystem rooted at the specified location (PUT ${FILESYSTEM_PATH}).`,
      method: "PUT",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Create",
      inputSchema: filesystemWriteSchema,
      handler: (input) =>
        run(
          filesystemWriteSchema,
          input,
          async (parsed: FilesystemWriteInput): Promise<MetadataResult> =>
            client.createFilesystem({ ...parsed })
        ),
    },
    {
      name: "path_delete",
      description: `Delete a file or directory (DELETE ${PATH_PATH}).`,
      method: "DELETE",
      path: PATH_PATH,
      operationId: "Path_Delete",
      inputSchema: deletePathSchema,
      handler: (input) =>
        run(deletePathSchema, input, async (parsed: DeletePathInput): Promise<MetadataResult> =>
          client.deletePath({ ...parsed })
        ),
    },
    {
      name: "path_read",
      description: `Read the contents of a file (GET ${PATH_PATH}).`,
      method: "GET",
      path: PATH_PATH,
      operationId: "Path_Read",
      inputSchema: readFileSchema,
      handler: async (input) => {
        const parsed = parseInput(readFileSchema, input);
        if (!parsed.ok) {
          return parsed.result;
        }
        try {
          return fileContentResult(await client.readFile({ ...parsed.value }));
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "path_get_properties",
      description: `Get properties and optionally the ACL of a file or directory (HEAD ${PATH_PATH}).`,
      method: "HEAD",
      path: PATH_PATH,
      operationId: "Path_GetProperties",
      inputSchema: getPathPropertiesSchema,
      handler: (input) =>
        run(
          getPathPropertiesSchema,
          input,
          async (parsed: GetPathPropertiesInput): Promise<MetadataResult> =>
            client.getPathProperties({ ...parsed })
        ),
    },
    {
      name: "path_update",
      description: `Append, flush, set properties or set access control on a path (PATCH ${PATH_PATH}).`,
      method: "PATCH",
      path: PATH_PATH,
      operationId: "Path_Update",
      inputSchema: updatePathSchema,
      handler: (input) =>
        run(updatePathSchema, input, async (parsed: UpdatePathInput): Promise<MetadataResult> =>
          client.updatePath({ ...parsed })
        ),
    },
    {
      name: "path_lease",
      description: `Create and manage a lease on a path (POST ${PATH_PATH}).`,
      method: "POST",
      path: PATH_PATH,
      operationId: "Path_Lease",
      inputSchema: leasePathSchema,
      handler: (input) =>
        run(leasePathSchema, input, async (parsed: LeasePathInput): Promise<MetadataResult> =>
          client.leasePath({ ...parsed })
        ),
    },
    {
      name: "path_create",
      description: `Create or rename a file or directory (PUT ${PATH_PATH}).`,
      method: "PUT",
      path: PATH_PATH,
      operationId: "Path_Create",
      inputSchema: createPathSchema,
      handler: (input) =>
        run(createPathSchema, input, async (parsed: CreatePathInput): Promise<MetadataResult> =>
          client.createPath({ ...parsed })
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
