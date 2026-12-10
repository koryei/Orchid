import { z } from "zod";
import { ApiError, DiscoveryEngineClient, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Discovery Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-discoveryengine-v1beta-openapi";
const SERVER_VERSION = "v1beta";

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Resource name, e.g. projects/my-project/locations/global/collections/default_collection");

const pageSize = z.number().int().min(0).optional().describe("Maximum number of results to return.");
const pageToken = z.string().optional().describe("Page token from a previous response.");
const body = z.record(z.unknown()).default({}).describe("JSON request body.");

const parentPage = z
  .object({ parent: resourceName, pageSize, pageToken })
  .strict();

const parentBody = z.object({ parent: resourceName, body }).strict();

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<JsonObject>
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

function tool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<JsonObject>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DiscoveryEngineClient): readonly McpTool[] {
  const nameSchema = z.object({ name: resourceName }).strict();
  const updateTargetSiteSchema = z
    .object({ name: resourceName, updateMask: z.string().optional(), body })
    .strict();
  const listOperationsSchema = z
    .object({ name: resourceName, filter: z.string().optional(), pageSize, pageToken })
    .strict();
  const listConversationsSchema = z
    .object({ parent: resourceName, filter: z.string().optional(), orderBy: z.string().optional(), pageSize, pageToken })
    .strict();
  const listDataStoresSchema = z
    .object({ parent: resourceName, filter: z.string().optional(), pageSize, pageToken })
    .strict();
  const createDataStoreSchema = z
    .object({
      parent: resourceName,
      createAdvancedSiteSearch: z.boolean().optional(),
      dataStoreId: z.string().optional(),
      body,
    })
    .strict();
  const createDocumentSchema = z
    .object({ parent: resourceName, documentId: z.string().optional(), body })
    .strict();
  const listEnginesSchema = z
    .object({ parent: resourceName, filter: z.string().optional(), pageSize, pageToken })
    .strict();
  const createEngineSchema = z.object({ parent: resourceName, engineId: z.string().optional(), body }).strict();
  const createSchemaSchema = z.object({ parent: resourceName, schemaId: z.string().optional(), body }).strict();
  const collectUserEventSchema = z
    .object({
      parent: resourceName,
      userEvent: z.string().min(1).describe("URL encoded UserEvent proto."),
      ets: z.string().optional().describe("Event timestamp in milliseconds."),
      uri: z.string().max(5000).optional().describe("URL including cgi-parameters, no hash fragment."),
    })
    .strict();
  const completeQuerySchema = z
    .object({
      dataStore: resourceName,
      includeTailSuggestions: z.boolean().optional(),
      query: z.string().max(128).optional(),
      queryModel: z.string().optional(),
      userPseudoId: z.string().max(128).optional(),
    })
    .strict();
  const servingConfigSchema = z.object({ servingConfig: resourceName, body }).strict();
  const siteSearchEngineSchema = z.object({ siteSearchEngine: resourceName, body }).strict();
  const siteSearchEnginePageSchema = z.object({ siteSearchEngine: resourceName, pageSize, pageToken }).strict();

  return [
    tool({
      name: "complete_query",
      description:
        "Completes the specified user input with keyword suggestions (GET /v1beta/{dataStore}:completeQuery).",
      method: "GET",
      path: "/v1beta/{dataStore}:completeQuery",
      operationId: "discoveryengine.projects.locations.dataStores.completeQuery",
      inputSchema: completeQuerySchema,
      execute: (p) =>
        client.completeQuery(p.dataStore, {
          includeTailSuggestions: p.includeTailSuggestions,
          query: p.query,
          queryModel: p.queryModel,
          userPseudoId: p.userPseudoId,
        }),
    }),
    tool({
      name: "delete_target_site",
      description: "Deletes a TargetSite (DELETE /v1beta/{name}).",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.delete",
      inputSchema: nameSchema,
      execute: (p) => client.deleteTargetSite(p.name),
    }),
    tool({
      name: "get_operation",
      description:
        "Gets the latest state of a long-running operation (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "discoveryengine.projects.operations.get",
      inputSchema: nameSchema,
      execute: (p) => client.getOperation(p.name),
    }),
    tool({
      name: "patch_target_site",
      description: "Updates a TargetSite (PATCH /v1beta/{name}).",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.patch",
      inputSchema: updateTargetSiteSchema,
      execute: (p) => client.updateTargetSite(p.name, { updateMask: p.updateMask }, p.body),
    }),
    tool({
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1beta/{name}/operations).",
      method: "GET",
      path: "/v1beta/{name}/operations",
      operationId: "discoveryengine.projects.operations.list",
      inputSchema: listOperationsSchema,
      execute: (p) => client.listOperations(p.name, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "converse_conversation",
      description: "Converses a conversation (POST /v1beta/{name}:converse).",
      method: "POST",
      path: "/v1beta/{name}:converse",
      operationId: "discoveryengine.projects.locations.dataStores.conversations.converse",
      inputSchema: z.object({ name: resourceName, body }).strict(),
      execute: (p) => client.converseConversation(p.name, p.body),
    }),
    tool({
      name: "list_conversations",
      description: "Lists all Conversations by their parent DataStore (GET /v1beta/{parent}/conversations).",
      method: "GET",
      path: "/v1beta/{parent}/conversations",
      operationId: "discoveryengine.projects.locations.dataStores.conversations.list",
      inputSchema: listConversationsSchema,
      execute: (p) =>
        client.listConversations(p.parent, {
          filter: p.filter,
          orderBy: p.orderBy,
          pageSize: p.pageSize,
          pageToken: p.pageToken,
        }),
    }),
    tool({
      name: "create_conversation",
      description: "Creates a Conversation (POST /v1beta/{parent}/conversations).",
      method: "POST",
      path: "/v1beta/{parent}/conversations",
      operationId: "discoveryengine.projects.locations.dataStores.conversations.create",
      inputSchema: parentBody,
      execute: (p) => client.createConversation(p.parent, p.body),
    }),
    tool({
      name: "list_data_stores",
      description: "Lists all the DataStores associated with the project (GET /v1beta/{parent}/dataStores).",
      method: "GET",
      path: "/v1beta/{parent}/dataStores",
      operationId: "discoveryengine.projects.locations.dataStores.list",
      inputSchema: listDataStoresSchema,
      execute: (p) =>
        client.listDataStores(p.parent, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "create_data_store",
      description: "Creates a DataStore (POST /v1beta/{parent}/dataStores).",
      method: "POST",
      path: "/v1beta/{parent}/dataStores",
      operationId: "discoveryengine.projects.locations.dataStores.create",
      inputSchema: createDataStoreSchema,
      execute: (p) =>
        client.createDataStore(
          p.parent,
          { createAdvancedSiteSearch: p.createAdvancedSiteSearch, dataStoreId: p.dataStoreId },
          p.body
        ),
    }),
    tool({
      name: "list_documents",
      description: "Gets a list of Documents (GET /v1beta/{parent}/documents).",
      method: "GET",
      path: "/v1beta/{parent}/documents",
      operationId: "discoveryengine.projects.locations.dataStores.branches.documents.list",
      inputSchema: parentPage,
      execute: (p) => client.listDocuments(p.parent, { pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "create_document",
      description: "Creates a Document (POST /v1beta/{parent}/documents).",
      method: "POST",
      path: "/v1beta/{parent}/documents",
      operationId: "discoveryengine.projects.locations.dataStores.branches.documents.create",
      inputSchema: createDocumentSchema,
      execute: (p) => client.createDocument(p.parent, { documentId: p.documentId }, p.body),
    }),
    tool({
      name: "import_documents",
      description: "Bulk import of multiple Documents (POST /v1beta/{parent}/documents:import).",
      method: "POST",
      path: "/v1beta/{parent}/documents:import",
      operationId: "discoveryengine.projects.locations.dataStores.branches.documents.import",
      inputSchema: parentBody,
      execute: (p) => client.importDocuments(p.parent, p.body),
    }),
    tool({
      name: "purge_documents",
      description: "Permanently deletes all selected Documents in a branch (POST /v1beta/{parent}/documents:purge).",
      method: "POST",
      path: "/v1beta/{parent}/documents:purge",
      operationId: "discoveryengine.projects.locations.dataStores.branches.documents.purge",
      inputSchema: parentBody,
      execute: (p) => client.purgeDocuments(p.parent, p.body),
    }),
    tool({
      name: "list_engines",
      description: "Lists all the Engines associated with the project (GET /v1beta/{parent}/engines).",
      method: "GET",
      path: "/v1beta/{parent}/engines",
      operationId: "discoveryengine.projects.locations.collections.engines.list",
      inputSchema: listEnginesSchema,
      execute: (p) =>
        client.listEngines(p.parent, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "create_engine",
      description: "Creates an Engine (POST /v1beta/{parent}/engines).",
      method: "POST",
      path: "/v1beta/{parent}/engines",
      operationId: "discoveryengine.projects.locations.collections.engines.create",
      inputSchema: createEngineSchema,
      execute: (p) => client.createEngine(p.parent, { engineId: p.engineId }, p.body),
    }),
    tool({
      name: "list_schemas",
      description: "Gets a list of Schemas (GET /v1beta/{parent}/schemas).",
      method: "GET",
      path: "/v1beta/{parent}/schemas",
      operationId: "discoveryengine.projects.locations.dataStores.schemas.list",
      inputSchema: parentPage,
      execute: (p) => client.listSchemas(p.parent, { pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "create_schema",
      description: "Creates a Schema (POST /v1beta/{parent}/schemas).",
      method: "POST",
      path: "/v1beta/{parent}/schemas",
      operationId: "discoveryengine.projects.locations.dataStores.schemas.create",
      inputSchema: createSchemaSchema,
      execute: (p) => client.createSchema(p.parent, { schemaId: p.schemaId }, p.body),
    }),
    tool({
      name: "list_serving_configs",
      description: "Lists all ServingConfigs linked to this dataStore (GET /v1beta/{parent}/servingConfigs).",
      method: "GET",
      path: "/v1beta/{parent}/servingConfigs",
      operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.list",
      inputSchema: parentPage,
      execute: (p) => client.listServingConfigs(p.parent, { pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "import_suggestion_deny_list_entries",
      description:
        "Imports all SuggestionDenyListEntry for a DataStore (POST /v1beta/{parent}/suggestionDenyListEntries:import).",
      method: "POST",
      path: "/v1beta/{parent}/suggestionDenyListEntries:import",
      operationId: "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.import",
      inputSchema: parentBody,
      execute: (p) => client.importSuggestionDenyListEntries(p.parent, p.body),
    }),
    tool({
      name: "purge_suggestion_deny_list_entries",
      description:
        "Permanently deletes all SuggestionDenyListEntry for a DataStore (POST /v1beta/{parent}/suggestionDenyListEntries:purge).",
      method: "POST",
      path: "/v1beta/{parent}/suggestionDenyListEntries:purge",
      operationId: "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.purge",
      inputSchema: parentBody,
      execute: (p) => client.purgeSuggestionDenyListEntries(p.parent, p.body),
    }),
    tool({
      name: "list_target_sites",
      description: "Gets a list of TargetSites (GET /v1beta/{parent}/targetSites).",
      method: "GET",
      path: "/v1beta/{parent}/targetSites",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.list",
      inputSchema: parentPage,
      execute: (p) => client.listTargetSites(p.parent, { pageSize: p.pageSize, pageToken: p.pageToken }),
    }),
    tool({
      name: "create_target_site",
      description: "Creates a TargetSite (POST /v1beta/{parent}/targetSites).",
      method: "POST",
      path: "/v1beta/{parent}/targetSites",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.create",
      inputSchema: parentBody,
      execute: (p) => client.createTargetSite(p.parent, p.body),
    }),
    tool({
      name: "batch_create_target_sites",
      description: "Creates TargetSite in a batch (POST /v1beta/{parent}/targetSites:batchCreate).",
      method: "POST",
      path: "/v1beta/{parent}/targetSites:batchCreate",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.batchCreate",
      inputSchema: parentBody,
      execute: (p) => client.batchCreateTargetSites(p.parent, p.body),
    }),
    tool({
      name: "collect_user_event",
      description: "Writes a single user event from the browser (GET /v1beta/{parent}/userEvents:collect).",
      method: "GET",
      path: "/v1beta/{parent}/userEvents:collect",
      operationId: "discoveryengine.projects.locations.dataStores.userEvents.collect",
      inputSchema: collectUserEventSchema,
      execute: (p) => client.collectUserEvent(p.parent, { userEvent: p.userEvent, ets: p.ets, uri: p.uri }),
    }),
    tool({
      name: "import_user_events",
      description: "Bulk import of User events (POST /v1beta/{parent}/userEvents:import).",
      method: "POST",
      path: "/v1beta/{parent}/userEvents:import",
      operationId: "discoveryengine.projects.locations.dataStores.userEvents.import",
      inputSchema: parentBody,
      execute: (p) => client.importUserEvents(p.parent, p.body),
    }),
    tool({
      name: "write_user_event",
      description: "Writes a single user event (POST /v1beta/{parent}/userEvents:write).",
      method: "POST",
      path: "/v1beta/{parent}/userEvents:write",
      operationId: "discoveryengine.projects.locations.dataStores.userEvents.write",
      inputSchema: parentBody,
      execute: (p) => client.writeUserEvent(p.parent, p.body),
    }),
    tool({
      name: "batch_verify_target_sites",
      description:
        "Verify target sites' ownership and validity (POST /v1beta/{parent}:batchVerifyTargetSites).",
      method: "POST",
      path: "/v1beta/{parent}:batchVerifyTargetSites",
      operationId: "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.batchVerifyTargetSites",
      inputSchema: parentBody,
      execute: (p) => client.batchVerifyTargetSites(p.parent, p.body),
    }),
    tool({
      name: "recommend",
      description: "Makes a recommendation, which requires a contextual user event (POST /v1beta/{servingConfig}:recommend).",
      method: "POST",
      path: "/v1beta/{servingConfig}:recommend",
      operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.recommend",
      inputSchema: servingConfigSchema,
      execute: (p) => client.recommend(p.servingConfig, p.body),
    }),
    tool({
      name: "search",
      description: "Performs a search (POST /v1beta/{servingConfig}:search).",
      method: "POST",
      path: "/v1beta/{servingConfig}:search",
      operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.search",
      inputSchema: servingConfigSchema,
      execute: (p) => client.search(p.servingConfig, p.body),
    }),
    tool({
      name: "disable_advanced_site_search",
      description:
        "Downgrade from advanced site search to basic site search (POST /v1beta/{siteSearchEngine}:disableAdvancedSiteSearch).",
      method: "POST",
      path: "/v1beta/{siteSearchEngine}:disableAdvancedSiteSearch",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.disableAdvancedSiteSearch",
      inputSchema: siteSearchEngineSchema,
      execute: (p) => client.disableAdvancedSiteSearch(p.siteSearchEngine, p.body),
    }),
    tool({
      name: "enable_advanced_site_search",
      description:
        "Upgrade from basic site search to advanced site search (POST /v1beta/{siteSearchEngine}:enableAdvancedSiteSearch).",
      method: "POST",
      path: "/v1beta/{siteSearchEngine}:enableAdvancedSiteSearch",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.enableAdvancedSiteSearch",
      inputSchema: siteSearchEngineSchema,
      execute: (p) => client.enableAdvancedSiteSearch(p.siteSearchEngine, p.body),
    }),
    tool({
      name: "fetch_domain_verification_status",
      description:
        "Returns list of target sites with its domain verification status (GET /v1beta/{siteSearchEngine}:fetchDomainVerificationStatus).",
      method: "GET",
      path: "/v1beta/{siteSearchEngine}:fetchDomainVerificationStatus",
      operationId: "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.fetchDomainVerificationStatus",
      inputSchema: siteSearchEnginePageSchema,
      execute: (p) =>
        client.fetchDomainVerificationStatus(p.siteSearchEngine, {
          pageSize: p.pageSize,
          pageToken: p.pageToken,
        }),
    }),
    tool({
      name: "recrawl_uris",
      description: "Request on-demand recrawl for a list of URIs (POST /v1beta/{siteSearchEngine}:recrawlUris).",
      method: "POST",
      path: "/v1beta/{siteSearchEngine}:recrawlUris",
      operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.recrawlUris",
      inputSchema: siteSearchEngineSchema,
      execute: (p) => client.recrawlUris(p.siteSearchEngine, p.body),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DiscoveryEngineClient): McpServer {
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
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DiscoveryEngineClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DiscoveryEngineClient());
