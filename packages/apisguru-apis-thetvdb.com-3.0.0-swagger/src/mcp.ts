import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ResponseMeta } from "./client";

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

/** Semantic MCP server exposing every operation of TheTVDB API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-thetvdb.com-3.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();
const idSchema = z.coerce.number().int().positive().describe("Numeric record id");
const languageHeader = z
  .string()
  .min(2)
  .optional()
  .describe("Accept-Language header value, e.g. en or de");
const tokenOverride = z.string().min(1).optional().describe("JWT overriding the client token");

const callFields = { language: languageHeader, token: tokenOverride };

const emptyInput = z.object({ ...callFields }).strict();
const idInput = z.object({ id: idSchema, ...callFields }).strict();
const languageIdInput = z
  .object({ id: z.union([z.string().min(1), z.number().int()]).describe("Language id"), ...callFields })
  .strict();
const loginInput = z
  .object({
    apikey: z.string().min(1).optional(),
    username: z.string().min(1).optional(),
    userkey: z.string().min(1).optional(),
    ...callFields,
  })
  .strict();
const sinceInput = z.object({ since: z.string().min(1).describe("Epoch time to start the range"), ...callFields }).strict();
const searchSeriesInput = z
  .object({
    name: z.string().min(1).optional(),
    imdbId: z.string().min(1).optional(),
    zap2itId: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    ...callFields,
  })
  .strict();
const pageInput = z.object({ id: idSchema, page: z.string().min(1).optional(), ...callFields }).strict();
const episodesQueryInput = z
  .object({
    id: idSchema,
    absoluteNumber: z.string().min(1).optional(),
    airedSeason: z.string().min(1).optional(),
    airedEpisode: z.string().min(1).optional(),
    dvdSeason: z.string().min(1).optional(),
    dvdEpisode: z.string().min(1).optional(),
    imdbId: z.string().min(1).optional(),
    page: z.string().min(1).optional(),
    ...callFields,
  })
  .strict();
const filterInput = z.object({ id: idSchema, keys: z.string().min(1).describe("Comma-separated filter keys"), ...callFields }).strict();
const imagesQueryInput = z
  .object({
    id: idSchema,
    keyType: z.string().min(1).optional(),
    resolution: z.string().min(1).optional(),
    subKey: z.string().min(1).optional(),
    ...callFields,
  })
  .strict();
const updatedQueryInput = z
  .object({
    fromTime: z.string().min(1),
    toTime: z.string().min(1).optional(),
    ...callFields,
  })
  .strict();
const itemTypeInput = z
  .object({ itemType: z.enum(["series", "episode", "image", "banner"]), ...callFields })
  .strict();
const deleteRatingInput = z
  .object({
    itemType: z.enum(["series", "episode", "image"]),
    itemId: z.coerce.number().int().positive(),
    ...callFields,
  })
  .strict();
const updateRatingInput = z
  .object({
    itemType: z.enum(["series", "episode", "image"]),
    itemId: z.coerce.number().int().positive(),
    itemRating: z.coerce.number().int().min(0).max(10),
    ...callFields,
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
      name: "get_episode",
      description: "Full information for a given episode id from GET /episodes/{id}.",
      method: "GET",
      path: "/episodes/{id}",
      operationId: "getEpisode",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getEpisode(p.id, { language: p.language, token: p.token })),
    },
    {
      name: "get_languages",
      description: "All available languages usable in the Accept-Language header from GET /languages.",
      method: "GET",
      path: "/languages",
      operationId: "getLanguages",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (p) => client.getLanguages({ language: p.language, token: p.token })),
    },
    {
      name: "get_language",
      description: "Information about a particular language from GET /languages/{id}.",
      method: "GET",
      path: "/languages/{id}",
      operationId: "getLanguage",
      inputSchema: languageIdInput,
      handler: (input) =>
        run(languageIdInput, input, async (p) => client.getLanguage(p.id, { language: p.language, token: p.token })),
    },
    {
      name: "login",
      description: "Exchange API key and credentials for a JWT token from POST /login.",
      method: "POST",
      path: "/login",
      operationId: "login",
      inputSchema: loginInput,
      handler: (input) =>
        run(loginInput, input, async (p) =>
          client.login({ apikey: p.apikey, username: p.username, userkey: p.userkey }, { token: p.token })
        ),
    },
    {
      name: "get_movie",
      description: "Movie record for a movie id from GET /movies/{id}.",
      method: "GET",
      path: "/movies/{id}",
      operationId: "getMovie",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getMovie(p.id, { language: p.language, token: p.token })),
    },
    {
      name: "get_movie_updates",
      description: "Movie ids updated since a timestamp from GET /movieupdates.",
      method: "GET",
      path: "/movieupdates",
      operationId: "getMovieUpdates",
      inputSchema: sinceInput,
      handler: (input) =>
        run(sinceInput, input, async (p) => client.getMovieUpdates(p.since, { token: p.token })),
    },
    {
      name: "refresh_token",
      description: "Refresh the current JWT token from GET /refresh_token.",
      method: "GET",
      path: "/refresh_token",
      operationId: "refreshToken",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (p) => client.refreshToken({ token: p.token })),
    },
    {
      name: "search_series",
      description: "Search series by name, imdb id, zap2it id or slug from GET /search/series.",
      method: "GET",
      path: "/search/series",
      operationId: "searchSeries",
      inputSchema: searchSeriesInput,
      handler: (input) =>
        run(searchSeriesInput, input, async (p) =>
          client.searchSeries({
            name: p.name,
            imdbId: p.imdbId,
            zap2itId: p.zap2itId,
            slug: p.slug,
            language: p.language,
            token: p.token,
          })
        ),
    },
    {
      name: "get_search_series_params",
      description: "Valid query keys for /search/series from GET /search/series/params.",
      method: "GET",
      path: "/search/series/params",
      operationId: "getSearchSeriesParams",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (p) => client.getSearchSeriesParams({ token: p.token })),
    },
    {
      name: "get_series",
      description: "Full series record from GET /series/{id}.",
      method: "GET",
      path: "/series/{id}",
      operationId: "getSeries",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getSeries(p.id, { language: p.language, token: p.token })),
    },
    {
      name: "head_series",
      description: "Header information only, e.g. Last-Updated, from HEAD /series/{id}.",
      method: "HEAD",
      path: "/series/{id}",
      operationId: "headSeries",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p): Promise<ResponseMeta> =>
          client.headSeries(p.id, { language: p.language, token: p.token })
        ),
    },
    {
      name: "get_series_actors",
      description: "Actors for a series from GET /series/{id}/actors.",
      method: "GET",
      path: "/series/{id}/actors",
      operationId: "getSeriesActors",
      inputSchema: idInput,
      handler: (input) => run(idInput, input, async (p) => client.getSeriesActors(p.id, { token: p.token })),
    },
    {
      name: "get_series_episodes",
      description: "Paginated episodes of a series from GET /series/{id}/episodes.",
      method: "GET",
      path: "/series/{id}/episodes",
      operationId: "getSeriesEpisodes",
      inputSchema: pageInput,
      handler: (input) =>
        run(pageInput, input, async (p) => client.getSeriesEpisodes(p.id, p.page, { token: p.token })),
    },
    {
      name: "query_series_episodes",
      description: "Query episodes of a series from GET /series/{id}/episodes/query.",
      method: "GET",
      path: "/series/{id}/episodes/query",
      operationId: "querySeriesEpisodes",
      inputSchema: episodesQueryInput,
      handler: (input) =>
        run(episodesQueryInput, input, async (p) =>
          client.querySeriesEpisodes(p.id, {
            absoluteNumber: p.absoluteNumber,
            airedSeason: p.airedSeason,
            airedEpisode: p.airedEpisode,
            dvdSeason: p.dvdSeason,
            dvdEpisode: p.dvdEpisode,
            imdbId: p.imdbId,
            page: p.page,
            language: p.language,
            token: p.token,
          })
        ),
    },
    {
      name: "get_series_episodes_query_params",
      description: "Allowed query keys for the episode query route from GET /series/{id}/episodes/query/params.",
      method: "GET",
      path: "/series/{id}/episodes/query/params",
      operationId: "getSeriesEpisodesQueryParams",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getSeriesEpisodesQueryParams(p.id, { token: p.token })),
    },
    {
      name: "get_series_episodes_summary",
      description: "Summary of episodes and seasons available for a series from GET /series/{id}/episodes/summary.",
      method: "GET",
      path: "/series/{id}/episodes/summary",
      operationId: "getSeriesEpisodesSummary",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getSeriesEpisodesSummary(p.id, { token: p.token })),
    },
    {
      name: "filter_series",
      description: "Series record filtered by a comma-separated key list from GET /series/{id}/filter.",
      method: "GET",
      path: "/series/{id}/filter",
      operationId: "filterSeries",
      inputSchema: filterInput,
      handler: (input) =>
        run(filterInput, input, async (p) =>
          client.filterSeries(p.id, p.keys, { language: p.language, token: p.token })
        ),
    },
    {
      name: "get_series_filter_params",
      description: "Keys available for the filter route from GET /series/{id}/filter/params.",
      method: "GET",
      path: "/series/{id}/filter/params",
      operationId: "getSeriesFilterParams",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) =>
          client.getSeriesFilterParams(p.id, { language: p.language, token: p.token })
        ),
    },
    {
      name: "get_series_images",
      description: "Image type counts for a series from GET /series/{id}/images.",
      method: "GET",
      path: "/series/{id}/images",
      operationId: "getSeriesImages",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.getSeriesImages(p.id, { language: p.language, token: p.token })),
    },
    {
      name: "query_series_images",
      description: "Query images of a series from GET /series/{id}/images/query.",
      method: "GET",
      path: "/series/{id}/images/query",
      operationId: "querySeriesImages",
      inputSchema: imagesQueryInput,
      handler: (input) =>
        run(imagesQueryInput, input, async (p) =>
          client.querySeriesImages(p.id, {
            keyType: p.keyType,
            resolution: p.resolution,
            subKey: p.subKey,
            language: p.language,
            token: p.token,
          })
        ),
    },
    {
      name: "get_series_images_query_params",
      description: "Allowed image query keys from GET /series/{id}/images/query/params.",
      method: "GET",
      path: "/series/{id}/images/query/params",
      operationId: "getSeriesImagesQueryParams",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) =>
          client.getSeriesImagesQueryParams(p.id, { language: p.language, token: p.token })
        ),
    },
    {
      name: "get_updated_query",
      description: "Series updated in a timeframe from GET /updated/query.",
      method: "GET",
      path: "/updated/query",
      operationId: "getUpdatedQuery",
      inputSchema: updatedQueryInput,
      handler: (input) =>
        run(updatedQueryInput, input, async (p) =>
          client.getUpdatedQuery({ fromTime: p.fromTime, toTime: p.toTime, language: p.language, token: p.token })
        ),
    },
    {
      name: "get_updated_query_params",
      description: "Valid query keys for updates from GET /updated/query/params.",
      method: "GET",
      path: "/updated/query/params",
      operationId: "getUpdatedQueryParams",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (p) => client.getUpdatedQueryParams({ token: p.token })),
    },
    {
      name: "get_user",
      description: "Basic information about the authenticated user from GET /user.",
      method: "GET",
      path: "/user",
      operationId: "getUser",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (p) => client.getUser({ token: p.token })),
    },
    {
      name: "get_user_favorites",
      description: "Favorite series of the current user from GET /user/favorites.",
      method: "GET",
      path: "/user/favorites",
      operationId: "getUserFavorites",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (p) => client.getUserFavorites({ token: p.token })),
    },
    {
      name: "delete_user_favorite",
      description: "Remove a series from favorites from DELETE /user/favorites/{id}.",
      method: "DELETE",
      path: "/user/favorites/{id}",
      operationId: "deleteUserFavorite",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (p) => client.deleteUserFavorite(p.id, { token: p.token })),
    },
    {
      name: "add_user_favorite",
      description: "Add a series to favorites from PUT /user/favorites/{id}.",
      method: "PUT",
      path: "/user/favorites/{id}",
      operationId: "addUserFavorite",
      inputSchema: idInput,
      handler: (input) => run(idInput, input, async (p) => client.addUserFavorite(p.id, { token: p.token })),
    },
    {
      name: "get_user_ratings",
      description: "All ratings of the current user from GET /user/ratings.",
      method: "GET",
      path: "/user/ratings",
      operationId: "getUserRatings",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (p) => client.getUserRatings({ token: p.token })),
    },
    {
      name: "query_user_ratings",
      description: "Ratings matching an item type from GET /user/ratings/query.",
      method: "GET",
      path: "/user/ratings/query",
      operationId: "queryUserRatings",
      inputSchema: itemTypeInput,
      handler: (input) =>
        run(itemTypeInput, input, async (p) => client.queryUserRatings(p.itemType, { token: p.token })),
    },
    {
      name: "get_user_ratings_query_params",
      description: "Valid rating query params from GET /user/ratings/query/params.",
      method: "GET",
      path: "/user/ratings/query/params",
      operationId: "getUserRatingsQueryParams",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (p) => client.getUserRatingsQueryParams({ token: p.token })),
    },
    {
      name: "delete_user_rating",
      description: "Delete one rating from DELETE /user/ratings/{itemType}/{itemId}.",
      method: "DELETE",
      path: "/user/ratings/{itemType}/{itemId}",
      operationId: "deleteUserRating",
      inputSchema: deleteRatingInput,
      handler: (input) =>
        run(deleteRatingInput, input, async (p) =>
          client.deleteUserRating(p.itemType, p.itemId, { token: p.token })
        ),
    },
    {
      name: "update_user_rating",
      description: "Update one rating from PUT /user/ratings/{itemType}/{itemId}/{itemRating}.",
      method: "PUT",
      path: "/user/ratings/{itemType}/{itemId}/{itemRating}",
      operationId: "updateUserRating",
      inputSchema: updateRatingInput,
      handler: (input) =>
        run(updateRatingInput, input, async (p) =>
          client.updateUserRating(p.itemType, p.itemId, p.itemRating, { token: p.token })
        ),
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
