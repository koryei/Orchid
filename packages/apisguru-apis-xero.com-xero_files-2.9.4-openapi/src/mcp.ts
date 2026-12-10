import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Association,
  type ClientOptions,
  type FileObject,
  type Files,
  type Folder,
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

/** Semantic MCP server exposing every operation of the Xero Files API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xero.com-xero_files-2.9.4-openapi";
const SERVER_VERSION = "2.9.4";

const objectGroupSchema = z.enum([
  "Account",
  "BankTransaction",
  "Contact",
  "CreditNote",
  "Invoice",
  "Item",
  "ManualJournal",
  "Overpayment",
  "Payment",
  "Prepayment",
  "Receipt",
]);

const associationSchema = z
  .object({
    FileId: z.string().uuid().optional().describe("The unique identifier of the file"),
    ObjectId: z
      .string()
      .uuid()
      .optional()
      .describe("Identifier of the object the file is associated with (InvoiceID, ContactID, ...)"),
    ObjectGroup: objectGroupSchema.optional().describe("Object group, correlates with accounting API endpoints"),
    ObjectType: z.string().min(1).optional().describe("Object type, e.g. Business, Invoice, Contact"),
  })
  .strict();

const fileObjectSchema = z
  .object({
    Name: z.string().min(1).optional().describe("File name"),
    FolderId: z.string().uuid().optional().describe("Folder relation object's UUID"),
  })
  .strict();

const folderSchema = z
  .object({
    Name: z.string().min(1).optional().describe("The name of the folder"),
  })
  .strict();

const fileIdSchema = z
  .object({
    FileId: z.string().uuid().describe("File id for a single object"),
  })
  .strict();

const objectIdSchema = z
  .object({
    ObjectId: z.string().uuid().describe("Object id for a single object"),
  })
  .strict();

const fileAssociationIdSchema = z
  .object({
    FileId: z.string().uuid().describe("File id for a single object"),
    ObjectId: z.string().uuid().describe("Object id for a single object"),
  })
  .strict();

const folderIdSchema = z
  .object({
    FolderId: z.string().uuid().describe("Folder id for a single object"),
  })
  .strict();

const getFilesSchema = z
  .object({
    pagesize: z.number().int().max(100).optional().describe("Optional page size value (maximum 100)"),
    page: z.number().int().min(1).optional().describe("Number of records to skip for pagination"),
    sort: z
      .enum(["Name", "Size", "CreatedDateUTC"])
      .optional()
      .describe("Value to sort by, e.g. CreatedDateUTC DESC"),
  })
  .strict();

const getFoldersSchema = z
  .object({
    sort: z
      .enum(["Name", "Size", "CreatedDateUTC"])
      .optional()
      .describe("Value to sort by, e.g. CreatedDateUTC DESC"),
  })
  .strict();

const uploadFileSchema = z
  .object({
    name: z.string().min(1).optional().describe("Exact name of the file you are uploading"),
    filename: z.string().min(1).optional().describe("File name including extension"),
    mimeType: z.string().min(1).optional().describe("Mime type, e.g. image/jpeg or application/pdf"),
    body: z.string().min(1).optional().describe("Base64 or plain text content of the file"),
    FolderId: z.string().uuid().optional().describe("Optional folder id to save the file to"),
  })
  .strict();

const createFileAssociationSchema = z
  .object({
    FileId: z.string().uuid().describe("File id for a single object"),
    association: associationSchema.describe("Association to create"),
  })
  .strict();

const updateFileSchema = z
  .object({
    FileId: z.string().uuid().describe("File id for a single object"),
    file: fileObjectSchema.describe("File properties to update"),
  })
  .strict();

const createFolderSchema = z
  .object({
    folder: folderSchema.describe("Folder to create"),
  })
  .strict();

const updateFolderSchema = z
  .object({
    FolderId: z.string().uuid().describe("Folder id for a single object"),
    folder: folderSchema.describe("Folder properties to update"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  if (data instanceof Uint8Array) {
    return { content: [{ type: "text", text: Buffer.from(data).toString("base64") }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_associations_by_object",
      description:
        "Retrieve the file associations of a single accounting object (GET /Associations/{ObjectId}).",
      method: "GET",
      path: "/Associations/{ObjectId}",
      operationId: "getAssociationsByObject",
      inputSchema: objectIdSchema,
      handler: (input) =>
        run(objectIdSchema, input, async (parsed): Promise<Association[]> =>
          client.getAssociationsByObject(parsed.ObjectId)
        ),
    },
    {
      name: "get_files",
      description: "Retrieve a paged list of files with optional page size, page and sort (GET /Files).",
      method: "GET",
      path: "/Files",
      operationId: "getFiles",
      inputSchema: getFilesSchema,
      handler: (input) =>
        run(getFilesSchema, input, async (parsed): Promise<Files> => client.getFiles(parsed)),
    },
    {
      name: "upload_file",
      description: "Upload a file, optionally into a specific folder, as multipart form data (POST /Files).",
      method: "POST",
      path: "/Files",
      operationId: "uploadFile",
      inputSchema: uploadFileSchema,
      handler: (input) =>
        run(uploadFileSchema, input, async (parsed): Promise<FileObject> => client.uploadFile(parsed)),
    },
    {
      name: "delete_file",
      description: "Delete a specific file by id (DELETE /Files/{FileId}).",
      method: "DELETE",
      path: "/Files/{FileId}",
      operationId: "deleteFile",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed): Promise<void> => client.deleteFile(parsed.FileId)),
    },
    {
      name: "get_file",
      description: "Retrieve a file by its unique file id (GET /Files/{FileId}).",
      method: "GET",
      path: "/Files/{FileId}",
      operationId: "getFile",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed): Promise<FileObject> => client.getFile(parsed.FileId)),
    },
    {
      name: "update_file",
      description: "Update the name or folder of a single file (PUT /Files/{FileId}).",
      method: "PUT",
      path: "/Files/{FileId}",
      operationId: "updateFile",
      inputSchema: updateFileSchema,
      handler: (input) =>
        run(updateFileSchema, input, async (parsed): Promise<FileObject> =>
          client.updateFile(parsed.FileId, parsed.file)
        ),
    },
    {
      name: "get_file_associations",
      description: "Retrieve the associations of a specific file (GET /Files/{FileId}/Associations).",
      method: "GET",
      path: "/Files/{FileId}/Associations",
      operationId: "getFileAssociations",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed): Promise<Association[]> =>
          client.getFileAssociations(parsed.FileId)
        ),
    },
    {
      name: "create_file_association",
      description: "Create a new association between a file and an accounting object (POST /Files/{FileId}/Associations).",
      method: "POST",
      path: "/Files/{FileId}/Associations",
      operationId: "createFileAssociation",
      inputSchema: createFileAssociationSchema,
      handler: (input) =>
        run(createFileAssociationSchema, input, async (parsed): Promise<Association> =>
          client.createFileAssociation(parsed.FileId, parsed.association)
        ),
    },
    {
      name: "delete_file_association",
      description: "Delete an existing file association (DELETE /Files/{FileId}/Associations/{ObjectId}).",
      method: "DELETE",
      path: "/Files/{FileId}/Associations/{ObjectId}",
      operationId: "deleteFileAssociation",
      inputSchema: fileAssociationIdSchema,
      handler: (input) =>
        run(fileAssociationIdSchema, input, async (parsed): Promise<void> =>
          client.deleteFileAssociation(parsed.FileId, parsed.ObjectId)
        ),
    },
    {
      name: "get_file_content",
      description: "Retrieve the raw content of a specific file as base64 (GET /Files/{FileId}/Content).",
      method: "GET",
      path: "/Files/{FileId}/Content",
      operationId: "getFileContent",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed): Promise<Uint8Array> =>
          client.getFileContent(parsed.FileId)
        ),
    },
    {
      name: "get_folders",
      description: "Retrieve all folders with an optional sort order (GET /Folders).",
      method: "GET",
      path: "/Folders",
      operationId: "getFolders",
      inputSchema: getFoldersSchema,
      handler: (input) =>
        run(getFoldersSchema, input, async (parsed): Promise<Folder[]> => client.getFolders(parsed)),
    },
    {
      name: "create_folder",
      description: "Create a new folder (POST /Folders).",
      method: "POST",
      path: "/Folders",
      operationId: "createFolder",
      inputSchema: createFolderSchema,
      handler: (input) =>
        run(createFolderSchema, input, async (parsed): Promise<Folder> =>
          client.createFolder(parsed.folder)
        ),
    },
    {
      name: "delete_folder",
      description: "Delete a folder by id (DELETE /Folders/{FolderId}).",
      method: "DELETE",
      path: "/Folders/{FolderId}",
      operationId: "deleteFolder",
      inputSchema: folderIdSchema,
      handler: (input) =>
        run(folderIdSchema, input, async (parsed): Promise<void> =>
          client.deleteFolder(parsed.FolderId)
        ),
    },
    {
      name: "get_folder",
      description: "Retrieve a specific folder by its unique folder id (GET /Folders/{FolderId}).",
      method: "GET",
      path: "/Folders/{FolderId}",
      operationId: "getFolder",
      inputSchema: folderIdSchema,
      handler: (input) =>
        run(folderIdSchema, input, async (parsed): Promise<Folder> => client.getFolder(parsed.FolderId)),
    },
    {
      name: "update_folder",
      description: "Update an existing folder's name (PUT /Folders/{FolderId}).",
      method: "PUT",
      path: "/Folders/{FolderId}",
      operationId: "updateFolder",
      inputSchema: updateFolderSchema,
      handler: (input) =>
        run(updateFolderSchema, input, async (parsed): Promise<Folder> =>
          client.updateFolder(parsed.FolderId, parsed.folder)
        ),
    },
    {
      name: "get_inbox",
      description: "Retrieve the user inbox folder (GET /Inbox).",
      method: "GET",
      path: "/Inbox",
      operationId: "getInbox",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<Folder> => client.getInbox()),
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

export type { ClientOptions, FileObject, Files, Folder, Association };
