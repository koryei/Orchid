import { z } from "zod";
import {
  MasterDataClient,
  type AttachmentResult,
  type ClusterRule,
  type DataEntityStructure,
  type DataEntitySummary,
  type DocumentReference,
  type MasterDataClientConfig,
  type ScoreEntry,
  type VersionDetail,
  type VersionSummary,
} from "./client.js";

const acronymSchema = z.string().min(1).describe("Two letter acronym that identifies the data entity, e.g. `CL`.");
const documentIdSchema = z.string().min(1).describe("Identifier of the document.");
const jsonObjectSchema = z.record(z.unknown()).describe("Document payload as a JSON object of field names to values.");

const scoreEntrySchema = z
  .object({
    field: z.string().optional().describe("Name of the field to score, only used by the multi-field endpoint."),
    key: z.string().min(1).describe("Key of the score entry."),
    point: z.number().int().describe("Points to add to the score."),
    until: z.string().min(1).describe("Validity of the points, e.g. `10m` or `1d`."),
  })
  .strict();

const clusterRuleSchema = z
  .object({
    name: z.string().min(1).describe("Name of the cluster."),
    rule: z.string().min(1).describe("Cluster rule expression, e.g. `gender=male`."),
  })
  .strict();

/** A semantic MCP tool: metadata, a strict Zod input schema and an executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client: MasterDataClient) => Promise<unknown>;
}

interface ToolSpec<TSchema extends z.ZodTypeAny, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.infer<TSchema>, client: MasterDataClient) => Promise<TOutput>;
}

/** Build a strongly typed tool while storing it in the type-erased registry shape. */
function defineTool<TSchema extends z.ZodTypeAny, TOutput>(spec: ToolSpec<TSchema, TOutput>): McpTool {
  const handler = spec.handler as (input: unknown, client: MasterDataClient) => Promise<unknown>;
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler,
  };
}

const listDataEntitiesTool = defineTool({
  name: "listDataEntities",
  description: "List every data entity configured in the store, with acronym, name and primary key type.",
  method: "GET",
  path: "/api/dataentities",
  operationId: "Listdataentities",
  inputSchema: z.object({}).strict(),
  handler: async (_input, client): Promise<DataEntitySummary[]> => client.listDataEntities(),
});

const getDataEntityStructureTool = defineTool({
  name: "getDataEntityStructure",
  description: "Return the structure of a data entity: its fields, data types and search/filter capabilities.",
  method: "GET",
  path: "/api/dataentities/{acronym}",
  operationId: "Getdataentitystructure",
  inputSchema: z.object({ acronym: acronymSchema }).strict(),
  handler: async (input, client): Promise<DataEntityStructure> => client.getDataEntityStructure(input.acronym),
});

const createOrUpdatePartialDocumentTool = defineTool({
  name: "createOrUpdatePartialDocument",
  description: "Create or partially update a document, sending only the fields that changed.",
  method: "PATCH",
  path: "/api/dataentities/{acronym}/documents",
  operationId: "Createorupdatepartialdocument",
  inputSchema: z.object({ acronym: acronymSchema, document: jsonObjectSchema }).strict(),
  handler: async (input, client): Promise<void> =>
    client.createOrUpdatePartialDocument(input.acronym, input.document),
});

const createNewDocumentTool = defineTool({
  name: "createNewDocument",
  description: "Create a new document in a data entity and return its generated id and href.",
  method: "POST",
  path: "/api/dataentities/{acronym}/documents",
  operationId: "Createnewdocument",
  inputSchema: z.object({ acronym: acronymSchema, document: jsonObjectSchema }).strict(),
  handler: async (input, client): Promise<DocumentReference> =>
    client.createNewDocument(input.acronym, input.document),
});

const createOrUpdateEntireDocumentTool = defineTool({
  name: "createOrUpdateEntireDocument",
  description: "Create or fully replace a document, overwriting every field of the stored document.",
  method: "PUT",
  path: "/api/dataentities/{acronym}/documents",
  operationId: "Createorupdateentiredocument",
  inputSchema: z.object({ acronym: acronymSchema, document: jsonObjectSchema }).strict(),
  handler: async (input, client): Promise<void> =>
    client.createOrUpdateEntireDocument(input.acronym, input.document),
});

const deleteDocumentTool = defineTool({
  name: "deleteDocument",
  description: "Delete a document permanently from a data entity.",
  method: "DELETE",
  path: "/api/dataentities/{acronym}/documents/{id}",
  operationId: "Deletedocument",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema }).strict(),
  handler: async (input, client): Promise<void> => client.deleteDocument(input.acronym, input.id),
});

const getDocumentTool = defineTool({
  name: "getDocument",
  description: "Retrieve a single document by id, optionally restricting the returned fields with `_fields`.",
  method: "GET",
  path: "/api/dataentities/{acronym}/documents/{id}",
  operationId: "Getdocument",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      id: documentIdSchema,
      fields: z.string().optional().describe("Comma separated field names, or `_all` to return every field."),
    })
    .strict(),
  handler: async (input, client): Promise<Record<string, unknown>> =>
    client.getDocument(input.acronym, input.id, input.fields),
});

const updatePartialDocumentTool = defineTool({
  name: "updatePartialDocument",
  description: "Update only the provided fields of an existing document.",
  method: "PATCH",
  path: "/api/dataentities/{acronym}/documents/{id}",
  operationId: "Updatepartialdocument",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema, document: jsonObjectSchema }).strict(),
  handler: async (input, client): Promise<void> =>
    client.updatePartialDocument(input.acronym, input.id, input.document),
});

const updateEntireDocumentTool = defineTool({
  name: "updateEntireDocument",
  description: "Replace every field of an existing document with the provided payload.",
  method: "PUT",
  path: "/api/dataentities/{acronym}/documents/{id}",
  operationId: "Updateentiredocument",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema, document: jsonObjectSchema }).strict(),
  handler: async (input, client): Promise<void> =>
    client.updateEntireDocument(input.acronym, input.id, input.document),
});

const validateDocumentByClustersTool = defineTool({
  name: "validateDocumentByClusters",
  description: "Check whether a document matches one or more cluster rules.",
  method: "POST",
  path: "/api/dataentities/{acronym}/documents/{id}/clusters",
  operationId: "ValidateDocumentbyClusters",
  inputSchema: z
    .object({ acronym: acronymSchema, id: documentIdSchema, clusters: z.array(clusterRuleSchema).min(1) })
    .strict(),
  handler: async (input, client): Promise<void> =>
    client.validateDocumentByClusters(input.acronym, input.id, input.clusters as ClusterRule[]),
});

const putScoresTool = defineTool({
  name: "putScores",
  description: "Record points in several score fields of a document at once.",
  method: "PUT",
  path: "/api/dataentities/{acronym}/documents/{id}/score",
  operationId: "Putscores",
  inputSchema: z
    .object({ acronym: acronymSchema, id: documentIdSchema, scores: z.array(scoreEntrySchema).min(1) })
    .strict(),
  handler: async (input, client): Promise<void> =>
    client.putScores(input.acronym, input.id, input.scores as ScoreEntry[]),
});

const deleteScoreByFieldTool = defineTool({
  name: "deleteScoreByField",
  description: "Remove a score key from a specific score field of a document.",
  method: "DELETE",
  path: "/api/dataentities/{acronym}/documents/{id}/score/{field-name}",
  operationId: "Deletescorebyfield",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      id: documentIdSchema,
      fieldName: z.string().min(1).describe("Name of the score field."),
      key: z.string().min(1).describe("Key of the score entry to remove."),
    })
    .strict(),
  handler: async (input, client): Promise<void> =>
    client.deleteScoreByField(input.acronym, input.id, input.fieldName, input.key),
});

const putScoreByFieldTool = defineTool({
  name: "putScoreByField",
  description: "Record points in one specific score field of a document.",
  method: "PUT",
  path: "/api/dataentities/{acronym}/documents/{id}/score/{field-name}",
  operationId: "Putscorebyfield",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      id: documentIdSchema,
      fieldName: z.string().min(1).describe("Name of the score field."),
      score: scoreEntrySchema,
    })
    .strict(),
  handler: async (input, client): Promise<void> =>
    client.putScoreByField(input.acronym, input.id, input.fieldName, input.score as ScoreEntry),
});

const listVersionsTool = defineTool({
  name: "listVersions",
  description: "List every stored version of a document with its id and creation date.",
  method: "GET",
  path: "/api/dataentities/{acronym}/documents/{id}/versions",
  operationId: "Listversions",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema }).strict(),
  handler: async (input, client): Promise<VersionSummary[]> => client.listVersions(input.acronym, input.id),
});

const getVersionTool = defineTool({
  name: "getVersion",
  description: "Return the full snapshot of a document at a given version.",
  method: "GET",
  path: "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}",
  operationId: "Getversion",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema, versionId: z.string().min(1) }).strict(),
  handler: async (input, client): Promise<VersionDetail> =>
    client.getVersion(input.acronym, input.id, input.versionId),
});

const putVersionTool = defineTool({
  name: "putVersion",
  description: "Apply the stored state of a version to the most current document version.",
  method: "PUT",
  path: "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}",
  operationId: "Putversion",
  inputSchema: z.object({ acronym: acronymSchema, id: documentIdSchema, versionId: z.string().min(1) }).strict(),
  handler: async (input, client): Promise<DocumentReference> =>
    client.putVersion(input.acronym, input.id, input.versionId),
});

const saveAttachmentTool = defineTool({
  name: "saveAttachment",
  description: "Upload a file into a `File` type field of a document as multipart form data.",
  method: "POST",
  path: "/api/dataentities/{acronym}/documents/{id}/{field}/attachments",
  operationId: "Saveattachment",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      id: documentIdSchema,
      field: z.string().min(1).describe("Name of the `File` type field."),
      fileName: z.string().min(1).describe("Name of the uploaded file including its extension."),
      content: z.string().describe("File content, as plain text or base64 encoded data."),
      contentType: z.string().optional().describe("MIME type of the file, defaults to text/plain."),
    })
    .strict(),
  handler: async (input, client): Promise<void> => {
    const file = new Blob([input.content], { type: input.contentType ?? "text/plain" });
    return client.saveAttachment(input.acronym, input.id, input.field, file, input.fileName);
  },
});

const retrieveAttachmentTool = defineTool({
  name: "retrieveAttachment",
  description: "Download the file stored in a `File` type field of a document.",
  method: "GET",
  path: "/api/dataentities/{acronym}/documents/{id}/{field}/attachments/{file-name}",
  operationId: "Retrieveattachment",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      id: documentIdSchema,
      field: z.string().min(1).describe("Name of the `File` type field."),
      fileName: z.string().min(1).describe("Name of the file including its extension."),
    })
    .strict(),
  handler: async (input, client): Promise<AttachmentResult> =>
    client.retrieveAttachment(input.acronym, input.id, input.field, input.fileName),
});

const scrollDocumentsTool = defineTool({
  name: "scrollDocuments",
  description: "Scroll through the whole collection of documents, following the `X-VTEX-MD-TOKEN` cursor.",
  method: "GET",
  path: "/api/dataentities/{acronym}/scroll",
  operationId: "Scrolldocuments",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      isCluster: z.boolean().optional().describe("Restrict the scroll to clustered documents."),
      size: z.number().int().min(1).max(1000).optional().describe("Documents per page, at most 1000."),
      fields: z.string().optional().describe("Comma separated field names to return."),
      token: z.string().optional().describe("Cursor token returned by the previous scroll page."),
    })
    .strict(),
  handler: async (input, client): Promise<Record<string, unknown>[]> =>
    client.scrollDocuments(input.acronym, {
      isCluster: input.isCluster,
      size: input.size,
      fields: input.fields,
      token: input.token,
    }),
});

const searchDocumentsTool = defineTool({
  name: "searchDocuments",
  description: "Query a collection of documents with MasterData v1 filters, sorting and field selection.",
  method: "GET",
  path: "/api/dataentities/{acronym}/search",
  operationId: "Searchdocuments",
  inputSchema: z
    .object({
      acronym: acronymSchema,
      fields: z.string().optional().describe("Comma separated field names, or `_all`."),
      where: z.string().optional().describe("Filter expression, e.g. `firstName is not null`."),
      schema: z.string().optional().describe("Filters documents by compatibility with a schema."),
      keyword: z.string().optional().describe("Full text search across searchable fields."),
      sort: z.string().optional().describe("Sort order, e.g. `firstName ASC` or `firstName DESC`."),
      range: z
        .string()
        .optional()
        .describe("Value of the required `REST-Range` header, e.g. `resources=0-10`. Defaults to `resources=0-10`."),
    })
    .strict(),
  handler: async (input, client): Promise<Record<string, unknown>[]> =>
    client.searchDocuments(input.acronym, {
      _fields: input.fields,
      _where: input.where,
      _schema: input.schema,
      _keyword: input.keyword,
      _sort: input.sort,
      range: input.range,
    }),
});

/** Every MCP tool exposed by the MasterData server, covering 100% of OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = [
  listDataEntitiesTool,
  getDataEntityStructureTool,
  createOrUpdatePartialDocumentTool,
  createNewDocumentTool,
  createOrUpdateEntireDocumentTool,
  deleteDocumentTool,
  getDocumentTool,
  updatePartialDocumentTool,
  updateEntireDocumentTool,
  validateDocumentByClustersTool,
  putScoresTool,
  deleteScoreByFieldTool,
  putScoreByFieldTool,
  listVersionsTool,
  getVersionTool,
  putVersionTool,
  saveAttachmentTool,
  retrieveAttachmentTool,
  scrollDocumentsTool,
  searchDocumentsTool,
];

/** Look up an MCP tool by its name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Result of a single MCP tool invocation. */
export interface McpCallResult<TOutput> {
  readonly content: Array<{ type: "json"; json: TOutput }>;
}

/** Minimal semantic MCP server executing the MasterData tools against the SDK client. */
export class MasterDataMcpServer {
  private readonly client: MasterDataClient;

  constructor(config: MasterDataClientConfig = {}) {
    this.client = new MasterDataClient(config);
  }

  /** Names of the tools this server exposes. */
  listTools(): Array<{ name: string; description: string; method: string; path: string }> {
    return MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      method: tool.method,
      path: tool.path,
    }));
  }

  /** Validate the input against the tool's strict schema and execute its handler. */
  async callTool<TOutput>(name: string, input: unknown): Promise<McpCallResult<TOutput>> {
    const tool = findTool(name);
    if (!tool) {
      throw new Error(`Unknown MCP tool: ${name}`);
    }
    const parsed: unknown = tool.inputSchema.parse(input);
    const json = (await tool.handler(parsed, this.client)) as TOutput;
    return { content: [{ type: "json", json }] };
  }
}
