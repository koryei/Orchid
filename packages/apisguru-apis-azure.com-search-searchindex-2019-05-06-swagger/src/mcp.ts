import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteRequest,
  type AutocompleteResult,
  type ClientOptions,
  type DocumentIndexResult,
  type DocumentSearchResult,
  type DocumentSuggestResult,
  type IndexBatch,
  type SearchRequest,
  type SuggestRequest,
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

/** Semantic MCP server exposing every operation of the Azure Cognitive Search index API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchindex-2019-05-06-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-05-06)");
const clientRequestIdSchema = z
  .string()
  .uuid()
  .optional()
  .describe("The tracking ID sent with the request to help with debugging");
const stringListSchema = z.array(z.string());

const searchQuerySchema = z
  .object({
    search: z.string().optional().describe('Full-text search expression; "*" or omitted matches all documents'),
    count: z.boolean().optional().describe("Whether to fetch the total count of results"),
    facets: stringListSchema.optional().describe("Facet expressions, e.g. 'category,count:10,sort:count'"),
    filter: z.string().optional().describe("OData $filter expression"),
    highlight: stringListSchema.optional().describe("Field names used for hit highlights"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
    orderby: stringListSchema.optional().describe("OData $orderby expressions"),
    queryType: z.enum(["simple", "full"]).optional().describe("Query syntax: simple (default) or full Lucene"),
    scoringParameters: stringListSchema.optional().describe("Scoring function parameter values"),
    scoringProfile: z.string().optional().describe("Scoring profile name"),
    searchFields: stringListSchema.optional().describe("Field names to scope the full-text search"),
    searchMode: z.enum(["any", "all"]).optional().describe("Whether any or all terms must match"),
    select: stringListSchema.optional().describe("Fields to retrieve"),
    skip: z.number().int().min(0).optional().describe("Number of results to skip"),
    top: z.number().int().min(0).optional().describe("Number of results to retrieve"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const getDocumentSchema = z
  .object({
    key: z.string().min(1).describe("The key of the document to retrieve"),
    selectedFields: stringListSchema.optional().describe("Field names to retrieve for the document"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const countSchema = z
  .object({
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const autocompleteQuerySchema = z
  .object({
    search: z.string().min(1).describe("The incomplete term which should be auto-completed"),
    suggesterName: z.string().min(1).describe("The name of the suggester defined in the index"),
    autocompleteMode: z
      .enum(["oneTerm", "twoTerms", "oneTermWithContext"])
      .optional()
      .describe("Autocomplete mode; default is oneTerm"),
    filter: z.string().optional().describe("OData expression filtering documents used for completion"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
    searchFields: stringListSchema.optional().describe("Field names to consider for completed terms"),
    top: z.number().int().min(1).max(100).optional().describe("Number of auto-completed terms to retrieve"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const indexBatchSchema = z
  .object({
    batch: z
      .object({
        value: z
          .array(
            z
              .object({
                "@search.action": z
                  .enum(["upload", "merge", "mergeOrUpload", "delete"])
                  .optional()
                  .describe("Operation to perform on the document"),
              })
              .passthrough()
          )
          .describe("The actions in the batch"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const autocompleteBodySchema = z
  .object({
    request: z
      .object({
        search: z.string().optional(),
        suggesterName: z.string().optional(),
        autocompleteMode: z.enum(["oneTerm", "twoTerms", "oneTermWithContext"]).optional(),
        filter: z.string().optional(),
        fuzzy: z.boolean().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        searchFields: z.string().optional(),
        top: z.number().int().min(1).max(100).optional(),
      })
      .strict()
      .describe("The definition of the Autocomplete request"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const searchBodySchema = z
  .object({
    request: z
      .object({
        search: z.string().optional(),
        count: z.boolean().optional(),
        facets: stringListSchema.optional(),
        filter: z.string().optional(),
        highlight: z.string().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        orderby: z.string().optional(),
        queryType: z.enum(["simple", "full"]).optional(),
        scoringParameters: stringListSchema.optional(),
        scoringProfile: z.string().optional(),
        searchFields: z.string().optional(),
        searchMode: z.enum(["any", "all"]).optional(),
        select: z.string().optional(),
        skip: z.number().int().min(0).optional(),
        top: z.number().int().min(0).optional(),
      })
      .strict()
      .describe("The definition of the Search request"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const suggestBodySchema = z
  .object({
    request: z
      .object({
        search: z.string().optional(),
        suggesterName: z.string().optional(),
        filter: z.string().optional(),
        fuzzy: z.boolean().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        orderby: z.string().optional(),
        searchFields: z.string().optional(),
        select: z.string().optional(),
        top: z.number().int().min(1).max(100).optional(),
      })
      .strict()
      .describe("The definition of the Suggest request"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const suggestQuerySchema = z
  .object({
    search: z.string().min(1).max(100).describe("The search text to use to suggest documents"),
    suggesterName: z.string().min(1).describe("The name of the suggester defined in the index"),
    filter: z.string().optional().describe("OData expression filtering documents considered for suggestions"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
    orderby: stringListSchema.optional().describe("OData $orderby expressions"),
    searchFields: stringListSchema.optional().describe("Field names to search for the search text"),
    select: stringListSchema.optional().describe("Fields to retrieve"),
    top: z.number().int().min(1).max(100).optional().describe("Number of suggestions to retrieve"),
    apiVersion: apiVersionSchema,
    clientRequestId: clientRequestIdSchema,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "documents_search_get",
      description: "Searches for documents in the index using query parameters.",
      method: "GET",
      path: "/docs",
      operationId: "Documents_SearchGet",
      inputSchema: searchQuerySchema,
      handler: (input) =>
        run(searchQuerySchema, input, async (parsed): Promise<DocumentSearchResult> => {
          const { apiVersion, clientRequestId, ...params } = parsed;
          return client.searchGet(params, { apiVersion, clientRequestId });
        }),
    },
    {
      name: "documents_get",
      description: "Retrieves a document from the index by its key.",
      method: "GET",
      path: "/docs('{key}')",
      operationId: "Documents_Get",
      inputSchema: getDocumentSchema,
      handler: (input) =>
        run(getDocumentSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.getDocument(parsed.key, parsed.selectedFields, {
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "documents_count",
      description: "Queries the number of documents in the index.",
      method: "GET",
      path: "/docs/$count",
      operationId: "Documents_Count",
      inputSchema: countSchema,
      handler: (input) =>
        run(countSchema, input, async (parsed): Promise<number> =>
          client.countDocuments({ apiVersion: parsed.apiVersion, clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "documents_autocomplete_get",
      description: "Autocompletes incomplete query terms based on input text and matching index terms.",
      method: "GET",
      path: "/docs/search.autocomplete",
      operationId: "Documents_AutocompleteGet",
      inputSchema: autocompleteQuerySchema,
      handler: (input) =>
        run(autocompleteQuerySchema, input, async (parsed): Promise<AutocompleteResult> => {
          const { apiVersion, clientRequestId, ...params } = parsed;
          return client.autocompleteGet(params, { apiVersion, clientRequestId });
        }),
    },
    {
      name: "documents_index",
      description: "Sends a batch of document write actions to the index.",
      method: "POST",
      path: "/docs/search.index",
      operationId: "Documents_Index",
      inputSchema: indexBatchSchema,
      handler: (input) =>
        run(indexBatchSchema, input, async (parsed): Promise<DocumentIndexResult> => {
          const batch: IndexBatch = { value: parsed.batch.value };
          return client.indexDocuments(batch, {
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          });
        }),
    },
    {
      name: "documents_autocomplete_post",
      description: "Autocompletes incomplete query terms using a JSON request body.",
      method: "POST",
      path: "/docs/search.post.autocomplete",
      operationId: "Documents_AutocompletePost",
      inputSchema: autocompleteBodySchema,
      handler: (input) =>
        run(autocompleteBodySchema, input, async (parsed): Promise<AutocompleteResult> => {
          const request: AutocompleteRequest = parsed.request;
          return client.autocompletePost(request, {
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          });
        }),
    },
    {
      name: "documents_search_post",
      description: "Searches for documents in the index using a JSON request body.",
      method: "POST",
      path: "/docs/search.post.search",
      operationId: "Documents_SearchPost",
      inputSchema: searchBodySchema,
      handler: (input) =>
        run(searchBodySchema, input, async (parsed): Promise<DocumentSearchResult> => {
          const request: SearchRequest = parsed.request;
          return client.searchPost(request, {
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          });
        }),
    },
    {
      name: "documents_suggest_post",
      description: "Suggests documents in the index that match partial query text using a JSON body.",
      method: "POST",
      path: "/docs/search.post.suggest",
      operationId: "Documents_SuggestPost",
      inputSchema: suggestBodySchema,
      handler: (input) =>
        run(suggestBodySchema, input, async (parsed): Promise<DocumentSuggestResult> => {
          const request: SuggestRequest = parsed.request;
          return client.suggestPost(request, {
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          });
        }),
    },
    {
      name: "documents_suggest_get",
      description: "Suggests documents in the index that match partial query text using query parameters.",
      method: "GET",
      path: "/docs/search.suggest",
      operationId: "Documents_SuggestGet",
      inputSchema: suggestQuerySchema,
      handler: (input) =>
        run(suggestQuerySchema, input, async (parsed): Promise<DocumentSuggestResult> => {
          const { apiVersion, clientRequestId, ...params } = parsed;
          return client.suggestGet(params, { apiVersion, clientRequestId });
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
