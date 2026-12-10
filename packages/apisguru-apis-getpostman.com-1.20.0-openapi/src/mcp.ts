import { z } from "zod";
import { ApiError, OrchidClient, type JsonObject, type MeResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Postman API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-getpostman.com-1.20.0-openapi";
const SERVER_VERSION = "1.20.0";

const emptySchema = z.object({}).strict();

const apiId = z.string().min(1).max(200).describe("Id of the API");
const apiVersionId = z.string().min(1).max(200).describe("Id of the API version");
const schemaId = z.string().min(1).max(200).describe("Id of the schema");
const collectionUid = z.string().min(1).max(200).describe("UID of the collection");
const environmentUid = z.string().min(1).max(200).describe("UID of the environment");
const mockUid = z.string().min(1).max(200).describe("UID of the mock");
const monitorUid = z.string().min(1).max(200).describe("UID of the monitor");
const workspaceId = z.string().min(1).max(200).describe("Id of the workspace");
const workspaceQuery = z.string().min(1).optional().describe("Workspace context for the created resource");
const jsonBody = z.record(z.unknown()).describe("JSON object sent as the request body");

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

const listApisSchema = z
  .object({
    workspace: z.string().optional().describe("Only return APIs inside the given workspace"),
    since: z.string().optional().describe("Only return APIs updated after this ISO 8601 time"),
    until: z.string().optional().describe("Only return APIs updated before this ISO 8601 time"),
    createdBy: z.string().optional().describe("Only return APIs created by this user id"),
    updatedBy: z.string().optional().describe("Only return APIs updated by this user id"),
    isPublic: z.string().optional().describe("Filter by privacy state (true or false)"),
    name: z.string().optional().describe("Only return APIs whose name includes this value"),
    summary: z.string().optional().describe("Only return APIs whose summary includes this value"),
    description: z.string().optional().describe("Only return APIs whose description includes this value"),
    sort: z.string().optional().describe("Field name to sort by"),
    direction: z.string().optional().describe("Sort direction: asc or desc"),
  })
  .strict();

const createApiSchema = z
  .object({
    workspace: workspaceQuery,
    api: z
      .object({
        name: z.string().min(1).max(200).describe("Name of the API"),
        summary: z.string().optional().describe("Short summary of the API"),
        description: z.string().optional().describe("Markdown description of the API"),
      })
      .strict()
      .describe("API to create"),
  })
  .strict();

const apiOnlySchema = z.object({ apiId }).strict();

const updateApiSchema = z
  .object({
    apiId,
    api: z
      .object({
        name: z.string().optional().describe("New name of the API"),
        summary: z.string().optional().describe("New summary of the API"),
        description: z.string().optional().describe("New description of the API"),
      })
      .strict()
      .describe("Fields to update"),
  })
  .strict();

const apiVersionSchema = z.object({ apiId, apiVersionId }).strict();

const createApiVersionSchema = z
  .object({
    apiId,
    version: z
      .object({
        name: z.string().min(1).max(200).describe("Name of the API version"),
        source: z
          .object({
            id: z.string().min(1).describe("Id of the API version to copy from"),
            schema: z.boolean().optional().describe("Copy the schema of the source version"),
            relations: z.record(z.boolean()).optional().describe("Relation types to copy over"),
          })
          .strict()
          .optional()
          .describe("Optional source version to copy"),
      })
      .strict()
      .describe("API version to create"),
  })
  .strict();

const updateApiVersionSchema = z
  .object({
    apiId,
    apiVersionId,
    version: z.object({ name: z.string().min(1).max(200).describe("New name") }).strict(),
  })
  .strict();

const createRelationsSchema = z
  .object({
    apiId,
    apiVersionId,
    relations: z
      .object({
        contracttest: z.array(z.string()).optional(),
        integrationtest: z.array(z.string()).optional(),
        documentation: z.array(z.string()).optional(),
        testsuite: z.array(z.string()).optional(),
        environment: z.array(z.string()).optional(),
        mock: z.array(z.string()).optional(),
        monitor: z.array(z.string()).optional(),
      })
      .strict()
      .describe("Relation type to entity id list"),
  })
  .strict();

const schemaPayload = z
  .object({
    type: z.enum(["openapi3", "openapi2", "openapi1", "raml", "graphql"]).describe("Schema format"),
    language: z.enum(["json", "yaml", "graphql"]).describe("Schema language"),
    schema: z.string().optional().describe("Schema content"),
  })
  .strict();

const createSchemaSchema = z.object({ apiId, apiVersionId, schema: schemaPayload }).strict();

const schemaRefSchema = z.object({ apiId, apiVersionId, schemaId }).strict();

const updateSchemaSchema = z.object({ apiId, apiVersionId, schemaId, schema: schemaPayload }).strict();

const collectionFromSchemaSchema = z
  .object({
    apiId,
    apiVersionId,
    schemaId,
    workspace: workspaceQuery,
    name: z.string().min(1).max(200).describe("Name of the collection to create"),
    relations: z
      .array(
        z
          .object({
            type: z
              .enum(["contracttest", "integrationtest", "testsuite", "documentation"])
              .describe("Relation type"),
          })
          .strict()
      )
      .min(1)
      .describe("Relations to link the new collection to"),
  })
  .strict();

const syncSchema = z
  .object({
    apiId,
    apiVersionId,
    entityType: z
      .string()
      .min(1)
      .describe("Relation type: documentation, contracttest, integrationtest, testsuite, mock or monitor"),
    entityId: z.string().min(1).describe("Id of the related entity"),
  })
  .strict();

const collectionSchema = z.object({ collection_uid: collectionUid }).strict();

const createCollectionSchema = z.object({ collection: jsonBody.describe("Postman collection v2 body") }).strict();

const forkSchema = z
  .object({
    collection_uid: collectionUid,
    workspace: workspaceQuery,
    name: z.string().min(1).max(200).describe("Name of the fork"),
  })
  .strict();

const mergeSchema = z
  .object({
    source: z.string().min(1).describe("UID of the forked collection"),
    destination: z.string().min(1).describe("UID of the destination collection"),
    strategy: z
      .enum(["deleteSource", "updateSourceWithDestination"])
      .optional()
      .describe("Merge strategy applied to the source collection"),
  })
  .strict();

const updateCollectionSchema = z.object({ collection_uid: collectionUid, collection: jsonBody }).strict();

const environmentSchema = z.object({ environment_uid: environmentUid }).strict();

const environmentBody = z
  .object({
    name: z.string().min(1).max(254).describe("Name of the environment"),
    values: z
      .array(
        z
          .object({
            key: z.string().min(1).max(254).describe("Variable name"),
            value: z.string().describe("Variable value"),
            enabled: z.boolean().optional().describe("Whether the variable is enabled"),
            type: z.string().optional().describe("Variable type"),
          })
          .strict()
      )
      .max(100)
      .optional()
      .describe("Environment variables"),
  })
  .strict();

const createEnvironmentSchema = z.object({ environment: environmentBody }).strict();

const updateEnvironmentSchema = z.object({ environment_uid: environmentUid, environment: environmentBody }).strict();

const importExportedSchema = z
  .object({ payload: z.string().min(1).describe("Base64 encoded exported Postman archive") })
  .strict();

const importOpenApiSchema = z
  .object({
    type: z.enum(["string", "json", "file"]).describe("How the input is encoded"),
    input: z.union([z.string(), z.record(z.unknown())]).describe("OpenAPI specification content"),
  })
  .strict();

const mockSchema = z.object({ mock_uid: mockUid }).strict();

const createMockSchema = z
  .object({
    mock: z
      .object({
        collection: z.string().min(1).describe("UID of the collection to mock"),
        environment: z.string().optional().describe("UID of the environment resolving collection variables"),
      })
      .strict(),
  })
  .strict();

const updateMockSchema = z
  .object({
    mock_uid: mockUid,
    mock: z
      .object({
        name: z.string().optional().describe("Name of the mock server"),
        environment: z.string().optional().describe("Environment UID"),
        description: z.string().optional().describe("Description of the mock"),
        private: z.boolean().optional().describe("Whether the mock is private"),
        versionTag: z.string().optional().describe("Version tag of the mock"),
      })
      .strict(),
  })
  .strict();

const monitorSchema = z.object({ monitor_uid: monitorUid }).strict();

const scheduleSchema = z
  .object({
    cron: z.string().min(1).describe("Cron expression, e.g. 0 0 * * *"),
    timezone: z.string().min(1).describe("IANA timezone, e.g. Asia/Kolkata"),
  })
  .strict();

const createMonitorSchema = z
  .object({
    monitor: z
      .object({
        collection: z.string().min(1).describe("UID of the collection to monitor"),
        name: z.string().min(1).describe("Name of the monitor"),
        environment: z.string().optional().describe("Environment UID"),
        schedule: scheduleSchema,
      })
      .strict(),
  })
  .strict();

const updateMonitorSchema = z
  .object({
    monitor_uid: monitorUid,
    monitor: z
      .object({
        name: z.string().optional().describe("New name of the monitor"),
        schedule: scheduleSchema.optional(),
      })
      .strict(),
  })
  .strict();

const createWebhookSchema = z
  .object({
    workspace: workspaceQuery,
    webhook: z
      .object({
        name: z.string().min(1).describe("Name of the webhook"),
        collection: z.string().min(1).describe("Id of the collection to trigger"),
      })
      .strict(),
  })
  .strict();

const workspaceSchema = z.object({ workspace_id: workspaceId }).strict();

const workspaceBody = z
  .object({
    name: z.string().min(1).describe("Name of the workspace"),
    type: z.string().optional().describe("Workspace type: personal, team, private or public"),
    description: z.string().optional().describe("Description of the workspace"),
    collections: z.array(z.record(z.unknown())).optional().describe("Collections to attach"),
    environments: z.array(z.record(z.unknown())).optional().describe("Environments to attach"),
    mocks: z.array(z.record(z.unknown())).optional().describe("Mocks to attach"),
    monitors: z.array(z.record(z.unknown())).optional().describe("Monitors to attach"),
  })
  .strict();

const createWorkspaceSchema = z.object({ workspace: workspaceBody }).strict();

const updateWorkspaceSchema = z
  .object({ workspace_id: workspaceId, workspace: workspaceBody.partial({ name: true }) })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_all_apis",
      description: "List every API in a workspace with optional filters (GET /apis).",
      method: "GET",
      path: "/apis",
      operationId: "getAllApIs",
      inputSchema: listApisSchema,
      handler: (input) => run(listApisSchema, input, async (parsed) => client.getAllApIs(parsed)),
    },
    {
      name: "create_api",
      description: "Create a new API with a default API version (POST /apis).",
      method: "POST",
      path: "/apis",
      operationId: "createApi",
      inputSchema: createApiSchema,
      handler: (input) =>
        run(createApiSchema, input, async (parsed) =>
          client.createApi({ api: parsed.api }, { workspace: parsed.workspace })
        ),
    },
    {
      name: "delete_an_api",
      description: "Delete an existing API (DELETE /apis/{apiId}).",
      method: "DELETE",
      path: "/apis/{apiId}",
      operationId: "deleteAnApi",
      inputSchema: apiOnlySchema,
      handler: (input) => run(apiOnlySchema, input, async (parsed) => client.deleteAnApi(parsed)),
    },
    {
      name: "single_api",
      description: "Fetch a single API by id (GET /apis/{apiId}).",
      method: "GET",
      path: "/apis/{apiId}",
      operationId: "singleApi",
      inputSchema: apiOnlySchema,
      handler: (input) => run(apiOnlySchema, input, async (parsed) => client.singleApi(parsed)),
    },
    {
      name: "update_an_api",
      description: "Update name, summary or description of an API (PUT /apis/{apiId}).",
      method: "PUT",
      path: "/apis/{apiId}",
      operationId: "updateAnApi",
      inputSchema: updateApiSchema,
      handler: (input) =>
        run(updateApiSchema, input, async (parsed) =>
          client.updateAnApi({ apiId: parsed.apiId }, { api: parsed.api })
        ),
    },
    {
      name: "get_all_api_versions",
      description: "List every version of an API (GET /apis/{apiId}/versions).",
      method: "GET",
      path: "/apis/{apiId}/versions",
      operationId: "getAllApiVersions",
      inputSchema: apiOnlySchema,
      handler: (input) => run(apiOnlySchema, input, async (parsed) => client.getAllApiVersions(parsed)),
    },
    {
      name: "create_api_version",
      description: "Create a new API version, optionally copying a source version (POST /apis/{apiId}/versions).",
      method: "POST",
      path: "/apis/{apiId}/versions",
      operationId: "createApiVersion",
      inputSchema: createApiVersionSchema,
      handler: (input) =>
        run(createApiVersionSchema, input, async (parsed) =>
          client.createApiVersion({ apiId: parsed.apiId }, { version: parsed.version })
        ),
    },
    {
      name: "delete_an_api_version",
      description: "Delete an API version (DELETE /apis/{apiId}/versions/{apiVersionId}).",
      method: "DELETE",
      path: "/apis/{apiId}/versions/{apiVersionId}",
      operationId: "deleteAnApiVersion",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.deleteAnApiVersion(parsed)),
    },
    {
      name: "get_an_api_version",
      description: "Fetch one API version (GET /apis/{apiId}/versions/{apiVersionId}).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}",
      operationId: "getAnApiVersion",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getAnApiVersion(parsed)),
    },
    {
      name: "update_an_api_version",
      description: "Rename an API version (PUT /apis/{apiId}/versions/{apiVersionId}).",
      method: "PUT",
      path: "/apis/{apiId}/versions/{apiVersionId}",
      operationId: "updateAnApiVersion",
      inputSchema: updateApiVersionSchema,
      handler: (input) =>
        run(updateApiVersionSchema, input, async (parsed) =>
          client.updateAnApiVersion(
            { apiId: parsed.apiId, apiVersionId: parsed.apiVersionId },
            { version: parsed.version }
          )
        ),
    },
    {
      name: "get_contract_test_relations",
      description: "List contract test relations of an API version (GET .../contracttest).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/contracttest",
      operationId: "getContractTestRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getContractTestRelations(parsed)),
    },
    {
      name: "get_documentation_relations",
      description: "List documentation relations of an API version (GET .../documentation).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/documentation",
      operationId: "getDocumentationRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getDocumentationRelations(parsed)),
    },
    {
      name: "get_environment_relations",
      description: "List environment relations of an API version (GET .../environment).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/environment",
      operationId: "getEnvironmentRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getEnvironmentRelations(parsed)),
    },
    {
      name: "get_integration_test_relations",
      description: "List integration test relations of an API version (GET .../integrationtest).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/integrationtest",
      operationId: "getIntegrationTestRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getIntegrationTestRelations(parsed)),
    },
    {
      name: "get_monitor_relations",
      description: "List monitor relations of an API version (GET .../monitor).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/monitor",
      operationId: "getMonitorRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getMonitorRelations(parsed)),
    },
    {
      name: "get_linked_relations",
      description: "List every relation linked to an API version (GET .../relations).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/relations",
      operationId: "getLinkedRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getLinkedRelations(parsed)),
    },
    {
      name: "create_relations",
      description: "Link existing Postman entities to an API version (POST .../relations).",
      method: "POST",
      path: "/apis/{apiId}/versions/{apiVersionId}/relations",
      operationId: "createRelations",
      inputSchema: createRelationsSchema,
      handler: (input) =>
        run(createRelationsSchema, input, async (parsed) =>
          client.createRelations({ apiId: parsed.apiId, apiVersionId: parsed.apiVersionId }, parsed.relations)
        ),
    },
    {
      name: "create_schema",
      description: "Attach a new schema to an API version (POST .../schemas).",
      method: "POST",
      path: "/apis/{apiId}/versions/{apiVersionId}/schemas",
      operationId: "createSchema",
      inputSchema: createSchemaSchema,
      handler: (input) =>
        run(createSchemaSchema, input, async (parsed) =>
          client.createSchema({ apiId: parsed.apiId, apiVersionId: parsed.apiVersionId }, { schema: parsed.schema })
        ),
    },
    {
      name: "get_schema",
      description: "Fetch a single schema (GET .../schemas/{schemaId}).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}",
      operationId: "getSchema",
      inputSchema: schemaRefSchema,
      handler: (input) => run(schemaRefSchema, input, async (parsed) => client.getSchema(parsed)),
    },
    {
      name: "update_schema",
      description: "Update an existing schema (PUT .../schemas/{schemaId}).",
      method: "PUT",
      path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}",
      operationId: "updateSchema",
      inputSchema: updateSchemaSchema,
      handler: (input) =>
        run(updateSchemaSchema, input, async (parsed) =>
          client.updateSchema(
            { apiId: parsed.apiId, apiVersionId: parsed.apiVersionId, schemaId: parsed.schemaId },
            { schema: parsed.schema }
          )
        ),
    },
    {
      name: "create_collection_from_schema",
      description:
        "Generate a collection from a schema and link it as relations (POST .../schemas/{schemaId}/collections).",
      method: "POST",
      path: "/apis/{apiId}/versions/{apiVersionId}/schemas/{schemaId}/collections",
      operationId: "createCollectionFromSchema",
      inputSchema: collectionFromSchemaSchema,
      handler: (input) =>
        run(collectionFromSchemaSchema, input, async (parsed) =>
          client.createCollectionFromSchema(
            { apiId: parsed.apiId, apiVersionId: parsed.apiVersionId, schemaId: parsed.schemaId },
            { name: parsed.name, relations: parsed.relations },
            { workspace: parsed.workspace }
          )
        ),
    },
    {
      name: "get_test_suite_relations",
      description: "List test suite relations of an API version (GET .../testsuite).",
      method: "GET",
      path: "/apis/{apiId}/versions/{apiVersionId}/testsuite",
      operationId: "getTestSuiteRelations",
      inputSchema: apiVersionSchema,
      handler: (input) => run(apiVersionSchema, input, async (parsed) => client.getTestSuiteRelations(parsed)),
    },
    {
      name: "sync_relations_with_schema",
      description: "Resync a relation with the API schema (PUT .../{entityType}/{entityId}/syncWithSchema).",
      method: "PUT",
      path: "/apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema",
      operationId: "syncRelationsWithSchema",
      inputSchema: syncSchema,
      handler: (input) => run(syncSchema, input, async (parsed) => client.syncRelationsWithSchema(parsed)),
    },
    {
      name: "all_collections",
      description: "List every collection accessible to the key holder (GET /collections).",
      method: "GET",
      path: "/collections",
      operationId: "allCollections",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.allCollections()),
    },
    {
      name: "create_collection",
      description: "Create a collection from a Postman Collection v2 body (POST /collections).",
      method: "POST",
      path: "/collections",
      operationId: "createCollection",
      inputSchema: createCollectionSchema,
      handler: (input) => run(createCollectionSchema, input, async (parsed) => client.createCollection(parsed)),
    },
    {
      name: "create_a_fork",
      description: "Fork an existing collection into a workspace (POST /collections/fork/{collection_uid}).",
      method: "POST",
      path: "/collections/fork/{collection_uid}",
      operationId: "createAFork",
      inputSchema: forkSchema,
      handler: (input) =>
        run(forkSchema, input, async (parsed) =>
          client.createAFork({ collection_uid: parsed.collection_uid }, { name: parsed.name }, {
            workspace: parsed.workspace,
          })
        ),
    },
    {
      name: "merge_a_fork",
      description: "Merge a forked collection back into its destination (POST /collections/merge).",
      method: "POST",
      path: "/collections/merge",
      operationId: "mergeAFork",
      inputSchema: mergeSchema,
      handler: (input) =>
        run(mergeSchema, input, async (parsed) =>
          client.mergeAFork({ source: parsed.source, destination: parsed.destination, strategy: parsed.strategy })
        ),
    },
    {
      name: "delete_collection",
      description: "Delete a collection (DELETE /collections/{collection_uid}).",
      method: "DELETE",
      path: "/collections/{collection_uid}",
      operationId: "deleteCollection",
      inputSchema: collectionSchema,
      handler: (input) => run(collectionSchema, input, async (parsed) => client.deleteCollection(parsed)),
    },
    {
      name: "single_collection",
      description: "Fetch the contents of a collection (GET /collections/{collection_uid}).",
      method: "GET",
      path: "/collections/{collection_uid}",
      operationId: "singleCollection",
      inputSchema: collectionSchema,
      handler: (input) => run(collectionSchema, input, async (parsed) => client.singleCollection(parsed)),
    },
    {
      name: "update_collection",
      description: "Replace a collection with a new Postman Collection v2 body (PUT /collections/{collection_uid}).",
      method: "PUT",
      path: "/collections/{collection_uid}",
      operationId: "updateCollection",
      inputSchema: updateCollectionSchema,
      handler: (input) =>
        run(updateCollectionSchema, input, async (parsed) =>
          client.updateCollection({ collection_uid: parsed.collection_uid }, parsed.collection)
        ),
    },
    {
      name: "all_environments",
      description: "List every environment of the key holder (GET /environments).",
      method: "GET",
      path: "/environments",
      operationId: "allEnvironments",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.allEnvironments()),
    },
    {
      name: "create_environment",
      description: "Create an environment with variables (POST /environments).",
      method: "POST",
      path: "/environments",
      operationId: "createEnvironment",
      inputSchema: createEnvironmentSchema,
      handler: (input) => run(createEnvironmentSchema, input, async (parsed) => client.createEnvironment(parsed)),
    },
    {
      name: "delete_environment",
      description: "Delete an environment (DELETE /environments/{environment_uid}).",
      method: "DELETE",
      path: "/environments/{environment_uid}",
      operationId: "deleteEnvironment",
      inputSchema: environmentSchema,
      handler: (input) => run(environmentSchema, input, async (parsed) => client.deleteEnvironment(parsed)),
    },
    {
      name: "single_environment",
      description: "Fetch an environment (GET /environments/{environment_uid}).",
      method: "GET",
      path: "/environments/{environment_uid}",
      operationId: "singleEnvironment",
      inputSchema: environmentSchema,
      handler: (input) => run(environmentSchema, input, async (parsed) => client.singleEnvironment(parsed)),
    },
    {
      name: "update_environment",
      description: "Replace an environment (PUT /environments/{environment_uid}).",
      method: "PUT",
      path: "/environments/{environment_uid}",
      operationId: "updateEnvironment",
      inputSchema: updateEnvironmentSchema,
      handler: (input) =>
        run(updateEnvironmentSchema, input, async (parsed) =>
          client.updateEnvironment({ environment_uid: parsed.environment_uid }, { environment: parsed.environment })
        ),
    },
    {
      name: "import_exported_data",
      description: "Import an exported Postman archive (POST /import/exported).",
      method: "POST",
      path: "/import/exported",
      operationId: "importExportedData",
      inputSchema: importExportedSchema,
      handler: (input) =>
        run(importExportedSchema, input, async (parsed) => client.importExportedData(parsed.payload)),
    },
    {
      name: "import_external_api_specification",
      description: "Import an external OpenAPI specification into Postman (POST /import/openapi).",
      method: "POST",
      path: "/import/openapi",
      operationId: "importExternalApiSpecification",
      inputSchema: importOpenApiSchema,
      handler: (input) =>
        run(importOpenApiSchema, input, async (parsed) =>
          client.importExternalApiSpecification({ type: parsed.type, input: parsed.input })
        ),
    },
    {
      name: "api_key_owner",
      description: "Information about the authenticated user and usage counters (GET /me).",
      method: "GET",
      path: "/me",
      operationId: "apiKeyOwner",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<MeResponse> => client.apiKeyOwner()),
    },
    {
      name: "all_mocks",
      description: "List every mock server of the key holder (GET /mocks).",
      method: "GET",
      path: "/mocks",
      operationId: "allMocks",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.allMocks()),
    },
    {
      name: "create_mock",
      description: "Create a mock server on a collection (POST /mocks).",
      method: "POST",
      path: "/mocks",
      operationId: "createMock",
      inputSchema: createMockSchema,
      handler: (input) => run(createMockSchema, input, async (parsed) => client.createMock({ mock: parsed.mock })),
    },
    {
      name: "delete_mock",
      description: "Delete a mock server (DELETE /mocks/{mock_uid}).",
      method: "DELETE",
      path: "/mocks/{mock_uid}",
      operationId: "deleteMock",
      inputSchema: mockSchema,
      handler: (input) => run(mockSchema, input, async (parsed) => client.deleteMock(parsed)),
    },
    {
      name: "single_mock",
      description: "Fetch a mock server (GET /mocks/{mock_uid}).",
      method: "GET",
      path: "/mocks/{mock_uid}",
      operationId: "singleMock",
      inputSchema: mockSchema,
      handler: (input) => run(mockSchema, input, async (parsed) => client.singleMock(parsed)),
    },
    {
      name: "update_mock",
      description: "Update a mock server (PUT /mocks/{mock_uid}).",
      method: "PUT",
      path: "/mocks/{mock_uid}",
      operationId: "updateMock",
      inputSchema: updateMockSchema,
      handler: (input) =>
        run(updateMockSchema, input, async (parsed) =>
          client.updateMock({ mock_uid: parsed.mock_uid }, { mock: parsed.mock })
        ),
    },
    {
      name: "publish_mock",
      description: "Publish a mock server (POST /mocks/{mock_uid}/publish).",
      method: "POST",
      path: "/mocks/{mock_uid}/publish",
      operationId: "publishMock",
      inputSchema: mockSchema,
      handler: (input) => run(mockSchema, input, async (parsed) => client.publishMock(parsed)),
    },
    {
      name: "unpublish_mock",
      description: "Unpublish a mock server (DELETE /mocks/{mock_uid}/unpublish).",
      method: "DELETE",
      path: "/mocks/{mock_uid}/unpublish",
      operationId: "unpublishMock",
      inputSchema: mockSchema,
      handler: (input) => run(mockSchema, input, async (parsed) => client.unpublishMock(parsed)),
    },
    {
      name: "all_monitors",
      description: "List every monitor accessible to the key holder (GET /monitors).",
      method: "GET",
      path: "/monitors",
      operationId: "allMonitors",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.allMonitors()),
    },
    {
      name: "create_monitor",
      description: "Create a monitor running a collection on a cron schedule (POST /monitors).",
      method: "POST",
      path: "/monitors",
      operationId: "createMonitor",
      inputSchema: createMonitorSchema,
      handler: (input) =>
        run(createMonitorSchema, input, async (parsed) => client.createMonitor({ monitor: parsed.monitor })),
    },
    {
      name: "delete_monitor",
      description: "Delete a monitor (DELETE /monitors/{monitor_uid}).",
      method: "DELETE",
      path: "/monitors/{monitor_uid}",
      operationId: "deleteMonitor",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, async (parsed) => client.deleteMonitor(parsed)),
    },
    {
      name: "single_monitor",
      description: "Fetch a monitor (GET /monitors/{monitor_uid}).",
      method: "GET",
      path: "/monitors/{monitor_uid}",
      operationId: "singleMonitor",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, async (parsed) => client.singleMonitor(parsed)),
    },
    {
      name: "update_monitor",
      description: "Update a monitor name or schedule (PUT /monitors/{monitor_uid}).",
      method: "PUT",
      path: "/monitors/{monitor_uid}",
      operationId: "updateMonitor",
      inputSchema: updateMonitorSchema,
      handler: (input) =>
        run(updateMonitorSchema, input, async (parsed) =>
          client.updateMonitor({ monitor_uid: parsed.monitor_uid }, { monitor: parsed.monitor })
        ),
    },
    {
      name: "run_a_monitor",
      description: "Run a monitor immediately and return the run results (POST /monitors/{monitor_uid}/run).",
      method: "POST",
      path: "/monitors/{monitor_uid}/run",
      operationId: "runAMonitor",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, async (parsed) => client.runAMonitor(parsed)),
    },
    {
      name: "create_webhook",
      description: "Create a webhook that triggers a collection with a custom payload (POST /webhooks).",
      method: "POST",
      path: "/webhooks",
      operationId: "createWebhook",
      inputSchema: createWebhookSchema,
      handler: (input) =>
        run(createWebhookSchema, input, async (parsed) =>
          client.createWebhook({ webhook: parsed.webhook }, { workspace: parsed.workspace })
        ),
    },
    {
      name: "all_workspaces",
      description: "List every workspace accessible to the key holder (GET /workspaces).",
      method: "GET",
      path: "/workspaces",
      operationId: "allWorkspaces",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.allWorkspaces()),
    },
    {
      name: "create_workspace",
      description: "Create a workspace and attach entities to it (POST /workspaces).",
      method: "POST",
      path: "/workspaces",
      operationId: "createWorkspace",
      inputSchema: createWorkspaceSchema,
      handler: (input) =>
        run(createWorkspaceSchema, input, async (parsed) => client.createWorkspace({ workspace: parsed.workspace })),
    },
    {
      name: "delete_workspace",
      description: "Delete a workspace (DELETE /workspaces/{workspace_id}).",
      method: "DELETE",
      path: "/workspaces/{workspace_id}",
      operationId: "deleteWorkspace",
      inputSchema: workspaceSchema,
      handler: (input) => run(workspaceSchema, input, async (parsed) => client.deleteWorkspace(parsed)),
    },
    {
      name: "single_workspace",
      description:
        "Fetch a workspace with its collections, environments, mocks and monitors (GET /workspaces/{workspace_id}).",
      method: "GET",
      path: "/workspaces/{workspace_id}",
      operationId: "singleWorkspace",
      inputSchema: workspaceSchema,
      handler: (input) => run(workspaceSchema, input, async (parsed) => client.singleWorkspace(parsed)),
    },
    {
      name: "update_workspace",
      description: "Update a workspace and its attached entities (PUT /workspaces/{workspace_id}).",
      method: "PUT",
      path: "/workspaces/{workspace_id}",
      operationId: "updateWorkspace",
      inputSchema: updateWorkspaceSchema,
      handler: (input) =>
        run(updateWorkspaceSchema, input, async (parsed) =>
          client.updateWorkspace({ workspace_id: parsed.workspace_id }, { workspace: parsed.workspace })
        ),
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
