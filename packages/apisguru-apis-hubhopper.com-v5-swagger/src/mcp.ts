import { z } from "zod";
import { ApiError, HubhopperClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Hubhopper API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubhopper.com-v5-swagger";
const SERVER_VERSION = "0.0.1";

const pageSchema = z
  .object({
    page: z.union([z.string().min(1), z.number().int().nonnegative()]).optional().describe("Page number to fetch"),
    pageSize: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional()
      .describe("Number of items per page"),
  })
  .strict();

const podcastQuerySchema = z
  .object({
    page: z.union([z.string().min(1), z.number().int().nonnegative()]).optional().describe("Page number to fetch"),
    pageSize: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional()
      .describe("Number of items per page"),
    order: z.enum(["newest", "random"]).optional().describe("Ordering of results"),
    filters: z.string().min(1).optional().describe('URL-encoded JSON filter, e.g. {"lang":["en"]}'),
  })
  .strict();

const categoryIdSchema = z
  .object({
    categoryId: z.string().min(1).describe("Unique qualifier for a category"),
  })
  .strict();

const categoryPodcastsSchema = z
  .object({
    categoryId: z.string().min(1).describe("Unique qualifier for a category"),
    page: z.union([z.string().min(1), z.number().int().nonnegative()]).optional().describe("Page number to fetch"),
    pageSize: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional()
      .describe("Number of items per page"),
    order: z.enum(["newest", "random"]).optional().describe("Ordering of results"),
    filters: z.string().min(1).optional().describe('URL-encoded JSON filter, e.g. {"lang":["en"]}'),
  })
  .strict();

const podcastIdSchema = z
  .object({
    podcastId: z.string().min(1).describe("Unique qualifier for a podcast"),
  })
  .strict();

const podcastEpisodesSchema = z
  .object({
    podcastId: z.string().min(1).describe("Unique qualifier for a podcast"),
    page: z.union([z.string().min(1), z.number().int().nonnegative()]).optional().describe("Page number to fetch"),
    pageSize: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional()
      .describe("Number of items per page"),
    order: z.enum(["newest", "random"]).optional().describe("Ordering of results"),
    filters: z.string().min(1).optional().describe('URL-encoded JSON filter, e.g. {"lang":["en"]}'),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
export function createMcpTools(client: HubhopperClient): readonly McpTool[] {
  return [
    {
      name: "get_categories",
      description: "Get the list of all content categories from GET /categories.",
      method: "GET",
      path: "/categories",
      operationId: "get_categories",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed) =>
          client.getCategories({ page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "get_category",
      description: "Get a specific content category by id from GET /categories/{categoryId}.",
      method: "GET",
      path: "/categories/{categoryId}",
      operationId: "get_categories_categoryId",
      inputSchema: categoryIdSchema,
      handler: (input) =>
        run(categoryIdSchema, input, async (parsed) => client.getCategory(parsed.categoryId)),
    },
    {
      name: "get_category_podcasts",
      description: "Get a list of all podcasts under a category from GET /categories/{categoryId}/podcasts.",
      method: "GET",
      path: "/categories/{categoryId}/podcasts",
      operationId: "get_categories_categoryId_podcasts",
      inputSchema: categoryPodcastsSchema,
      handler: (input) =>
        run(categoryPodcastsSchema, input, async (parsed) =>
          client.getCategoryPodcasts(parsed.categoryId, {
            page: parsed.page,
            pageSize: parsed.pageSize,
            order: parsed.order,
            filters: parsed.filters,
          })
        ),
    },
    {
      name: "get_podcasts",
      description: "Get the list of all podcasts from GET /podcasts.",
      method: "GET",
      path: "/podcasts",
      operationId: "get_podcasts",
      inputSchema: podcastQuerySchema,
      handler: (input) =>
        run(podcastQuerySchema, input, async (parsed) =>
          client.getPodcasts({
            page: parsed.page,
            pageSize: parsed.pageSize,
            order: parsed.order,
            filters: parsed.filters,
          })
        ),
    },
    {
      name: "get_podcast",
      description: "Get a single podcast by id from GET /podcasts/{podcastId}.",
      method: "GET",
      path: "/podcasts/{podcastId}",
      operationId: "get_podcasts_podcastId",
      inputSchema: podcastIdSchema,
      handler: (input) => run(podcastIdSchema, input, async (parsed) => client.getPodcast(parsed.podcastId)),
    },
    {
      name: "get_podcast_episodes",
      description: "Get a list of all episodes under a podcast from GET /podcasts/{podcastId}/episodes.",
      method: "GET",
      path: "/podcasts/{podcastId}/episodes",
      operationId: "get_podcasts_podcastId_episodes",
      inputSchema: podcastEpisodesSchema,
      handler: (input) =>
        run(podcastEpisodesSchema, input, async (parsed) =>
          client.getPodcastEpisodes(parsed.podcastId, {
            page: parsed.page,
            pageSize: parsed.pageSize,
            order: parsed.order,
            filters: parsed.filters,
          })
        ),
    },
    {
      name: "get_languages",
      description: "Get the supported content languages from GET /util/languages.",
      method: "GET",
      path: "/util/languages",
      operationId: "get_util_languages",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async () =>
          client.getLanguages({})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HubhopperClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HubhopperClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HubhopperClient());

export type { ClientOptions };
