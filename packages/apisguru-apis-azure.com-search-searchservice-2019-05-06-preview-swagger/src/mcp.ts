import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type IndexWriteOptions,
  type JsonObject,
  type ListOptions,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the search service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger";
const SERVER_VERSION = "0.0.1";

const clientRequestId = z
  .string()
  .uuid()
  .optional()
  .describe("Tracking id sent as the client-request-id header");
const ifMatch = z.string().min(1).optional().describe("If-Match ETag precondition");
const ifNoneMatch = z.string().min(1).optional().describe("If-None-Match ETag precondition");
const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body matching the OpenAPI request schema");
const resourceName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[^'/\\?#]+$/)
  .describe("Name of the target resource");

const listSchema = z
  .object({
    select: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated top-level properties to return, or '*' for all"),
    clientRequestId,
  })
  .strict();

const getSchema = z.object({ name: resourceName, clientRequestId }).strict();

const deleteSchema = z.object({ name: resourceName, clientRequestId, ifMatch, ifNoneMatch }).strict();

const createSchema = z.object({ body: jsonBody, clientRequestId }).strict();

const updateSchema = z
  .object({
    name: resourceName,
    body: jsonBody,
    clientRequestId,
    ifMatch,
    ifNoneMatch,
    allowIndexDowntime: z
      .boolean()
      .optional()
      .describe("For indexes: allow new analyzers by briefly taking the index offline"),
  })
  .strict();

const analyzeSchema = z.object({ name: resourceName, body: jsonBody, clientRequestId }).strict();

const nameOnlySchema = z.object({ name: resourceName, clientRequestId }).strict();

const serviceStatsSchema = z.object({ clientRequestId }).strict();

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

interface HeaderInput {
  clientRequestId?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
}

function baseOptions(input: HeaderInput): RequestOptions {
  const opts: RequestOptions = {};
  if (input.clientRequestId !== undefined) opts.clientRequestId = input.clientRequestId;
  if (input.ifMatch !== undefined) opts.ifMatch = input.ifMatch;
  if (input.ifNoneMatch !== undefined) opts.ifNoneMatch = input.ifNoneMatch;
  return opts;
}

function listOptions(input: { select?: string; clientRequestId?: string }): ListOptions {
  const opts: ListOptions = baseOptions(input);
  if (input.select !== undefined) opts.select = input.select;
  return opts;
}

function writeOptions(input: HeaderInput & { allowIndexDowntime?: boolean }): IndexWriteOptions {
  const opts: IndexWriteOptions = baseOptions(input);
  if (input.allowIndexDowntime !== undefined) opts.allowIndexDowntime = input.allowIndexDowntime;
  return opts;
}

/** Shared CRUD surface implemented by every resource group of the SDK. */
interface CrudApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
}

interface CrudPaths {
  readonly collection: string;
  readonly item: string;
  readonly prefix: string;
  readonly label: string;
}

function crudTools(api: CrudApi, paths: CrudPaths): McpTool[] {
  const { collection, item, prefix, label } = paths;
  const singular = label.replace(/s$/, "");
  return [
    {
      name: `${prefix}_list`,
      description: `List all ${label} available for a search service from GET ${collection}.`,
      method: "GET",
      path: collection,
      operationId: `${prefix}_List`,
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => api.list(listOptions(parsed))),
    },
    {
      name: `${prefix}_create`,
      description: `Create a new ${singular} from POST ${collection}.`,
      method: "POST",
      path: collection,
      operationId: `${prefix}_Create`,
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) => api.create(parsed.body, baseOptions(parsed))),
    },
    {
      name: `${prefix}_get`,
      description: `Retrieve a ${singular} definition from GET ${item}.`,
      method: "GET",
      path: item,
      operationId: `${prefix}_Get`,
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) => api.get(parsed.name, baseOptions(parsed))),
    },
    {
      name: `${prefix}_create_or_update`,
      description: `Create a ${singular} or update it if it already exists from PUT ${item}.`,
      method: "PUT",
      path: item,
      operationId: `${prefix}_CreateOrUpdate`,
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          api.createOrUpdate(parsed.name, parsed.body, writeOptions(parsed))
        ),
    },
    {
      name: `${prefix}_delete`,
      description: `Delete a ${singular} from DELETE ${item}.`,
      method: "DELETE",
      path: item,
      operationId: `${prefix}_Delete`,
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await api.delete(parsed.name, baseOptions(parsed));
          return { deleted: true, name: parsed.name };
        }),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    ...crudTools(client.dataSources, {
      collection: "/datasources",
      item: "/datasources('{dataSourceName}')",
      prefix: "DataSources",
      label: "datasources",
    }),
    ...crudTools(client.indexers, {
      collection: "/indexers",
      item: "/indexers('{indexerName}')",
      prefix: "Indexers",
      label: "indexers",
    }),
    {
      name: "Indexers_reset",
      description: "Reset the change tracking state associated with an indexer.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed) => {
          await client.indexers.reset(parsed.name, baseOptions(parsed));
          return { reset: true, name: parsed.name };
        }),
    },
    {
      name: "Indexers_run",
      description: "Run an indexer on-demand.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed) => {
          await client.indexers.run(parsed.name, baseOptions(parsed));
          return { run: true, name: parsed.name };
        }),
    },
    {
      name: "Indexers_get_status",
      description: "Return the current status and execution history of an indexer.",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.indexers.getStatus(parsed.name, baseOptions(parsed))
        ),
    },
    ...crudTools(client.indexes, {
      collection: "/indexes",
      item: "/indexes('{indexName}')",
      prefix: "Indexes",
      label: "indexes",
    }),
    {
      name: "Indexes_analyze",
      description: "Show how an analyzer breaks text into tokens.",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: analyzeSchema,
      handler: (input) =>
        run(analyzeSchema, input, async (parsed) =>
          client.indexes.analyze(parsed.name, parsed.body, baseOptions(parsed))
        ),
    },
    {
      name: "Indexes_get_statistics",
      description: "Return statistics for an index, including document count and storage usage.",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.indexes.getStatistics(parsed.name, baseOptions(parsed))
        ),
    },
    {
      name: "GetServiceStatistics",
      description: "Get service level statistics for a search service.",
      method: "GET",
      path: "/servicestats",
      operationId: "GetServiceStatistics",
      inputSchema: serviceStatsSchema,
      handler: (input) =>
        run(serviceStatsSchema, input, async (parsed) =>
          client.getServiceStatistics(baseOptions(parsed))
        ),
    },
    ...crudTools(client.skillsets, {
      collection: "/skillsets",
      item: "/skillsets('{skillsetName}')",
      prefix: "Skillsets",
      label: "skillsets",
    }),
    ...crudTools(client.synonymMaps, {
      collection: "/synonymmaps",
      item: "/synonymmaps('{synonymMapName}')",
      prefix: "SynonymMaps",
      label: "synonym maps",
    }),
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

export type { IndexWriteOptions, JsonObject, ListOptions, RequestOptions };
