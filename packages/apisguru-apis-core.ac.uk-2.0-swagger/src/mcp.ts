import { z } from "zod";
import { ApiError, CoreClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the CORE API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Boolean flags shared by the metadata-rich article operations. */
interface MetadataFlags {
  metadata?: boolean;
  fulltext?: boolean;
  citations?: boolean;
  similar?: boolean;
  duplicate?: boolean;
  urls?: boolean;
  faithfulMetadata?: boolean;
}

/** Boolean flags shared by the repository operations. */
interface RepositoryFlags {
  stats?: boolean;
  depositHistory?: boolean;
  depositHistoryCumulative?: boolean;
}

/** Pagination fields accepted by the paged GET operations. */
interface PageFlags {
  page?: number;
  pageSize?: number;
}

const SERVER_NAME = "apisguru-apis-core.ac.uk-2.0-swagger";
const SERVER_VERSION = "0.0.1";

const metadataFields = {
  metadata: z.boolean().optional().describe("Retrieve the full metadata instead of only identifiers"),
  fulltext: z.boolean().optional().describe("Retrieve the full text"),
  citations: z.boolean().optional().describe("Retrieve citations found in the record"),
  similar: z.boolean().optional().describe("Retrieve a list of similar records"),
  duplicate: z.boolean().optional().describe("Retrieve identifiers of other versions"),
  urls: z.boolean().optional().describe("Retrieve download URLs"),
  faithfulMetadata: z.boolean().optional().describe("Retrieve the raw XML metadata from the repository"),
};

const repositoryFields = {
  stats: z.boolean().optional().describe("Retrieve statistics about the repository"),
  depositHistory: z.boolean().optional().describe("Retrieve the deposit history over time"),
  depositHistoryCumulative: z.boolean().optional().describe("Retrieve the cumulative deposit history"),
};

const pageFields = {
  page: z.number().int().min(1).max(100).optional().describe("Page of results, 1 to 100 (default 1)"),
  pageSize: z.number().int().min(10).max(100).optional().describe("Results per page, 10 to 100 (default 10)"),
};

const coreIdNumber = z.number().int().describe("CORE ID of the article");
const coreIdString = z.string().min(1).describe("CORE ID of the article as a string");
const queryString = z.string().min(1).describe("Search query, supports Elasticsearch query-string syntax");

const searchRequestSchema = z
  .object({
    query: z.string().min(1).describe("Search query"),
    page: z.number().int().min(1).max(100).optional().describe("Page of results, 1 to 100"),
    pageSize: z.number().int().min(10).max(100).optional().describe("Results per page, 10 to 100"),
  })
  .strict();

const searchRequests = z
  .array(searchRequestSchema)
  .min(1)
  .describe("JSON array with search queries and pagination parameters (up to 100)");

const dedupSchema = z
  .object({
    doi: z.string().min(1).optional().describe("DOI for which duplicates are identified"),
    title: z.string().min(1).optional().describe("Title to match when looking for duplicate articles"),
    year: z.string().min(1).optional().describe("Publication year, only useful together with title"),
    description: z.string().min(1).optional().describe("Abstract used to find duplicates, only with title"),
    fulltext: z.string().min(1).optional().describe("Full text used to find duplicates"),
    identifier: z.string().min(1).optional().describe("Article identifier used to find duplicates"),
    repositoryId: z.string().min(1).optional().describe("Restrict the duplicate search to a repository id"),
  })
  .strict();

const getArticlesBatchSchema = z
  .object({
    ids: z.array(z.number().int()).min(1).describe("CORE IDs of the articles to fetch"),
    ...metadataFields,
  })
  .strict();

const getArticleSchema = z.object({ coreId: coreIdNumber, ...metadataFields }).strict();

const pdfSchema = z.object({ coreId: coreIdString }).strict();

const historySchema = z.object({ coreId: coreIdString, ...pageFields }).strict();

const searchArticlesBatchSchema = z.object({ requests: searchRequests, ...metadataFields }).strict();

const searchArticlesSchema = z.object({ query: queryString, ...pageFields, ...metadataFields }).strict();

const similarSchema = z
  .object({
    text: z.string().min(1).describe("Text the similar articles are calculated on"),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum number of similar articles, 1 to 100"),
    ...metadataFields,
  })
  .strict();

const journalIssnsSchema = z
  .array(z.string().min(1))
  .min(1)
  .describe("JSON array with ISSNs of the journals to fetch");

const journalIssnSchema = z.object({ issn: z.string().min(1).describe("ISSN identifier of the journal") }).strict();

const journalSearchBatchSchema = z.object({ requests: searchRequests }).strict();

const journalSearchSchema = z.object({ query: queryString, ...pageFields }).strict();

const getRepositoriesBatchSchema = z
  .object({
    ids: z.array(z.number().int()).min(1).describe("CORE repository IDs to fetch (up to 100)"),
    ...repositoryFields,
  })
  .strict();

const getRepositorySchema = z
  .object({ repositoryId: z.number().int().describe("CORE repository ID"), ...repositoryFields })
  .strict();

const searchRepositoriesBatchSchema = z.object({ requests: searchRequests, ...repositoryFields }).strict();

const searchRepositoriesSchema = z
  .object({
    query: queryString,
    ...pageFields,
    ...repositoryFields,
  })
  .strict();

const searchAllBatchSchema = z.object({ requests: searchRequests }).strict();

const searchAllSchema = z.object({ query: queryString, ...pageFields }).strict();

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

function metadataOf(parsed: MetadataFlags): MetadataFlags {
  return {
    metadata: parsed.metadata,
    fulltext: parsed.fulltext,
    citations: parsed.citations,
    similar: parsed.similar,
    duplicate: parsed.duplicate,
    urls: parsed.urls,
    faithfulMetadata: parsed.faithfulMetadata,
  };
}

function repositoryOf(parsed: RepositoryFlags): RepositoryFlags {
  return {
    stats: parsed.stats,
    depositHistory: parsed.depositHistory,
    depositHistoryCumulative: parsed.depositHistoryCumulative,
  };
}

function pageOf(parsed: PageFlags): PageFlags {
  return { page: parsed.page, pageSize: parsed.pageSize };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CoreClient): readonly McpTool[] {
  return [
    {
      name: "near_duplicate_articles",
      description:
        "Find near duplicate articles by DOI, title/year/abstract, fulltext, identifier or repository id (POST /articles/dedup).",
      method: "POST",
      path: "/articles/dedup",
      operationId: "nearDuplicateArticles",
      inputSchema: dedupSchema,
      handler: (input) => run(dedupSchema, input, (parsed) => client.nearDuplicateArticles(parsed)),
    },
    {
      name: "get_articles_by_ids",
      description:
        "Batch retrieve articles by CORE ID; the response order follows the request order (POST /articles/get).",
      method: "POST",
      path: "/articles/get",
      operationId: "getArticleByCoreIdBatch",
      inputSchema: getArticlesBatchSchema,
      handler: (input) =>
        run(getArticlesBatchSchema, input, (parsed) =>
          client.getArticleByCoreIdBatch({ ids: parsed.ids, ...metadataOf(parsed) })
        ),
    },
    {
      name: "get_article",
      description: "Retrieve a single article by CORE ID (GET /articles/get/{coreId}).",
      method: "GET",
      path: "/articles/get/{coreId}",
      operationId: "getArticleByCoreId",
      inputSchema: getArticleSchema,
      handler: (input) =>
        run(getArticleSchema, input, (parsed) =>
          client.getArticleByCoreId(parsed.coreId, metadataOf(parsed))
        ),
    },
    {
      name: "get_article_pdf",
      description: "Download the fulltext PDF of an article by CORE ID (GET /articles/get/{coreId}/download/pdf).",
      method: "GET",
      path: "/articles/get/{coreId}/download/pdf",
      operationId: "getArticlePdfByCoreId",
      inputSchema: pdfSchema,
      handler: (input) =>
        run(pdfSchema, input, async (parsed) => {
          const response = await client.getArticlePdfByCoreId(parsed.coreId);
          return {
            status: response.status,
            contentType: response.headers.get("Content-Type"),
            bytes: (await response.arrayBuffer()).byteLength,
          };
        }),
    },
    {
      name: "get_article_history",
      description: "List every historical version of an article, newest first (GET /articles/get/{coreId}/history).",
      method: "GET",
      path: "/articles/get/{coreId}/history",
      operationId: "getArticleHistoryByCoreId",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, (parsed) => client.getArticleHistoryByCoreId(parsed.coreId, pageOf(parsed))),
    },
    {
      name: "search_articles_batch",
      description: "Batch search through all article fields, one result per query (POST /articles/search).",
      method: "POST",
      path: "/articles/search",
      operationId: "searchArticlesBatch",
      inputSchema: searchArticlesBatchSchema,
      handler: (input) =>
        run(searchArticlesBatchSchema, input, (parsed) =>
          client.searchArticlesBatch({ requests: parsed.requests, ...metadataOf(parsed) })
        ),
    },
    {
      name: "search_articles",
      description: "Search through all article fields and return paged results (GET /articles/search/{query}).",
      method: "GET",
      path: "/articles/search/{query}",
      operationId: "searchArticles",
      inputSchema: searchArticlesSchema,
      handler: (input) =>
        run(searchArticlesSchema, input, (parsed) =>
          client.searchArticles(parsed.query, { ...pageOf(parsed), ...metadataOf(parsed) })
        ),
    },
    {
      name: "similar_articles",
      description: "Retrieve articles similar to a text, most similar first (POST /articles/similar).",
      method: "POST",
      path: "/articles/similar",
      operationId: "similarArticles",
      inputSchema: similarSchema,
      handler: (input) =>
        run(similarSchema, input, (parsed) =>
          client.similarArticles({ text: parsed.text, limit: parsed.limit, ...metadataOf(parsed) })
        ),
    },
    {
      name: "get_journals_by_issn",
      description: "Batch retrieve journals by ISSN (POST /journals/get).",
      method: "POST",
      path: "/journals/get",
      operationId: "getJournalByIssnBatch",
      inputSchema: journalIssnsSchema,
      handler: (input) => run(journalIssnsSchema, input, (parsed) => client.getJournalByIssnBatch(parsed)),
    },
    {
      name: "get_journal",
      description: "Retrieve a single journal by ISSN (GET /journals/get/{issn}).",
      method: "GET",
      path: "/journals/get/{issn}",
      operationId: "getJournalByIssn",
      inputSchema: journalIssnSchema,
      handler: (input) => run(journalIssnSchema, input, (parsed) => client.getJournalByIssn(parsed.issn)),
    },
    {
      name: "search_journals_batch",
      description: "Batch search through all journal fields (POST /journals/search).",
      method: "POST",
      path: "/journals/search",
      operationId: "searchJournalsBatch",
      inputSchema: journalSearchBatchSchema,
      handler: (input) =>
        run(journalSearchBatchSchema, input, (parsed) => client.searchJournalsBatch(parsed.requests)),
    },
    {
      name: "search_journals",
      description: "Search through all journal fields with pagination (GET /journals/search/{query}).",
      method: "GET",
      path: "/journals/search/{query}",
      operationId: "searchJournals",
      inputSchema: journalSearchSchema,
      handler: (input) =>
        run(journalSearchSchema, input, (parsed) => client.searchJournals(parsed.query, pageOf(parsed))),
    },
    {
      name: "get_repositories_by_ids",
      description: "Batch retrieve repositories by CORE repository ID (POST /repositories/get).",
      method: "POST",
      path: "/repositories/get",
      operationId: "getRepositoryByIdBatch",
      inputSchema: getRepositoriesBatchSchema,
      handler: (input) =>
        run(getRepositoriesBatchSchema, input, (parsed) =>
          client.getRepositoryByIdBatch({ ids: parsed.ids, ...repositoryOf(parsed) })
        ),
    },
    {
      name: "get_repository",
      description: "Retrieve a single repository by CORE repository ID (GET /repositories/get/{repositoryId}).",
      method: "GET",
      path: "/repositories/get/{repositoryId}",
      operationId: "getRepositoryById",
      inputSchema: getRepositorySchema,
      handler: (input) =>
        run(getRepositorySchema, input, (parsed) =>
          client.getRepositoryById(parsed.repositoryId, repositoryOf(parsed))
        ),
    },
    {
      name: "search_repositories_batch",
      description: "Batch search through all repository fields (POST /repositories/search).",
      method: "POST",
      path: "/repositories/search",
      operationId: "searchRepositoriesBatch",
      inputSchema: searchRepositoriesBatchSchema,
      handler: (input) =>
        run(searchRepositoriesBatchSchema, input, (parsed) =>
          client.searchRepositoriesBatch({ requests: parsed.requests, ...repositoryOf(parsed) })
        ),
    },
    {
      name: "search_repositories",
      description: "Search through all repository fields with pagination (GET /repositories/search/{query}).",
      method: "GET",
      path: "/repositories/search/{query}",
      operationId: "searchRepositories",
      inputSchema: searchRepositoriesSchema,
      handler: (input) =>
        run(searchRepositoriesSchema, input, (parsed) =>
          client.searchRepositories(parsed.query, { ...pageOf(parsed), ...repositoryOf(parsed) })
        ),
    },
    {
      name: "search_all_batch",
      description: "Batch search across every resource type; results carry the resource type and id (POST /search).",
      method: "POST",
      path: "/search",
      operationId: "searchAllBatch",
      inputSchema: searchAllBatchSchema,
      handler: (input) => run(searchAllBatchSchema, input, (parsed) => client.searchAllBatch(parsed.requests)),
    },
    {
      name: "search_all",
      description: "Search across every resource type with pagination (GET /search/{query}).",
      method: "GET",
      path: "/search/{query}",
      operationId: "searchAll",
      inputSchema: searchAllSchema,
      handler: (input) => run(searchAllSchema, input, (parsed) => client.searchAll(parsed.query, pageOf(parsed))),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CoreClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CoreClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CoreClient());

export type { ClientOptions };
