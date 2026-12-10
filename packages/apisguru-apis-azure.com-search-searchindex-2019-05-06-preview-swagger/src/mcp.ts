import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteMode,
  type AutocompleteResult,
  type ClientOptions,
  type DocumentIndexResult,
  type DocumentSearchResult,
  type DocumentSuggestResult,
  type QueryType,
  type SearchDocument,
  type SearchMode,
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

/** Semantic MCP server exposing every operation of the search index API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SEARCH_PATH = "/docs";
const GET_DOCUMENT_PATH = "/docs('{key}')";
const COUNT_PATH = "/docs/$count";
const AUTOCOMPLETE_GET_PATH = "/docs/search.autocomplete";
const INDEX_PATH = "/docs/search.index";
const AUTOCOMPLETE_POST_PATH = "/docs/search.post.autocomplete";
const SEARCH_POST_PATH = "/docs/search.post.search";
const SUGGEST_POST_PATH = "/docs/search.post.suggest";
const SUGGEST_GET_PATH = "/docs/search.suggest";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, e.g. 2019-05-06-Preview");

const clientRequestIdSchema = z
  .string()
  .optional()
  .describe("Tracking ID (UUID) sent with the request to help with debugging");

const queryTypeSchema = z
  .enum(["simple", "full"])
  .optional()
  .describe("Query syntax: 'simple' (default) or 'full' for the Lucene syntax");

const searchModeSchema = z
  .enum(["any", "all"])
  .optional()
  .describe("Whether any or all of the search terms must be matched");

const autocompleteModeSchema = z
  .enum(["oneTerm", "twoTerms", "oneTermWithContext"])
  .optional()
  .describe("Autocomplete mode: one term, two terms (shingles) or one term with context");

const stringListSchema = z.array(z.string()).optional();

const commonShape = {
  apiVersion: apiVersionSchema,
  clientRequestId: clientRequestIdSchema,
};

const searchGetSchema = z
  .object({
    search: z.string().optional().describe("Full-text query expression; '*' or omitted matches all documents"),
    count: z.boolean().optional().describe("Whether to fetch the total count of results"),
    facet: stringListSchema.describe("Facet expressions to apply to the query"),
    filter: z.string().optional().describe("The OData $filter expression"),
    highlight: stringListSchema.describe("Field names used for hit highlights"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    orderby: stringListSchema.describe("OData $orderby expressions"),
    queryType: queryTypeSchema,
    scoringParameter: stringListSchema.describe("Scoring function parameters formatted name-values"),
    scoringProfile: z.string().optional().describe("Name of the scoring profile"),
    searchFields: stringListSchema.describe("Field names to scope the full-text search"),
    searchMode: searchModeSchema,
    select: stringListSchema.describe("Fields to retrieve"),
    skip: z.number().int().optional().describe("Number of search results to skip"),
    top: z.number().int().optional().describe("Number of search results to retrieve"),
    ...commonShape,
  })
  .strict();

const getDocumentSchema = z
  .object({
    key: z.string().min(1).describe("The key of the document to retrieve"),
    select: stringListSchema.describe("Field names to retrieve"),
    ...commonShape,
  })
  .strict();

const countSchema = z.object({ ...commonShape }).strict();

const autocompleteGetSchema = z
  .object({
    search: z.string().min(1).describe("The incomplete term which should be auto-completed"),
    suggesterName: z.string().min(1).describe("The name of the suggester defined in the index"),
    autocompleteMode: autocompleteModeSchema,
    filter: z.string().optional().describe("OData expression filtering documents used for completion"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    searchFields: stringListSchema.describe("Field names to consider when completing terms"),
    top: z.number().int().optional().describe("Number of auto-completed terms to retrieve"),
    ...commonShape,
  })
  .strict();

const indexActionSchema = z
  .object({
    "@search.action": z.enum(["upload", "merge", "mergeOrUpload", "delete"]),
  })
  .passthrough()
  .describe("An index action operating on a single document");

const indexSchema = z
  .object({
    body: z
      .object({ value: z.array(indexActionSchema).min(1).describe("The actions in the batch") })
      .strict()
      .describe("The batch of index actions"),
    ...commonShape,
  })
  .strict();

const autocompleteRequestSchema = z
  .object({
    search: z.string().optional().describe("The search text on which to base autocomplete results"),
    autocompleteMode: autocompleteModeSchema,
    filter: z.string().optional().describe("OData expression filtering documents used for completion"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    searchFields: z.string().optional().describe("Comma-separated list of field names to consider"),
    suggesterName: z.string().optional().describe("The name of the suggester defined in the index"),
    top: z.number().int().optional().describe("Number of auto-completed terms to retrieve"),
  })
  .strict();

const searchRequestSchema = z
  .object({
    search: z.string().optional().describe("Full-text query expression"),
    count: z.boolean().optional().describe("Whether to fetch the total count of results"),
    facets: stringListSchema.describe("Facet expressions to apply to the query"),
    filter: z.string().optional().describe("The OData $filter expression"),
    highlight: z.string().optional().describe("Comma-separated list of field names for hit highlights"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    orderby: z.string().optional().describe("Comma-separated list of OData $orderby expressions"),
    queryType: queryTypeSchema,
    scoringParameters: stringListSchema.describe("Scoring function parameters formatted name-values"),
    scoringProfile: z.string().optional().describe("Name of the scoring profile"),
    searchFields: z.string().optional().describe("Comma-separated list of field names to scope the search"),
    searchMode: searchModeSchema,
    select: z.string().optional().describe("Comma-separated list of fields to retrieve"),
    skip: z.number().int().optional().describe("Number of search results to skip"),
    top: z.number().int().optional().describe("Number of search results to retrieve"),
  })
  .strict();

const suggestRequestSchema = z
  .object({
    filter: z.string().optional().describe("OData expression filtering candidate documents"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    orderby: z.string().optional().describe("Comma-separated list of OData $orderby expressions"),
    search: z.string().optional().describe("The search text used to suggest documents"),
    searchFields: z.string().optional().describe("Comma-separated list of field names to search"),
    select: z.string().optional().describe("Comma-separated list of fields to retrieve"),
    suggesterName: z.string().optional().describe("The name of the suggester defined in the index"),
    top: z.number().int().optional().describe("Number of suggestions to retrieve"),
  })
  .strict();

const autocompletePostSchema = z
  .object({
    body: autocompleteRequestSchema.describe("The definition of the Autocomplete request"),
    ...commonShape,
  })
  .strict();

const searchPostSchema = z
  .object({
    body: searchRequestSchema.describe("The definition of the Search request"),
    ...commonShape,
  })
  .strict();

const suggestPostSchema = z
  .object({
    body: suggestRequestSchema.describe("The Suggest request"),
    ...commonShape,
  })
  .strict();

const suggestGetSchema = z
  .object({
    search: z.string().min(1).describe("The search text to use to suggest documents"),
    suggesterName: z.string().min(1).describe("The name of the suggester defined in the index"),
    filter: z.string().optional().describe("OData expression filtering candidate documents"),
    fuzzy: z.boolean().optional().describe("Whether to use fuzzy matching"),
    highlightPostTag: z.string().optional().describe("Tag appended to hit highlights"),
    highlightPreTag: z.string().optional().describe("Tag prepended to hit highlights"),
    minimumCoverage: z.number().optional().describe("Percentage of the index that must be covered for success"),
    orderby: stringListSchema.describe("OData $orderby expressions"),
    searchFields: stringListSchema.describe("Field names to search for the given text"),
    select: stringListSchema.describe("Fields to retrieve"),
    top: z.number().int().optional().describe("Number of suggestions to retrieve"),
    ...commonShape,
  })
  .strict();

type SearchGetInput = z.infer<typeof searchGetSchema>;
type GetDocumentInput = z.infer<typeof getDocumentSchema>;
type CountInput = z.infer<typeof countSchema>;
type AutocompleteGetInput = z.infer<typeof autocompleteGetSchema>;
type IndexInput = z.infer<typeof indexSchema>;
type AutocompletePostInput = z.infer<typeof autocompletePostSchema>;
type SearchPostInput = z.infer<typeof searchPostSchema>;
type SuggestPostInput = z.infer<typeof suggestPostSchema>;
type SuggestGetInput = z.infer<typeof suggestGetSchema>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "search_documents",
      description: `Searches for documents in the index with GET ${SEARCH_PATH}.`,
      method: "GET",
      path: SEARCH_PATH,
      operationId: "Documents_SearchGet",
      inputSchema: searchGetSchema,
      handler: (input) =>
        run(searchGetSchema, input, async (parsed: SearchGetInput): Promise<DocumentSearchResult> =>
          client.searchDocuments({ ...parsed })
        ),
    },
    {
      name: "get_document",
      description: `Retrieves a document from the index with GET ${GET_DOCUMENT_PATH}.`,
      method: "GET",
      path: GET_DOCUMENT_PATH,
      operationId: "Documents_Get",
      inputSchema: getDocumentSchema,
      handler: (input) =>
        run(getDocumentSchema, input, async (parsed: GetDocumentInput): Promise<SearchDocument> =>
          client.getDocument({ ...parsed })
        ),
    },
    {
      name: "count_documents",
      description: `Queries the number of documents in the index with GET ${COUNT_PATH}.`,
      method: "GET",
      path: COUNT_PATH,
      operationId: "Documents_Count",
      inputSchema: countSchema,
      handler: (input) =>
        run(countSchema, input, async (parsed: CountInput): Promise<number> =>
          client.countDocuments({ ...parsed })
        ),
    },
    {
      name: "autocomplete_get",
      description: `Autocompletes incomplete query terms with GET ${AUTOCOMPLETE_GET_PATH}.`,
      method: "GET",
      path: AUTOCOMPLETE_GET_PATH,
      operationId: "Documents_AutocompleteGet",
      inputSchema: autocompleteGetSchema,
      handler: (input) =>
        run(
          autocompleteGetSchema,
          input,
          async (parsed: AutocompleteGetInput): Promise<AutocompleteResult> =>
            client.autocompleteGet({
              ...parsed,
              autocompleteMode: parsed.autocompleteMode as AutocompleteMode | undefined,
            })
        ),
    },
    {
      name: "index_documents",
      description: `Sends a batch of document write actions with POST ${INDEX_PATH}.`,
      method: "POST",
      path: INDEX_PATH,
      operationId: "Documents_Index",
      inputSchema: indexSchema,
      handler: (input) =>
        run(indexSchema, input, async (parsed: IndexInput): Promise<DocumentIndexResult> =>
          client.indexDocuments({
            body: {
              value: parsed.body.value.map((action) => ({
                ...action,
                "@search.action": action["@search.action"],
              })),
            },
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "autocomplete_post",
      description: `Autocompletes incomplete query terms with POST ${AUTOCOMPLETE_POST_PATH}.`,
      method: "POST",
      path: AUTOCOMPLETE_POST_PATH,
      operationId: "Documents_AutocompletePost",
      inputSchema: autocompletePostSchema,
      handler: (input) =>
        run(
          autocompletePostSchema,
          input,
          async (parsed: AutocompletePostInput): Promise<AutocompleteResult> =>
            client.autocompletePost({
              body: {
                ...parsed.body,
                autocompleteMode: parsed.body.autocompleteMode as AutocompleteMode | undefined,
              },
              apiVersion: parsed.apiVersion,
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "search_post",
      description: `Searches for documents with POST ${SEARCH_POST_PATH}.`,
      method: "POST",
      path: SEARCH_POST_PATH,
      operationId: "Documents_SearchPost",
      inputSchema: searchPostSchema,
      handler: (input) =>
        run(searchPostSchema, input, async (parsed: SearchPostInput): Promise<DocumentSearchResult> =>
          client.searchPost({
            body: {
              ...parsed.body,
              queryType: parsed.body.queryType as QueryType | undefined,
              searchMode: parsed.body.searchMode as SearchMode | undefined,
            },
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "suggest_post",
      description: `Suggests documents with POST ${SUGGEST_POST_PATH}.`,
      method: "POST",
      path: SUGGEST_POST_PATH,
      operationId: "Documents_SuggestPost",
      inputSchema: suggestPostSchema,
      handler: (input) =>
        run(suggestPostSchema, input, async (parsed: SuggestPostInput): Promise<DocumentSuggestResult> =>
          client.suggestPost({
            body: { ...parsed.body },
            apiVersion: parsed.apiVersion,
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "suggest_get",
      description: `Suggests documents matching partial text with GET ${SUGGEST_GET_PATH}.`,
      method: "GET",
      path: SUGGEST_GET_PATH,
      operationId: "Documents_SuggestGet",
      inputSchema: suggestGetSchema,
      handler: (input) =>
        run(suggestGetSchema, input, async (parsed: SuggestGetInput): Promise<DocumentSuggestResult> =>
          client.suggestGet({ ...parsed })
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
