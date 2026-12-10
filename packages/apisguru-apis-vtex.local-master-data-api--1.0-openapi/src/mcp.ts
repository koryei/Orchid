import { z } from "zod";
import { ApiError, MasterDataClient, type DocumentPayload, type DocumentResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Master Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-master-data-api--1.0-openapi";
const SERVER_VERSION = "1.0.0";

const dataEntityName = z
  .string()
  .min(1)
  .describe("Data entity name, for example Client (profiles) or Address (addresses)");

const documentId = z
  .string()
  .min(1)
  .describe("Identifier of the document, for example Client-b818cbda-e489-11e6-94f4-0ac138d2d42e");

const versionId = z.string().min(1).describe("Identifier of the document version");

const indexName = z.string().min(1).describe("Name of the index");

const schemaName = z.string().min(1).describe("Name of the JSON schema");

const schemaQuery = z
  .string()
  .min(1)
  .optional()
  .describe("Name of the schema the document must be compliant with");

const whereQuery = z
  .string()
  .min(1)
  .optional()
  .describe("Filter clause applied before the update, for example firstName is not null");

const documentBody = z
  .record(z.unknown())
  .describe("JSON document fields; any key/value pair accepted by the data entity schema");

const searchFields = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated fields to return, or _all for every field");

const searchWhere = z
  .string()
  .min(1)
  .optional()
  .describe("Filter specification, for example firstName is not null");

const searchKeyword = z.string().min(1).optional().describe("Free text search term");

const searchSort = z
  .string()
  .min(1)
  .optional()
  .describe("Sort mode: field name followed by ASC or DESC");

const restRange = z
  .string()
  .min(1)
  .optional()
  .describe("Value of the REST-Range header, for example resources=0-10");

const scrollToken = z
  .string()
  .min(1)
  .optional()
  .describe("Scroll token returned in the X-VTEX-MD-TOKEN header of the previous call");

const clusterRules = z
  .array(z.object({ name: z.string().min(1), rule: z.string().min(1) }).strict())
  .min(1)
  .max(5)
  .describe("Up to five cluster rules; each rule has a name and a rule expression");

const indexBody = z
  .object({
    name: z.string().min(1).describe("Name identifying the index"),
    multiple: z.boolean().describe("When false, indexed values must be unique"),
    fields: z.string().min(1).describe("Comma separated fields of the index"),
  })
  .strict();

const addressWriteSchema = z.object({ body: documentBody, schema: schemaQuery }).strict();
const addressIdSchema = z.object({ id: documentId }).strict();
const addressUpdateSchema = z.object({ id: documentId, body: documentBody, schema: schemaQuery }).strict();

const entityDocumentsWriteSchema = z
  .object({ dataEntityName, body: documentBody, schema: schemaQuery })
  .strict();

const entityDocumentIdSchema = z.object({ dataEntityName, id: documentId }).strict();

const entityDocumentGetSchema = z.object({ dataEntityName, id: documentId, fields: searchFields }).strict();

const entityDocumentUpdateSchema = z
  .object({ dataEntityName, id: documentId, body: documentBody, where: whereQuery, schema: schemaQuery })
  .strict();

const entityClustersSchema = z.object({ dataEntityName, id: documentId, rules: clusterRules }).strict();

const entityVersionSchema = z.object({ dataEntityName, id: documentId, versionId }).strict();

const entityVersionsSchema = z
  .object({
    dataEntityName,
    id: documentId,
    load: z.boolean().optional().describe("When true, each version is returned with its full document"),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated fields returned for each version when load is true"),
  })
  .strict();

const entityOnlySchema = z.object({ dataEntityName }).strict();

const entityIndexSchema = z.object({ dataEntityName, indexName }).strict();

const entityIndexPutSchema = z.object({ dataEntityName, index: indexBody }).strict();

const entitySchemaNameSchema = z.object({ dataEntityName, schemaName }).strict();

const entitySchemaBodySchema = z.object({ dataEntityName, schemaName, body: documentBody }).strict();

const searchSchema = z
  .object({
    dataEntityName,
    fields: searchFields,
    where: searchWhere,
    schema: schemaQuery,
    keyword: searchKeyword,
    sort: searchSort,
    range: restRange,
  })
  .strict();

const scrollSchema = z
  .object({
    dataEntityName,
    token: scrollToken,
    fields: searchFields,
    where: searchWhere,
    schema: schemaQuery,
    keyword: searchKeyword,
    sort: searchSort,
    range: restRange,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MasterDataClient): readonly McpTool[] {
  return [
    {
      name: "create_new_customer_address",
      description:
        "Create a new customer address document in the Address data entity (POST /api/dataentities/Address/documents).",
      method: "POST",
      path: "/api/dataentities/Address/documents",
      operationId: "CreateNewCustomerAddress",
      inputSchema: addressWriteSchema,
      handler: (input) =>
        run(addressWriteSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.createNewCustomerAddress(parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "delete_customer_address",
      description: "Delete a customer address document by id (DELETE /api/dataentities/Address/documents/{id}).",
      method: "DELETE",
      path: "/api/dataentities/Address/documents/{id}",
      operationId: "DeleteCustomerAddress",
      inputSchema: addressIdSchema,
      handler: (input) =>
        run(addressIdSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.deleteCustomerAddress(parsed.id)
        ),
    },
    {
      name: "update_customer_address",
      description: "Partially update a customer address document (PATCH /api/dataentities/Address/documents/{id}).",
      method: "PATCH",
      path: "/api/dataentities/Address/documents/{id}",
      operationId: "UpdateCustomerAddress",
      inputSchema: addressUpdateSchema,
      handler: (input) =>
        run(addressUpdateSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.updateCustomerAddress(parsed.id, parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "create_new_customer_profile",
      description:
        "Create a new customer profile document in the Client data entity (POST /api/dataentities/Client/documents).",
      method: "POST",
      path: "/api/dataentities/Client/documents",
      operationId: "CreateNewCustomerProfilev2",
      inputSchema: addressWriteSchema,
      handler: (input) =>
        run(addressWriteSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.createNewCustomerProfile(parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "delete_customer_profile",
      description: "Delete a customer profile document by id (DELETE /api/dataentities/Client/documents/{id}).",
      method: "DELETE",
      path: "/api/dataentities/Client/documents/{id}",
      operationId: "DeleteCustomerProfile",
      inputSchema: addressIdSchema,
      handler: (input) =>
        run(addressIdSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.deleteCustomerProfile(parsed.id)
        ),
    },
    {
      name: "update_customer_profile",
      description: "Partially update a customer profile document (PATCH /api/dataentities/Client/documents/{id}).",
      method: "PATCH",
      path: "/api/dataentities/Client/documents/{id}",
      operationId: "UpdateCustomerProfile",
      inputSchema: addressUpdateSchema,
      handler: (input) =>
        run(addressUpdateSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.updateCustomerProfile(parsed.id, parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "create_partial_document",
      description:
        "Create or partially update a document of any data entity (PATCH /api/dataentities/{dataEntityName}/documents).",
      method: "PATCH",
      path: "/api/dataentities/{dataEntityName}/documents",
      operationId: "Createorupdatepartialdocument",
      inputSchema: entityDocumentsWriteSchema,
      handler: (input) =>
        run(entityDocumentsWriteSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.createOrUpdatePartialDocument(parsed.dataEntityName, parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "create_new_document",
      description: "Create a new document of any data entity (POST /api/dataentities/{dataEntityName}/documents).",
      method: "POST",
      path: "/api/dataentities/{dataEntityName}/documents",
      operationId: "Createnewdocument",
      inputSchema: entityDocumentsWriteSchema,
      handler: (input) =>
        run(entityDocumentsWriteSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.createNewDocument(parsed.dataEntityName, parsed.body, { schema: parsed.schema })
        ),
    },
    {
      name: "delete_document",
      description: "Delete a document of a data entity (DELETE /api/dataentities/{dataEntityName}/documents/{id}).",
      method: "DELETE",
      path: "/api/dataentities/{dataEntityName}/documents/{id}",
      operationId: "Deletedocument",
      inputSchema: entityDocumentIdSchema,
      handler: (input) =>
        run(entityDocumentIdSchema, input, async (parsed): Promise<unknown> =>
          client.deleteDocument(parsed.dataEntityName, parsed.id)
        ),
    },
    {
      name: "get_document",
      description:
        "Get one document by id, optionally projecting fields (GET /api/dataentities/{dataEntityName}/documents/{id}).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/documents/{id}",
      operationId: "Getdocument",
      inputSchema: entityDocumentGetSchema,
      handler: (input) =>
        run(entityDocumentGetSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.getDocument(parsed.dataEntityName, parsed.id, { fields: parsed.fields })
        ),
    },
    {
      name: "update_partial_document",
      description:
        "Partially update an existing document (PATCH /api/dataentities/{dataEntityName}/documents/{id}).",
      method: "PATCH",
      path: "/api/dataentities/{dataEntityName}/documents/{id}",
      operationId: "Updatepartialdocument",
      inputSchema: entityDocumentUpdateSchema,
      handler: (input) =>
        run(entityDocumentUpdateSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.updatePartialDocument(parsed.dataEntityName, parsed.id, parsed.body, {
            where: parsed.where,
            schema: parsed.schema,
          })
        ),
    },
    {
      name: "update_entire_document",
      description: "Replace an existing document (PUT /api/dataentities/{dataEntityName}/documents/{id}).",
      method: "PUT",
      path: "/api/dataentities/{dataEntityName}/documents/{id}",
      operationId: "Updateentiredocument",
      inputSchema: entityDocumentUpdateSchema,
      handler: (input) =>
        run(entityDocumentUpdateSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.updateEntireDocument(parsed.dataEntityName, parsed.id, parsed.body, {
            where: parsed.where,
            schema: parsed.schema,
          })
        ),
    },
    {
      name: "validate_document_by_clusters",
      description:
        "Check whether a document belongs to one or more clusters (POST /api/dataentities/{dataEntityName}/documents/{id}/clusters).",
      method: "POST",
      path: "/api/dataentities/{dataEntityName}/documents/{id}/clusters",
      operationId: "Validatedocumentbyclusters",
      inputSchema: entityClustersSchema,
      handler: (input) =>
        run(entityClustersSchema, input, async (parsed): Promise<unknown> =>
          client.validateDocumentByClusters(parsed.dataEntityName, parsed.id, parsed.rules)
        ),
    },
    {
      name: "list_versions",
      description:
        "List every version of a document (GET /api/dataentities/{dataEntityName}/documents/{id}/versions).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/documents/{id}/versions",
      operationId: "Listversions",
      inputSchema: entityVersionsSchema,
      handler: (input) =>
        run(entityVersionsSchema, input, async (parsed): Promise<readonly Record<string, unknown>[]> =>
          client.listVersions(parsed.dataEntityName, parsed.id, { load: parsed.load, fields: parsed.fields })
        ),
    },
    {
      name: "get_version",
      description:
        "Get one version of a document (GET /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}",
      operationId: "Getversion",
      inputSchema: entityVersionSchema,
      handler: (input) =>
        run(entityVersionSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.getVersion(parsed.dataEntityName, parsed.id, parsed.versionId)
        ),
    },
    {
      name: "put_version",
      description:
        "Apply the state of a version to the current document (PUT /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}).",
      method: "PUT",
      path: "/api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}",
      operationId: "Putversion",
      inputSchema: entityVersionSchema,
      handler: (input) =>
        run(entityVersionSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.putVersion(parsed.dataEntityName, parsed.id, parsed.versionId)
        ),
    },
    {
      name: "get_indices",
      description: "List the indices of a data entity (GET /api/dataentities/{dataEntityName}/indices).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/indices",
      operationId: "Getindices",
      inputSchema: entityOnlySchema,
      handler: (input) =>
        run(entityOnlySchema, input, async (parsed): Promise<unknown> =>
          client.getIndices(parsed.dataEntityName)
        ),
    },
    {
      name: "put_indices",
      description: "Create an alternative key index for a data entity (PUT /api/dataentities/{dataEntityName}/indices).",
      method: "PUT",
      path: "/api/dataentities/{dataEntityName}/indices",
      operationId: "Putindices",
      inputSchema: entityIndexPutSchema,
      handler: (input) =>
        run(entityIndexPutSchema, input, async (parsed): Promise<unknown> =>
          client.putIndices(parsed.dataEntityName, parsed.index)
        ),
    },
    {
      name: "delete_index_by_name",
      description: "Delete an index by name (DELETE /api/dataentities/{dataEntityName}/indices/{index_name}).",
      method: "DELETE",
      path: "/api/dataentities/{dataEntityName}/indices/{index_name}",
      operationId: "Deleteindexbyname",
      inputSchema: entityIndexSchema,
      handler: (input) =>
        run(entityIndexSchema, input, async (parsed): Promise<unknown> =>
          client.deleteIndexByName(parsed.dataEntityName, parsed.indexName)
        ),
    },
    {
      name: "get_index_by_name",
      description: "Get an index by name (GET /api/dataentities/{dataEntityName}/indices/{index_name}).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/indices/{index_name}",
      operationId: "Getindexbyname",
      inputSchema: entityIndexSchema,
      handler: (input) =>
        run(entityIndexSchema, input, async (parsed): Promise<unknown> =>
          client.getIndexByName(parsed.dataEntityName, parsed.indexName)
        ),
    },
    {
      name: "get_schemas",
      description: "List the schemas saved for a data entity (GET /api/dataentities/{dataEntityName}/schemas).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/schemas",
      operationId: "Getschemas",
      inputSchema: entityOnlySchema,
      handler: (input) =>
        run(entityOnlySchema, input, async (parsed): Promise<unknown> =>
          client.getSchemas(parsed.dataEntityName)
        ),
    },
    {
      name: "delete_schema_by_name",
      description:
        "Delete a schema of a data entity (DELETE /api/dataentities/{dataEntityName}/schemas/{schemaName}).",
      method: "DELETE",
      path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}",
      operationId: "Deleteschemabyname",
      inputSchema: entitySchemaNameSchema,
      handler: (input) =>
        run(entitySchemaNameSchema, input, async (parsed): Promise<unknown> =>
          client.deleteSchemaByName(parsed.dataEntityName, parsed.schemaName)
        ),
    },
    {
      name: "get_schema_by_name",
      description: "Get a schema of a data entity (GET /api/dataentities/{dataEntityName}/schemas/{schemaName}).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}",
      operationId: "Getschemabyname",
      inputSchema: entitySchemaNameSchema,
      handler: (input) =>
        run(entitySchemaNameSchema, input, async (parsed): Promise<unknown> =>
          client.getSchemaByName(parsed.dataEntityName, parsed.schemaName)
        ),
    },
    {
      name: "save_schema_by_name",
      description:
        "Create or edit a data entity schema (PUT /api/dataentities/{dataEntityName}/schemas/{schemaName}).",
      method: "PUT",
      path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}",
      operationId: "Saveschemabyname",
      inputSchema: entitySchemaBodySchema,
      handler: (input) =>
        run(entitySchemaBodySchema, input, async (parsed): Promise<unknown> =>
          client.saveSchemaByName(parsed.dataEntityName, parsed.schemaName, parsed.body as DocumentPayload)
        ),
    },
    {
      name: "scroll_documents",
      description:
        "Scroll through an entire document collection using the X-VTEX-MD-TOKEN (GET /api/dataentities/{dataEntityName}/scroll).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/scroll",
      operationId: "Scrolldocuments",
      inputSchema: scrollSchema,
      handler: (input) =>
        run(scrollSchema, input, async (parsed): Promise<readonly Record<string, unknown>[]> =>
          client.scrollDocuments(parsed.dataEntityName, {
            token: parsed.token,
            fields: parsed.fields,
            where: parsed.where,
            schema: parsed.schema,
            keyword: parsed.keyword,
            sort: parsed.sort,
            range: parsed.range,
          })
        ),
    },
    {
      name: "search_documents",
      description:
        "Search documents of a data entity with filters and projections (GET /api/dataentities/{dataEntityName}/search).",
      method: "GET",
      path: "/api/dataentities/{dataEntityName}/search",
      operationId: "Searchdocuments",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<readonly Record<string, unknown>[]> =>
          client.searchDocuments(parsed.dataEntityName, {
            fields: parsed.fields,
            where: parsed.where,
            schema: parsed.schema,
            keyword: parsed.keyword,
            sort: parsed.sort,
            range: parsed.range,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MasterDataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MasterDataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MasterDataClient());

export type { DocumentPayload };
