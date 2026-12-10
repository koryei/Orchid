import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Jokes One API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-jokes.one-1.1-swagger";
const SERVER_VERSION = "1.1";

const tagsSchema = z
  .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
  .describe("Comma separated tags or an array of tags");

const jodSchema = z
  .object({
    category: z.string().min(1).optional().describe("Joke of the day category, e.g. animal or blonde"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const jokeIdSchema = z
  .object({
    id: z.string().min(1).describe("Joke ID"),
  })
  .strict();

const getJokeSchema = z
  .object({
    id: z.string().min(1).optional().describe("Joke ID; omit to get a random joke"),
  })
  .strict();

const patchJokeSchema = z
  .object({
    id: z.string().min(1).describe("Joke ID"),
    title: z.string().min(1).optional().describe("New joke title"),
    text: z.string().min(1).optional().describe("New joke text"),
    author: z.string().min(1).optional().describe("Joke author"),
    tags: tagsSchema.optional(),
  })
  .strict();

const putJokeSchema = z
  .object({
    title: z.string().min(1).describe("Joke title"),
    text: z.string().min(1).describe("Joke text"),
    author: z.string().min(1).optional().describe("Joke author"),
    tags: tagsSchema.optional(),
  })
  .strict();

const pagedSchema = z
  .object({
    start: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Response is paged; controls where the listing starts"),
  })
  .strict();

const categorySearchSchema = z
  .object({
    query: z.string().min(1).describe("Search query term"),
    start: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Response is paged; controls where the listing starts"),
  })
  .strict();

const jokeSearchSchema = z
  .object({
    category: z.string().min(1).optional().describe("Joke category"),
    query: z.string().min(1).optional().describe("Keyword to search for in the joke"),
    minlength: z.number().int().min(0).optional().describe("Minimum joke length"),
    maxlength: z.number().int().min(0).optional().describe("Maximum joke length"),
    author: z.string().min(1).optional().describe("Joke author"),
    private: z.boolean().optional().describe("Search the private collection instead of the public one"),
  })
  .strict();

const jokeTagsSchema = z
  .object({
    id: z.string().min(1).describe("Joke ID"),
    tags: tagsSchema,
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
      name: "get_joke_of_the_day",
      description: "Get the joke of the day, optionally for a category, from GET /jod.",
      method: "GET",
      path: "/jod",
      operationId: "get_jod",
      inputSchema: jodSchema,
      handler: (input) => run(jodSchema, input, (parsed) => client.getJokeOfTheDay({ category: parsed.category })),
    },
    {
      name: "list_jod_categories",
      description: "List the joke of the day categories available from GET /jod/categories.",
      method: "GET",
      path: "/jod/categories",
      operationId: "get_jod_categories",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getJodCategories()),
    },
    {
      name: "delete_joke",
      description: "Delete a joke you own by id via DELETE /joke.",
      method: "DELETE",
      path: "/joke",
      operationId: "delete_joke",
      inputSchema: jokeIdSchema,
      handler: (input) => run(jokeIdSchema, input, (parsed) => client.deleteJoke({ id: parsed.id })),
    },
    {
      name: "get_joke",
      description: "Get one joke by id, or a random joke when no id is given, from GET /joke.",
      method: "GET",
      path: "/joke",
      operationId: "get_joke",
      inputSchema: getJokeSchema,
      handler: (input) => run(getJokeSchema, input, (parsed) => client.getJoke({ id: parsed.id })),
    },
    {
      name: "update_joke",
      description: "Update the title, text, author or tags of a joke via PATCH /joke.",
      method: "PATCH",
      path: "/joke",
      operationId: "patch_joke",
      inputSchema: patchJokeSchema,
      handler: (input) =>
        run(patchJokeSchema, input, (parsed) =>
          client.updateJoke({
            id: parsed.id,
            title: parsed.title,
            text: parsed.text,
            author: parsed.author,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "create_joke",
      description: "Add a new joke to your private collection via PUT /joke.",
      method: "PUT",
      path: "/joke",
      operationId: "put_joke",
      inputSchema: putJokeSchema,
      handler: (input) =>
        run(putJokeSchema, input, (parsed) =>
          client.createJoke({ title: parsed.title, text: parsed.text, author: parsed.author, tags: parsed.tags })
        ),
    },
    {
      name: "search_joke_categories",
      description: "Search joke categories by a query term via GET /joke/categories/search.",
      method: "GET",
      path: "/joke/categories/search",
      operationId: "get_joke_categories_search",
      inputSchema: categorySearchSchema,
      handler: (input) =>
        run(categorySearchSchema, input, (parsed) => client.searchCategories({ query: parsed.query, start: parsed.start })),
    },
    {
      name: "list_jokes",
      description: "List the jokes in your private collection via GET /joke/list.",
      method: "GET",
      path: "/joke/list",
      operationId: "get_joke_list",
      inputSchema: pagedSchema,
      handler: (input) => run(pagedSchema, input, (parsed) => client.listJokes({ start: parsed.start })),
    },
    {
      name: "get_random_joke",
      description: "Get a random famous joke via GET /joke/random.",
      method: "GET",
      path: "/joke/random",
      operationId: "get_joke_random",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getRandomJoke()),
    },
    {
      name: "search_jokes",
      description: "Search jokes with category, keyword, length, author and privacy filters via GET /joke/search.",
      method: "GET",
      path: "/joke/search",
      operationId: "get_joke_search",
      inputSchema: jokeSearchSchema,
      handler: (input) =>
        run(jokeSearchSchema, input, (parsed) =>
          client.searchJokes({
            category: parsed.category,
            query: parsed.query,
            minlength: parsed.minlength,
            maxlength: parsed.maxlength,
            author: parsed.author,
            private: parsed.private,
          })
        ),
    },
    {
      name: "add_joke_tags",
      description: "Add tags to a joke via POST /joke/tags/add.",
      method: "POST",
      path: "/joke/tags/add",
      operationId: "post_joke_tags_add",
      inputSchema: jokeTagsSchema,
      handler: (input) =>
        run(jokeTagsSchema, input, (parsed) => client.addJokeTags({ id: parsed.id, tags: parsed.tags })),
    },
    {
      name: "remove_joke_tags",
      description: "Remove tags from a joke via POST /joke/tags/remove.",
      method: "POST",
      path: "/joke/tags/remove",
      operationId: "post_joke_tags_remove",
      inputSchema: jokeTagsSchema,
      handler: (input) =>
        run(jokeTagsSchema, input, (parsed) => client.removeJokeTags({ id: parsed.id, tags: parsed.tags })),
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
