import { z } from "zod";
import {
  ApiError,
  NytClient,
  type ArticleSearchParams,
  type ArticleSearchResponse,
  type Doc,
  type FacetField,
  type SortOrder,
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

/** Semantic MCP server exposing every operation of the Article Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-article_search-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const dateSchema = z
  .string()
  .regex(/^\d{8}$/, "expected YYYYMMDD")
  .optional()
  .describe("Publication date filter in YYYYMMDD format");

const articleSearchInputSchema = z
  .object({
    q: z
      .string()
      .min(1)
      .optional()
      .describe("Search query term, matched on article body, headline and byline"),
    fq: z
      .string()
      .min(1)
      .optional()
      .describe("Filtered query using standard Lucene syntax, e.g. section_name:(\"Sports\")"),
    beginDate: dateSchema,
    endDate: dateSchema,
    sort: z
      .enum(["newest", "oldest"])
      .optional()
      .describe("Sort results by publication date instead of query relevance"),
    fl: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited list of fields to include in each returned document"),
    hl: z
      .boolean()
      .optional()
      .describe("Highlight the query term in the headline and lead paragraph fields"),
    page: z
      .number()
      .int()
      .min(0)
      .max(10)
      .optional()
      .describe("Result page index; page 0 holds records 0-9, page 1 holds records 10-19"),
    facetField: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited facet fields: section_name, document_type, type_of_material, source, day_of_week"),
    facetFilter: z
      .boolean()
      .optional()
      .describe("Restrict facet counts to the results matching the applied filters"),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("NYT developer API key, sent as the api-key query parameter"),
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
export function createMcpTools(client: NytClient): readonly McpTool[] {
  return [
    {
      name: "article_search",
      description:
        "Search New York Times articles published from September 18, 1851 to today, returning headlines, abstracts, lead paragraphs, multimedia links and other article metadata (GET /articlesearch.json).",
      method: "GET",
      path: "/articlesearch.json",
      operationId: "articleSearch",
      inputSchema: articleSearchInputSchema,
      handler: (input) =>
        run(
          articleSearchInputSchema,
          input,
          async (parsed): Promise<ArticleSearchResponse> => {
            const params: ArticleSearchParams = {
              q: parsed.q,
              fq: parsed.fq,
              beginDate: parsed.beginDate,
              endDate: parsed.endDate,
              sort: parsed.sort as SortOrder | undefined,
              fl: parsed.fl,
              hl: parsed.hl,
              page: parsed.page,
              facetField: parsed.facetField as FacetField | string | undefined,
              facetFilter: parsed.facetFilter,
              apiKey: parsed.apiKey,
            };
            return client.articleSearch(params);
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NytClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NytClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NytClient());

export type { Doc, FacetField, SortOrder };
