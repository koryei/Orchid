import { z } from "zod";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
  type SearchParams,
  type TaskParams,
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

/** Semantic MCP server exposing every operation of the Meilisearch v1.1 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-meilisearch.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const paginationSchema = z
  .object({
    offset: z.union([z.string(), z.number()]).optional().describe("Number of results to skip"),
    limit: z.union([z.string(), z.number()]).optional().describe("Maximum number of results"),
  })
  .strict();

const documentsListSchema = z
  .object({
    limit: z.union([z.string(), z.number()]).optional().describe("Maximum number of documents"),
    offset: z.union([z.string(), z.number()]).optional().describe("Number of documents to skip"),
    fields: z.string().optional().describe("Comma separated list of fields to return"),
  })
  .strict();

const documentsWriteSchema = z
  .object({
    body: z.array(z.record(z.unknown())).describe("Array of documents to add, replace or update"),
    primaryKey: z.string().optional().describe("Primary key of the documents"),
    csvDelimiter: z.string().optional().describe("Delimiter used when ingesting CSV payloads"),
  })
  .strict();

const documentFieldsSchema = z
  .object({
    fields: z.string().optional().describe("Comma separated list of fields to return"),
  })
  .strict();

const jsonBodySchema = z
  .object({
    body: z.unknown().describe("JSON request body sent verbatim to the API"),
  })
  .strict();

const stringArraySchema = z
  .object({
    body: z.array(z.string()).describe("Array of strings sent as the JSON request body"),
  })
  .strict();

const numberArraySchema = z
  .object({
    body: z.array(z.number()).describe("Array of document identifiers to delete"),
  })
  .strict();

const distinctAttributeSchema = z
  .object({
    value: z.string().describe("Distinct attribute name, e.g. genre"),
  })
  .strict();

const synonymsSchema = z
  .object({
    body: z.record(z.array(z.string())).describe('Synonym map, e.g. { "hp": ["harry potter"] }'),
  })
  .strict();

const searchQuerySchema = z
  .object({
    q: z.string().optional().describe("Search query"),
    offset: z.union([z.string(), z.number()]).optional().describe("Number of hits to skip"),
    limit: z.union([z.string(), z.number()]).optional().describe("Maximum number of hits"),
    attributesToRetrieve: z.string().optional().describe("Comma separated attributes to retrieve"),
    attributesToCrop: z.string().optional().describe("Comma separated attributes to crop"),
    attributesToHighlight: z.string().optional().describe("Comma separated attributes to highlight"),
    cropLength: z.union([z.string(), z.number()]).optional().describe("Number of words kept when cropping"),
    cropMarker: z.string().optional().describe("Marker inserted around cropped content"),
    filter: z.string().optional().describe('Filter expression, e.g. genre="fantasy"'),
    showMatchesPosition: z.union([z.string(), z.boolean()]).optional().describe("Include match positions"),
    facets: z.string().optional().describe("Comma separated facets to compute"),
    sort: z.string().optional().describe("Comma separated attributes to sort on"),
    highlightPreTag: z.string().optional().describe("Opening tag used for highlighting"),
    highlightPostTag: z.string().optional().describe("Closing tag used for highlighting"),
    matchingStrategy: z.string().optional().describe("Matching strategy: last or all"),
    page: z.union([z.string(), z.number()]).optional().describe("Page number"),
    hitsPerPage: z.union([z.string(), z.number()]).optional().describe("Hits per page"),
  })
  .strict();

const taskFilterShape = {
  uids: z.string().optional().describe("Comma separated task identifiers"),
  indexUids: z.string().optional().describe("Comma separated index identifiers"),
  types: z.string().optional().describe("Comma separated task types"),
  statuses: z.string().optional().describe("Comma separated task statuses"),
  beforeEnqueuedAt: z.string().optional().describe("Tasks enqueued before this date"),
  afterEnqueuedAt: z.string().optional().describe("Tasks enqueued after this date"),
  beforeStartedAt: z.string().optional().describe("Tasks started before this date"),
  afterStartedAt: z.string().optional().describe("Tasks started after this date"),
  beforeFinishedAt: z.string().optional().describe("Tasks finished before this date"),
  afterFinishedAt: z.string().optional().describe("Tasks finished after this date"),
  canceledBy: z.string().optional().describe("Only tasks canceled by this task"),
  limit: z.union([z.string(), z.number()]).optional().describe("Maximum number of tasks"),
  from: z.union([z.string(), z.number()]).optional().describe("Task identifier to start from"),
} as const;

const tasksSchema = z.object(taskFilterShape).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  execute(client: OrchidClient, parsed: z.infer<Schema>): Promise<JsonValue>;
}

function bind<Schema extends z.ZodTypeAny>(client: OrchidClient, spec: ToolSpec<Schema>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => run(spec.inputSchema, input, (parsed) => spec.execute(client, parsed)),
  };
}

function simple(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  execute: (client: OrchidClient) => Promise<JsonValue>
): ToolSpec<typeof emptySchema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: emptySchema,
    execute: (client) => execute(client),
  };
}

function bodyTool(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  execute: (client: OrchidClient, body: unknown) => Promise<JsonValue>
): ToolSpec<typeof jsonBodySchema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: jsonBodySchema,
    execute: (client, parsed) => execute(client, parsed.body),
  };
}

const SEARCH_KEYS = [
  "q",
  "offset",
  "limit",
  "attributesToRetrieve",
  "attributesToCrop",
  "attributesToHighlight",
  "cropLength",
  "cropMarker",
  "filter",
  "showMatchesPosition",
  "facets",
  "sort",
  "highlightPreTag",
  "highlightPostTag",
  "matchingStrategy",
  "page",
  "hitsPerPage",
] as const satisfies readonly (keyof SearchParams)[];

function searchQuery(parsed: z.infer<typeof searchQuerySchema>): SearchParams {
  const out: SearchParams = {};
  for (const key of SEARCH_KEYS) {
    const value = parsed[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

const TASK_KEYS = Object.keys(taskFilterShape) as (keyof TaskParams)[];

function taskQuery(parsed: z.infer<typeof tasksSchema>): TaskParams {
  const out: TaskParams = {};
  for (const key of TASK_KEYS) {
    const value = parsed[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

const TOOL_SPECS: readonly ToolSpec<z.ZodTypeAny>[] = [
  simple("create_a_dump", "Create a database dump from POST /dumps.", "POST", API_PATHS.dumps, "createADump", (c) => c.createADump()),
  simple("health", "Health check of the server from GET /health.", "GET", API_PATHS.health, "health", (c) => c.health()),
  {
    name: "get_indexes",
    description: "List indexes with optional pagination from GET /indexes.",
    method: "GET",
    path: API_PATHS.indexes,
    operationId: "getIndexes",
    inputSchema: paginationSchema,
    execute: (client, parsed) => client.getIndexes(parsed),
  },
  bodyTool("create_index_with_primary_key", "Create an index with a primary key from POST /indexes.", "POST", API_PATHS.indexes, "createIndexWithPrimaryKey", (c, body) => c.createIndexWithPrimaryKey(body as JsonValue)),
  simple("delete_an_index", "Delete the books index from DELETE /indexes/books.", "DELETE", API_PATHS.index, "deleteAnIndex", (c) => c.deleteAnIndex()),
  simple("show_index", "Show the books index from GET /indexes/books.", "GET", API_PATHS.index, "showIndex", (c) => c.showIndex()),
  bodyTool("update_index", "Update the primary key of the books index from PATCH /indexes/books.", "PATCH", API_PATHS.index, "updateIndex", (c, body) => c.updateIndex(body as JsonValue)),
  simple("delete_all_documents", "Delete every document of the books index from DELETE /indexes/books/documents.", "DELETE", API_PATHS.documents, "deleteAllDocuments", (c) => c.deleteAllDocuments()),
  {
    name: "get_documents",
    description: "List documents of the books index from GET /indexes/books/documents.",
    method: "GET",
    path: API_PATHS.documents,
    operationId: "getDocuments",
    inputSchema: documentsListSchema,
    execute: (client, parsed) => client.getDocuments(parsed),
  },
  {
    name: "add_or_replace_documents",
    description: "Add or replace documents in the books index from POST /indexes/books/documents.",
    method: "POST",
    path: API_PATHS.documents,
    operationId: "addOrReplaceDocuments",
    inputSchema: documentsWriteSchema,
    execute: (client, parsed) =>
      client.addOrReplaceDocuments(parsed.body as JsonValue, {
        primaryKey: parsed.primaryKey,
        csvDelimiter: parsed.csvDelimiter,
      }),
  },
  {
    name: "add_or_update_documents",
    description: "Add or update documents in the books index from PUT /indexes/books/documents.",
    method: "PUT",
    path: API_PATHS.documents,
    operationId: "addOrUpdateDocuments",
    inputSchema: documentsWriteSchema,
    execute: (client, parsed) =>
      client.addOrUpdateDocuments(parsed.body as JsonValue, {
        primaryKey: parsed.primaryKey,
        csvDelimiter: parsed.csvDelimiter,
      }),
  },
  {
    name: "delete_one_document",
    description: "Delete a single document from DELETE /indexes/books/documents/1.",
    method: "DELETE",
    path: API_PATHS.documentDelete,
    operationId: "deleteOneDocument",
    inputSchema: z.object({ body: z.string().optional().describe("Raw text body") }).strict(),
    execute: (client, parsed) => client.deleteOneDocument(parsed.body),
  },
  {
    name: "get_one_document",
    description: "Get a single document from GET /indexes/books/documents/2.",
    method: "GET",
    path: API_PATHS.document,
    operationId: "getOneDocument",
    inputSchema: documentFieldsSchema,
    execute: (client, parsed) => client.getOneDocument(parsed),
  },
  {
    name: "delete_documents",
    description: "Delete a batch of documents from POST /indexes/books/documents/delete-batch.",
    method: "POST",
    path: API_PATHS.documentsDeleteBatch,
    operationId: "deleteDocuments",
    inputSchema: numberArraySchema,
    execute: (client, parsed) => client.deleteDocuments(parsed.body),
  },
  {
    name: "search_in_index",
    description: "Search the books index with query parameters from GET /indexes/books/search.",
    method: "GET",
    path: API_PATHS.search,
    operationId: "searchInIndex",
    inputSchema: searchQuerySchema,
    execute: (client, parsed) => client.searchInIndex(searchQuery(parsed)),
  },
  bodyTool("search_in_index_post", "Search the books index with a JSON body from POST /indexes/books/search.", "POST", API_PATHS.search, "searchInIndex1", (c, body) => c.searchInIndex1(body as JsonValue)),
  simple("reset_all_settings", "Reset every setting from DELETE /indexes/books/settings.", "DELETE", API_PATHS.settings, "resetAllSettings", (c) => c.resetAllSettings()),
  simple("get_all_settings", "Get every setting from GET /indexes/books/settings.", "GET", API_PATHS.settings, "getAllSettings", (c) => c.getAllSettings()),
  bodyTool("update_settings", "Update settings from PATCH /indexes/books/settings.", "PATCH", API_PATHS.settings, "updateSettings", (c, body) => c.updateSettings(body as JsonValue)),
  simple("reset_displayed_attributes", "Reset displayed attributes from DELETE /indexes/books/settings/displayed-attributes.", "DELETE", API_PATHS.settingsDisplayed, "resetDisplayedAttributes", (c) => c.resetDisplayedAttributes()),
  simple("get_displayed_attributes", "Get displayed attributes from GET /indexes/books/settings/displayed-attributes.", "GET", API_PATHS.settingsDisplayed, "getDisplayedAttributes", (c) => c.getDisplayedAttributes()),
  {
    name: "update_displayed_attributes",
    description: "Update displayed attributes from PUT /indexes/books/settings/displayed-attributes.",
    method: "PUT",
    path: API_PATHS.settingsDisplayed,
    operationId: "updateDisplayedAttributes",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateDisplayedAttributes(parsed.body),
  },
  simple("reset_distinct_attribute", "Reset the distinct attribute from DELETE /indexes/books/settings/distinct-attribute.", "DELETE", API_PATHS.settingsDistinct, "resetDistinctAttribute", (c) => c.resetDistinctAttribute()),
  simple("get_distinct_attribute", "Get the distinct attribute from GET /indexes/books/settings/distinct-attribute.", "GET", API_PATHS.settingsDistinct, "getDistinctAttribute", (c) => c.getDistinctAttribute()),
  {
    name: "update_distinct_attribute",
    description: "Update the distinct attribute from PUT /indexes/books/settings/distinct-attribute.",
    method: "PUT",
    path: API_PATHS.settingsDistinct,
    operationId: "updateDistinctAttribute",
    inputSchema: distinctAttributeSchema,
    execute: (client, parsed) => client.updateDistinctAttribute(parsed.value),
  },
  simple("reset_faceting", "Reset faceting settings from DELETE /indexes/books/settings/faceting.", "DELETE", API_PATHS.settingsFaceting, "resetFaceting", (c) => c.resetFaceting()),
  simple("get_faceting", "Get faceting settings from GET /indexes/books/settings/faceting.", "GET", API_PATHS.settingsFaceting, "getFaceting", (c) => c.getFaceting()),
  bodyTool("update_faceting", "Update faceting settings from PATCH /indexes/books/settings/faceting.", "PATCH", API_PATHS.settingsFaceting, "updateFaceting", (c, body) => c.updateFaceting(body as JsonValue)),
  simple("reset_filterable_attributes", "Reset filterable attributes from DELETE /indexes/books/settings/filterable-attributes.", "DELETE", API_PATHS.settingsFilterable, "resetFilterableAttributes", (c) => c.resetFilterableAttributes()),
  simple("get_filterable_attributes", "Get filterable attributes from GET /indexes/books/settings/filterable-attributes.", "GET", API_PATHS.settingsFilterable, "getFilterableAttributes", (c) => c.getFilterableAttributes()),
  {
    name: "update_filterable_attributes",
    description: "Update filterable attributes from PUT /indexes/books/settings/filterable-attributes.",
    method: "PUT",
    path: API_PATHS.settingsFilterable,
    operationId: "updateFilterableAttributes",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateFilterableAttributes(parsed.body),
  },
  simple("reset_pagination", "Reset pagination settings from DELETE /indexes/books/settings/pagination.", "DELETE", API_PATHS.settingsPagination, "resetPagination", (c) => c.resetPagination()),
  simple("get_pagination", "Get pagination settings from GET /indexes/books/settings/pagination.", "GET", API_PATHS.settingsPagination, "getPagination", (c) => c.getPagination()),
  bodyTool("update_pagination", "Update pagination settings from PATCH /indexes/books/settings/pagination.", "PATCH", API_PATHS.settingsPagination, "updatePagination", (c, body) => c.updatePagination(body as JsonValue)),
  simple("reset_ranking_rules", "Reset ranking rules from DELETE /indexes/books/settings/ranking-rules.", "DELETE", API_PATHS.settingsRanking, "resetRankingRules", (c) => c.resetRankingRules()),
  simple("get_ranking_rules", "Get ranking rules from GET /indexes/books/settings/ranking-rules.", "GET", API_PATHS.settingsRanking, "getRankingRules", (c) => c.getRankingRules()),
  {
    name: "update_ranking_rules",
    description: "Update ranking rules from PUT /indexes/books/settings/ranking-rules.",
    method: "PUT",
    path: API_PATHS.settingsRanking,
    operationId: "updateRankingRules",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateRankingRules(parsed.body),
  },
  simple("reset_searchable_attributes", "Reset searchable attributes from DELETE /indexes/books/settings/searchable-attributes.", "DELETE", API_PATHS.settingsSearchable, "resetSearchableAttributes", (c) => c.resetSearchableAttributes()),
  simple("get_searchable_attributes", "Get searchable attributes from GET /indexes/books/settings/searchable-attributes.", "GET", API_PATHS.settingsSearchable, "getSearchableAttributes", (c) => c.getSearchableAttributes()),
  {
    name: "update_searchable_attributes",
    description: "Update searchable attributes from PUT /indexes/books/settings/searchable-attributes.",
    method: "PUT",
    path: API_PATHS.settingsSearchable,
    operationId: "updateSearchableAttributes",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateSearchableAttributes(parsed.body),
  },
  simple("reset_sortable_attributes", "Reset sortable attributes from DELETE /indexes/books/settings/sortable-attributes.", "DELETE", API_PATHS.settingsSortable, "resetSortableAttributes", (c) => c.resetSortableAttributes()),
  simple("get_sortable_attributes", "Get sortable attributes from GET /indexes/books/settings/sortable-attributes.", "GET", API_PATHS.settingsSortable, "getSortableAttributes", (c) => c.getSortableAttributes()),
  {
    name: "update_sortable_attributes",
    description: "Update sortable attributes from PUT /indexes/books/settings/sortable-attributes.",
    method: "PUT",
    path: API_PATHS.settingsSortable,
    operationId: "updateSortableAttributes",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateSortableAttributes(parsed.body),
  },
  simple("reset_stop_words", "Reset stop-words from DELETE /indexes/books/settings/stop-words.", "DELETE", API_PATHS.settingsStopWords, "resetStopWords", (c) => c.resetStopWords()),
  simple("get_stop_words", "Get stop-words from GET /indexes/books/settings/stop-words.", "GET", API_PATHS.settingsStopWords, "getStopWords", (c) => c.getStopWords()),
  {
    name: "update_stop_words",
    description: "Update stop-words from PUT /indexes/books/settings/stop-words.",
    method: "PUT",
    path: API_PATHS.settingsStopWords,
    operationId: "updateStopWords",
    inputSchema: stringArraySchema,
    execute: (client, parsed) => client.updateStopWords(parsed.body),
  },
  simple("reset_synonyms", "Reset synonyms from DELETE /indexes/books/settings/synonyms.", "DELETE", API_PATHS.settingsSynonyms, "resetSynonyms", (c) => c.resetSynonyms()),
  simple("get_synonyms", "Get synonyms from GET /indexes/books/settings/synonyms.", "GET", API_PATHS.settingsSynonyms, "getSynonyms", (c) => c.getSynonyms()),
  {
    name: "update_synonyms",
    description: "Update synonyms from PUT /indexes/books/settings/synonyms.",
    method: "PUT",
    path: API_PATHS.settingsSynonyms,
    operationId: "updateSynonyms",
    inputSchema: synonymsSchema,
    execute: (client, parsed) => client.updateSynonyms(parsed.body),
  },
  simple("reset_typo_tolerance", "Reset typo tolerance from DELETE /indexes/books/settings/typo-tolerance.", "DELETE", API_PATHS.settingsTypo, "resetTypoTolerance", (c) => c.resetTypoTolerance()),
  simple("get_typo_tolerance", "Get typo tolerance from GET /indexes/books/settings/typo-tolerance.", "GET", API_PATHS.settingsTypo, "getTypoTolerance", (c) => c.getTypoTolerance()),
  bodyTool("update_typo_tolerance", "Update typo tolerance from PATCH /indexes/books/settings/typo-tolerance.", "PATCH", API_PATHS.settingsTypo, "updateTypoTolerance", (c, body) => c.updateTypoTolerance(body as JsonValue)),
  simple("stats_of_an_index", "Stats of the books index from GET /indexes/books/stats.", "GET", API_PATHS.indexStats, "statsOfAnIndex", (c) => c.statsOfAnIndex()),
  bodyTool("swap_indexes", "Swap two indexes from POST /indexes/swap-indexes.", "POST", API_PATHS.swapIndexes, "swapIndexes", (c, body) => c.swapIndexes(body as JsonValue)),
  {
    name: "get_keys",
    description: "List API keys with optional pagination from GET /keys.",
    method: "GET",
    path: API_PATHS.keys,
    operationId: "getKeys",
    inputSchema: paginationSchema,
    execute: (client, parsed) => client.getKeys(parsed),
  },
  bodyTool("create_a_key", "Create an API key from POST /keys.", "POST", API_PATHS.keys, "createAKey", (c, body) => c.createAKey(body as JsonValue)),
  simple("get_one_key", "Get one API key from GET /keys/{key}.", "GET", API_PATHS.keyGet, "getOneKey", (c) => c.getOneKey()),
  simple("delete_a_key", "Delete an API key from DELETE /keys/{key}.", "DELETE", API_PATHS.keyDelete, "deleteAKey", (c) => c.deleteAKey()),
  bodyTool("update_a_key", "Update an API key from PATCH /keys/{key}.", "PATCH", API_PATHS.keyUpdate, "updateAKey", (c, body) => c.updateAKey(body as JsonValue)),
  bodyTool("search_one_or_more_indexes", "Search one or more indexes from POST /multi-search.", "POST", API_PATHS.multiSearch, "searchOneOrMoreIndexes", (c, body) => c.searchOneOrMoreIndexes(body as JsonValue)),
  simple("global_stats", "Global database stats from GET /stats.", "GET", API_PATHS.stats, "globalStats", (c) => c.globalStats()),
  {
    name: "delete_tasks",
    description: "Delete tasks matching filters from DELETE /tasks.",
    method: "DELETE",
    path: API_PATHS.tasks,
    operationId: "deleteTasks",
    inputSchema: tasksSchema,
    execute: (client, parsed) => client.deleteTasks(taskQuery(parsed)),
  },
  {
    name: "get_all_tasks",
    description: "List tasks matching filters from GET /tasks.",
    method: "GET",
    path: API_PATHS.tasks,
    operationId: "getAllTasks",
    inputSchema: tasksSchema,
    execute: (client, parsed) => client.getAllTasks(taskQuery(parsed)),
  },
  simple("get_one_task", "Get one task from GET /tasks/0.", "GET", API_PATHS.task, "getOneTask", (c) => c.getOneTask()),
  {
    name: "cancel_tasks",
    description: "Cancel tasks matching filters from POST /tasks/cancel.",
    method: "POST",
    path: API_PATHS.tasksCancel,
    operationId: "cancelTasks",
    inputSchema: tasksSchema,
    execute: (client, parsed) => client.cancelTasks(taskQuery(parsed)),
  },
  simple("version", "Server version from GET /version.", "GET", API_PATHS.version, "version", (c) => c.version()),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => bind(client, spec));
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

export type { ClientOptions };
