import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeRequest,
  type ClientOptions,
  type Json,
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

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2019-05-06-swagger";
const SERVER_VERSION = "2019-05-06";

const jsonValue: z.ZodType<Json> = z.lazy(
  () =>
    z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.null(),
      z.array(jsonValue),
      z.record(z.string(), jsonValue),
    ]) as z.ZodType<Json>
);

const resourceSchema = z
  .record(z.string(), jsonValue)
  .describe("JSON object describing the service resource");

const baseShape = {
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-05-06"),
  clientRequestId: z.string().uuid().optional().describe("Tracking ID sent with the request"),
  ifMatch: z.string().min(1).optional().describe("If-Match precondition on the resource ETag"),
  ifNoneMatch: z.string().min(1).optional().describe("If-None-Match precondition on the resource ETag"),
};

const baseSchema = z.object(baseShape).strict();

const listSchema = baseSchema;

const nameSchema = baseSchema.extend({
  name: z.string().min(1).describe("Name of the target resource"),
});

const bodySchema = baseSchema.extend({
  body: resourceSchema.describe("Resource definition payload"),
});

const namedBodySchema = baseSchema.extend({
  name: z.string().min(1).describe("Name of the target resource"),
  body: resourceSchema.describe("Resource definition payload"),
  prefer: z
    .literal("return=representation")
    .optional()
    .describe("Ask the service to return the created or updated resource"),
});

const indexBodySchema = namedBodySchema.extend({
  allowIndexDowntime: z
    .boolean()
    .optional()
    .describe("Allow the index to go offline briefly so new analysis components can be added"),
});

const indexListSchema = baseSchema.extend({
  select: z.string().min(1).optional().describe("Comma-separated list of index properties to retrieve"),
});

const analyzeSchema = baseSchema.extend({
  indexName: z.string().min(1).describe("Name of the index to test the analyzer against"),
  body: z
    .object({
      text: z.string().describe("The text to break into tokens"),
      analyzer: z.string().optional().describe("Analyzer name"),
      tokenizer: z.string().optional().describe("Tokenizer name"),
      tokenFilters: z.array(z.string()).optional().describe("Token filters to apply"),
      charFilters: z.array(z.string()).optional().describe("Character filters to apply"),
    })
    .strict(),
});

interface CommonArgs {
  apiVersion?: string;
  clientRequestId?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  prefer?: "return=representation";
}

function commonOf(parsed: CommonArgs): CommonArgs {
  return {
    apiVersion: parsed.apiVersion,
    clientRequestId: parsed.clientRequestId,
    ifMatch: parsed.ifMatch,
    ifNoneMatch: parsed.ifNoneMatch,
  };
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
  const result = schema.safeParse(input);
  if (!result.success) {
    return errorResult(result.error);
  }
  try {
    return textResult(await execute(result.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "datasources_list",
      description: "Lists all datasources available for a search service (GET /datasources).",
      method: "GET",
      path: "/datasources",
      operationId: "DataSources_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.dataSourcesList(commonOf(parsed))),
    },
    {
      name: "datasources_create",
      description: "Creates a new datasource (POST /datasources).",
      method: "POST",
      path: "/datasources",
      operationId: "DataSources_Create",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) => client.dataSourcesCreate(parsed.body, commonOf(parsed))),
    },
    {
      name: "datasources_delete",
      description: "Deletes a datasource (DELETE /datasources('{dataSourceName}')).",
      method: "DELETE",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.dataSourcesDelete(parsed.name, commonOf(parsed))),
    },
    {
      name: "datasources_get",
      description: "Retrieves a datasource definition (GET /datasources('{dataSourceName}')).",
      method: "GET",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.dataSourcesGet(parsed.name, commonOf(parsed))),
    },
    {
      name: "datasources_create_or_update",
      description: "Creates or updates a datasource (PUT /datasources('{dataSourceName}')).",
      method: "PUT",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_CreateOrUpdate",
      inputSchema: namedBodySchema,
      handler: (input) =>
        run(namedBodySchema, input, async (parsed) =>
          client.dataSourcesCreateOrUpdate(
            parsed.name,
            parsed.body,
            { ...commonOf(parsed), prefer: parsed.prefer }
          )
        ),
    },
    {
      name: "indexers_list",
      description: "Lists all indexers available for a search service (GET /indexers).",
      method: "GET",
      path: "/indexers",
      operationId: "Indexers_List",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.indexersList(commonOf(parsed))),
    },
    {
      name: "indexers_create",
      description: "Creates a new indexer (POST /indexers).",
      method: "POST",
      path: "/indexers",
      operationId: "Indexers_Create",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) => client.indexersCreate(parsed.body, commonOf(parsed))),
    },
    {
      name: "indexers_delete",
      description: "Deletes an indexer (DELETE /indexers('{indexerName}')).",
      method: "DELETE",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexersDelete(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexers_get",
      description: "Retrieves an indexer definition (GET /indexers('{indexerName}')).",
      method: "GET",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexersGet(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexers_create_or_update",
      description: "Creates or updates an indexer (PUT /indexers('{indexerName}')).",
      method: "PUT",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_CreateOrUpdate",
      inputSchema: namedBodySchema,
      handler: (input) =>
        run(namedBodySchema, input, async (parsed) =>
          client.indexersCreateOrUpdate(
            parsed.name,
            parsed.body,
            { ...commonOf(parsed), prefer: parsed.prefer }
          )
        ),
    },
    {
      name: "indexers_reset",
      description:
        "Resets the change tracking state associated with an indexer (POST /indexers('{indexerName}')/search.reset).",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexersReset(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexers_run",
      description: "Runs an indexer on-demand (POST /indexers('{indexerName}')/search.run).",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexersRun(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexers_get_status",
      description:
        "Returns the current status and execution history of an indexer (GET /indexers('{indexerName}')/search.status).",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexersGetStatus(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexes_list",
      description: "Lists all indexes available for a search service (GET /indexes).",
      method: "GET",
      path: "/indexes",
      operationId: "Indexes_List",
      inputSchema: indexListSchema,
      handler: (input) =>
        run(indexListSchema, input, async (parsed) =>
          client.indexesList({ ...commonOf(parsed), select: parsed.select })
        ),
    },
    {
      name: "indexes_create",
      description: "Creates a new search index (POST /indexes).",
      method: "POST",
      path: "/indexes",
      operationId: "Indexes_Create",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) => client.indexesCreate(parsed.body, commonOf(parsed))),
    },
    {
      name: "indexes_delete",
      description: "Deletes a search index and all the documents it contains (DELETE /indexes('{indexName}')).",
      method: "DELETE",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexesDelete(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexes_get",
      description: "Retrieves an index definition (GET /indexes('{indexName}')).",
      method: "GET",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexesGet(parsed.name, commonOf(parsed))),
    },
    {
      name: "indexes_create_or_update",
      description: "Creates a new search index or updates an index if it already exists (PUT /indexes('{indexName}')).",
      method: "PUT",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_CreateOrUpdate",
      inputSchema: indexBodySchema,
      handler: (input) =>
        run(indexBodySchema, input, async (parsed) =>
          client.indexesCreateOrUpdate(
            parsed.name,
            parsed.body,
            {
              ...commonOf(parsed),
              prefer: parsed.prefer,
              allowIndexDowntime: parsed.allowIndexDowntime,
            }
          )
        ),
    },
    {
      name: "indexes_analyze",
      description: "Shows how an analyzer breaks text into tokens (POST /indexes('{indexName}')/search.analyze).",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: analyzeSchema,
      handler: (input) =>
        run(analyzeSchema, input, async (parsed) =>
          client.indexesAnalyze(parsed.indexName, parsed.body as AnalyzeRequest, commonOf(parsed))
        ),
    },
    {
      name: "indexes_get_statistics",
      description:
        "Returns statistics for the given index, including document count and storage usage (GET /indexes('{indexName}')/search.stats).",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.indexesGetStatistics(parsed.name, commonOf(parsed))),
    },
    {
      name: "get_service_statistics",
      description: "Gets service level statistics for a search service (GET /servicestats).",
      method: "GET",
      path: "/servicestats",
      operationId: "GetServiceStatistics",
      inputSchema: baseSchema,
      handler: (input) =>
        run(baseSchema, input, async (parsed) => client.getServiceStatistics(commonOf(parsed))),
    },
    {
      name: "skillsets_list",
      description: "Lists all skillsets in a search service (GET /skillsets).",
      method: "GET",
      path: "/skillsets",
      operationId: "Skillsets_List",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.skillsetsList(commonOf(parsed))),
    },
    {
      name: "skillsets_create",
      description: "Creates a new skillset in a search service (POST /skillsets).",
      method: "POST",
      path: "/skillsets",
      operationId: "Skillsets_Create",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) => client.skillsetsCreate(parsed.body, commonOf(parsed))),
    },
    {
      name: "skillsets_delete",
      description: "Deletes a skillset in a search service (DELETE /skillsets('{skillsetName}')).",
      method: "DELETE",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.skillsetsDelete(parsed.name, commonOf(parsed))),
    },
    {
      name: "skillsets_get",
      description: "Retrieves a skillset in a search service (GET /skillsets('{skillsetName}')).",
      method: "GET",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.skillsetsGet(parsed.name, commonOf(parsed))),
    },
    {
      name: "skillsets_create_or_update",
      description:
        "Creates a new skillset or updates the skillset if it already exists (PUT /skillsets('{skillsetName}')).",
      method: "PUT",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_CreateOrUpdate",
      inputSchema: namedBodySchema,
      handler: (input) =>
        run(namedBodySchema, input, async (parsed) =>
          client.skillsetsCreateOrUpdate(
            parsed.name,
            parsed.body,
            { ...commonOf(parsed), prefer: parsed.prefer }
          )
        ),
    },
    {
      name: "synonymmaps_list",
      description: "Lists all synonym maps available for a search service (GET /synonymmaps).",
      method: "GET",
      path: "/synonymmaps",
      operationId: "SynonymMaps_List",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.synonymMapsList(commonOf(parsed))),
    },
    {
      name: "synonymmaps_create",
      description: "Creates a new synonym map (POST /synonymmaps).",
      method: "POST",
      path: "/synonymmaps",
      operationId: "SynonymMaps_Create",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) => client.synonymMapsCreate(parsed.body, commonOf(parsed))),
    },
    {
      name: "synonymmaps_delete",
      description: "Deletes a synonym map (DELETE /synonymmaps('{synonymMapName}')).",
      method: "DELETE",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.synonymMapsDelete(parsed.name, commonOf(parsed))),
    },
    {
      name: "synonymmaps_get",
      description: "Retrieves a synonym map definition (GET /synonymmaps('{synonymMapName}')).",
      method: "GET",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.synonymMapsGet(parsed.name, commonOf(parsed))),
    },
    {
      name: "synonymmaps_create_or_update",
      description: "Creates a new synonym map or updates a synonym map if it already exists (PUT /synonymmaps('{synonymMapName}')).",
      method: "PUT",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_CreateOrUpdate",
      inputSchema: namedBodySchema,
      handler: (input) =>
        run(namedBodySchema, input, async (parsed) =>
          client.synonymMapsCreateOrUpdate(
            parsed.name,
            parsed.body,
            { ...commonOf(parsed), prefer: parsed.prefer }
          )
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

export type { ClientOptions };
