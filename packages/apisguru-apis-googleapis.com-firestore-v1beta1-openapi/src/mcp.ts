import { z } from "zod";
import { ApiError, OrchidClient, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Firestore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firestore-v1beta1-openapi";
const SERVER_VERSION = "1.0.0";

const resourceName = z
  .string()
  .min(1)
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "Resource names must not contain '.' or '..' path segments",
  })
  .refine((value) => !/[\r\n]/.test(value), { message: "Resource names must not contain CRLF sequences" });

const jsonBody = z.record(z.string(), z.unknown()).optional().describe("JSON request body");

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota user, up to 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (media, multipart)"),
};

const maskShape = {
  maskFieldPaths: z.array(z.string().min(1)).optional().describe("Field paths to include in the returned document mask"),
};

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

const databaseInputSchema = z
  .object({ database: resourceName.describe("Database name: projects/{project_id}/databases/{database_id}"), body: jsonBody, ...commonShape })
  .strict();

const nameInputSchema = z.object({ name: resourceName.describe("Resource name"), body: jsonBody, ...commonShape }).strict();

const deleteIndexInputSchema = z
  .object({
    name: resourceName.describe("Index name: projects/{project_id}/databases/{database_id}/indexes/{index_id}"),
    currentDocumentExists: z.boolean().optional().describe("When set, the target document must exist (true) or must not exist (false)"),
    currentDocumentUpdateTime: z.string().min(1).optional().describe("When set, the target must exist and be last updated at this time"),
    ...commonShape,
  })
  .strict();

const getIndexInputSchema = z
  .object({
    name: resourceName.describe("Index name: projects/{project_id}/databases/{database_id}/indexes/{index_id}"),
    ...maskShape,
    readTime: z.string().min(1).optional().describe("Reads the version of the document at the given time"),
    transaction: z.string().min(1).optional().describe("Reads the document in a transaction"),
    ...commonShape,
  })
  .strict();

const patchDocumentInputSchema = z
  .object({
    name: resourceName.describe("Document resource name"),
    body: jsonBody,
    currentDocumentExists: z.boolean().optional().describe("When set, the target document must exist (true) or must not exist (false)"),
    currentDocumentUpdateTime: z.string().min(1).optional().describe("When set, the target must exist and be last updated at this time"),
    ...maskShape,
    updateMaskFieldPaths: z.array(z.string().min(1)).optional().describe("Field paths to update in the document"),
    ...commonShape,
  })
  .strict();

const listIndexesInputSchema = z
  .object({
    parent: resourceName.describe("Database name: projects/{project_id}/databases/{database_id}"),
    filter: z.string().min(1).optional().describe("Index filter expression"),
    pageSize: z.number().int().min(0).optional().describe("Standard List page size"),
    pageToken: z.string().min(1).optional().describe("Standard List page token"),
    ...commonShape,
  })
  .strict();

const createIndexInputSchema = z
  .object({
    parent: resourceName.describe("Database name: projects/{project_id}/databases/{database_id}"),
    body: jsonBody,
    ...commonShape,
  })
  .strict();

const listDocumentsInputSchema = z
  .object({
    parent: resourceName.describe("Parent resource name of the documents collection"),
    collectionId: resourceName.describe("Collection ID relative to parent"),
    ...maskShape,
    orderBy: z.string().min(1).optional().describe("Ordering of the documents, e.g. 'priority desc, __name__ desc'"),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of documents to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous ListDocuments response"),
    readTime: z.string().min(1).optional().describe("Time at which the documents should be read"),
    showMissing: z.boolean().optional().describe("Whether documents that only have sub-documents should be shown"),
    transaction: z.string().min(1).optional().describe("Reads as part of an active transaction"),
    ...commonShape,
  })
  .strict();

const createDocumentInputSchema = z
  .object({
    parent: resourceName.describe("Parent resource name of the documents collection"),
    collectionId: resourceName.describe("Collection ID relative to parent"),
    body: jsonBody,
    documentId: z.string().min(1).optional().describe("Client-assigned document ID"),
    ...maskShape,
    ...commonShape,
  })
  .strict();

const parentInputSchema = z
  .object({ parent: resourceName.describe("Parent resource name"), body: jsonBody, ...commonShape })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "batch_get_documents",
      description:
        "Get multiple documents at once; returned documents are not guaranteed to be in request order (POST /v1beta1/{database}/documents:batchGet).",
      method: "POST",
      path: "/v1beta1/{database}/documents:batchGet",
      operationId: "firestore.projects.databases.documents.batchGet",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.batchGetDocuments(parsed.database, parsed.body, parsed)),
    },
    {
      name: "batch_write_documents",
      description:
        "Apply a batch of writes non-atomically and out of order, at most one write per document (POST /v1beta1/{database}/documents:batchWrite).",
      method: "POST",
      path: "/v1beta1/{database}/documents:batchWrite",
      operationId: "firestore.projects.databases.documents.batchWrite",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.batchWriteDocuments(parsed.database, parsed.body, parsed)),
    },
    {
      name: "begin_transaction",
      description: "Start a new read-only or read-write Firestore transaction (POST /v1beta1/{database}/documents:beginTransaction).",
      method: "POST",
      path: "/v1beta1/{database}/documents:beginTransaction",
      operationId: "firestore.projects.databases.documents.beginTransaction",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.beginTransaction(parsed.database, parsed.body, parsed)),
    },
    {
      name: "commit_transaction",
      description: "Commit a transaction, optionally applying its buffered document writes (POST /v1beta1/{database}/documents:commit).",
      method: "POST",
      path: "/v1beta1/{database}/documents:commit",
      operationId: "firestore.projects.databases.documents.commit",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.commit(parsed.database, parsed.body, parsed)),
    },
    {
      name: "listen_documents",
      description: "Listen to document changes on a database stream (POST /v1beta1/{database}/documents:listen).",
      method: "POST",
      path: "/v1beta1/{database}/documents:listen",
      operationId: "firestore.projects.databases.documents.listen",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.listen(parsed.database, parsed.body, parsed)),
    },
    {
      name: "rollback_transaction",
      description: "Roll back an open transaction without applying its writes (POST /v1beta1/{database}/documents:rollback).",
      method: "POST",
      path: "/v1beta1/{database}/documents:rollback",
      operationId: "firestore.projects.databases.documents.rollback",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.rollback(parsed.database, parsed.body, parsed)),
    },
    {
      name: "write_documents",
      description: "Stream ordered batches of document updates and deletes (POST /v1beta1/{database}/documents:write).",
      method: "POST",
      path: "/v1beta1/{database}/documents:write",
      operationId: "firestore.projects.databases.documents.write",
      inputSchema: databaseInputSchema,
      handler: (input) => run(databaseInputSchema, input, async (parsed) => client.write(parsed.database, parsed.body, parsed)),
    },
    {
      name: "delete_index",
      description: "Delete a composite index, optionally guarded by document preconditions (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "firestore.projects.databases.indexes.delete",
      inputSchema: deleteIndexInputSchema,
      handler: (input) =>
        run(deleteIndexInputSchema, input, async (parsed) =>
          client.deleteIndex(parsed.name, {
            ...parsed,
            currentDocumentExists: parsed.currentDocumentExists,
            currentDocumentUpdateTime: parsed.currentDocumentUpdateTime,
          })
        ),
    },
    {
      name: "get_index",
      description: "Get a single composite index definition (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "firestore.projects.databases.indexes.get",
      inputSchema: getIndexInputSchema,
      handler: (input) => run(getIndexInputSchema, input, async (parsed) => client.getIndex(parsed.name, parsed)),
    },
    {
      name: "patch_document",
      description: "Update or insert a document, honouring preconditions and field masks (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "firestore.projects.databases.documents.patch",
      inputSchema: patchDocumentInputSchema,
      handler: (input) => run(patchDocumentInputSchema, input, async (parsed) => client.patchDocument(parsed.name, parsed.body, parsed)),
    },
    {
      name: "export_documents",
      description: "Export all or a subset of documents to another storage system as a long-running operation (POST /v1beta1/{name}:exportDocuments).",
      method: "POST",
      path: "/v1beta1/{name}:exportDocuments",
      operationId: "firestore.projects.databases.exportDocuments",
      inputSchema: nameInputSchema,
      handler: (input) => run(nameInputSchema, input, async (parsed) => client.exportDocuments(parsed.name, parsed.body, parsed)),
    },
    {
      name: "import_documents",
      description: "Import documents, overwriting existing ones with the same name, as a long-running operation (POST /v1beta1/{name}:importDocuments).",
      method: "POST",
      path: "/v1beta1/{name}:importDocuments",
      operationId: "firestore.projects.databases.importDocuments",
      inputSchema: nameInputSchema,
      handler: (input) => run(nameInputSchema, input, async (parsed) => client.importDocuments(parsed.name, parsed.body, parsed)),
    },
    {
      name: "list_indexes",
      description: "List the composite indexes that match the specified filters (GET /v1beta1/{parent}/indexes).",
      method: "GET",
      path: "/v1beta1/{parent}/indexes",
      operationId: "firestore.projects.databases.indexes.list",
      inputSchema: listIndexesInputSchema,
      handler: (input) => run(listIndexesInputSchema, input, async (parsed) => client.listIndexes(parsed.parent, parsed)),
    },
    {
      name: "create_index",
      description: "Create a composite index, returning a long-running operation (POST /v1beta1/{parent}/indexes).",
      method: "POST",
      path: "/v1beta1/{parent}/indexes",
      operationId: "firestore.projects.databases.indexes.create",
      inputSchema: createIndexInputSchema,
      handler: (input) => run(createIndexInputSchema, input, async (parsed) => client.createIndex(parsed.parent, parsed.body, parsed)),
    },
    {
      name: "list_documents",
      description: "List documents of a collection, with masks, ordering and pagination (GET /v1beta1/{parent}/{collectionId}).",
      method: "GET",
      path: "/v1beta1/{parent}/{collectionId}",
      operationId: "firestore.projects.databases.documents.listDocuments",
      inputSchema: listDocumentsInputSchema,
      handler: (input) =>
        run(listDocumentsInputSchema, input, async (parsed) => client.listDocuments(parsed.parent, parsed.collectionId, parsed)),
    },
    {
      name: "create_document",
      description: "Create a new document in a collection with an optional client-assigned ID (POST /v1beta1/{parent}/{collectionId}).",
      method: "POST",
      path: "/v1beta1/{parent}/{collectionId}",
      operationId: "firestore.projects.databases.documents.createDocument",
      inputSchema: createDocumentInputSchema,
      handler: (input) =>
        run(createDocumentInputSchema, input, async (parsed) =>
          client.createDocument(parsed.parent, parsed.collectionId, parsed.body, parsed)
        ),
    },
    {
      name: "list_collection_ids",
      description: "List all collection IDs underneath a document (POST /v1beta1/{parent}:listCollectionIds).",
      method: "POST",
      path: "/v1beta1/{parent}:listCollectionIds",
      operationId: "firestore.projects.databases.documents.listCollectionIds",
      inputSchema: parentInputSchema,
      handler: (input) => run(parentInputSchema, input, async (parsed) => client.listCollectionIds(parsed.parent, parsed.body, parsed)),
    },
    {
      name: "partition_query",
      description: "Partition a query into cursors that can be run in parallel (POST /v1beta1/{parent}:partitionQuery).",
      method: "POST",
      path: "/v1beta1/{parent}:partitionQuery",
      operationId: "firestore.projects.databases.documents.partitionQuery",
      inputSchema: parentInputSchema,
      handler: (input) => run(parentInputSchema, input, async (parsed) => client.partitionQuery(parsed.parent, parsed.body, parsed)),
    },
    {
      name: "run_aggregation_query",
      description: "Run an aggregation query such as COUNT, SUM or AVG server-side (POST /v1beta1/{parent}:runAggregationQuery).",
      method: "POST",
      path: "/v1beta1/{parent}:runAggregationQuery",
      operationId: "firestore.projects.databases.documents.runAggregationQuery",
      inputSchema: parentInputSchema,
      handler: (input) => run(parentInputSchema, input, async (parsed) => client.runAggregationQuery(parsed.parent, parsed.body, parsed)),
    },
    {
      name: "run_query",
      description: "Run a structured Firestore query and stream matching documents (POST /v1beta1/{parent}:runQuery).",
      method: "POST",
      path: "/v1beta1/{parent}:runQuery",
      operationId: "firestore.projects.databases.documents.runQuery",
      inputSchema: parentInputSchema,
      handler: (input) => run(parentInputSchema, input, async (parsed) => client.runQuery(parsed.parent, parsed.body, parsed)),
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

export type { JsonObject };
