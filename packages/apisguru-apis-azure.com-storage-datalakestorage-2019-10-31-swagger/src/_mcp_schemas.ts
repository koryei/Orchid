import { z } from "zod";
import { ApiError, DataLakeStorageClient } from "./client";
import {
  assertSafeInput,
  redact,
} from "./_scratch";
import type { ClientOptions, FilesystemList, HeadResult, PathList } from "./client";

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

/** Longest header or metadata string an MCP caller may send. */
const MAX_HEADER_INPUT = 4096;

const versionSchema = z
  .string()
  .max(32)
  .optional()
  .describe(
    "Specifies the version of the REST protocol used for processing the request (x-ms-version)"
  );

const clientRequestIdSchema = z
  .string()
  .max(128)
  .optional()
  .describe("A UUID recorded in the analytics logs for troubleshooting and correlation");

const xMsDateSchema = z
  .string()
  .max(64)
  .optional()
  .describe(
    "The Coordinated Universal Time (UTC) for the request, required for shared key authorization"
  );

const timeoutSchema = z
  .number()
  .int()
  .min(1)
  .max(3600)
  .optional()
  .describe("An optional operation timeout value in seconds");

const filesystemSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("The filesystem identifier, 3-63 lowercase letters, numbers and single dashes");

const pathSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The file or directory path inside the filesystem");

const headerText = (description: string): z.ZodOptional<z.ZodString> =>
  z.string().max(MAX_HEADER_INPUT).optional().describe(description);

const ifModifiedSinceSchema = headerText(
  "Perform the operation only if the resource has been modified since the given date and time"
);

const ifUnmodifiedSinceSchema = headerText(
  "Perform the operation only if the resource has not been modified since the given date and time"
);

const ifMatchSchema = headerText(
  "Perform the operation only if the resource ETag matches the value specified"
);

const ifNoneMatchSchema = headerText(
  "Perform the operation only if the resource ETag does not match the value specified"
);

const leaseIdSchema = headerText("The lease ID, required when there is an active lease on the path");

const propertiesSchema = headerText(
  'User-defined properties as "n1=v1, n2=v2" with base64 encoded values'
);

const bodySchema = z
  .union([z.string().max(1_048_576), z.instanceof(ArrayBuffer), z.instanceof(Blob)])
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
      .max(256)
      .optional()
      .describe("Filters results to filesystems within the specified prefix"),
    continuation: z
      .string()
      .max(4096)
      .optional()
      .describe("Continuation token returned by a previous invocation of the list operation"),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(5000)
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
      .max(2048)
      .optional()
      .describe("Filters results to paths within the specified directory"),
    recursive: z
      .boolean()
      .describe('If "true", all paths are listed; otherwise only paths at the filesystem root'),
    continuation: z
      .string()
      .max(4096)
      .optional()
      .describe("Continuation token returned by a previous invocation of the list operation"),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(5000)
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
    continuation: z
      .string()
      .max(4096)
      .optional()
      .describe("Continuation token for a large directory delete"),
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
    range: headerText("The HTTP Range request header for a byte range"),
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
    fsAction: headerText("Required for checkAccess: read/write/execute in string form, e.g. rwx"),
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
      .min(0)
      .optional()
      .describe("The position where data is appended or flushed"),
    retainUncommittedData: z
      .boolean()
      .optional()
      .describe("Retains uncommitted data after a flush operation"),
    close: z.boolean().optional().describe("Signals the final flush of a file stream"),
    contentLength: z.number().int().min(0).optional().describe("The Content-Length of the body"),
    contentMd5: headerText("An MD5 hash of the request content"),
    leaseId: leaseIdSchema,
    cacheControl: headerText("The x-ms-cache-control header"),
    contentType: headerText("The x-ms-content-type header"),
    contentDisposition: headerText("The x-ms-content-disposition header"),
    contentEncoding: headerText("The x-ms-content-encoding header"),
    contentLanguage: headerText("The x-ms-content-language header"),
    propertiesMd5: headerText("The x-ms-content-md5 header"),
    properties: propertiesSchema,
    owner: headerText("The x-ms-owner header"),
    group: headerText("The x-ms-group header"),
    permissions: headerText("The x-ms-permissions header"),
    acl: headerText("The x-ms-acl header"),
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
      .min(-1)
      .max(60)
      .optional()
      .describe("The lease duration in seconds, between 15 and 60 or -1 for an infinite lease"),
    leaseBreakPeriod: z
      .number()
      .int()
      .min(0)
      .max(60)
      .optional()
      .describe("The lease break period in seconds, between 0 and 60"),
    leaseId: leaseIdSchema,
    proposedLeaseId: headerText("The proposed lease ID for acquire and change"),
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
    continuation: z
      .string()
      .max(4096)
      .optional()
      .describe("Continuation token for a large directory rename"),
    mode: z.enum(["legacy", "posix"]).optional().describe("The behavior of the rename operation"),
    cacheControl: headerText("The Cache-Control header"),
    contentEncoding: headerText("The Content-Encoding header"),
    contentLanguage: headerText("The Content-Language header"),
    contentDisposition: headerText("The Content-Disposition header"),
    msCacheControl: headerText("The x-ms-cache-control header"),
    msContentType: headerText("The x-ms-content-type header"),
    msContentEncoding: headerText("The x-ms-content-encoding header"),
    msContentLanguage: headerText("The x-ms-content-language header"),
    msContentDisposition: headerText("The x-ms-content-disposition header"),
    renameSource: z
      .string()
      .max(2048)
      .optional()
      .describe('The source of a rename operation in the format "/{filesystem}/{path}"'),
    leaseId: leaseIdSchema,
    sourceLeaseId: headerText("The lease ID for the source path of a rename"),
    properties: propertiesSchema,
    permissions: headerText("The x-ms-permissions header"),
    umask: headerText("The x-ms-umask header"),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ifModifiedSince: ifModifiedSinceSchema,
    ifUnmodifiedSince: ifUnmodifiedSinceSchema,
    sourceIfMatch: headerText("The x-ms-source-if-match header"),
    sourceIfNoneMatch: headerText("The x-ms-source-if-none-match header"),
    sourceIfModifiedSince: headerText("The x-ms-source-if-modified-since header"),
    sourceIfUnmodifiedSince: headerText("The x-ms-source-if-unmodified-since header"),
    ...commonShape,
  })
  .strict();

export type FilesystemListInput = z.infer<typeof filesystemListSchema>;
export type FilesystemDeleteInput = z.infer<typeof filesystemDeleteSchema>;
export type PathListInput = z.infer<typeof pathListSchema>;
export type FilesystemGetPropertiesInput = z.infer<typeof filesystemGetPropertiesSchema>;
export type FilesystemSetPropertiesInput = z.infer<typeof filesystemSetPropertiesSchema>;
export type FilesystemCreateInput = z.infer<typeof filesystemCreateSchema>;
export type PathDeleteInput = z.infer<typeof pathDeleteSchema>;
export type PathReadInput = z.infer<typeof pathReadSchema>;
export type PathGetPropertiesInput = z.infer<typeof pathGetPropertiesSchema>;
export type PathUpdateInput = z.infer<typeof pathUpdateSchema>;
export type PathLeaseInput = z.infer<typeof pathLeaseSchema>;
export type PathCreateInput = z.infer<typeof pathCreateSchema>;

export {
  filesystemListSchema,
  filesystemDeleteSchema,
  pathListSchema,
  filesystemGetPropertiesSchema,
  filesystemSetPropertiesSchema,
  filesystemCreateSchema,
  pathDeleteSchema,
  pathReadSchema,
  pathGetPropertiesSchema,
  pathUpdateSchema,
  pathLeaseSchema,
  pathCreateSchema,
  ROOT_PATH,
  FILESYSTEM_PATH,
  PATH_ITEM_PATH,
  SERVER_NAME,
  SERVER_VERSION,
};

export type { ClientOptions };
