import { z } from "zod";
import {
  ApiError,
  HubSpotFilesClient,
  type CollectionResponseFile,
  type CollectionResponseFolder,
  type FileActionResponse,
  type Folder,
  type FolderActionResponse,
  type HubSpotFile,
  type SignedUrl,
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

/** Semantic MCP server exposing every operation of the Files API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-files-v3-openapi";
const SERVER_VERSION = "v3";

const accessSchema = z
  .enum([
    "PUBLIC_INDEXABLE",
    "PUBLIC_NOT_INDEXABLE",
    "HIDDEN_INDEXABLE",
    "HIDDEN_NOT_INDEXABLE",
    "HIDDEN_PRIVATE",
    "PRIVATE",
  ])
  .describe("File access level");

const propertiesSchema = z
  .array(z.string().min(1).max(100))
  .max(50)
  .describe("Desired file or folder properties in the return object");

const numericIdSchema = z
  .string()
  .regex(/^\d+$/, "id must be numeric")
  .describe("Numeric HubSpot object ID");

const taskIdSchema = z.string().min(1).max(200).describe("Asynchronous task ID");

const relativePathSchema = z
  .string()
  .min(1)
  .max(1000)
  .refine((value) => !value.includes("..") && !value.includes("\\") && !value.includes("\0"), {
    message: "path must not contain traversal segments",
  })
  .describe("Path inside the file manager, for example /brand/logos/logo.png");

const fileIdSchema = z.object({ fileId: numericIdSchema }).strict();

const folderIdSchema = z.object({ folderId: numericIdSchema }).strict();

const fileReadSchema = z
  .object({ fileId: numericIdSchema, properties: propertiesSchema.optional() })
  .strict();

const folderIdReadSchema = z
  .object({ folderId: numericIdSchema, properties: propertiesSchema.optional() })
  .strict();

const folderPathReadSchema = z
  .object({ folderPath: relativePathSchema, properties: propertiesSchema.optional() })
  .strict();

const folderPathSchema = z.object({ folderPath: relativePathSchema }).strict();

const metadataSchema = z
  .object({ path: relativePathSchema, properties: propertiesSchema.optional() })
  .strict();

const taskIdObjectSchema = z.object({ taskId: taskIdSchema }).strict();

const uploadSchema = z
  .object({
    content: z.string().describe("File content, plain text or base64 encoded bytes"),
    fileName: z.string().min(1).max(255).describe("Desired name for the uploaded file"),
    mimeType: z.string().min(1).max(120).optional().describe("Content type of the file"),
    folderId: z.string().min(1).max(100).optional().describe("Destination folder ID"),
    folderPath: z.string().min(1).max(1000).optional().describe("Destination folder path"),
    options: z.string().max(4000).optional().describe("JSON string representing FileUploadOptions"),
    charsetHunch: z.string().max(80).optional().describe("Character set of the uploaded file"),
  })
  .strict();

const replaceSchema = z
  .object({
    fileId: numericIdSchema,
    content: z.string().describe("New file content, plain text or base64 encoded bytes"),
    mimeType: z.string().min(1).max(120).optional().describe("Content type of the file"),
    options: z.string().max(4000).optional().describe("JSON string representing FileReplaceOptions"),
    charsetHunch: z.string().max(80).optional().describe("Character set of the given file data"),
  })
  .strict();

const importFromUrlSchema = z
  .object({
    access: accessSchema,
    url: z.string().url().describe("URL the file is downloaded from"),
    name: z.string().min(1).max(255).optional().describe("Name of the resulting file"),
    folderId: z.string().min(1).max(100).optional().describe("Destination folder ID"),
    folderPath: z.string().min(1).max(1000).optional().describe("Destination folder path"),
    overwrite: z.boolean().optional().describe("Overwrite an existing file with the same path"),
    duplicateValidationScope: z.enum(["ENTIRE_PORTAL", "EXACT_FOLDER"]).optional(),
    duplicateValidationStrategy: z.enum(["NONE", "REJECT", "RETURN_EXISTING"]).optional(),
    ttl: z.string().max(100).optional().describe("Time to live before the file is deleted"),
  })
  .strict();

const fileUpdateSchema = z
  .object({
    fileId: numericIdSchema,
    access: accessSchema.optional(),
    expiresAt: z.number().int().nonnegative().optional(),
    isUsableInContent: z.boolean().optional(),
    name: z.string().min(1).max(255).optional(),
    parentFolderId: z.string().min(1).max(100).optional(),
    parentFolderPath: z.string().min(1).max(1000).optional(),
  })
  .strict();

const signedUrlSchema = z
  .object({
    fileId: numericIdSchema,
    size: z.enum(["thumb", "icon", "medium", "preview"]).optional(),
    expirationSeconds: z.number().int().positive().max(604_800).optional(),
    upscale: z.boolean().optional(),
  })
  .strict();

const folderCreateSchema = z
  .object({
    name: z.string().min(1).max(255).describe("Name of the new folder"),
    parentFolderId: z.string().min(1).max(100).optional(),
    parentPath: z.string().min(1).max(1000).optional(),
  })
  .strict();

const folderUpdateSchema = z
  .object({
    id: z.string().min(1).max(100).describe("ID of the folder to change"),
    name: z.string().min(1).max(255).optional(),
    parentFolderId: z.number().int().nonnegative().optional(),
  })
  .strict();

const fileSearchSchema = z
  .object({
    properties: propertiesSchema.optional(),
    after: z.string().max(200).optional(),
    before: z.string().max(200).optional(),
    limit: z.number().int().positive().max(100).optional(),
    sort: z.array(z.string().min(1).max(100)).max(20).optional(),
    id: z.string().max(100).optional(),
    createdAt: z.string().max(60).optional(),
    createdAtLte: z.string().max(60).optional(),
    createdAtGte: z.string().max(60).optional(),
    updatedAt: z.string().max(60).optional(),
    updatedAtLte: z.string().max(60).optional(),
    updatedAtGte: z.string().max(60).optional(),
    name: z.string().max(255).optional(),
    path: z.string().max(1000).optional(),
    parentFolderId: z.number().int().nonnegative().optional(),
    size: z.number().int().nonnegative().optional(),
    height: z.number().int().nonnegative().optional(),
    width: z.number().int().nonnegative().optional(),
    encoding: z.string().max(60).optional(),
    type: z.string().max(60).optional(),
    extension: z.string().max(60).optional(),
    url: z.string().max(2000).optional(),
    isUsableInContent: z.boolean().optional(),
    allowsAnonymousAccess: z.boolean().optional(),
  })
  .strict();

const folderSearchSchema = z
  .object({
    properties: propertiesSchema.optional(),
    after: z.string().max(200).optional(),
    before: z.string().max(200).optional(),
    limit: z.number().int().positive().max(100).optional(),
    sort: z.array(z.string().min(1).max(100)).max(20).optional(),
    id: z.string().max(100).optional(),
    createdAt: z.string().max(60).optional(),
    createdAtLte: z.string().max(60).optional(),
    createdAtGte: z.string().max(60).optional(),
    updatedAt: z.string().max(60).optional(),
    updatedAtLte: z.string().max(60).optional(),
    updatedAtGte: z.string().max(60).optional(),
    name: z.string().max(255).optional(),
    path: z.string().max(1000).optional(),
    parentFolderId: z.number().int().nonnegative().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: HubSpotFilesClient): readonly McpTool[] {
  return [
    {
      name: "upload_file",
      description:
        "Upload a single file to the file manager, optionally into a folder given by ID or path (POST /files/v3/files).",
      method: "POST",
      path: "/files/v3/files",
      operationId: "post-/files/v3/files_upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<HubSpotFile> =>
          client.uploadFile({
            file: new Blob([parsed.content], {
              type: parsed.mimeType ?? "application/octet-stream",
            }),
            fileName: parsed.fileName,
            ...(parsed.folderId !== undefined ? { folderId: parsed.folderId } : {}),
            ...(parsed.folderPath !== undefined ? { folderPath: parsed.folderPath } : {}),
            ...(parsed.options !== undefined ? { options: parsed.options } : {}),
            ...(parsed.charsetHunch !== undefined ? { charsetHunch: parsed.charsetHunch } : {}),
          })
        ),
    },
    {
      name: "import_from_url",
      description:
        "Asynchronously import the file served at a URL into the file manager and return the task locator (POST /files/v3/files/import-from-url/async).",
      method: "POST",
      path: "/files/v3/files/import-from-url/async",
      operationId: "post-/files/v3/files/import-from-url/async_importFromUrl",
      inputSchema: importFromUrlSchema,
      handler: (input) =>
        run(importFromUrlSchema, input, async (parsed) =>
          client.importFromUrl({
            access: parsed.access,
            url: parsed.url,
            ...(parsed.name !== undefined ? { name: parsed.name } : {}),
            ...(parsed.folderId !== undefined ? { folderId: parsed.folderId } : {}),
            ...(parsed.folderPath !== undefined ? { folderPath: parsed.folderPath } : {}),
            ...(parsed.overwrite !== undefined ? { overwrite: parsed.overwrite } : {}),
            ...(parsed.duplicateValidationScope !== undefined
              ? { duplicateValidationScope: parsed.duplicateValidationScope }
              : {}),
            ...(parsed.duplicateValidationStrategy !== undefined
              ? { duplicateValidationStrategy: parsed.duplicateValidationStrategy }
              : {}),
            ...(parsed.ttl !== undefined ? { ttl: parsed.ttl } : {}),
          })
        ),
    },
    {
      name: "check_import_status",
      description:
        "Check the status of a requested import-from-URL task (GET /files/v3/files/import-from-url/async/tasks/{taskId}/status).",
      method: "GET",
      path: "/files/v3/files/import-from-url/async/tasks/{taskId}/status",
      operationId: "get-/files/v3/files/import-from-url/async/tasks/{taskId}/status_checkImport",
      inputSchema: taskIdObjectSchema,
      handler: (input) =>
        run(taskIdObjectSchema, input, async (parsed): Promise<FileActionResponse> =>
          client.checkImportStatus(parsed.taskId)
        ),
    },
    {
      name: "search_files",
      description:
        "Search files in the file manager by name, path, folder, type, size, timestamps and more (GET /files/v3/files/search).",
      method: "GET",
      path: "/files/v3/files/search",
      operationId: "get-/files/v3/files/search_doSearch",
      inputSchema: fileSearchSchema,
      handler: (input) =>
        run(fileSearchSchema, input, async (parsed): Promise<CollectionResponseFile> =>
          client.searchFiles(parsed)
        ),
    },
    {
      name: "get_metadata_by_path",
      description:
        "Read the metadata of a file or folder by its file manager path (GET /files/v3/files/stat/{path}).",
      method: "GET",
      path: "/files/v3/files/stat/{path}",
      operationId: "get-/files/v3/files/stat/{path}_getMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed) =>
          client.getMetadataByPath(
            parsed.path,
            parsed.properties !== undefined ? { properties: parsed.properties } : {}
          )
        ),
    },
    {
      name: "archive_file",
      description: "Delete (archive) a file by ID (DELETE /files/v3/files/{fileId}).",
      method: "DELETE",
      path: "/files/v3/files/{fileId}",
      operationId: "delete-/files/v3/files/{fileId}_archive",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed) => {
          await client.archiveFile(parsed.fileId);
          return { archived: parsed.fileId };
        }),
    },
    {
      name: "get_file_by_id",
      description:
        "Read one file by ID, optionally selecting the properties to return (GET /files/v3/files/{fileId}).",
      method: "GET",
      path: "/files/v3/files/{fileId}",
      operationId: "get-/files/v3/files/{fileId}_getById",
      inputSchema: fileReadSchema,
      handler: (input) =>
        run(fileReadSchema, input, async (parsed): Promise<HubSpotFile> =>
          client.getFileById(
            parsed.fileId,
            parsed.properties !== undefined ? { properties: parsed.properties } : {}
          )
        ),
    },
    {
      name: "update_file_properties",
      description:
        "Update the properties of a file: name, access level, expiry, content usability or parent folder (PATCH /files/v3/files/{fileId}).",
      method: "PATCH",
      path: "/files/v3/files/{fileId}",
      operationId: "patch-/files/v3/files/{fileId}_updateProperties",
      inputSchema: fileUpdateSchema,
      handler: (input) =>
        run(fileUpdateSchema, input, async (parsed): Promise<HubSpotFile> =>
          client.updateFileProperties(parsed.fileId, {
            ...(parsed.access !== undefined ? { access: parsed.access } : {}),
            ...(parsed.expiresAt !== undefined ? { expiresAt: parsed.expiresAt } : {}),
            ...(parsed.isUsableInContent !== undefined
              ? { isUsableInContent: parsed.isUsableInContent }
              : {}),
            ...(parsed.name !== undefined ? { name: parsed.name } : {}),
            ...(parsed.parentFolderId !== undefined
              ? { parentFolderId: parsed.parentFolderId }
              : {}),
            ...(parsed.parentFolderPath !== undefined
              ? { parentFolderPath: parsed.parentFolderPath }
              : {}),
          })
        ),
    },
    {
      name: "replace_file",
      description:
        "Replace the content of an existing file without changing its ID or references (PUT /files/v3/files/{fileId}).",
      method: "PUT",
      path: "/files/v3/files/{fileId}",
      operationId: "put-/files/v3/files/{fileId}_replace",
      inputSchema: replaceSchema,
      handler: (input) =>
        run(replaceSchema, input, async (parsed): Promise<HubSpotFile> =>
          client.replaceFile(parsed.fileId, {
            file: new Blob([parsed.content], {
              type: parsed.mimeType ?? "application/octet-stream",
            }),
            ...(parsed.options !== undefined ? { options: parsed.options } : {}),
            ...(parsed.charsetHunch !== undefined ? { charsetHunch: parsed.charsetHunch } : {}),
          })
        ),
    },
    {
      name: "gdpr_delete_file",
      description: "GDPR delete a file by ID (DELETE /files/v3/files/{fileId}/gdpr-delete).",
      method: "DELETE",
      path: "/files/v3/files/{fileId}/gdpr-delete",
      operationId: "delete-/files/v3/files/{fileId}/gdpr-delete_archiveGDPR",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed) => {
          await client.archiveFileGDPR(parsed.fileId);
          return { gdprDeleted: parsed.fileId };
        }),
    },
    {
      name: "get_signed_url",
      description:
        "Generate a signed URL that grants temporary access to a private file (GET /files/v3/files/{fileId}/signed-url).",
      method: "GET",
      path: "/files/v3/files/{fileId}/signed-url",
      operationId: "get-/files/v3/files/{fileId}/signed-url_getSignedUrl",
      inputSchema: signedUrlSchema,
      handler: (input) =>
        run(signedUrlSchema, input, async (parsed): Promise<SignedUrl> =>
          client.getSignedUrl(parsed.fileId, {
            ...(parsed.size !== undefined ? { size: parsed.size } : {}),
            ...(parsed.expirationSeconds !== undefined
              ? { expirationSeconds: parsed.expirationSeconds }
              : {}),
            ...(parsed.upscale !== undefined ? { upscale: parsed.upscale } : {}),
          })
        ),
    },
    {
      name: "create_folder",
      description:
        "Create a folder, optionally inside a parent given by ID or path (POST /files/v3/folders).",
      method: "POST",
      path: "/files/v3/folders",
      operationId: "post-/files/v3/folders_create",
      inputSchema: folderCreateSchema,
      handler: (input) =>
        run(folderCreateSchema, input, async (parsed): Promise<Folder> =>
          client.createFolder({
            name: parsed.name,
            ...(parsed.parentFolderId !== undefined
              ? { parentFolderId: parsed.parentFolderId }
              : {}),
            ...(parsed.parentPath !== undefined ? { parentPath: parsed.parentPath } : {}),
          })
        ),
    },
    {
      name: "search_folders",
      description:
        "Search folders in the file manager by name, path, parent folder or timestamps (GET /files/v3/folders/search).",
      method: "GET",
      path: "/files/v3/folders/search",
      operationId: "get-/files/v3/folders/search_doSearch",
      inputSchema: folderSearchSchema,
      handler: (input) =>
        run(folderSearchSchema, input, async (parsed): Promise<CollectionResponseFolder> =>
          client.searchFolders(parsed)
        ),
    },
    {
      name: "update_folder_properties",
      description:
        "Asynchronously rename or move a folder and all of its children (POST /files/v3/folders/update/async).",
      method: "POST",
      path: "/files/v3/folders/update/async",
      operationId: "post-/files/v3/folders/update/async_updateProperties",
      inputSchema: folderUpdateSchema,
      handler: (input) =>
        run(folderUpdateSchema, input, async (parsed) =>
          client.updateFolderProperties({
            id: parsed.id,
            ...(parsed.name !== undefined ? { name: parsed.name } : {}),
            ...(parsed.parentFolderId !== undefined
              ? { parentFolderId: parsed.parentFolderId }
              : {}),
          })
        ),
    },
    {
      name: "check_folder_update_status",
      description:
        "Check the status of an asynchronous folder update (GET /files/v3/folders/update/async/tasks/{taskId}/status).",
      method: "GET",
      path: "/files/v3/folders/update/async/tasks/{taskId}/status",
      operationId: "get-/files/v3/folders/update/async/tasks/{taskId}/status_checkUpdateStatus",
      inputSchema: taskIdObjectSchema,
      handler: (input) =>
        run(taskIdObjectSchema, input, async (parsed): Promise<FolderActionResponse> =>
          client.checkFolderUpdateStatus(parsed.taskId)
        ),
    },
    {
      name: "archive_folder",
      description: "Delete (archive) a folder by ID (DELETE /files/v3/folders/{folderId}).",
      method: "DELETE",
      path: "/files/v3/folders/{folderId}",
      operationId: "delete-/files/v3/folders/{folderId}_archive",
      inputSchema: folderIdSchema,
      handler: (input) =>
        run(folderIdSchema, input, async (parsed) => {
          await client.archiveFolder(parsed.folderId);
          return { archived: parsed.folderId };
        }),
    },
    {
      name: "get_folder_by_id",
      description:
        "Read a folder by ID, optionally selecting the properties to return (GET /files/v3/folders/{folderId}).",
      method: "GET",
      path: "/files/v3/folders/{folderId}",
      operationId: "get-/files/v3/folders/{folderId}_getById",
      inputSchema: folderIdReadSchema,
      handler: (input) =>
        run(folderIdReadSchema, input, async (parsed): Promise<Folder> =>
          client.getFolderById(
            parsed.folderId,
            parsed.properties !== undefined ? { properties: parsed.properties } : {}
          )
        ),
    },
    {
      name: "archive_folder_by_path",
      description: "Delete (archive) a folder by path (DELETE /files/v3/folders/{folderPath}).",
      method: "DELETE",
      path: "/files/v3/folders/{folderPath}",
      operationId: "delete-/files/v3/folders/{folderPath}_archiveByPath",
      inputSchema: folderPathSchema,
      handler: (input) =>
        run(folderPathSchema, input, async (parsed) => {
          await client.archiveFolderByPath(parsed.folderPath);
          return { archived: parsed.folderPath };
        }),
    },
    {
      name: "get_folder_by_path",
      description:
        "Read a folder by path, optionally selecting the properties to return (GET /files/v3/folders/{folderPath}).",
      method: "GET",
      path: "/files/v3/folders/{folderPath}",
      operationId: "get-/files/v3/folders/{folderPath}_getByPath",
      inputSchema: folderPathReadSchema,
      handler: (input) =>
        run(folderPathReadSchema, input, async (parsed): Promise<Folder> =>
          client.getFolderByPath(
            parsed.folderPath,
            parsed.properties !== undefined ? { properties: parsed.properties } : {}
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HubSpotFilesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HubSpotFilesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HubSpotFilesClient());
