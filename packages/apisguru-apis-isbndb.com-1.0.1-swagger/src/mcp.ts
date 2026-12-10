import { z } from "zod";
import {
  ApiError,
  IsbndbClient,
  type Author,
  type AuthorQueryResults,
  type Book,
  type ClientOptions,
  type Publisher,
  type Subject,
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

/** Semantic MCP server exposing every operation of the ISBNdb API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-isbndb.com-1.0.1-swagger";
const SERVER_VERSION = "1.0.1";

/**
 * A searchable value used as a path segment. Rejects traversal characters,
 * CRLF sequences and prototype-pollution keys before the SDK encodes it.
 */
const segment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9 ._:'&()+,@!#-]*$/,
      `${label} must not contain path separators, traversal sequences or control characters`
    )
    .describe(`${label} (example: ${example})`);

/** Numeric pagination values are accepted as strings per the OpenAPI document. */
const page = z
  .union([z.string().regex(/^\d+$/), z.number().int()])
  .describe("Page number to retrieve (the API caps results at 10,000)")
  .optional();

const pageSize = z
  .union([z.string().regex(/^\d+$/), z.number().int()])
  .describe("Items per page, maximum of 1,000")
  .optional();

const paginationShape = { page, pageSize } as const;

const authorNameSchema = z.object({ name: segment("name", "J. R. R. Tolkien"), ...paginationShape }).strict();

const publisherNameSchema = z.object({ name: segment("name", "HarperCollins"), ...paginationShape }).strict();

const subjectNameSchema = z.object({ name: segment("name", "Fantasy fiction") }).strict();

const isbnSchema = z.object({ isbn: segment("isbn", "9780306406157") }).strict();

const authorsSchema = z
  .object({ query: segment("query", "Tolkien"), ...paginationShape })
  .strict();

const booksSchema = z
  .object({
    query: segment("query", "the hobbit"),
    author: z.string().max(255).describe("Filters the query results by author").optional(),
    ...paginationShape,
  })
  .strict();

const publishersSchema = z
  .object({ query: segment("query", "HarperCollins"), ...paginationShape })
  .strict();

const subjectsSchema = z
  .object({ query: segment("query", "Fantasy fiction"), ...paginationShape })
  .strict();

const searchSchema = z
  .object({
    q: z.string().max(2000).describe("A query string compatible with ElasticSearch 6").optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
export function createMcpTools(client: IsbndbClient): readonly McpTool[] {
  return [
    {
      name: "get_author",
      description:
        "Returns the name and a list of books by the author from GET /author/{name}. Supports page and pageSize pagination.",
      method: "GET",
      path: "/author/{name}",
      operationId: "getAuthor",
      inputSchema: authorNameSchema,
      handler: (input) =>
        run(authorNameSchema, input, async (parsed): Promise<Author> =>
          client.getAuthor(parsed.name, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "search_authors",
      description:
        "Returns a list of authors whose name matches the query from GET /authors/{query}. Supports page and pageSize pagination.",
      method: "GET",
      path: "/authors/{query}",
      operationId: "searchAuthors",
      inputSchema: authorsSchema,
      handler: (input) =>
        run(authorsSchema, input, async (parsed): Promise<AuthorQueryResults> =>
          client.searchAuthors(parsed.query, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "get_book",
      description:
        "Returns the book details for an ISBN 10 or ISBN 13 from the books database via GET /book/{isbn}.",
      method: "GET",
      path: "/book/{isbn}",
      operationId: "getBook",
      inputSchema: isbnSchema,
      handler: (input) =>
        run(isbnSchema, input, async (parsed): Promise<Book> => client.getBook(parsed.isbn)),
    },
    {
      name: "search_books",
      description:
        "Returns a list of books matching the query from GET /books/{query}, optionally filtered by author, with page and pageSize pagination.",
      method: "GET",
      path: "/books/{query}",
      operationId: "searchBooks",
      inputSchema: booksSchema,
      handler: (input) =>
        run(booksSchema, input, async (parsed) =>
          client.searchBooks(parsed.query, {
            page: parsed.page,
            pageSize: parsed.pageSize,
            author: parsed.author,
          })
        ),
    },
    {
      name: "get_publisher",
      description:
        "Returns details and a list of books by the publisher from GET /publisher/{name}. Supports page and pageSize pagination.",
      method: "GET",
      path: "/publisher/{name}",
      operationId: "getPublisher",
      inputSchema: publisherNameSchema,
      handler: (input) =>
        run(publisherNameSchema, input, async (parsed): Promise<Publisher> =>
          client.getPublisher(parsed.name, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "search_publishers",
      description:
        "Returns a list of publishers matching the query from GET /publishers/{query}. Supports page and pageSize pagination.",
      method: "GET",
      path: "/publishers/{query}",
      operationId: "searchPublishers",
      inputSchema: publishersSchema,
      handler: (input) =>
        run(publishersSchema, input, async (parsed) =>
          client.searchPublishers(parsed.query, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "search_all",
      description:
        "Uses a free query string compatible with ElasticSearch 6 to search any of the ISBNdb databases via GET /search.",
      method: "GET",
      path: "/search",
      operationId: "searchAll",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed) => client.searchAll({ q: parsed.q })),
    },
    {
      name: "get_stats",
      description: "Returns a status object about the ISBNdb database from GET /stats.",
      method: "GET",
      path: "/stats",
      operationId: "getStats",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getStats()),
    },
    {
      name: "get_subject",
      description: "Returns details and a list of books for a subject from GET /subject/{name}.",
      method: "GET",
      path: "/subject/{name}",
      operationId: "getSubject",
      inputSchema: subjectNameSchema,
      handler: (input) =>
        run(subjectNameSchema, input, async (parsed): Promise<Subject> => client.getSubject(parsed.name)),
    },
    {
      name: "search_subjects",
      description:
        "Returns a list of subjects matching the query from GET /subjects/{query}. Supports page and pageSize pagination.",
      method: "GET",
      path: "/subjects/{query}",
      operationId: "searchSubjects",
      inputSchema: subjectsSchema,
      handler: (input) =>
        run(subjectsSchema, input, async (parsed) =>
          client.searchSubjects(parsed.query, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IsbndbClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IsbndbClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IsbndbClient());

export type { ClientOptions };
