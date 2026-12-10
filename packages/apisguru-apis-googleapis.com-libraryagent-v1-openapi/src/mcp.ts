import { z } from "zod";
import { ApiError, LibraryAgentClient, type Book, type ClientOptions, type ListBooksResponse, type ListShelvesResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Library Agent API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-libraryagent-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Google resource name, e.g. `shelves/1/books/2`. */
const resourceName = z
  .string()
  .min(1)
  .regex(/^[^/\\?#%\u0000-\u001f]+(\/[^/\\?#%\u0000-\u001f]+)*$/, "must be a slash-separated resource name")
  .describe("Resource name, e.g. shelves/1/books/2");

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().min(1).max(40).optional().describe("Quota identifier, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const listShelvesSchema = z
  .object({
    ...commonShape,
    pageSize: z.number().int().min(0).optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("Token identifying a page of results"),
  })
  .strict();

const getBookSchema = z.object({ ...commonShape, name: resourceName }).strict();

const borrowBookSchema = z.object({ ...commonShape, name: resourceName }).strict();

const returnBookSchema = z.object({ ...commonShape, name: resourceName }).strict();

const listBooksSchema = z
  .object({
    ...commonShape,
    parent: resourceName.describe("Shelf whose books to list, e.g. shelves/1"),
    pageSize: z.number().int().min(0).optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("Token identifying a page of results"),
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
export function createMcpTools(client: LibraryAgentClient): readonly McpTool[] {
  return [
    {
      name: "libraryagent_shelves_list",
      description: "List shelves in the library (GET /v1/shelves), optionally paged.",
      method: "GET",
      path: "/v1/shelves",
      operationId: "libraryagent.shelves.list",
      inputSchema: listShelvesSchema,
      handler: (input) =>
        run(listShelvesSchema, input, async (parsed): Promise<ListShelvesResponse> => {
          const { pageSize, pageToken, ...common } = parsed;
          return client.listShelves({ ...common, pageSize, pageToken });
        }),
    },
    {
      name: "libraryagent_shelves_books_get",
      description: "Get a book by resource name (GET /v1/{name}); NOT_FOUND when it does not exist.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "libraryagent.shelves.books.get",
      inputSchema: getBookSchema,
      handler: (input) =>
        run(getBookSchema, input, async (parsed): Promise<Book> => {
          const { name, ...common } = parsed;
          return client.getBook(name, common);
        }),
    },
    {
      name: "libraryagent_shelves_books_borrow",
      description: "Borrow a book from the library (POST /v1/{name}:borrow).",
      method: "POST",
      path: "/v1/{name}:borrow",
      operationId: "libraryagent.shelves.books.borrow",
      inputSchema: borrowBookSchema,
      handler: (input) =>
        run(borrowBookSchema, input, async (parsed): Promise<Book> => {
          const { name, ...common } = parsed;
          return client.borrowBook(name, common);
        }),
    },
    {
      name: "libraryagent_shelves_books_return",
      description: "Return a borrowed book to the library (POST /v1/{name}:return).",
      method: "POST",
      path: "/v1/{name}:return",
      operationId: "libraryagent.shelves.books.return",
      inputSchema: returnBookSchema,
      handler: (input) =>
        run(returnBookSchema, input, async (parsed): Promise<Book> => {
          const { name, ...common } = parsed;
          return client.returnBook(name, common);
        }),
    },
    {
      name: "libraryagent_shelves_books_list",
      description: "List books on a shelf (GET /v1/{parent}/books), optionally paged.",
      method: "GET",
      path: "/v1/{parent}/books",
      operationId: "libraryagent.shelves.books.list",
      inputSchema: listBooksSchema,
      handler: (input) =>
        run(listBooksSchema, input, async (parsed): Promise<ListBooksResponse> => {
          const { parent, pageSize, pageToken, ...common } = parsed;
          return client.listBooks(parent, { ...common, pageSize, pageToken });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LibraryAgentClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LibraryAgentClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LibraryAgentClient());

export type { ClientOptions };
