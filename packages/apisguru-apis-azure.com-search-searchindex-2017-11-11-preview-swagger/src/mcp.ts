import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteRequest,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Search Index API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchindex-2017-11-11-preview-swagger";
const SERVER_VERSION = "0.0.1";

const stringList = z.array(z.string().min(1)).min(1);

const clientRequestId = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  .optional()
  .describe("Tracking id (UUID) sent as the client-request-id header");

const searchParameters = {
  count: z.boolean().optional().describe("Fetch the total count of results ($count)"),
  facets: stringList.optional().describe("Facet expressions, e.g. [\"category,count:10,sort:count\"]"),
  filter: z.string().optional().describe("OData $filter expression"),
  highlightFields: stringList.optional().describe("Field names used for hit highlights"),
  highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
  highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
  minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
  orderBy: stringList.optional().describe("OData $orderby expressions"),
  queryType: z.enum(["simple", "full"]).optional().describe("Search query syntax"),
  scoringParameters: stringList.optional().describe("Scoring function parameter values (name-values)"),
  scoringProfile: z.string().optional().describe("Scoring profile name used to evaluate match scores"),
  searchFields: stringList.optional().describe("Field names included in the full-text search"),
  searchMode: z.enum(["any", "all"]).optional().describe("Whether any or all terms must match"),
  select: stringList.optional().describe("Fields to retrieve"),
  skip: z.number().int().min(0).optional().describe("Number of results to skip"),
  top: z.number().int().min(1).optional().describe("Number of results to retrieve"),
};

const searchGetSchema = z
  .object({
    searchText: z.string().optional().describe("Full-text search expression; \"*\" matches all documents"),
    clientRequestId,
    ...searchParameters,
  })
  .strict();

const getDocumentSchema = z
  .object({
    key: z.string().min(1).describe("Key of the document to retrieve"),
    selectedFields: stringList.optional().describe("Field names to retrieve"),
    clientRequestId,
  })
  .strict();

const countSchema = z.object({ clientRequestId }).strict();

const autocompleteGetSchema = z
  .object({
    searchText: z.string().min(1).describe("Incomplete term to auto-complete"),
    suggesterName: z.string().min(1).describe("Suggester name from the index definition"),
    autocompleteMode: z
      .enum(["oneTerm", "twoTerms", "oneTermWithContext"])
      .optional()
      .describe("Autocomplete mode; default oneTerm"),
    filter: z.string().optional().describe("OData expression filtering documents used for completions"),
    useFuzzyMatching: z.boolean().optional().describe("Use fuzzy matching; default false"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
    searchFields: stringList.optional().describe("Field names to consider when completing terms"),
    top: z.number().int().min(1).max(100).optional().describe("Number of completed terms to retrieve"),
    clientRequestId,
  })
  .strict();

const indexSchema = z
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
          .catchall(z.unknown())
      )
      .min(1)
      .describe("The actions in the batch"),
    clientRequestId,
  })
  .strict();

const autocompletePostSchema = z
  .object({
    body: z
      .object({
        autocompleteMode: z.enum(["oneTerm", "twoTerms", "oneTermWithContext"]).optional(),
        filter: z.string().optional(),
        fuzzy: z.boolean().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        search: z.string().optional(),
        searchFields: z.string().optional(),
        suggesterName: z.string().optional(),
        top: z.number().int().min(1).max(100).optional(),
      })
      .strict()
      .describe("The definition of the Autocomplete request"),
    clientRequestId,
  })
  .strict();

const searchPostSchema = z
  .object({
    body: z
      .object({
        count: z.boolean().optional(),
        facets: z.array(z.string()).optional(),
        filter: z.string().optional(),
        highlight: z.string().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        orderby: z.string().optional(),
        queryType: z.enum(["simple", "full"]).optional(),
        scoringParameters: z.array(z.string()).optional(),
        scoringProfile: z.string().optional(),
        search: z.string().optional(),
        searchFields: z.string().optional(),
        searchMode: z.enum(["any", "all"]).optional(),
        select: z.string().optional(),
        skip: z.number().int().min(0).optional(),
        top: z.number().int().min(1).optional(),
      })
      .strict()
      .describe("The definition of the Search request"),
    clientRequestId,
  })
  .strict();

const suggestPostSchema = z
  .object({
    body: z
      .object({
        filter: z.string().optional(),
        fuzzy: z.boolean().optional(),
        highlightPostTag: z.string().optional(),
        highlightPreTag: z.string().optional(),
        minimumCoverage: z.number().min(0).max(100).optional(),
        orderby: z.string().optional(),
        search: z.string().optional(),
        searchFields: z.string().optional(),
        select: z.string().optional(),
        suggesterName: z.string().optional(),
        top: z.number().int().min(1).max(100).optional(),
      })
      .strict()
      .describe("The Suggest request"),
    clientRequestId,
  })
  .strict();

const suggestGetSchema = z
  .object({
    searchText: z.string().min(1).max(100).describe("Partial query text to suggest documents for"),
    suggesterName: z.string().min(1).describe("Suggester name from the index definition"),
    filter: z.string().optional().describe("OData expression filtering documents considered for suggestions"),
    useFuzzyMatching: z.boolean().optional().describe("Use fuzzy matching; default false"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().min(0).max(100).optional().describe("Minimum index coverage percentage"),
    orderBy: stringList.optional().describe("OData $orderby expressions"),
    searchFields: stringList.optional().describe("Field names to search for the specified text"),
    select: stringList.optional().describe("Fields to retrieve"),
    top: z.number().int().min(1).max(100).optional().describe("Number of suggestions to retrieve"),
    clientRequestId,
  })
  .strict();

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

function requestOptions(parsed: { clientRequestId?: string }): { clientRequestId?: string } {
  return parsed.clientRequestId === undefined ? {} : { clientRequestId: parsed.clientRequestId };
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
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "documents_search_get",
      description: "Searches for documents in the Azure Search index using GET /docs query parameters.",
      method: "GET",
      path: "/docs",
      operationId: "Documents_SearchGet",
      inputSchema: searchGetSchema,
      handler: (input) =>
        run(searchGetSchema, input, async (parsed) => client.search(parsed, requestOptions(parsed))),
    },
    {
      name: "documents_get",
      description: "Retrieves a single document from the Azure Search index by key via GET /docs('{key}').",
      method: "GET",
      path: "/docs('{key}')",
      operationId: "Documents_Get",
      inputSchema: getDocumentSchema,
      handler: (input) =>
        run(getDocumentSchema, input, async (parsed) =>
          client.getDocument(parsed.key, { selectedFields: parsed.selectedFields }, requestOptions(parsed))
        ),
    },
    {
      name: "documents_count",
      description: "Queries the number of documents in the Azure Search index via GET /docs/$count.",
      method: "GET",
      path: "/docs/$count",
      operationId: "Documents_Count",
      inputSchema: countSchema,
      handler: (input) => run(countSchema, input, async (parsed) => client.count(requestOptions(parsed))),
    },
    {
      name: "documents_autocomplete_get",
      description: "Autocompletes incomplete query terms using GET /docs/search.autocomplete.",
      method: "GET",
      path: "/docs/search.autocomplete",
      operationId: "Documents_AutocompleteGet",
      inputSchema: autocompleteGetSchema,
      handler: (input) =>
        run(autocompleteGetSchema, input, async (parsed) => client.autocomplete(parsed, requestOptions(parsed))),
    },
    {
      name: "documents_index",
      description: "Sends a batch of document write actions (upload, merge, mergeOrUpload, delete) via POST /docs/search.index.",
      method: "POST",
      path: "/docs/search.index",
      operationId: "Documents_Index",
      inputSchema: indexSchema,
      handler: (input) =>
        run(indexSchema, input, async (parsed) =>
          client.index({ value: parsed.value } as IndexBatch, requestOptions(parsed))
        ),
    },
    {
      name: "documents_autocomplete_post",
      description: "Autocompletes incomplete query terms using a JSON body via POST /docs/search.post.autocomplete.",
      method: "POST",
      path: "/docs/search.post.autocomplete",
      operationId: "Documents_AutocompletePost",
      inputSchema: autocompletePostSchema,
      handler: (input) =>
        run(autocompletePostSchema, input, async (parsed) =>
          client.autocompletePost(parsed.body as AutocompleteRequest, requestOptions(parsed))
        ),
    },
    {
      name: "documents_search_post",
      description: "Searches for documents in the Azure Search index using a JSON body via POST /docs/search.post.search.",
      method: "POST",
      path: "/docs/search.post.search",
      operationId: "Documents_SearchPost",
      inputSchema: searchPostSchema,
      handler: (input) =>
        run(searchPostSchema, input, async (parsed) =>
          client.searchPost(parsed.body as SearchRequest, requestOptions(parsed))
        ),
    },
    {
      name: "documents_suggest_post",
      description: "Suggests documents matching partial input using a JSON body via POST /docs/search.post.suggest.",
      method: "POST",
      path: "/docs/search.post.suggest",
      operationId: "Documents_SuggestPost",
      inputSchema: suggestPostSchema,
      handler: (input) =>
        run(suggestPostSchema, input, async (parsed) =>
          client.suggestPost(parsed.body as SuggestRequest, requestOptions(parsed))
        ),
    },
    {
      name: "documents_suggest_get",
      description: "Suggests documents matching partial input using GET /docs/search.suggest query parameters.",
      method: "GET",
      path: "/docs/search.suggest",
      operationId: "Documents_SuggestGet",
      inputSchema: suggestGetSchema,
      handler: (input) =>
        run(suggestGetSchema, input, async (parsed) => client.suggest(parsed, requestOptions(parsed))),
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
