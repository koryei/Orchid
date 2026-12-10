import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApideckResponse,
  type BinaryResponse,
  type ClientOptions,
  type DeleteParams,
  type JsonObject,
  type ListParams,
  type ReadParams,
  type WriteParams,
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

/** One tool in the MCP `tools/list` response shape. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Apideck File Storage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-file-storage-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const filterValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const filterSchema = z.record(z.string(), filterValueSchema);
const bodySchema = z.record(z.string(), z.unknown());

const headerFields = {
  consumerId: z
    .string()
    .min(1)
    .optional()
    .describe("Consumer id, overrides the client default (x-apideck-consumer-id)"),
  serviceId: z
    .string()
    .min(1)
    .optional()
    .describe("Service id of the connector to call (x-apideck-service-id)"),
};

const rawField = z.boolean().optional().describe("Include the raw downstream response");
const fieldsField = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated response field allow-list");
const cursorField = z
  .string()
  .min(1)
  .optional()
  .describe("Cursor from meta.cursors for the next page");
const limitField = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Page size, 1-200 (default 20)");
const passThroughField = filterSchema
  .optional()
  .describe("Unmapped key/values forwarded downstream as query parameters");
const idField = z.string().min(1).describe("ID of the record");
const bodyField = bodySchema.describe("Record payload");

const listSchema = z
  .object({
    raw: rawField,
    fields: fieldsField,
    cursor: cursorField,
    limit: limitField,
    filter: filterSchema.optional().describe("Apply filters (deepObject query parameter)"),
    passThrough: passThroughField,
    ...headerFields,
  })
  .strict();
const sortedListSchema = listSchema.extend({
  sort: filterSchema.optional().describe("Apply sorting (deepObject query parameter)"),
});
const readSchema = z.object({ raw: rawField, fields: fieldsField, ...headerFields }).strict();
const itemReadSchema = z
  .object({ id: idField, raw: rawField, fields: fieldsField, ...headerFields })
  .strict();
const createSchema = z.object({ body: bodyField, raw: rawField, ...headerFields }).strict();
const updateSchema = z
  .object({ id: idField, body: bodyField, raw: rawField, ...headerFields })
  .strict();
const deleteSchema = z.object({ id: idField, raw: rawField, ...headerFields }).strict();

const filesSearchSchema = z
  .object({
    body: bodySchema.describe('Search payload, for example { "query": "logo jpg" }'),
    cursor: cursorField,
    limit: limitField,
    fields: fieldsField,
    passThrough: passThroughField,
    ...headerFields,
  })
  .strict();

const filesUploadSchema = z
  .object({
    file: z.string().min(1).describe("Raw file content to upload (max 100MB)"),
    metadata: bodySchema.describe("Metadata attached through x-apideck-metadata"),
    raw: rawField,
    ...headerFields,
  })
  .strict();

const filesExportSchema = z
  .object({ id: idField, format: z.string().min(1).describe("Target format, for example pdf"), fields: fieldsField, ...headerFields })
  .strict();

const folderCreateSchema = z.object({ body: bodyField, raw: rawField, fields: fieldsField, ...headerFields }).strict();

const folderCopySchema = z
  .object({
    id: idField,
    body: bodySchema.describe('Copy payload, for example { "parent_folder_id": "1234" }'),
    raw: rawField,
    fields: fieldsField,
    ...headerFields,
  })
  .strict();

const uploadPartSchema = z
  .object({
    id: idField,
    partNumber: z.number().int().min(0).max(10000).describe("Part number being uploaded"),
    part: z.string().min(1).describe("Raw content of the file part"),
    digest: z.string().min(1).optional().describe("RFC3230 digest of the part (Box only)"),
    raw: rawField,
    ...headerFields,
  })
  .strict();

const uploadFinishSchema = z
  .object({
    id: idField,
    body: bodySchema.optional().describe("Optional finish payload"),
    digest: z.string().min(1).optional().describe("RFC3230 digest of the whole file (Box only)"),
    raw: rawField,
    ...headerFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined) {
    text = "null";
  } else {
    text = JSON.stringify(data);
  }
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

interface HeaderArgs {
  readonly consumerId?: string;
  readonly serviceId?: string;
}

function headerArgs(parsed: HeaderArgs): HeaderArgs {
  const out: { consumerId?: string; serviceId?: string } = {};
  if (parsed.consumerId !== undefined) {
    out.consumerId = parsed.consumerId;
  }
  if (parsed.serviceId !== undefined) {
    out.serviceId = parsed.serviceId;
  }
  return out;
}

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function makeTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool {
  return { ...meta, inputSchema, handler };
}

interface CrudOps {
  readonly path: string;
  readonly prefix: string;
  readonly singular: string;
  readonly plural: string;
  readonly operationPrefix: string;
  readonly sortable?: boolean;
  readonly list: (params: ListParams) => Promise<ApideckResponse<readonly JsonObject[]>>;
  readonly one: (id: string, params: ReadParams) => Promise<ApideckResponse<JsonObject>>;
  readonly update: (
    id: string,
    body: JsonObject,
    params: WriteParams
  ) => Promise<ApideckResponse<JsonObject>>;
  readonly remove: (id: string, params: DeleteParams) => Promise<ApideckResponse<JsonObject>>;
}

function listTool(ops: CrudOps): McpTool {
  const meta: ToolMeta = {
    name: `${ops.prefix}_all`,
    description: `List ${ops.plural} (GET ${ops.path}).`,
    method: "GET",
    path: ops.path,
    operationId: `${ops.operationPrefix}All`,
  };
  if (ops.sortable) {
    return makeTool(meta, sortedListSchema, (input) =>
      run(sortedListSchema, input, async (parsed) =>
        ops.list({
          raw: parsed.raw,
          cursor: parsed.cursor,
          limit: parsed.limit,
          fields: parsed.fields,
          filter: parsed.filter,
          sort: parsed.sort,
          passThrough: parsed.passThrough,
          ...headerArgs(parsed),
        })
      )
    );
  }
  return makeTool(meta, listSchema, (input) =>
    run(listSchema, input, async (parsed) =>
      ops.list({
        raw: parsed.raw,
        cursor: parsed.cursor,
        limit: parsed.limit,
        fields: parsed.fields,
        filter: parsed.filter,
        passThrough: parsed.passThrough,
        ...headerArgs(parsed),
      })
    )
  );
}

function itemTools(ops: CrudOps): McpTool[] {
  const itemPath = `${ops.path}/{id}`;
  return [
    makeTool(
      {
        name: `${ops.prefix}_one`,
        description: `Get a ${ops.singular} by id (GET ${itemPath}).`,
        method: "GET",
        path: itemPath,
        operationId: `${ops.operationPrefix}One`,
      },
      itemReadSchema,
      (input) =>
        run(itemReadSchema, input, async (parsed) =>
          ops.one(parsed.id, { raw: parsed.raw, fields: parsed.fields, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: `${ops.prefix}_update`,
        description: `Update a ${ops.singular} (PATCH ${itemPath}).`,
        method: "PATCH",
        path: itemPath,
        operationId: `${ops.operationPrefix}Update`,
      },
      updateSchema,
      (input) =>
        run(updateSchema, input, async (parsed) =>
          ops.update(parsed.id, parsed.body, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: `${ops.prefix}_delete`,
        description: `Delete a ${ops.singular} (DELETE ${itemPath}).`,
        method: "DELETE",
        path: itemPath,
        operationId: `${ops.operationPrefix}Delete`,
      },
      deleteSchema,
      (input) =>
        run(deleteSchema, input, async (parsed) =>
          ops.remove(parsed.id, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const driveGroupsOps: CrudOps = {
    path: "/file-storage/drive-groups",
    prefix: "drive_groups",
    singular: "DriveGroup",
    plural: "DriveGroups",
    operationPrefix: "driveGroups",
    list: (params) => client.driveGroups.all(params),
    one: (id, params) => client.driveGroups.one(id, params),
    update: (id, body, params) => client.driveGroups.update(id, body, params),
    remove: (id, params) => client.driveGroups.remove(id, params),
  };
  const drivesOps: CrudOps = {
    path: "/file-storage/drives",
    prefix: "drives",
    singular: "Drive",
    plural: "Drives",
    operationPrefix: "drives",
    list: (params) => client.drives.all(params),
    one: (id, params) => client.drives.one(id, params),
    update: (id, body, params) => client.drives.update(id, body, params),
    remove: (id, params) => client.drives.remove(id, params),
  };
  const sharedLinksOps: CrudOps = {
    path: "/file-storage/shared-links",
    prefix: "shared_links",
    singular: "SharedLink",
    plural: "SharedLinks",
    operationPrefix: "sharedLinks",
    list: (params) => client.sharedLinks.all(params),
    one: (id, params) => client.sharedLinks.one(id, params),
    update: (id, body, params) => client.sharedLinks.update(id, body, params),
    remove: (id, params) => client.sharedLinks.remove(id, params),
  };
  const filesOps: CrudOps = {
    path: "/file-storage/files",
    prefix: "files",
    singular: "File",
    plural: "Files",
    operationPrefix: "files",
    sortable: true,
    list: (params) => client.files.all(params),
    one: (id, params) => client.files.one(id, params),
    update: (id, body, params) => client.files.update(id, body, params),
    remove: (id, params) => client.files.remove(id, params),
  };

  return [
    ...groupTools(driveGroupsOps, (body, params) => client.driveGroups.add(body, params)),
    ...groupTools(drivesOps, (body, params) => client.drives.add(body, params)),
    ...groupTools(sharedLinksOps, (body, params) => client.sharedLinks.add(body, params)),
    ...groupTools(filesOps, null),
    makeTool(
      {
        name: "files_search",
        description: "Search files (POST /file-storage/files/search).",
        method: "POST",
        path: "/file-storage/files/search",
        operationId: "filesSearch",
      },
      filesSearchSchema,
      (input) =>
        run(filesSearchSchema, input, async (parsed) =>
          client.files.search(parsed.body, {
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "files_upload",
        description:
          "Upload a file through the upload host (POST /file-storage/files). Use upload sessions above 100MB.",
        method: "POST",
        path: "/file-storage/files",
        operationId: "filesUpload",
      },
      filesUploadSchema,
      (input) =>
        run(filesUploadSchema, input, async (parsed) =>
          client.files.upload(parsed.file, parsed.metadata, {
            raw: parsed.raw,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "files_download",
        description: "Download file content (GET /file-storage/files/{id}/download).",
        method: "GET",
        path: "/file-storage/files/{id}/download",
        operationId: "filesDownload",
      },
      itemReadSchema,
      (input) =>
        run(itemReadSchema, input, async (parsed): Promise<BinaryResponse> =>
          client.files.download(parsed.id, { fields: parsed.fields, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: "files_export",
        description: "Export a file to another format (GET /file-storage/files/{id}/export).",
        method: "GET",
        path: "/file-storage/files/{id}/export",
        operationId: "filesExport",
      },
      filesExportSchema,
      (input) =>
        run(filesExportSchema, input, async (parsed): Promise<BinaryResponse> =>
          client.files.export(parsed.id, parsed.format, {
            fields: parsed.fields,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "folders_add",
        description: "Create a folder (POST /file-storage/folders).",
        method: "POST",
        path: "/file-storage/folders",
        operationId: "foldersAdd",
      },
      folderCreateSchema,
      (input) =>
        run(folderCreateSchema, input, async (parsed) =>
          client.folders.add(parsed.body, {
            raw: parsed.raw,
            fields: parsed.fields,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "folders_copy",
        description: "Copy a folder (POST /file-storage/folders/{id}/copy).",
        method: "POST",
        path: "/file-storage/folders/{id}/copy",
        operationId: "foldersCopy",
      },
      folderCopySchema,
      (input) =>
        run(folderCopySchema, input, async (parsed) =>
          client.folders.copy(parsed.id, parsed.body, {
            raw: parsed.raw,
            fields: parsed.fields,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "folders_one",
        description: "Get a folder by id (GET /file-storage/folders/{id}).",
        method: "GET",
        path: "/file-storage/folders/{id}",
        operationId: "foldersOne",
      },
      itemReadSchema,
      (input) =>
        run(itemReadSchema, input, async (parsed) =>
          client.folders.one(parsed.id, {
            raw: parsed.raw,
            fields: parsed.fields,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "folders_update",
        description: "Rename or move a folder (PATCH /file-storage/folders/{id}).",
        method: "PATCH",
        path: "/file-storage/folders/{id}",
        operationId: "foldersUpdate",
      },
      updateSchema,
      (input) =>
        run(updateSchema, input, async (parsed) =>
          client.folders.update(parsed.id, parsed.body, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: "folders_delete",
        description: "Delete a folder (DELETE /file-storage/folders/{id}).",
        method: "DELETE",
        path: "/file-storage/folders/{id}",
        operationId: "foldersDelete",
      },
      deleteSchema,
      (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.folders.remove(parsed.id, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: "upload_sessions_add",
        description: "Start an upload session (POST /file-storage/upload-sessions).",
        method: "POST",
        path: "/file-storage/upload-sessions",
        operationId: "uploadSessionsAdd",
      },
      createSchema,
      (input) =>
        run(createSchema, input, async (parsed) =>
          client.uploadSessions.add(parsed.body, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
    makeTool(
      {
        name: "upload_sessions_one",
        description: "Get an upload session (GET /file-storage/upload-sessions/{id}).",
        method: "GET",
        path: "/file-storage/upload-sessions/{id}",
        operationId: "uploadSessionsOne",
      },
      itemReadSchema,
      (input) =>
        run(itemReadSchema, input, async (parsed) =>
          client.uploadSessions.one(parsed.id, {
            raw: parsed.raw,
            fields: parsed.fields,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "upload_sessions_upload",
        description:
          "Upload part of a file to an upload session (PUT /file-storage/upload-sessions/{id}).",
        method: "PUT",
        path: "/file-storage/upload-sessions/{id}",
        operationId: "uploadSessionsUpload",
      },
      uploadPartSchema,
      (input) =>
        run(uploadPartSchema, input, async (parsed) =>
          client.uploadSessions.uploadPart(parsed.id, parsed.partNumber, parsed.part, {
            digest: parsed.digest,
            raw: parsed.raw,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "upload_sessions_finish",
        description: "Finish an upload session (POST /file-storage/upload-sessions/{id}/finish).",
        method: "POST",
        path: "/file-storage/upload-sessions/{id}/finish",
        operationId: "uploadSessionsFinish",
      },
      uploadFinishSchema,
      (input) =>
        run(uploadFinishSchema, input, async (parsed) =>
          client.uploadSessions.finish(parsed.id, parsed.body ?? {}, {
            digest: parsed.digest,
            raw: parsed.raw,
            ...headerArgs(parsed),
          })
        )
    ),
    makeTool(
      {
        name: "upload_sessions_delete",
        description: "Abort an upload session (DELETE /file-storage/upload-sessions/{id}).",
        method: "DELETE",
        path: "/file-storage/upload-sessions/{id}",
        operationId: "uploadSessionsDelete",
      },
      deleteSchema,
      (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.uploadSessions.remove(parsed.id, { raw: parsed.raw, ...headerArgs(parsed) })
        )
    ),
  ];
}

function groupTools(
  ops: CrudOps,
  add: ((body: JsonObject, params: WriteParams) => Promise<ApideckResponse<JsonObject>>) | null
): McpTool[] {
  const tools: McpTool[] = [listTool(ops)];
  if (add) {
    tools.push(
      makeTool(
        {
          name: `${ops.prefix}_add`,
          description: `Create a ${ops.singular} (POST ${ops.path}).`,
          method: "POST",
          path: ops.path,
          operationId: `${ops.operationPrefix}Add`,
        },
        createSchema,
        (input) =>
          run(createSchema, input, async (parsed) =>
            add(parsed.body, { raw: parsed.raw, ...headerArgs(parsed) })
          )
      )
    );
  }
  tools.push(...itemTools(ops));
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
