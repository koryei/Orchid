import { z } from "zod";
import {
  ApiError,
  SearchlyClient,
  type APIResponseSimilarity,
  type APIResponseSong,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the SearchLy API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-asuarez.dev-searchly-1.0-openapi";
const SERVER_VERSION = "1.0";

const contentSchema = z
  .object({
    content: z
      .string()
      .min(1)
      .max(100_000)
      .describe("Lyrics content used to search for similar songs."),
  })
  .strict();

const songIdSchema = z
  .object({
    song_id: z
      .number()
      .int()
      .nonnegative()
      .describe("Internal identifier of a song already stored in the database."),
  })
  .strict();

const querySchema = z
  .object({
    query: z
      .string()
      .min(1)
      .max(1_000)
      .describe("Free-text query, typically an artist or song name (example: Miley Cyrus)."),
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
export function createMcpTools(client: SearchlyClient): readonly McpTool[] {
  return [
    {
      name: "search_similarity_by_content",
      description:
        "Search songs similar to free-text lyrics content via POST /similarity/by_content. Returns a similarity list with artist, song name, lyrics and a similarity percentage.",
      method: "POST",
      path: "/similarity/by_content",
      operationId: "src.searchly.api.v1.controllers.similarity.by_content",
      inputSchema: contentSchema,
      handler: (input) =>
        run(contentSchema, input, async (parsed): Promise<APIResponseSimilarity> =>
          client.searchSimilarityByContent(parsed.content)
        ),
    },
    {
      name: "search_similarity_by_song",
      description:
        "Search songs similar to an existing song identifier via GET /similarity/by_song. Returns a similarity list with artist, song name, lyrics and a similarity percentage.",
      method: "GET",
      path: "/similarity/by_song",
      operationId: "src.searchly.api.v1.controllers.similarity.by_song",
      inputSchema: songIdSchema,
      handler: (input) =>
        run(songIdSchema, input, async (parsed): Promise<APIResponseSimilarity> =>
          client.searchSimilarityBySong(parsed.song_id)
        ),
    },
    {
      name: "search_songs",
      description:
        "Search songs stored in the database from a free-text query via GET /song/search. Returns matching song identifiers and names.",
      method: "GET",
      path: "/song/search",
      operationId: "src.searchly.api.v1.controllers.song.search",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<APIResponseSong> =>
          client.searchSongs(parsed.query)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SearchlyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SearchlyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SearchlyClient());

export type { ClientOptions };
