import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Movie,
  type MovieCsvResult,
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

/** Semantic MCP server exposing every operation of the Hydra Movies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hydramovies.com-1.1-swagger";
const SERVER_VERSION = "0.0.1";

const imdbIdSchema = z
  .object({
    imdbId: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9]+$/)
      .describe("IMDB ID of the movie to return, e.g. tt0111161"),
  })
  .strict();

const movieYearSchema = z
  .object({
    movieYear: z
      .string()
      .min(1)
      .regex(/^[0-9]{4}$/)
      .describe("Release year of the movies to return, e.g. 1994"),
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

/** Compact projection of a movie row returned by the tool handlers. */
interface MovieSummary {
  readonly title: string;
  readonly year: string;
  readonly imdbId: string;
  readonly imdbRating: string;
}

function summarize(result: MovieCsvResult): { count: number; movies: readonly MovieSummary[] } {
  const movies: MovieSummary[] = result.rows.map((movie: Movie) => ({
    title: movie.title,
    year: movie.year,
    imdbId: movie.imdbId,
    imdbRating: movie.imdbRating,
  }));
  return { count: movies.length, movies };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_movie_by_imdb_id",
      description:
        "Return a movie using its unique IMDB identifier from GET /current-Movie-Data.csv&imdb_id={IMDBid}.",
      method: "GET",
      path: "/current-Movie-Data.csv&imdb_id={IMDBid}",
      operationId: "CurrentMovieDataCsvGet",
      inputSchema: imdbIdSchema,
      handler: (input) =>
        run(imdbIdSchema, input, async (parsed) => summarize(await client.getMovieByImdbId(parsed.imdbId))),
    },
    {
      name: "get_movie_by_year",
      description:
        "Return movies based on the year of their release from GET /current-Movie-Data.csv&movie_year={MovieYear}.",
      method: "GET",
      path: "/current-Movie-Data.csv&movie_year={MovieYear}",
      operationId: "CurrentMovieDataCsvGet2",
      inputSchema: movieYearSchema,
      handler: (input) =>
        run(movieYearSchema, input, async (parsed) => summarize(await client.getMovieByYear(parsed.movieYear))),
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
