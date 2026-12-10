import { z } from "zod";
import { ApiError, BooksClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the NYT Books API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-books_api-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const formatSchema = z
  .enum(["json", "jsonp"])
  .describe("Response format of the {format} path parameter (json or jsonp)");

const sortOrderSchema = z.enum(["ASC", "DESC"]).describe("Sort direction of the result set");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .describe("Calendar date in YYYY-MM-DD form");

const listSchema = z
  .string()
  .min(1)
  .describe("Times best-seller list name, hyphen-separated (e.g. hardcover-fiction)");

const bestSellerListSchema = z
  .object({
    format: formatSchema,
    list: listSchema.optional(),
    weeksOnList: z.number().int().min(0).optional().describe("Weeks the best seller has been on the list"),
    bestsellersDate: dateSchema.optional().describe("Week-ending date of the sales reflected"),
    date: dateSchema.optional().describe("Date the best-seller list was published"),
    isbn: z.string().min(1).optional().describe("ISBN, 10 or 13 digits"),
    publishedDate: dateSchema.optional().describe("Publication date of the list"),
    rank: z.number().int().min(1).optional().describe("Rank on the list"),
    rankLastWeek: z.number().int().min(0).optional().describe("Rank one week prior"),
    offset: z.number().int().min(0).multipleOf(20).optional().describe("Starting offset of the result set"),
    sortOrder: sortOrderSchema.optional(),
  })
  .strict();

const historySchema = z
  .object({
    ageGroup: z.string().min(1).optional().describe("Target age group of the best seller"),
    author: z.string().min(1).optional().describe("Author name of the best seller"),
    contributor: z.string().min(1).optional().describe("Any contributor, including illustrators"),
    isbn: z.string().min(1).optional().describe("One or more semicolon-separated ISBNs"),
    price: z.string().min(1).optional().describe("Publisher list price, including decimal point"),
    publisher: z.string().min(1).optional().describe("Standardized publisher name"),
    title: z.string().min(1).optional().describe("Full or partial book title"),
  })
  .strict();

const listNamesSchema = z
  .object({
    format: formatSchema,
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  })
  .strict();

const overviewSchema = z
  .object({
    format: formatSchema,
    publishedDate: dateSchema.optional().describe("Best-seller list publication date"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  })
  .strict();

const datedListSchema = z
  .object({
    date: dateSchema.describe("Publication date of the list, YYYY-MM-DD"),
    list: listSchema.describe("Encoded list name, e.g. combined-print-and-e-book-fiction"),
    isbn: z.number().int().optional().describe("ISBN filter, 10 or 13 digits"),
    listName: listSchema.optional(),
    publishedDate: dateSchema.optional(),
    bestsellersDate: dateSchema.optional(),
    weeksOnList: z.number().int().min(0).optional(),
    rank: z.string().min(1).optional().describe("Rank on the list as a string"),
    rankLastWeek: z.number().int().min(0).optional(),
    offset: z.number().int().min(0).multipleOf(20).optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .strict();

const reviewsSchema = z
  .object({
    format: formatSchema,
    isbn: z.number().int().optional().describe("10- or 13-digit ISBN (recommended search)"),
    title: z.string().min(1).optional().describe("Full book title"),
    author: z.string().min(1).optional().describe("Author first and last name"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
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
export function createMcpTools(client: BooksClient): readonly McpTool[] {
  return [
    {
      name: "get_best_seller_list",
      description:
        "Fetch a New York Times best-seller list with optional rank, ISBN, date and paging filters (GET /lists.{format}).",
      method: "GET",
      path: "/lists.{format}",
      operationId: "GET_lists-format",
      inputSchema: bestSellerListSchema,
      handler: (input) =>
        run(bestSellerListSchema, input, async (parsed) =>
          client.getBestSellerList({
            format: parsed.format,
            list: parsed.list,
            weeksOnList: parsed.weeksOnList,
            bestsellersDate: parsed.bestsellersDate,
            date: parsed.date,
            isbn: parsed.isbn,
            publishedDate: parsed.publishedDate,
            rank: parsed.rank,
            rankLastWeek: parsed.rankLastWeek,
            offset: parsed.offset,
            sortOrder: parsed.sortOrder,
          })
        ),
    },
    {
      name: "get_best_seller_history",
      description:
        "Search historical best sellers by age group, author, contributor, ISBN, price, publisher or title (GET /lists/best-sellers/history.json).",
      method: "GET",
      path: "/lists/best-sellers/history.json",
      operationId: "GET_lists-best-sellers-history-json",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed) =>
          client.getBestSellerHistory({
            ageGroup: parsed.ageGroup,
            author: parsed.author,
            contributor: parsed.contributor,
            isbn: parsed.isbn,
            price: parsed.price,
            publisher: parsed.publisher,
            title: parsed.title,
          })
        ),
    },
    {
      name: "get_list_names",
      description:
        "List every published Times best-seller list name with its encoded slug and date range (GET /lists/names.{format}).",
      method: "GET",
      path: "/lists/names.{format}",
      operationId: "GET_lists-names-format",
      inputSchema: listNamesSchema,
      handler: (input) =>
        run(listNamesSchema, input, async (parsed) =>
          client.getListNames({ format: parsed.format, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "get_overview",
      description:
        "Fetch all best-seller lists for one publication date, or the current week when omitted (GET /lists/overview.{format}).",
      method: "GET",
      path: "/lists/overview.{format}",
      operationId: "GET_lists-overview-format",
      inputSchema: overviewSchema,
      handler: (input) =>
        run(overviewSchema, input, async (parsed) =>
          client.getOverview({
            format: parsed.format,
            publishedDate: parsed.publishedDate,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "get_list_by_date",
      description:
        "Fetch one best-seller list for a specific publication date and list slug (GET /lists/{date}/{list}.json).",
      method: "GET",
      path: "/lists/{date}/{list}.json",
      operationId: "GET_lists-date-list-json",
      inputSchema: datedListSchema,
      handler: (input) =>
        run(datedListSchema, input, async (parsed) =>
          client.getListByDate({
            date: parsed.date,
            list: parsed.list,
            isbn: parsed.isbn,
            listName: parsed.listName,
            publishedDate: parsed.publishedDate,
            bestsellersDate: parsed.bestsellersDate,
            weeksOnList: parsed.weeksOnList,
            rank: parsed.rank,
            rankLastWeek: parsed.rankLastWeek,
            offset: parsed.offset,
            sortOrder: parsed.sortOrder,
          })
        ),
    },
    {
      name: "get_reviews",
      description:
        "Search New York Times book reviews by ISBN, title or author (GET /reviews.{format}).",
      method: "GET",
      path: "/reviews.{format}",
      operationId: "GET_reviews-format",
      inputSchema: reviewsSchema,
      handler: (input) =>
        run(reviewsSchema, input, async (parsed) =>
          client.getReviews({
            format: parsed.format,
            isbn: parsed.isbn,
            title: parsed.title,
            author: parsed.author,
            apiKey: parsed.apiKey,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BooksClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BooksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BooksClient());

export type { ClientOptions };
