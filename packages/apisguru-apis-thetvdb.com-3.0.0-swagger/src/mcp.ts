import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets, type ClientOptions, type ResponseMeta } from "./client";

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

/** Hard limits that neutralise oversized and deeply nested payload attacks. */
const MAX_TEXT_LENGTH = 512;
const MAX_KEYS = 32;
const MAX_DEPTH = 8;
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const LANGUAGE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

/**
 * Walk an untrusted input and refuse payloads that are too large, too deep or
 * that carry prototype-pollution keys.
 */
export function assertBoundedInput(input: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(input)) {
    if (input.length > MAX_KEYS) {
      throw new Error("Input array too large");
    }
    for (const entry of input) {
      assertBoundedInput(entry, depth + 1);
    }
    return;
  }
  if (input !== null && typeof input === "object") {
    const entries = Object.entries(input as Record<string, unknown>);
    if (entries.length > MAX_KEYS) {
      throw new Error("Input object has too many keys");
    }
    for (const [key, value] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe key rejected: ${key}`);
      }
      assertBoundedInput(value, depth + 1);
    }
    return;
  }
  if (typeof input === "string" && input.length > MAX_TEXT_LENGTH) {
    throw new Error("Input string too long");
  }
}

function boundedText(label: string): z.ZodString {
  return z.string().min(1).max(MAX_TEXT_LENGTH).describe(label);
}

const idSchema = z.coerce.number().int().positive().describe("Numeric record id");
const languageHeader = z
  .string()
  .min(2)
  .max(35)
  .regex(LANGUAGE_PATTERN, "Invalid Accept-Language value")
  .optional()
  .describe("Accept-Language header value, e.g. en or de");
const tokenOverride = boundedText("JWT overriding the client token").optional();
const callFields = { language: languageHeader, token: tokenOverride };

const emptyInput = z.object({ ...callFields }).strict();
const idInput = z.object({ id: idSchema, ...callFields }).strict();
const languageIdInput = z
  .object({ id: z.union([boundedText("Language id"), z.number().int()]), ...callFields })
  .strict();
const loginInput = z
  .object({
    apikey: boundedText("API key").optional(),
    username: boundedText("Username").optional(),
    userkey: boundedText("User key").optional(),
    ...callFields,
  })
  .strict();
const sinceInput = z.object({ since: boundedText("Epoch time to start the range"), ...callFields }).strict();
const searchSeriesInput = z
  .object({
    name: boundedText("Series name").optional(),
    imdbId: boundedText("IMDB id").optional(),
    zap2itId: boundedText("Zap2it id").optional(),
    slug: boundedText("Series slug").optional(),
    ...callFields,
  })
  .strict();
const pageInput = z.object({ id: idSchema, page: boundedText("Page number").optional(), ...callFields }).strict();
const episodesQueryInput = z
  .object({
    id: idSchema,
    absoluteNumber: boundedText("Absolute number").optional(),
    airedSeason: boundedText("Aired season").optional(),
    airedEpisode: boundedText("Aired episode").optional(),
    dvdSeason: boundedText("DVD season").optional(),
    dvdEpisode: boundedText("DVD episode").optional(),
    imdbId: boundedText("IMDB id").optional(),
    page: boundedText("Page number").optional(),
    ...callFields,
  })
  .strict();
const filterInput = z
  .object({ id: idSchema, keys: boundedText("Comma-separated filter keys"), ...callFields })
  .strict();
const imagesQueryInput = z
  .object({
    id: idSchema,
    keyType: boundedText("Image key type").optional(),
    resolution: boundedText("Image resolution").optional(),
    subKey: boundedText("Image sub key").optional(),
    ...callFields,
  })
  .strict();
const updatedQueryInput = z
  .object({
    fromTime: boundedText("Epoch time to start the range"),
    toTime: boundedText("Epoch time to end the range").optional(),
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

function tokenOf(input: unknown): string | undefined {
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    const value = (input as Record<string, unknown>).token;
    if (typeof value === "string") {
      return value;
    }
  }
  return undefined;
}

function errorResult(error: unknown, secrets: readonly (string | undefined)[] = []): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message, secrets);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const secrets: readonly (string | undefined)[] = [tokenOf(input)];
  let parsed: Record<string, unknown>;
  try {
    assertBoundedInput(input);
    parsed = schema.parse(input) as Record<string, unknown>;
  } catch (error) {
    return errorResult(error, secrets);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error, secrets);
  }
}

function num(parsed: Record<string, unknown>, key: string): number {
  return Number(parsed[key]);
}

function str(parsed: Record<string, unknown>, key: string): string {
  return String(parsed[key]);
}

function optStr(parsed: Record<string, unknown>, key: string): string | undefined {
  return parsed[key] === undefined ? undefined : String(parsed[key]);
}

function callOpts(parsed: Record<string, unknown>): { language?: string; token?: string } {
  return { language: optStr(parsed, "language"), token: optStr(parsed, "token") };
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly execute: (client: OrchidClient, parsed: Record<string, unknown>) => Promise<unknown>;
}

function spec(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  schema: z.ZodTypeAny,
  execute: (client: OrchidClient, parsed: Record<string, unknown>) => Promise<unknown>
): ToolSpec {
  return { name, description, method, path, operationId, schema, execute };
}

const TOOL_SPECS: readonly ToolSpec[] = [
  spec("get_episode", "Full information for an episode id from GET /episodes/{id}.", "GET", "/episodes/{id}", "getEpisode", idInput,
    (c, p) => c.getEpisode(num(p, "id"), callOpts(p))),
  spec("get_languages", "All available languages from GET /languages.", "GET", "/languages", "getLanguages", emptyInput,
    (c, p) => c.getLanguages(callOpts(p))),
  spec("get_language", "Information about a language from GET /languages/{id}.", "GET", "/languages/{id}", "getLanguage", languageIdInput,
    (c, p) => c.getLanguage(str(p, "id"), callOpts(p))),
  spec("login", "Exchange API key and credentials for a JWT token from POST /login.", "POST", "/login", "login", loginInput,
    (c, p) => c.login({ apikey: optStr(p, "apikey"), username: optStr(p, "username"), userkey: optStr(p, "userkey") }, { token: optStr(p, "token") })),
  spec("get_movie", "Movie record for a movie id from GET /movies/{id}.", "GET", "/movies/{id}", "getMovie", idInput,
    (c, p) => c.getMovie(num(p, "id"), callOpts(p))),
  spec("get_movie_updates", "Movie ids updated since a timestamp from GET /movieupdates.", "GET", "/movieupdates", "getMovieUpdates", sinceInput,
    (c, p) => c.getMovieUpdates(str(p, "since"), { token: optStr(p, "token") })),
  spec("refresh_token", "Refresh the current JWT token from GET /refresh_token.", "GET", "/refresh_token", "refreshToken", emptyInput,
    (c, p) => c.refreshToken({ token: optStr(p, "token") })),
  spec("search_series", "Search series by name, imdb id, zap2it id or slug from GET /search/series.", "GET", "/search/series", "searchSeries", searchSeriesInput,
    (c, p) => c.searchSeries({ name: optStr(p, "name"), imdbId: optStr(p, "imdbId"), zap2itId: optStr(p, "zap2itId"), slug: optStr(p, "slug"), ...callOpts(p) })),
  spec("get_search_series_params", "Valid query keys for /search/series from GET /search/series/params.", "GET", "/search/series/params", "getSearchSeriesParams", emptyInput,
    (c, p) => c.getSearchSeriesParams({ token: optStr(p, "token") })),
  spec("get_series", "Full series record from GET /series/{id}.", "GET", "/series/{id}", "getSeries", idInput,
    (c, p) => c.getSeries(num(p, "id"), callOpts(p))),
  spec("head_series", "Header information only, e.g. Last-Updated, from HEAD /series/{id}.", "HEAD", "/series/{id}", "headSeries", idInput,
    (c, p): Promise<ResponseMeta> => c.headSeries(num(p, "id"), callOpts(p))),
];

const REST_SPECS: readonly ToolSpec[] = [
  spec("get_series_actors", "Actors for a series from GET /series/{id}/actors.", "GET", "/series/{id}/actors", "getSeriesActors", idInput,
    (c, p) => c.getSeriesActors(num(p, "id"), { token: optStr(p, "token") })),
  spec("get_series_episodes", "Paginated episodes of a series from GET /series/{id}/episodes.", "GET", "/series/{id}/episodes", "getSeriesEpisodes", pageInput,
    (c, p) => c.getSeriesEpisodes(num(p, "id"), optStr(p, "page"), { token: optStr(p, "token") })),
  spec("query_series_episodes", "Query episodes of a series from GET /series/{id}/episodes/query.", "GET", "/series/{id}/episodes/query", "querySeriesEpisodes", episodesQueryInput,
    (c, p) => c.querySeriesEpisodes(num(p, "id"), {
      absoluteNumber: optStr(p, "absoluteNumber"),
      airedSeason: optStr(p, "airedSeason"),
      airedEpisode: optStr(p, "airedEpisode"),
      dvdSeason: optStr(p, "dvdSeason"),
      dvdEpisode: optStr(p, "dvdEpisode"),
      imdbId: optStr(p, "imdbId"),
      page: optStr(p, "page"),
      ...callOpts(p),
    })),
  spec("get_series_episodes_query_params", "Allowed query keys for the episode query route from GET /series/{id}/episodes/query/params.", "GET", "/series/{id}/episodes/query/params", "getSeriesEpisodesQueryParams", idInput,
    (c, p) => c.getSeriesEpisodesQueryParams(num(p, "id"), { token: optStr(p, "token") })),
  spec("get_series_episodes_summary", "Summary of episodes and seasons for a series from GET /series/{id}/episodes/summary.", "GET", "/series/{id}/episodes/summary", "getSeriesEpisodesSummary", idInput,
    (c, p) => c.getSeriesEpisodesSummary(num(p, "id"), { token: optStr(p, "token") })),
  spec("filter_series", "Series record filtered by a key list from GET /series/{id}/filter.", "GET", "/series/{id}/filter", "filterSeries", filterInput,
    (c, p) => c.filterSeries(num(p, "id"), str(p, "keys"), callOpts(p))),
  spec("get_series_filter_params", "Keys available for the filter route from GET /series/{id}/filter/params.", "GET", "/series/{id}/filter/params", "getSeriesFilterParams", idInput,
    (c, p) => c.getSeriesFilterParams(num(p, "id"), callOpts(p))),
  spec("get_series_images", "Image type counts for a series from GET /series/{id}/images.", "GET", "/series/{id}/images", "getSeriesImages", idInput,
    (c, p) => c.getSeriesImages(num(p, "id"), callOpts(p))),
  spec("query_series_images", "Query images of a series from GET /series/{id}/images/query.", "GET", "/series/{id}/images/query", "querySeriesImages", imagesQueryInput,
    (c, p) => c.querySeriesImages(num(p, "id"), {
      keyType: optStr(p, "keyType"),
      resolution: optStr(p, "resolution"),
      subKey: optStr(p, "subKey"),
      ...callOpts(p),
    })),
  spec("get_series_images_query_params", "Allowed image query keys from GET /series/{id}/images/query/params.", "GET", "/series/{id}/images/query/params", "getSeriesImagesQueryParams", idInput,
    (c, p) => c.getSeriesImagesQueryParams(num(p, "id"), callOpts(p))),
  spec("get_updated_query", "Series updated in a timeframe from GET /updated/query.", "GET", "/updated/query", "getUpdatedQuery", updatedQueryInput,
    (c, p) => c.getUpdatedQuery({ fromTime: str(p, "fromTime"), toTime: optStr(p, "toTime"), ...callOpts(p) })),
  spec("get_updated_query_params", "Valid query keys for updates from GET /updated/query/params.", "GET", "/updated/query/params", "getUpdatedQueryParams", emptyInput,
    (c, p) => c.getUpdatedQueryParams({ token: optStr(p, "token") })),
  spec("get_user", "Basic information about the authenticated user from GET /user.", "GET", "/user", "getUser", emptyInput,
    (c, p) => c.getUser({ token: optStr(p, "token") })),
  spec("get_user_favorites", "Favorite series of the current user from GET /user/favorites.", "GET", "/user/favorites", "getUserFavorites", emptyInput,
    (c, p) => c.getUserFavorites({ token: optStr(p, "token") })),
  spec("delete_user_favorite", "Remove a series from favorites from DELETE /user/favorites/{id}.", "DELETE", "/user/favorites/{id}", "deleteUserFavorite", idInput,
    (c, p) => c.deleteUserFavorite(num(p, "id"), { token: optStr(p, "token") })),
  spec("add_user_favorite", "Add a series to favorites from PUT /user/favorites/{id}.", "PUT", "/user/favorites/{id}", "addUserFavorite", idInput,
    (c, p) => c.addUserFavorite(num(p, "id"), { token: optStr(p, "token") })),
  spec("get_user_ratings", "All ratings of the current user from GET /user/ratings.", "GET", "/user/ratings", "getUserRatings", emptyInput,
    (c, p) => c.getUserRatings({ token: optStr(p, "token") })),
  spec("query_user_ratings", "Ratings matching an item type from GET /user/ratings/query.", "GET", "/user/ratings/query", "queryUserRatings", itemTypeInput,
    (c, p) => c.queryUserRatings(optStr(p, "itemType"), { token: optStr(p, "token") })),
  spec("get_user_ratings_query_params", "Valid rating query params from GET /user/ratings/query/params.", "GET", "/user/ratings/query/params", "getUserRatingsQueryParams", emptyInput,
    (c, p) => c.getUserRatingsQueryParams({ token: optStr(p, "token") })),
  spec("delete_user_rating", "Delete one rating from DELETE /user/ratings/{itemType}/{itemId}.", "DELETE", "/user/ratings/{itemType}/{itemId}", "deleteUserRating", deleteRatingInput,
    (c, p) => c.deleteUserRating(str(p, "itemType"), num(p, "itemId"), { token: optStr(p, "token") })),
  spec("update_user_rating", "Update one rating from PUT /user/ratings/{itemType}/{itemId}/{itemRating}.", "PUT", "/user/ratings/{itemType}/{itemId}/{itemRating}", "updateUserRating", updateRatingInput,
    (c, p) => c.updateUserRating(str(p, "itemType"), num(p, "itemId"), num(p, "itemRating"), { token: optStr(p, "token") })),
];

function toTool(client: OrchidClient, entry: ToolSpec): McpTool {
  return {
    name: entry.name,
    description: entry.description,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: entry.schema,
    handler: (input) => run(entry.schema, input, (parsed) => entry.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...TOOL_SPECS, ...REST_SPECS].map((entry) => toTool(client, entry));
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
