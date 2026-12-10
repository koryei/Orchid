import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type NewsAnswer,
  type NewsArticle,
  type NewsTopic,
  type TrendingTopicsAnswer,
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

/** Semantic MCP server exposing every operation of the News Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const countryCode = z
  .string()
  .length(2)
  .optional()
  .describe("Two-character country code where the results come from, e.g. US");

const count = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of news articles to return (default 10, maximum 100)");

const market = z
  .string()
  .min(2)
  .max(20)
  .optional()
  .describe("Market where the results come from in <language>-<country> form, e.g. en-US");

const offset = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Zero-based offset of the first news article to return (default 0)");

const originalImage = z
  .boolean()
  .optional()
  .describe("Return the original article image URL instead of a thumbnail URL");

const safeSearch = z
  .enum(["Off", "Moderate", "Strict"])
  .optional()
  .describe("Adult-content filter applied to the returned news articles");

const setLang = z
  .string()
  .min(2)
  .max(10)
  .optional()
  .describe("User interface language as an ISO 639-1 two-letter code, e.g. en");

const textDecorations = z
  .boolean()
  .optional()
  .describe("Whether display strings contain hit-highlighting decoration markers");

const textFormat = z
  .enum(["Raw", "Html"])
  .optional()
  .describe("Marker format used for text decorations: Raw Unicode or HTML tags");

const accept = z
  .string()
  .min(1)
  .optional()
  .describe("Response media type; application/json (default) or application/ld+json for JSON-LD");

const acceptLanguage = z
  .string()
  .min(2)
  .optional()
  .describe("Comma-delimited user interface language list in decreasing order of preference");

const userAgent = z.string().min(1).optional().describe("User agent originating the request");

const clientId = z
  .string()
  .min(1)
  .optional()
  .describe("Bing client identifier persisted across requests for one user and device");

const clientIp = z
  .string()
  .min(3)
  .optional()
  .describe("IPv4 or IPv6 address of the client device used to discover the user's location");

const location = z
  .string()
  .min(1)
  .optional()
  .describe("Semicolon-delimited key:value client location description (lat, long, re)");

const commonShape = {
  cc: countryCode,
  count,
  mkt: market,
  offset,
  originalImg: originalImage,
  safeSearch,
  setLang,
  textDecorations,
  textFormat,
  accept,
  acceptLanguage,
  userAgent,
  clientId,
  clientIp,
  location,
};

const categoryInputSchema = z
  .object({
    ...commonShape,
    category: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Article category to return, e.g. sports or entertainment"),
    headlineCount: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Number of headline articles to return (default 12)"),
  })
  .strict();

const searchInputSchema = z
  .object({
    ...commonShape,
    q: z
      .string()
      .min(1)
      .max(2_000)
      .describe("The user's search query string; supports Bing advanced operators"),
    freshness: z
      .enum(["Day", "Week", "Month"])
      .optional()
      .describe("Filter news by the date and time Bing discovered it"),
    sortBy: z.string().min(1).max(50).optional().describe("Order of the returned news, e.g. Date"),
  })
  .strict();

const trendingInputSchema = z
  .object({
    ...commonShape,
    since: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Unix epoch time used to select trending topics discovered on or after it"),
    sortBy: z
      .string()
      .min(1)
      .max(50)
      .optional()
      .describe("Order of the returned trending topics, e.g. Date"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "news_category",
      description:
        "Return top news articles by category (or headline articles when no category is given) from the Microsoft News Category API (GET /news).",
      method: "GET",
      path: "/news",
      operationId: "News_Category",
      inputSchema: categoryInputSchema,
      handler: (input) =>
        run(categoryInputSchema, input, async (parsed): Promise<NewsAnswer> =>
          client.getNewsCategory(parsed)
        ),
    },
    {
      name: "news_search",
      description:
        "Send a search query to Bing and return the news articles that are relevant to it, with paging, market and freshness filters (GET /news/search).",
      method: "GET",
      path: "/news/search",
      operationId: "News_Search",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, async (parsed): Promise<NewsAnswer> => client.searchNews(parsed)),
    },
    {
      name: "news_trending_topics",
      description:
        "Return the news topics that are currently trending on Bing, optionally filtered by the epoch time they were discovered (GET /news/trendingtopics).",
      method: "GET",
      path: "/news/trendingtopics",
      operationId: "News_Trending",
      inputSchema: trendingInputSchema,
      handler: (input) =>
        run(trendingInputSchema, input, async (parsed): Promise<TrendingTopicsAnswer> =>
          client.getTrendingTopics(parsed)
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

export type { NewsAnswer, NewsArticle, NewsTopic, TrendingTopicsAnswer };
