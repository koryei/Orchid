import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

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

/** Semantic MCP server exposing every operation of the EtMDB REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-etmdb.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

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

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly paramName: string;
  readonly paramDescription: string;
  readonly invoke: (client: OrchidClient, value: string) => Promise<unknown>;
}

function paramSchema(name: string, description: string): z.ZodObject<Record<string, z.ZodString>> {
  return z.object({ [name]: z.string().min(1).max(200).describe(description) }).strict();
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "cinema_detail_search",
    description:
      "Search cinema details by a cinema name keyword (GET /api/v1/cinema-detail/search/{cinema_name}).",
    operationId: "cinema-detail_search_read",
    path: "/api/v1/cinema-detail/search/{cinema_name}",
    paramName: "cinema_name",
    paramDescription: "Cinema name keyword used to search cinemas",
    invoke: (client, value) => client.cinemaDetailSearch(value),
  },
  {
    name: "cinema_schedule_search",
    description:
      "Search cinema schedules for a movie title; Amharic or English charset accepted (GET /api/v1/cinema-schedule/search/{movie_title}).",
    operationId: "cinema-schedule_search_read",
    path: "/api/v1/cinema-schedule/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.cinemaScheduleSearch(value),
  },
  {
    name: "cinema_schedule_search_all",
    description:
      "Search cinema schedules by movie title, cinema name, hall name or technology (GET /api/v1/cinema-schedule/searchall/{param}).",
    operationId: "cinema-schedule_searchall_read",
    path: "/api/v1/cinema-schedule/searchall/{param}",
    paramName: "param",
    paramDescription: "Movie title, cinema name, cinema hall name or cinema technology",
    invoke: (client, value) => client.cinemaScheduleSearchAll(value),
  },
  {
    name: "cinema_schedule_showtime_search",
    description:
      "Search cinema schedule and showtime entries for a movie title (GET /api/v1/cinema-shedule-showtime/search/{movie_title}).",
    operationId: "cinema-shedule-showtime_search_read",
    path: "/api/v1/cinema-shedule-showtime/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.cinemaScheduleShowtimeSearch(value),
  },
  {
    name: "cinema_schedule_showtime_search_all",
    description:
      "Search schedule and showtime entries by movie title, cinema, hall, showtime dates or technology (GET /api/v1/cinema-shedule-showtime/searchall/{param}).",
    operationId: "cinema-shedule-showtime_searchall_read",
    path: "/api/v1/cinema-shedule-showtime/searchall/{param}",
    paramName: "param",
    paramDescription: "Movie title, cinema name, hall name, showtime start/end date or cinema technology",
    invoke: (client, value) => client.cinemaScheduleShowtimeSearchAll(value),
  },
  {
    name: "cinema_search",
    description: "Look up a cinema by identifier or search key (GET /api/v1/cinema/search/{id}).",
    operationId: "cinema_search_read",
    path: "/api/v1/cinema/search/{id}",
    paramName: "id",
    paramDescription: "Cinema identifier or search key",
    invoke: (client, value) => client.cinemaSearch(value),
  },
  {
    name: "company_credits_search",
    description:
      "Search company credits for a movie title (GET /api/v1/company-credits/search/{movie_title}).",
    operationId: "company-credits_search_read",
    path: "/api/v1/company-credits/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.companyCreditsSearch(value),
  },
  {
    name: "company_credits_search_all",
    description:
      "Search company credits by company name, movie title or credit description (GET /api/v1/company-credits/searchall/{param}).",
    operationId: "company-credits_searchall_read",
    path: "/api/v1/company-credits/searchall/{param}",
    paramName: "param",
    paramDescription: "Company name, movie title or company credit description",
    invoke: (client, value) => client.companyCreditsSearchAll(value),
  },
  {
    name: "company_search",
    description: "Search companies by a company name keyword (GET /api/v1/company/search/{company_name}).",
    operationId: "company_search_read",
    path: "/api/v1/company/search/{company_name}",
    paramName: "company_name",
    paramDescription: "Company name keyword",
    invoke: (client, value) => client.companySearch(value),
  },
  {
    name: "filmography_type_search",
    description:
      "Search filmography types by description keyword (GET /api/v1/filmography-type/search/{filmography_description}).",
    operationId: "filmography-type_search_read",
    path: "/api/v1/filmography-type/search/{filmography_description}",
    paramName: "filmography_description",
    paramDescription: "Filmography type description keyword",
    invoke: (client, value) => client.filmographyTypeSearch(value),
  },
  {
    name: "filmography_search",
    description:
      "Search filmography entries for a movie title (GET /api/v1/filmography/search/{movie_title}).",
    operationId: "filmography_search_read",
    path: "/api/v1/filmography/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.filmographySearch(value),
  },
  {
    name: "filmography_search_all",
    description:
      "Search filmographies by artist name, username, movie title or role (GET /api/v1/filmography/searchall/{param}).",
    operationId: "filmography_searchall_read",
    path: "/api/v1/filmography/searchall/{param}",
    paramName: "param",
    paramDescription: "Artist first name, last name, username, movie title or filmography description",
    invoke: (client, value) => client.filmographySearchAll(value),
  },
  {
    name: "genre_type_search",
    description:
      "Search genre types by description keyword (GET /api/v1/genre-type/search/{genre_description}).",
    operationId: "genre-type_search_read",
    path: "/api/v1/genre-type/search/{genre_description}",
    paramName: "genre_description",
    paramDescription: "Genre type description keyword",
    invoke: (client, value) => client.genreTypeSearch(value),
  },
  {
    name: "genre_search",
    description: "Search the genres of a movie title (GET /api/v1/genre/search/{movie_title}).",
    operationId: "genre_search_read",
    path: "/api/v1/genre/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.genreSearch(value),
  },
  {
    name: "genre_search_all",
    description:
      "Search movies by genre type (GET /api/v1/genre/searchall/{movie_genre_type}).",
    operationId: "genre_searchall_read",
    path: "/api/v1/genre/searchall/{movie_genre_type}",
    paramName: "movie_genre_type",
    paramDescription: "Movie genre type keyword",
    invoke: (client, value) => client.genreSearchAll(value),
  },
  {
    name: "job_search",
    description: "Search job listings by job title keyword (GET /api/v1/job/search/{job_title}).",
    operationId: "job_search_read",
    path: "/api/v1/job/search/{job_title}",
    paramName: "job_title",
    paramDescription: "Job title keyword",
    invoke: (client, value) => client.jobSearch(value),
  },
  {
    name: "job_search_all",
    description: "Search job listings by company name (GET /api/v1/job/searchall/{company_name}).",
    operationId: "job_searchall_read",
    path: "/api/v1/job/searchall/{company_name}",
    paramName: "company_name",
    paramDescription: "Company name keyword",
    invoke: (client, value) => client.jobSearchAll(value),
  },
  {
    name: "media_search",
    description: "Search media assets for a movie title (GET /api/v1/media/search/{movie_title}).",
    operationId: "media_search_read",
    path: "/api/v1/media/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.mediaSearch(value),
  },
  {
    name: "media_search_all",
    description:
      "Search cast media by artist name or username (GET /api/v1/media/searchall/{user}).",
    operationId: "media_searchall_read",
    path: "/api/v1/media/searchall/{user}",
    paramName: "user",
    paramDescription: "Artist first name, last name or username",
    invoke: (client, value) => client.mediaSearchAll(value),
  },
  {
    name: "movie_cast_search",
    description: "Search the cast of a movie title (GET /api/v1/movie-cast/search/{movie_title}).",
    operationId: "movie-cast_search_read",
    path: "/api/v1/movie-cast/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.movieCastSearch(value),
  },
  {
    name: "movie_cast_search_all",
    description:
      "Search movie casts by artist, movie title or character name (GET /api/v1/movie-cast/searchall/{param}).",
    operationId: "movie-cast_searchall_read",
    path: "/api/v1/movie-cast/searchall/{param}",
    paramName: "param",
    paramDescription: "Artist first name, last name, username, movie title or character name",
    invoke: (client, value) => client.movieCastSearchAll(value),
  },
  {
    name: "movie_search",
    description: "Search movies by title; Amharic or English charset accepted (GET /api/v1/movie/search/{movie_title}).",
    operationId: "movie_search_read",
    path: "/api/v1/movie/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.movieSearch(value),
  },
  {
    name: "news_search",
    description: "Search news articles by title keyword (GET /api/v1/news/search/{title}).",
    operationId: "news_search_read",
    path: "/api/v1/news/search/{title}",
    paramName: "title",
    paramDescription: "News or article title keyword",
    invoke: (client, value) => client.newsSearch(value),
  },
  {
    name: "people_search",
    description:
      "Search cast and crew by artist name or username (GET /api/v1/people/search/{user}).",
    operationId: "people_search_read",
    path: "/api/v1/people/search/{user}",
    paramName: "user",
    paramDescription: "Artist first name, last name or username",
    invoke: (client, value) => client.peopleSearch(value),
  },
  {
    name: "showtime_search_all",
    description:
      "Search showtimes by show time or day of week [Mon=1 … Sun=7] (GET /api/v1/showtime/searchall/{param}).",
    operationId: "showtime_searchall_read",
    path: "/api/v1/showtime/searchall/{param}",
    paramName: "param",
    paramDescription: "Show time or day of week number (Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6, Sun=7)",
    invoke: (client, value) => client.showtimeSearchAll(value),
  },
  {
    name: "watchlist_search",
    description: "Search watchlist entries for a movie title (GET /api/v1/watchlist/search/{movie_title}).",
    operationId: "watchlist_search_read",
    path: "/api/v1/watchlist/search/{movie_title}",
    paramName: "movie_title",
    paramDescription: "Movie title keyword",
    invoke: (client, value) => client.watchlistSearch(value),
  },
  {
    name: "watchlist_search_all",
    description:
      "Search watchlist entries by artist name, username or movie title (GET /api/v1/watchlist/searchall/{param}).",
    operationId: "watchlist_searchall_read",
    path: "/api/v1/watchlist/searchall/{param}",
    paramName: "param",
    paramDescription: "Artist first name, last name, username or movie title",
    invoke: (client, value) => client.watchlistSearchAll(value),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => {
    const schema = paramSchema(spec.paramName, spec.paramDescription);
    return {
      name: spec.name,
      description: spec.description,
      method: "GET",
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const value = parsed.data[spec.paramName];
        if (typeof value !== "string") {
          return errorResult(new Error(`Missing path parameter: ${spec.paramName}`));
        }
        try {
          return textResult(await spec.invoke(client, value));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
