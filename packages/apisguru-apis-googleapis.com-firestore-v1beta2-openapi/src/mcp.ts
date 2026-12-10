import { z } from "zod";
import {
  FirestoreAdminClient,
  type ClientOptions,
  type CommonQuery,
  type Empty,
  type ExportDocumentsRequest,
  type FirestoreField,
  type ImportDocumentsRequest,
  type Index,
  type ListFieldsResponse,
  type ListIndexesResponse,
  type LongrunningOperation,
} from "./client.js";

const commonQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the project for quota and access."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string assigned to a user for quota purposes."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, for example raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads."),
};

const indexFieldSchema = z
  .object({
    fieldPath: z.string().min(1).optional().describe("Field path, may be __name__ for the document name."),
    order: z
      .enum(["ORDER_UNSPECIFIED", "ASCENDING", "DESCENDING"])
      .optional()
      .describe("Ordering support for this field."),
    arrayConfig: z
      .enum(["ARRAY_CONFIG_UNSPECIFIED", "CONTAINS"])
      .optional()
      .describe("Array containment support for this field."),
  })
  .strict();

const indexSchema = z
  .object({
    name: z.string().min(1).optional().describe("Server defined index resource name."),
    queryScope: z
      .enum(["QUERY_SCOPE_UNSPECIFIED", "COLLECTION", "COLLECTION_GROUP"])
      .optional()
      .describe("Scope of queries this index serves."),
    fields: z.array(indexFieldSchema).optional().describe("Fields supported by this index."),
    state: z
      .enum(["STATE_UNSPECIFIED", "CREATING", "READY", "NEEDS_REPAIR"])
      .optional()
      .describe("Serving state of the index."),
  })
  .strict();

const indexConfigSchema = z
  .object({
    ancestorField: z.string().min(1).optional().describe("Resource name of the ancestor field configuration."),
    indexes: z.array(indexSchema).optional().describe("Indexes supported for this field."),
    reverting: z.boolean().optional().describe("True while the field index configuration is being reverted."),
    usesAncestorConfig: z.boolean().optional().describe("True when configuration comes from the ancestor field."),
  })
  .strict();

const fieldSchema = z
  .object({
    name: z.string().min(1).optional().describe("Field resource name of the form projects/{p}/databases/{d}/collectionGroups/{c}/fields/{path}."),
    indexConfig: indexConfigSchema.optional().describe("Index configuration for this field."),
  })
  .strict();

const nameInput = z.object({
  name: z
    .string()
    .min(1)
    .describe(
      "Resource name, for example projects/{project_id}/databases/{database_id}/collectionGroups/{collection_id}/indexes/{index_id}.",
    ),
  ...commonQueryShape,
});

const parentInput = z.object({
  parent: z
    .string()
    .min(1)
    .describe("Parent name of the form projects/{project_id}/databases/{database_id}/collectionGroups/{collection_id}."),
  ...commonQueryShape,
});

const listQueryShape = {
  filter: z.string().min(1).optional().describe("Filter expression applied to the list results."),
  pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of results to return."),
  pageToken: z.string().min(1).optional().describe("Page token returned by a previous list call."),
};

export const DeleteIndexInput = nameInput.strict();
export const GetIndexInput = nameInput.strict();
export const PatchFieldInput = z
  .object({
    name: z.string().min(1).describe("Field resource name to update."),
    updateMask: z.string().min(1).optional().describe("Field mask of the configuration to update, relative to the field."),
    field: fieldSchema.describe("Field configuration payload to apply."),
    ...commonQueryShape,
  })
  .strict();
export const ExportDocumentsInput = z
  .object({
    name: z.string().min(1).describe("Database to export: projects/{project_id}/databases/{database_id}."),
    collectionIds: z.array(z.string().min(1)).optional().describe("Collection ids to export. Unspecified means all collections."),
    outputUriPrefix: z
      .string()
      .min(1)
      .optional()
      .describe("Output URI, currently a Google Cloud Storage URI of the form gs://BUCKET_NAME[/NAMESPACE_PATH]."),
    ...commonQueryShape,
  })
  .strict();
export const ImportDocumentsInput = z
  .object({
    name: z.string().min(1).describe("Database to import into: projects/{project_id}/databases/{database_id}."),
    collectionIds: z.array(z.string().min(1)).optional().describe("Collection ids to import. Unspecified means all collections."),
    inputUriPrefix: z.string().min(1).optional().describe("Location of the exported files to import."),
    ...commonQueryShape,
  })
  .strict();
export const ListFieldsInput = z
  .object({
    ...parentInput.shape,
    ...listQueryShape,
  })
  .strict();
export const ListIndexesInput = z
  .object({
    ...parentInput.shape,
    ...listQueryShape,
  })
  .strict();
export const CreateIndexInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent name of the form projects/{project_id}/databases/{database_id}/collectionGroups/{collection_id}."),
    index: indexSchema.describe("Composite index definition to create."),
    ...commonQueryShape,
  })
  .strict();

export type DeleteIndexInput = z.infer<typeof DeleteIndexInput>;
export type GetIndexInput = z.infer<typeof GetIndexInput>;
export type PatchFieldInput = z.infer<typeof PatchFieldInput>;
export type ExportDocumentsInput = z.infer<typeof ExportDocumentsInput>;
export type ImportDocumentsInput = z.infer<typeof ImportDocumentsInput>;
export type ListFieldsInput = z.infer<typeof ListFieldsInput>;
export type ListIndexesInput = z.infer<typeof ListIndexesInput>;
export type CreateIndexInput = z.infer<typeof CreateIndexInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function queryOf(input: CommonQuery): CommonQuery {
  const out: CommonQuery = {};
  if (input.xgafv !== undefined) out.xgafv = input.xgafv;
  if (input.accessToken !== undefined) out.accessToken = input.accessToken;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauthToken !== undefined) out.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) out.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
}

export function createDeleteIndexTool(options: ClientOptions = {}): McpTool<DeleteIndexInput, Empty> {
  return {
    name: "firestore_delete_index",
    description: "Delete a composite Firestore index by its fully qualified resource name.",
    method: "DELETE",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.indexes.delete",
    inputSchema: DeleteIndexInput,
    handler: async (input: DeleteIndexInput): Promise<Empty> =>
      new FirestoreAdminClient(options).deleteIndex(input.name, queryOf(input)),
  };
}

export function createGetIndexTool(options: ClientOptions = {}): McpTool<GetIndexInput, Index> {
  return {
    name: "firestore_get_index",
    description: "Get a composite Firestore index by its fully qualified resource name.",
    method: "GET",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.indexes.get",
    inputSchema: GetIndexInput,
    handler: async (input: GetIndexInput): Promise<Index> =>
      new FirestoreAdminClient(options).getIndex(input.name, queryOf(input)),
  };
}

export function createPatchFieldTool(options: ClientOptions = {}): McpTool<PatchFieldInput, LongrunningOperation> {
  return {
    name: "firestore_patch_field",
    description: "Update a Firestore field index configuration, returning a long-running operation.",
    method: "PATCH",
    path: "/v1beta2/{name}",
    operationId: "firestore.projects.databases.collectionGroups.fields.patch",
    inputSchema: PatchFieldInput,
    handler: async (input: PatchFieldInput): Promise<LongrunningOperation> => {
      const field: FirestoreField = input.field;
      return new FirestoreAdminClient(options).patchField(input.name, field, {
        ...queryOf(input),
        updateMask: input.updateMask,
      });
    },
  };
}

export function createExportDocumentsTool(
  options: ClientOptions = {},
): McpTool<ExportDocumentsInput, LongrunningOperation> {
  return {
    name: "firestore_export_documents",
    description: "Export Firestore documents to Google Cloud Storage as a long-running operation.",
    method: "POST",
    path: "/v1beta2/{name}:exportDocuments",
    operationId: "firestore.projects.databases.exportDocuments",
    inputSchema: ExportDocumentsInput,
    handler: async (input: ExportDocumentsInput): Promise<LongrunningOperation> => {
      const body: ExportDocumentsRequest = {};
      if (input.collectionIds !== undefined) body.collectionIds = input.collectionIds;
      if (input.outputUriPrefix !== undefined) body.outputUriPrefix = input.outputUriPrefix;
      return new FirestoreAdminClient(options).exportDocuments(input.name, body, queryOf(input));
    },
  };
}

export function createImportDocumentsTool(
  options: ClientOptions = {},
): McpTool<ImportDocumentsInput, LongrunningOperation> {
  return {
    name: "firestore_import_documents",
    description: "Import previously exported Firestore documents as a long-running operation.",
    method: "POST",
    path: "/v1beta2/{name}:importDocuments",
    operationId: "firestore.projects.databases.importDocuments",
    inputSchema: ImportDocumentsInput,
    handler: async (input: ImportDocumentsInput): Promise<LongrunningOperation> => {
      const body: ImportDocumentsRequest = {};
      if (input.collectionIds !== undefined) body.collectionIds = input.collectionIds;
      if (input.inputUriPrefix !== undefined) body.inputUriPrefix = input.inputUriPrefix;
      return new FirestoreAdminClient(options).importDocuments(input.name, body, queryOf(input));
    },
  };
}

export function createListFieldsTool(options: ClientOptions = {}): McpTool<ListFieldsInput, ListFieldsResponse> {
  return {
    name: "firestore_list_fields",
    description: "List Firestore field configurations and metadata for a collection group.",
    method: "GET",
    path: "/v1beta2/{parent}/fields",
    operationId: "firestore.projects.databases.collectionGroups.fields.list",
    inputSchema: ListFieldsInput,
    handler: async (input: ListFieldsInput): Promise<ListFieldsResponse> =>
      new FirestoreAdminClient(options).listFields(input.parent, {
        ...queryOf(input),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  };
}

export function createListIndexesTool(options: ClientOptions = {}): McpTool<ListIndexesInput, ListIndexesResponse> {
  return {
    name: "firestore_list_indexes",
    description: "List composite Firestore indexes for a collection group.",
    method: "GET",
    path: "/v1beta2/{parent}/indexes",
    operationId: "firestore.projects.databases.collectionGroups.indexes.list",
    inputSchema: ListIndexesInput,
    handler: async (input: ListIndexesInput): Promise<ListIndexesResponse> =>
      new FirestoreAdminClient(options).listIndexes(input.parent, {
        ...queryOf(input),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  };
}

export function createCreateIndexTool(options: ClientOptions = {}): McpTool<CreateIndexInput, LongrunningOperation> {
  return {
    name: "firestore_create_index",
    description: "Create a composite Firestore index, returning a long-running operation.",
    method: "POST",
    path: "/v1beta2/{parent}/indexes",
    operationId: "firestore.projects.databases.collectionGroups.indexes.create",
    inputSchema: CreateIndexInput,
    handler: async (input: CreateIndexInput): Promise<LongrunningOperation> => {
      const index: Index = input.index;
      return new FirestoreAdminClient(options).createIndex(input.parent, index, queryOf(input));
    },
  };
}

export type McpToolEntry =
  | McpTool<DeleteIndexInput, Empty>
  | McpTool<GetIndexInput, Index>
  | McpTool<PatchFieldInput, LongrunningOperation>
  | McpTool<ExportDocumentsInput, LongrunningOperation>
  | McpTool<ImportDocumentsInput, LongrunningOperation>
  | McpTool<ListFieldsInput, ListFieldsResponse>
  | McpTool<ListIndexesInput, ListIndexesResponse>
  | McpTool<CreateIndexInput, LongrunningOperation>;

export const MCP_TOOLS: readonly McpToolEntry[] = [
  createDeleteIndexTool(),
  createGetIndexTool(),
  createPatchFieldTool(),
  createExportDocumentsTool(),
  createImportDocumentsTool(),
  createListFieldsTool(),
  createListIndexesTool(),
  createCreateIndexTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
