import { z } from "zod";
import { ApiError, RottenTomatoesClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Rotten Tomatoes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rottentomatoes.com-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const country = z
  .string()
  .min(2)
  .max(2)
  .optional()
  .describe("ISO 3166-1 alpha-2 country code for localized data (defaults to US data)");
const pageLimit = z.string().min(1).optional().describe("Amount of entries to show per page");
const page = z.string().min(1).optional().describe("Selected page number, starting at 1");
const limit = z.string().min(1).optional().describe("Maximum number of entries to return");
const movieId = z
  .string()
  .min(1)
  .describe("Movie ID, obtainable from the search endpoint or the movie/DVD lists");

const emptySchema = z.object({}).strict();
const pagedSchema = z.object({ page_limit: pageLimit, page, country }).strict();
const limitCountrySchema = z.object({ limit, country }).strict();
const movieIdSchema = z.object({ id: movieId }).strict();

/** Build the strict Zod schema of a tool from its OpenAPI parameters. */
const schemas = {
  lists: emptySchema,
  dvdLists: emptySchema,
  currentDvdReleases: pagedSchema,
  newDvdReleases: pagedSchema,
  topRentals: limitCountrySchema,
  upcomingDvds: pagedSchema,
  movieLists: emptySchema,
  boxOffice: limitCountrySchema,
  inTheaters: pagedSchema,
  openingMovies: limitCountrySchema,
  upcomingMovies: pagedSchema,
  movieAlias: z
    .object({
      id: z.string().min(1).optional().describe("Movie ID to resolve (defaults to 0031381)"),
      type: z.string().min(1).optional().describe("Alias type, only 'imdb' is supported at this time"),
    })
    .strict(),
  search: z
    .object({
      q: z.string().min(1).optional().describe("Plain text search query for a movie"),
      page_limit: z.string().min(1).optional().describe("Amount of search results to show per page"),
      page: z.string().min(1).optional().describe("Selected page of search results"),
    })
    .strict(),
  movieInfo: movieIdSchema,
  cast: movieIdSchema,
  clips: movieIdSchema,
  reviews: z
    .object({
      id: movieId,
      review_type: z
        .string()
        .min(1)
        .optional()
        .describe("Review type: 'all', 'top_critic' or 'dvd'"),
      page_limit: pageLimit,
      page,
      country,
    })
    .strict(),
  similar: z.object({ id: movieId, limit }).strict(),
} as const;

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
export function createMcpTools(client: RottenTomatoesClient): readonly McpTool[] {
  return [
    {
      name: "get_lists",
      description: "Directory of the top level movie and DVD lists from GET /lists.json.",
      method: "GET",
      path: "/lists.json",
      operationId: "ListsDirectoryTopLevelLists",
      inputSchema: schemas.lists,
      handler: (input) => run(schemas.lists, input, async (): Promise<JsonValue> => client.getLists()),
    },
    {
      name: "get_dvd_lists",
      description: "Directory of the top level DVD lists from GET /lists/dvds.json.",
      method: "GET",
      path: "/lists/dvds.json",
      operationId: "DVDListsDirectoryTopLevelLists",
      inputSchema: schemas.dvdLists,
      handler: (input) => run(schemas.dvdLists, input, async (): Promise<JsonValue> => client.getDvdLists()),
    },
    {
      name: "get_current_release_dvds",
      description: "Current release DVDs from GET /lists/dvds/current_releases.json with paging and country.",
      method: "GET",
      path: "/lists/dvds/current_releases.json",
      operationId: "CurrentReleaseDVDsDVDLists",
      inputSchema: schemas.currentDvdReleases,
      handler: (input) =>
        run(schemas.currentDvdReleases, input, async (parsed): Promise<JsonValue> =>
          client.getCurrentReleaseDvds(parsed)
        ),
    },
    {
      name: "get_new_release_dvds",
      description: "New release DVDs from GET /lists/dvds/new_releases.json with paging and country.",
      method: "GET",
      path: "/lists/dvds/new_releases.json",
      operationId: "NewReleaseDVDsDVDLists",
      inputSchema: schemas.newDvdReleases,
      handler: (input) =>
        run(schemas.newDvdReleases, input, async (parsed): Promise<JsonValue> => client.getNewReleaseDvds(parsed)),
    },
    {
      name: "get_top_rental_dvds",
      description: "Top rental DVDs from GET /lists/dvds/top_rentals.json, optionally limited by count.",
      method: "GET",
      path: "/lists/dvds/top_rentals.json",
      operationId: "TopRentalsDVDLists",
      inputSchema: schemas.topRentals,
      handler: (input) =>
        run(schemas.topRentals, input, async (parsed): Promise<JsonValue> => client.getTopRentalDvds(parsed)),
    },
    {
      name: "get_upcoming_dvds",
      description: "Upcoming DVD releases from GET /lists/dvds/upcoming.json with paging and country.",
      method: "GET",
      path: "/lists/dvds/upcoming.json",
      operationId: "UpcomingDVDsDVDLists",
      inputSchema: schemas.upcomingDvds,
      handler: (input) =>
        run(schemas.upcomingDvds, input, async (parsed): Promise<JsonValue> => client.getUpcomingDvds(parsed)),
    },
    {
      name: "get_movie_lists",
      description: "Directory of the top level movie lists from GET /lists/movies.json.",
      method: "GET",
      path: "/lists/movies.json",
      operationId: "MovieListsDirectoryTopLevelLists",
      inputSchema: schemas.movieLists,
      handler: (input) =>
        run(schemas.movieLists, input, async (): Promise<JsonValue> => client.getMovieLists()),
    },
    {
      name: "get_box_office_movies",
      description: "Current box office movies from GET /lists/movies/box_office.json, optionally limited.",
      method: "GET",
      path: "/lists/movies/box_office.json",
      operationId: "BoxOfficeMovieLists",
      inputSchema: schemas.boxOffice,
      handler: (input) =>
        run(schemas.boxOffice, input, async (parsed): Promise<JsonValue> => client.getBoxOfficeMovies(parsed)),
    },
    {
      name: "get_in_theaters_movies",
      description: "Movies currently in theaters from GET /lists/movies/in_theaters.json with paging and country.",
      method: "GET",
      path: "/lists/movies/in_theaters.json",
      operationId: "InTheatersMovieLists",
      inputSchema: schemas.inTheaters,
      handler: (input) =>
        run(schemas.inTheaters, input, async (parsed): Promise<JsonValue> => client.getInTheatersMovies(parsed)),
    },
    {
      name: "get_opening_movies",
      description: "Opening movies from GET /lists/movies/opening.json, optionally limited by count.",
      method: "GET",
      path: "/lists/movies/opening.json",
      operationId: "OpeningMoviesMovieLists",
      inputSchema: schemas.openingMovies,
      handler: (input) =>
        run(schemas.openingMovies, input, async (parsed): Promise<JsonValue> => client.getOpeningMovies(parsed)),
    },
    {
      name: "get_upcoming_movies",
      description: "Upcoming movies from GET /lists/movies/upcoming.json with paging and country.",
      method: "GET",
      path: "/lists/movies/upcoming.json",
      operationId: "UpcomingMoviesMovieLists",
      inputSchema: schemas.upcomingMovies,
      handler: (input) =>
        run(schemas.upcomingMovies, input, async (parsed): Promise<JsonValue> => client.getUpcomingMovies(parsed)),
    },
    {
      name: "get_movie_alias",
      description: "Resolve an external movie id (IMDb) to a Rotten Tomatoes movie via GET /movie_alias.json.",
      method: "GET",
      path: "/movie_alias.json",
      operationId: "MoviesAliasDetailedInfo",
      inputSchema: schemas.movieAlias,
      handler: (input) =>
        run(schemas.movieAlias, input, async (parsed): Promise<JsonValue> => client.getMovieAlias(parsed)),
    },
    {
      name: "search_movies",
      description: "Plain text movie search from GET /movies.json with paging.",
      method: "GET",
      path: "/movies.json",
      operationId: "MoviesSearchSearch",
      inputSchema: schemas.search,
      handler: (input) =>
        run(schemas.search, input, async (parsed): Promise<JsonValue> => client.searchMovies(parsed)),
    },
    {
      name: "get_movie",
      description: "Detailed movie information from GET /movies/{id}.json.",
      method: "GET",
      path: "/movies/{id}.json",
      operationId: "MoviesInfoDetailedInfo",
      inputSchema: schemas.movieInfo,
      handler: (input) =>
        run(schemas.movieInfo, input, async (parsed): Promise<JsonValue> => client.getMovie(parsed.id)),
    },
    {
      name: "get_movie_cast",
      description: "Cast information for a movie from GET /movies/{id}/cast.json.",
      method: "GET",
      path: "/movies/{id}/cast.json",
      operationId: "CastInfoDetailedInfo",
      inputSchema: schemas.cast,
      handler: (input) =>
        run(schemas.cast, input, async (parsed): Promise<JsonValue> => client.getMovieCast(parsed.id)),
    },
    {
      name: "get_movie_clips",
      description: "Clips for a movie from GET /movies/{id}/clips.json.",
      method: "GET",
      path: "/movies/{id}/clips.json",
      operationId: "MovieClipsDetailedInfo",
      inputSchema: schemas.clips,
      handler: (input) =>
        run(schemas.clips, input, async (parsed): Promise<JsonValue> => client.getMovieClips(parsed.id)),
    },
    {
      name: "get_movie_reviews",
      description: "Reviews for a movie from GET /movies/{id}/reviews.json filtered by review type and page.",
      method: "GET",
      path: "/movies/{id}/reviews.json",
      operationId: "MoviesReviewsDetailedInfo",
      inputSchema: schemas.reviews,
      handler: (input) =>
        run(schemas.reviews, input, async (parsed): Promise<JsonValue> => {
          const { id, ...params } = parsed;
          return client.getMovieReviews(id, params);
        }),
    },
    {
      name: "get_similar_movies",
      description: "Similar movies for a movie from GET /movies/{id}/similar.json, optionally limited.",
      method: "GET",
      path: "/movies/{id}/similar.json",
      operationId: "MoviesSimilarDetailedInfo",
      inputSchema: schemas.similar,
      handler: (input) =>
        run(schemas.similar, input, async (parsed): Promise<JsonValue> => {
          const { id, ...params } = parsed;
          return client.getSimilarMovies(id, params);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RottenTomatoesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RottenTomatoesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RottenTomatoesClient());

export type { ClientOptions };
