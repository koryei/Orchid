import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TriviaListResponse,
  type TriviaMutationResponse,
  type TriviaSearchResponse,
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

/** Semantic MCP server exposing every operation of the Fun Generators Trivia API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-trivia-1.5-swagger";
const SERVER_VERSION = "0.0.1";

const idRequired = z.string().min(1).describe("Trivia ID of the entry to delete");

const idOptional = z.string().min(1).optional().describe("ID of the trivia to fetch");

const createSchema = z
  .object({
    question: z.string().min(1).describe("Trivia question"),
    category: z.string().min(1).describe("Category of the trivia"),
    answer: z.string().min(1).describe("Answer(s) to the trivia question"),
  })
  .strict();

const categoriesSchema = z
  .object({
    start: z.number().int().min(0).optional().describe("Pagination start index"),
  })
  .strict();

const randomSchema = z
  .object({
    category: z.string().min(1).optional().describe("Category to get the trivia from"),
  })
  .strict();

const searchSchema = z
  .object({
    query: z.string().min(1).optional().describe("Text to search for in the trivia"),
    category: z.string().min(1).optional().describe("Category to get the trivia from"),
  })
  .strict();

const deleteSchema = z.object({ id: idRequired }).strict();

const getSchema = z.object({ id: idOptional }).strict();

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
      name: "delete_trivia",
      description: "Delete a trivia entry by id from DELETE /trivia.",
      method: "DELETE",
      path: "/trivia",
      operationId: "deleteTrivia",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<TriviaMutationResponse> =>
          client.deleteTrivia({ id: parsed.id })
        ),
    },
    {
      name: "get_trivia",
      description: "Get a trivia question and answer by id (or any entry) from GET /trivia.",
      method: "GET",
      path: "/trivia",
      operationId: "getTrivia",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<TriviaListResponse> =>
          client.getTrivia(parsed.id === undefined ? {} : { id: parsed.id })
        ),
    },
    {
      name: "create_trivia",
      description: "Create a trivia entry with question, category and answer via PUT /trivia.",
      method: "PUT",
      path: "/trivia",
      operationId: "createTrivia",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<TriviaMutationResponse> =>
          client.createTrivia({
            question: parsed.question,
            category: parsed.category,
            answer: parsed.answer,
          })
        ),
    },
    {
      name: "list_trivia_categories",
      description: "List trivia categories from GET /trivia/categories, optionally from a start index.",
      method: "GET",
      path: "/trivia/categories",
      operationId: "listTriviaCategories",
      inputSchema: categoriesSchema,
      handler: (input) =>
        run(categoriesSchema, input, async (parsed): Promise<TriviaListResponse> =>
          client.listTriviaCategories(parsed.start === undefined ? {} : { start: parsed.start })
        ),
    },
    {
      name: "get_random_trivia",
      description: "Get a random trivia question, optionally restricted to a category, from GET /trivia/random.",
      method: "GET",
      path: "/trivia/random",
      operationId: "getRandomTrivia",
      inputSchema: randomSchema,
      handler: (input) =>
        run(randomSchema, input, async (parsed): Promise<TriviaListResponse> =>
          client.getRandomTrivia(parsed.category === undefined ? {} : { category: parsed.category })
        ),
    },
    {
      name: "search_trivia",
      description: "Search trivia text, optionally within a category, via GET /trivia/search.",
      method: "GET",
      path: "/trivia/search",
      operationId: "searchTrivia",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<TriviaSearchResponse> => {
          const params: { query?: string; category?: string } = {};
          if (parsed.query !== undefined) {
            params.query = parsed.query;
          }
          if (parsed.category !== undefined) {
            params.category = parsed.category;
          }
          return client.searchTrivia(params);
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
