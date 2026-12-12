/** Semantic MCP server exposing every operation of the Meilisearch v1.1 API. */
import { z } from "zod";
import { API_PATHS, type JsonValue } from "./client";
import { ApiError, OrchidClient, UnsafeInputError } from "./sdk";
import {
  documentFieldsSchema,
  documentsListSchema,
  documentsWriteSchema,
  emptySchema,
  jsonBodySchema,
  numberArraySchema,
  paginationSchema,
  searchQuery,
  searchQuerySchema,
  tasksSchema,
  taskQuery,
  textBodySchema,
} from "./mcp-schemas";
import { SETTINGS } from "./settings";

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

/** Shape of an SDK method looked up by operation id. */
type Invoke = (...args: unknown[]) => Promise<JsonValue>;

/** Invokes one operation method by id, failing loudly for unknown ids. */
function call(client: OrchidClient, operationId: string, ...args: unknown[]): Promise<JsonValue> {
  const method = (client as unknown as Record<string, Invoke | undefined>)[operationId];
  if (method === undefined) {
    return Promise.reject(new Error(`Unknown operation: ${operationId}`));
  }
  return method(...args);
}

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
    return errorResult(error instanceof UnsafeInputError ? new UnsafeInputError(error.message) : error);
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

/** Tool of an operation without input. */
function simple(
  name: string,
  summary: string,
  method: string,
  path: string,
  operationId: string
): ToolSpec<typeof emptySchema> {
  return {
    name,
    description: `${summary} from ${method} ${path}.`,
    method,
    path,
    operationId,
    inputSchema: emptySchema,
    execute: (client) => call(client, operationId),
  };
}

/** Tool of an operation taking a JSON body. */
function bodyTool(
  name: string,
  summary: string,
  method: string,
  path: string,
  operationId: string
): ToolSpec<typeof jsonBodySchema> {
  return {
    name,
    description: `${summary} from ${method} ${path}.`,
    method,
    path,
    operationId,
    inputSchema: jsonBodySchema,
    execute: (client, parsed) => call(client, operationId, parsed.body),
  };
}

/** GET/update/DELETE triplet of every settings resource. */
function settingsTools(): readonly ToolSpec<z.ZodTypeAny>[] {
  const tools: ToolSpec<z.ZodTypeAny>[] = [];
  for (const setting of SETTINGS) {
    tools.push(
      simple(`get_${setting.key}`, `Get ${setting.label}`, "GET", setting.path, setting.get),
      simple(`reset_${setting.key}`, `Reset ${setting.label}`, "DELETE", setting.path, setting.reset),
      {
        name: `update_${setting.key}`,
        description: `Update ${setting.label} from ${setting.method} ${setting.path}.`,
        method: setting.method,
        path: setting.path,
        operationId: setting.update,
        inputSchema: setting.schema,
        execute: (client, parsed) =>
          call(client, setting.update, (parsed as Record<string, unknown>)[setting.field]),
      }
    );
  }
  return tools;
}

/** Task operation filtered by query parameters. */
function taskTool(name: string, summary: string, method: string, operationId: string): ToolSpec<typeof tasksSchema> {
  const path = operationId === "cancelTasks" ? API_PATHS.tasksCancel : API_PATHS.tasks;
  return {
    name,
    description: `${summary} from ${method} ${path}.`,
    method,
    path,
    operationId,
    inputSchema: tasksSchema,
    execute: (client, parsed) => call(client, operationId, taskQuery(parsed)),
  };
}

const TOOL_SPECS: readonly ToolSpec<z.ZodTypeAny>[] = [
  simple("create_a_dump", "Create a database dump", "POST", API_PATHS.dumps, "createADump"),
  simple("health", "Health check of the server", "GET", API_PATHS.health, "health"),
  {
    name: "get_indexes",
    description: `List indexes with optional pagination from GET ${API_PATHS.indexes}.`,
    method: "GET",
    path: API_PATHS.indexes,
    operationId: "getIndexes",
    inputSchema: paginationSchema,
    execute: (client, parsed) => call(client, "getIndexes", parsed),
  },
  bodyTool("create_index_with_primary_key", "Create an index with a primary key", "POST", API_PATHS.indexes, "createIndexWithPrimaryKey"),
  simple("delete_an_index", "Delete the books index", "DELETE", API_PATHS.index, "deleteAnIndex"),
  simple("show_index", "Show the books index", "GET", API_PATHS.index, "showIndex"),
  bodyTool("update_index", "Update the primary key of the books index", "PATCH", API_PATHS.index, "updateIndex"),
  simple("delete_all_documents", "Delete every document of the books index", "DELETE", API_PATHS.documents, "deleteAllDocuments"),
  {
    name: "get_documents",
    description: `List documents of the books index from GET ${API_PATHS.documents}.`,
    method: "GET",
    path: API_PATHS.documents,
    operationId: "getDocuments",
    inputSchema: documentsListSchema,
    execute: (client, parsed) => call(client, "getDocuments", parsed),
  },
  {
    name: "add_or_replace_documents",
    description: `Add or replace documents in the books index from POST ${API_PATHS.documents}.`,
    method: "POST",
    path: API_PATHS.documents,
    operationId: "addOrReplaceDocuments",
    inputSchema: documentsWriteSchema,
    execute: (client, parsed) =>
      call(client, "addOrReplaceDocuments", parsed.body, {
        primaryKey: parsed.primaryKey,
        csvDelimiter: parsed.csvDelimiter,
      }),
  },
  {
    name: "add_or_update_documents",
    description: `Add or update documents in the books index from PUT ${API_PATHS.documents}.`,
    method: "PUT",
    path: API_PATHS.documents,
    operationId: "addOrUpdateDocuments",
    inputSchema: documentsWriteSchema,
    execute: (client, parsed) =>
      call(client, "addOrUpdateDocuments", parsed.body, {
        primaryKey: parsed.primaryKey,
        csvDelimiter: parsed.csvDelimiter,
      }),
  },
  {
    name: "delete_one_document",
    description: `Delete a single document from DELETE ${API_PATHS.documentDelete}.`,
    method: "DELETE",
    path: API_PATHS.documentDelete,
    operationId: "deleteOneDocument",
    inputSchema: textBodySchema,
    execute: (client, parsed) => call(client, "deleteOneDocument", parsed.body),
  },
  {
    name: "get_one_document",
    description: `Get a single document from GET ${API_PATHS.document}.`,
    method: "GET",
    path: API_PATHS.document,
    operationId: "getOneDocument",
    inputSchema: documentFieldsSchema,
    execute: (client, parsed) => call(client, "getOneDocument", parsed),
  },
  {
    name: "delete_documents",
    description: `Delete a batch of documents from POST ${API_PATHS.documentsDeleteBatch}.`,
    method: "POST",
    path: API_PATHS.documentsDeleteBatch,
    operationId: "deleteDocuments",
    inputSchema: numberArraySchema,
    execute: (client, parsed) => call(client, "deleteDocuments", parsed.body),
  },
  {
    name: "search_in_index",
    description: `Search the books index with query parameters from GET ${API_PATHS.search}.`,
    method: "GET",
    path: API_PATHS.search,
    operationId: "searchInIndex",
    inputSchema: searchQuerySchema,
    execute: (client, parsed) => call(client, "searchInIndex", searchQuery(parsed)),
  },
  bodyTool("search_in_index_post", "Search the books index with a JSON body", "POST", API_PATHS.search, "searchInIndex1"),
  simple("reset_all_settings", "Reset every setting", "DELETE", API_PATHS.settings, "resetAllSettings"),
  simple("get_all_settings", "Get every setting", "GET", API_PATHS.settings, "getAllSettings"),
  bodyTool("update_settings", "Update settings", "PATCH", API_PATHS.settings, "updateSettings"),
  ...settingsTools(),
  simple("stats_of_an_index", "Stats of the books index", "GET", API_PATHS.indexStats, "statsOfAnIndex"),
  bodyTool("swap_indexes", "Swap two indexes", "POST", API_PATHS.swapIndexes, "swapIndexes"),
  {
    name: "get_keys",
    description: `List API keys with optional pagination from GET ${API_PATHS.keys}.`,
    method: "GET",
    path: API_PATHS.keys,
    operationId: "getKeys",
    inputSchema: paginationSchema,
    execute: (client, parsed) => call(client, "getKeys", parsed),
  },
  bodyTool("create_a_key", "Create an API key", "POST", API_PATHS.keys, "createAKey"),
  simple("get_one_key", "Get one API key", "GET", API_PATHS.keyGet, "getOneKey"),
  simple("delete_a_key", "Delete an API key", "DELETE", API_PATHS.keyDelete, "deleteAKey"),
  bodyTool("update_a_key", "Update an API key", "PATCH", API_PATHS.keyUpdate, "updateAKey"),
  bodyTool("search_one_or_more_indexes", "Search one or more indexes", "POST", API_PATHS.multiSearch, "searchOneOrMoreIndexes"),
  simple("global_stats", "Global database stats", "GET", API_PATHS.stats, "globalStats"),
  taskTool("delete_tasks", "Delete tasks matching filters", "DELETE", "deleteTasks"),
  taskTool("get_all_tasks", "List tasks matching filters", "GET", "getAllTasks"),
  simple("get_one_task", "Get one task", "GET", API_PATHS.task, "getOneTask"),
  taskTool("cancel_tasks", "Cancel tasks matching filters", "POST", "cancelTasks"),
  simple("version", "Server version", "GET", API_PATHS.version, "version"),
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
