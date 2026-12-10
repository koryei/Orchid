import { z } from "zod";
import { ApiError, RawgClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the RAWG API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rawg.io-v1.0-openapi";
const SERVER_VERSION = "1.0.0";

const idField = z.union([z.string().min(1), z.number().int()]);

const pageFields = {
  page: z.number().int().positive().optional().describe("A page number within the paginated result set."),
  page_size: z.number().int().positive().optional().describe("Number of results to return per page."),
};

const orderingField = {
  ordering: z.string().min(1).optional().describe("Which field to use when ordering the results."),
};

const pageSchema = z.object({ ...pageFields }).strict();
const orderedSchema = z.object({ ...orderingField, ...pageFields }).strict();
const idSchema = z.object({ id: idField }).strict();
const gamePkPageSchema = z.object({ game_pk: idField, ...pageFields }).strict();
const gamePkOrderedSchema = z.object({ game_pk: idField, ...orderingField, ...pageFields }).strict();

const gamesSchema = z
  .object({
    ...pageFields,
    search: z.string().min(1).optional().describe("Search query."),
    search_precise: z.boolean().optional().describe("Disable fuzziness for the search query."),
    search_exact: z.boolean().optional().describe("Mark the search query as exact."),
    parent_platforms: z.string().min(1).optional().describe("Filter by parent platforms, for example: `1,2,3`."),
    platforms: z.string().min(1).optional().describe("Filter by platforms, for example: `4,5`."),
    stores: z.string().min(1).optional().describe("Filter by stores, for example: `5,6`."),
    developers: z.string().min(1).optional().describe("Filter by developers, for example: `1612,18893`."),
    publishers: z.string().min(1).optional().describe("Filter by publishers, for example: `354,20987`."),
    genres: z.string().min(1).optional().describe("Filter by genres, for example: `4,51`."),
    tags: z.string().min(1).optional().describe("Filter by tags, for example: `31,7`."),
    creators: z.string().min(1).optional().describe("Filter by creators, for example: `78,28`."),
    dates: z.string().min(1).optional().describe("Filter by a release date range, for example: `2010-01-01,2018-12-31`."),
    updated: z.string().min(1).optional().describe("Filter by an update date range, for example: `2020-12-01,2020-12-31`."),
    platforms_count: z.number().int().optional().describe("Filter by platforms count, for example: `1`."),
    metacritic: z.string().min(1).optional().describe("Filter by a metacritic rating range, for example: `80,100`."),
    exclude_collection: z.number().int().optional().describe("Exclude games from a particular collection."),
    exclude_additions: z.boolean().optional().describe("Exclude additions."),
    exclude_parents: z.boolean().optional().describe("Exclude games which have additions."),
    exclude_game_series: z.boolean().optional().describe("Exclude games which are included in a game series."),
    exclude_stores: z.string().min(1).optional().describe("Exclude stores, for example: `5,6`."),
    ordering: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Available fields: `name`, `released`, `added`, `created`, `updated`, `rating`, `metacritic`. Prefix with `-` to reverse."
      ),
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

function makeTool<Schema extends z.ZodTypeAny>(config: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await config.run(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RawgClient): readonly McpTool[] {
  return [
    makeTool({
      name: "creator_roles_list",
      description: "Get a list of creator positions (jobs) from GET /creator-roles.",
      method: "GET",
      path: "/creator-roles",
      operationId: "creator-roles_list",
      inputSchema: pageSchema,
      run: (input) => client.creatorRolesList(input),
    }),
    makeTool({
      name: "creators_list",
      description: "Get a list of game creators from GET /creators.",
      method: "GET",
      path: "/creators",
      operationId: "creators_list",
      inputSchema: pageSchema,
      run: (input) => client.creatorsList(input),
    }),
    makeTool({
      name: "creators_read",
      description: "Get details of the creator identified by id or slug from GET /creators/{id}.",
      method: "GET",
      path: "/creators/{id}",
      operationId: "creators_read",
      inputSchema: idSchema,
      run: (input) => client.creatorsRead(input.id),
    }),
    makeTool({
      name: "developers_list",
      description: "Get a list of game developers from GET /developers.",
      method: "GET",
      path: "/developers",
      operationId: "developers_list",
      inputSchema: pageSchema,
      run: (input) => client.developersList(input),
    }),
    makeTool({
      name: "developers_read",
      description: "Get details of the developer identified by id or slug from GET /developers/{id}.",
      method: "GET",
      path: "/developers/{id}",
      operationId: "developers_read",
      inputSchema: idSchema,
      run: (input) => client.developersRead(input.id),
    }),
    makeTool({
      name: "games_list",
      description: "Get a list of games with search and the full filter surface from GET /games.",
      method: "GET",
      path: "/games",
      operationId: "games_list",
      inputSchema: gamesSchema,
      run: (input) => client.gamesList(input),
    }),
    makeTool({
      name: "games_additions_list",
      description: "Get a list of DLCs, GOTY editions and companion apps for a game from GET /games/{game_pk}/additions.",
      method: "GET",
      path: "/games/{game_pk}/additions",
      operationId: "games_additions_list",
      inputSchema: gamePkPageSchema,
      run: (input) => client.gamesAdditionsList(input.game_pk, { page: input.page, page_size: input.page_size }),
    }),
    makeTool({
      name: "games_development_team_list",
      description: "Get a list of individual creators on the development team from GET /games/{game_pk}/development-team.",
      method: "GET",
      path: "/games/{game_pk}/development-team",
      operationId: "games_development-team_list",
      inputSchema: gamePkOrderedSchema,
      run: (input) =>
        client.gamesDevelopmentTeamList(input.game_pk, {
          ordering: input.ordering,
          page: input.page,
          page_size: input.page_size,
        }),
    }),
    makeTool({
      name: "games_game_series_list",
      description: "Get a list of games that are part of the same series from GET /games/{game_pk}/game-series.",
      method: "GET",
      path: "/games/{game_pk}/game-series",
      operationId: "games_game-series_list",
      inputSchema: gamePkPageSchema,
      run: (input) => client.gamesGameSeriesList(input.game_pk, { page: input.page, page_size: input.page_size }),
    }),
    makeTool({
      name: "games_parent_games_list",
      description: "Get a list of parent games for DLCs and editions from GET /games/{game_pk}/parent-games.",
      method: "GET",
      path: "/games/{game_pk}/parent-games",
      operationId: "games_parent-games_list",
      inputSchema: gamePkPageSchema,
      run: (input) => client.gamesParentGamesList(input.game_pk, { page: input.page, page_size: input.page_size }),
    }),
    makeTool({
      name: "games_screenshots_list",
      description: "Get screenshots for the game from GET /games/{game_pk}/screenshots.",
      method: "GET",
      path: "/games/{game_pk}/screenshots",
      operationId: "games_screenshots_list",
      inputSchema: gamePkOrderedSchema,
      run: (input) =>
        client.gamesScreenshotsList(input.game_pk, {
          ordering: input.ordering,
          page: input.page,
          page_size: input.page_size,
        }),
    }),
    makeTool({
      name: "games_stores_list",
      description: "Get links to the stores that sell the game from GET /games/{game_pk}/stores.",
      method: "GET",
      path: "/games/{game_pk}/stores",
      operationId: "games_stores_list",
      inputSchema: gamePkOrderedSchema,
      run: (input) =>
        client.gamesStoresList(input.game_pk, {
          ordering: input.ordering,
          page: input.page,
          page_size: input.page_size,
        }),
    }),
    makeTool({
      name: "games_read",
      description: "Get details of the game identified by id or slug from GET /games/{id}.",
      method: "GET",
      path: "/games/{id}",
      operationId: "games_read",
      inputSchema: idSchema,
      run: (input) => client.gamesRead(input.id),
    }),
    makeTool({
      name: "games_achievements_read",
      description: "Get a list of game achievements from GET /games/{id}/achievements.",
      method: "GET",
      path: "/games/{id}/achievements",
      operationId: "games_achievements_read",
      inputSchema: idSchema,
      run: (input) => client.gamesAchievementsRead(input.id),
    }),
    makeTool({
      name: "games_movies_read",
      description: "Get a list of game trailers from GET /games/{id}/movies.",
      method: "GET",
      path: "/games/{id}/movies",
      operationId: "games_movies_read",
      inputSchema: idSchema,
      run: (input) => client.gamesMoviesRead(input.id),
    }),
    makeTool({
      name: "games_reddit_read",
      description: "Get the most recent posts from the game subreddit from GET /games/{id}/reddit.",
      method: "GET",
      path: "/games/{id}/reddit",
      operationId: "games_reddit_read",
      inputSchema: idSchema,
      run: (input) => client.gamesRedditRead(input.id),
    }),
    makeTool({
      name: "games_suggested_read",
      description: "Get a list of visually similar games from GET /games/{id}/suggested.",
      method: "GET",
      path: "/games/{id}/suggested",
      operationId: "games_suggested_read",
      inputSchema: idSchema,
      run: (input) => client.gamesSuggestedRead(input.id),
    }),
    makeTool({
      name: "games_twitch_read",
      description: "Get Twitch streams associated with the game from GET /games/{id}/twitch.",
      method: "GET",
      path: "/games/{id}/twitch",
      operationId: "games_twitch_read",
      inputSchema: idSchema,
      run: (input) => client.gamesTwitchRead(input.id),
    }),
    makeTool({
      name: "games_youtube_read",
      description: "Get YouTube videos associated with the game from GET /games/{id}/youtube.",
      method: "GET",
      path: "/games/{id}/youtube",
      operationId: "games_youtube_read",
      inputSchema: idSchema,
      run: (input) => client.gamesYoutubeRead(input.id),
    }),
    makeTool({
      name: "genres_list",
      description: "Get a list of video game genres from GET /genres.",
      method: "GET",
      path: "/genres",
      operationId: "genres_list",
      inputSchema: orderedSchema,
      run: (input) => client.genresList(input),
    }),
    makeTool({
      name: "genres_read",
      description: "Get details of the genre identified by id or slug from GET /genres/{id}.",
      method: "GET",
      path: "/genres/{id}",
      operationId: "genres_read",
      inputSchema: idSchema,
      run: (input) => client.genresRead(input.id),
    }),
    makeTool({
      name: "platforms_list",
      description: "Get a list of video game platforms from GET /platforms.",
      method: "GET",
      path: "/platforms",
      operationId: "platforms_list",
      inputSchema: orderedSchema,
      run: (input) => client.platformsList(input),
    }),
    makeTool({
      name: "platforms_lists_parents_list",
      description: "Get a list of parent platforms (for instance PlayStation for PS2 and PS4) from GET /platforms/lists/parents.",
      method: "GET",
      path: "/platforms/lists/parents",
      operationId: "platforms_lists_parents_list",
      inputSchema: orderedSchema,
      run: (input) => client.platformsListsParentsList(input),
    }),
    makeTool({
      name: "platforms_read",
      description: "Get details of the platform identified by id or slug from GET /platforms/{id}.",
      method: "GET",
      path: "/platforms/{id}",
      operationId: "platforms_read",
      inputSchema: idSchema,
      run: (input) => client.platformsRead(input.id),
    }),
    makeTool({
      name: "publishers_list",
      description: "Get a list of video game publishers from GET /publishers.",
      method: "GET",
      path: "/publishers",
      operationId: "publishers_list",
      inputSchema: pageSchema,
      run: (input) => client.publishersList(input),
    }),
    makeTool({
      name: "publishers_read",
      description: "Get details of the publisher identified by id or slug from GET /publishers/{id}.",
      method: "GET",
      path: "/publishers/{id}",
      operationId: "publishers_read",
      inputSchema: idSchema,
      run: (input) => client.publishersRead(input.id),
    }),
    makeTool({
      name: "stores_list",
      description: "Get a list of video game storefronts from GET /stores.",
      method: "GET",
      path: "/stores",
      operationId: "stores_list",
      inputSchema: orderedSchema,
      run: (input) => client.storesList(input),
    }),
    makeTool({
      name: "stores_read",
      description: "Get details of the store identified by id or slug from GET /stores/{id}.",
      method: "GET",
      path: "/stores/{id}",
      operationId: "stores_read",
      inputSchema: idSchema,
      run: (input) => client.storesRead(input.id),
    }),
    makeTool({
      name: "tags_list",
      description: "Get a list of tags from GET /tags.",
      method: "GET",
      path: "/tags",
      operationId: "tags_list",
      inputSchema: pageSchema,
      run: (input) => client.tagsList(input),
    }),
    makeTool({
      name: "tags_read",
      description: "Get details of the tag identified by id or slug from GET /tags/{id}.",
      method: "GET",
      path: "/tags/{id}",
      operationId: "tags_read",
      inputSchema: idSchema,
      run: (input) => client.tagsRead(input.id),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RawgClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RawgClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RawgClient());

export type { ClientOptions };
