import { z } from "zod";
import { ApiError, ListenNotesClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Listen Notes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-listennotes.com-2.0-openapi";
const SERVER_VERSION = "2.0.0";

const idSchema = z.string().min(1).max(200).describe("Resource id");
const domainSchema = z.string().min(3).max(253).describe("A publisher's domain name, e.g. nytimes.com");
const querySchema = z.string().min(1).describe("Search term, e.g. person, place, topic");
const pageSchema = z.number().int().min(1).optional().describe("Page number, starting at 1");
const safeModeSchema = z
  .union([z.literal(0), z.literal(1)])
  .optional()
  .describe("1 excludes explicit language, 0 includes it");
const flagSchema = z.union([z.literal(0), z.literal(1)]).optional();

const bestPodcastsSchema = z
  .object({
    genre_id: z.string().min(1).optional().describe("Genre id from GET /genres"),
    page: pageSchema,
    region: z.string().min(2).max(8).optional().describe("Country code of the audience, e.g. us"),
    publisher_region: z.string().min(2).max(8).optional().describe("Country code of the publisher"),
    language: z.string().min(1).optional().describe("Language name from GET /languages"),
    sort: z
      .enum([
        "recent_added_first",
        "oldest_added_first",
        "recent_published_first",
        "oldest_published_first",
        "listen_score",
      ])
      .optional()
      .describe("How to sort the podcasts"),
    safe_mode: safeModeSchema,
  })
  .strict();

const curatedPodcastsSchema = z.object({ page: pageSchema }).strict();

const curatedPodcastByIdSchema = z.object({ id: idSchema }).strict();

const episodesInBatchSchema = z
  .object({ ids: z.string().min(1).describe("Comma-separated list of up to 10 episode ids") })
  .strict();

const episodeByIdSchema = z
  .object({
    id: idSchema,
    show_transcript: flagSchema.describe("1 includes the transcript when available"),
  })
  .strict();

const episodeRecommendationsSchema = z.object({ id: idSchema, safe_mode: safeModeSchema }).strict();

const genresSchema = z
  .object({ top_level_only: flagSchema.describe("1 returns only top level genres") })
  .strict();

const emptySchema = z.object({}).strict();

const playlistsSchema = z
  .object({
    sort: z.enum(["recent_added_first", "oldest_added_first", "name_a_to_z", "name_z_to_a"]).optional(),
    page: pageSchema,
  })
  .strict();

const playlistByIdSchema = z
  .object({
    id: idSchema,
    type: z.enum(["episode_list", "podcast_list"]).optional().describe("The kind of items in this playlist"),
    last_timestamp_ms: z.number().int().min(0).optional().describe("Pagination cursor from the previous response"),
    sort: z
      .enum(["recent_added_first", "oldest_added_first", "recent_published_first", "oldest_published_first"])
      .optional(),
  })
  .strict();

const podcastsInBatchSchema = z
  .object({
    ids: z.string().min(1).optional().describe("Comma-separated podcast ids"),
    rsses: z.string().min(1).optional().describe("Comma-separated rss urls"),
    itunes_ids: z.string().min(1).optional().describe("Comma-separated Apple Podcasts ids"),
    spotify_ids: z.string().min(1).optional().describe("Comma-separated Spotify ids"),
    next_episode_pub_date: z.number().int().optional().describe("Pagination cursor for latest episodes"),
    show_latest_episodes: flagSchema.describe("1 fetches up to 15 latest episodes"),
  })
  .strict();

const podcastsByDomainSchema = z.object({ domain_name: domainSchema, page: pageSchema }).strict();

const submitPodcastSchema = z
  .object({
    rss: z.string().min(1).describe("A valid podcast rss url"),
    email: z.string().min(3).optional().describe("Email notified once the podcast is accepted"),
  })
  .strict();

const deletePodcastSchema = z
  .object({ id: idSchema, reason: z.string().max(500).optional().describe("Why the podcast should be deleted") })
  .strict();

const podcastByIdSchema = z
  .object({
    id: idSchema,
    next_episode_pub_date: z.number().int().optional().describe("Pagination cursor for episodes"),
    sort: z.enum(["recent_first", "oldest_first"]).optional(),
  })
  .strict();

const podcastIdSchema = z.object({ id: idSchema }).strict();

const podcastRecommendationsSchema = z.object({ id: idSchema, safe_mode: safeModeSchema }).strict();

const relatedSearchesSchema = z.object({ q: querySchema }).strict();

const searchSchema = z
  .object({
    q: querySchema,
    sort_by_date: flagSchema.describe("0 sorts by relevance, 1 sorts by date"),
    type: z.enum(["episode", "podcast", "curated"]).optional().describe("What to search for"),
    offset: z.number().int().min(0).optional().describe("Pagination offset from next_offset"),
    len_min: z.number().int().min(0).optional().describe("Minimum audio length in minutes"),
    len_max: z.number().int().min(0).optional().describe("Maximum audio length in minutes"),
    episode_count_min: z.number().int().min(0).optional(),
    episode_count_max: z.number().int().min(0).optional(),
    update_freq_min: z.number().int().min(0).optional().describe("Minimum update frequency in hours"),
    update_freq_max: z.number().int().min(0).optional().describe("Maximum update frequency in hours"),
    genre_ids: z.string().min(1).optional().describe("Comma-delimited genre ids"),
    published_before: z.number().int().min(0).optional().describe("Published before this timestamp (ms)"),
    published_after: z.number().int().min(0).optional().describe("Published after this timestamp (ms)"),
    only_in: z.string().min(1).optional().describe("Fields to search: title,description,author,audio"),
    language: z.string().min(1).optional(),
    region: z.string().min(1).optional(),
    ocid: z.string().min(1).optional().describe("Only these podcast ids (comma-delimited)"),
    ncid: z.string().min(1).optional().describe("Exclude these podcast ids (comma-delimited)"),
    safe_mode: safeModeSchema,
    unique_podcasts: flagSchema.describe("1 keeps only one episode per podcast"),
    page_size: z.number().int().min(1).max(10).optional().describe("Results per page, 1-10"),
  })
  .strict();

const spellcheckSchema = z.object({ q: querySchema }).strict();

const typeaheadSchema = z
  .object({
    q: querySchema,
    show_podcasts: flagSchema.describe("1 suggests podcasts"),
    show_genres: flagSchema.describe("1 suggests genres"),
    safe_mode: safeModeSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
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
export function createMcpTools(client: ListenNotesClient): readonly McpTool[] {
  return [
    {
      name: "get_best_podcasts",
      description: "Fetch curated best podcasts by genre, region, language or publisher region (GET /best_podcasts).",
      method: "GET",
      path: "/best_podcasts",
      operationId: "getBestPodcasts",
      inputSchema: bestPodcastsSchema,
      handler: (input) => run(bestPodcastsSchema, input, (p) => client.getBestPodcasts(p)),
    },
    {
      name: "get_curated_podcasts",
      description: "Fetch curated lists of podcasts, e.g. from online media (GET /curated_podcasts).",
      method: "GET",
      path: "/curated_podcasts",
      operationId: "getCuratedPodcasts",
      inputSchema: curatedPodcastsSchema,
      handler: (input) => run(curatedPodcastsSchema, input, (p) => client.getCuratedPodcasts(p)),
    },
    {
      name: "get_curated_podcast_by_id",
      description: "Fetch one curated list of podcasts with full metadata by id (GET /curated_podcasts/{id}).",
      method: "GET",
      path: "/curated_podcasts/{id}",
      operationId: "getCuratedPodcastById",
      inputSchema: curatedPodcastByIdSchema,
      handler: (input) => run(curatedPodcastByIdSchema, input, (p) => client.getCuratedPodcastById(p.id)),
    },
    {
      name: "get_episodes_in_batch",
      description: "Batch fetch basic metadata for up to 10 episodes by id (POST /episodes).",
      method: "POST",
      path: "/episodes",
      operationId: "getEpisodesInBatch",
      inputSchema: episodesInBatchSchema,
      handler: (input) => run(episodesInBatchSchema, input, (p) => client.getEpisodesInBatch(p)),
    },
    {
      name: "get_episode_by_id",
      description: "Fetch detailed metadata for one episode, optionally with its transcript (GET /episodes/{id}).",
      method: "GET",
      path: "/episodes/{id}",
      operationId: "getEpisodeById",
      inputSchema: episodeByIdSchema,
      handler: (input) =>
        run(episodeByIdSchema, input, (p) =>
          client.getEpisodeById(p.id, { show_transcript: p.show_transcript })
        ),
    },
    {
      name: "get_episode_recommendations",
      description: "Fetch up to 8 episode recommendations for an episode id (GET /episodes/{id}/recommendations).",
      method: "GET",
      path: "/episodes/{id}/recommendations",
      operationId: "getEpisodeRecommendations",
      inputSchema: episodeRecommendationsSchema,
      handler: (input) =>
        run(episodeRecommendationsSchema, input, (p) =>
          client.getEpisodeRecommendations(p.id, { safe_mode: p.safe_mode })
        ),
    },
    {
      name: "get_genres",
      description: "Fetch the list of supported podcast genres (GET /genres).",
      method: "GET",
      path: "/genres",
      operationId: "getGenres",
      inputSchema: genresSchema,
      handler: (input) => run(genresSchema, input, (p) => client.getGenres(p)),
    },
    {
      name: "just_listen",
      description: "Fetch a random recently published podcast episode (GET /just_listen).",
      method: "GET",
      path: "/just_listen",
      operationId: "justListen",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.justListen()),
    },
    {
      name: "get_languages",
      description: "Fetch the list of supported podcast languages (GET /languages).",
      method: "GET",
      path: "/languages",
      operationId: "getLanguages",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getLanguages()),
    },
    {
      name: "get_playlists",
      description: "Fetch a page of your Listen Later playlists (GET /playlists).",
      method: "GET",
      path: "/playlists",
      operationId: "getPlaylists",
      inputSchema: playlistsSchema,
      handler: (input) => run(playlistsSchema, input, (p) => client.getPlaylists(p)),
    },
    {
      name: "get_playlist_by_id",
      description: "Fetch a playlist's info and its episodes or podcasts (GET /playlists/{id}).",
      method: "GET",
      path: "/playlists/{id}",
      operationId: "getPlaylistById",
      inputSchema: playlistByIdSchema,
      handler: (input) =>
        run(playlistByIdSchema, input, (p) =>
          client.getPlaylistById(p.id, {
            type: p.type,
            last_timestamp_ms: p.last_timestamp_ms,
            sort: p.sort,
          })
        ),
    },
    {
      name: "get_podcasts_in_batch",
      description: "Batch fetch basic metadata for podcasts by id, rss, iTunes id or Spotify id (POST /podcasts).",
      method: "POST",
      path: "/podcasts",
      operationId: "getPodcastsInBatch",
      inputSchema: podcastsInBatchSchema,
      handler: (input) => run(podcastsInBatchSchema, input, (p) => client.getPodcastsInBatch(p)),
    },
    {
      name: "get_podcasts_by_domain_name",
      description: "Fetch podcasts published by a domain name, e.g. nytimes.com (GET /podcasts/domains/{domain_name}).",
      method: "GET",
      path: "/podcasts/domains/{domain_name}",
      operationId: "getPodcastsByDomainName",
      inputSchema: podcastsByDomainSchema,
      handler: (input) =>
        run(podcastsByDomainSchema, input, (p) => client.getPodcastsByDomainName(p.domain_name, { page: p.page })),
    },
    {
      name: "submit_podcast",
      description: "Submit a new podcast rss url to the Listen Notes directory (POST /podcasts/submit).",
      method: "POST",
      path: "/podcasts/submit",
      operationId: "submitPodcast",
      inputSchema: submitPodcastSchema,
      handler: (input) => run(submitPodcastSchema, input, (p) => client.submitPodcast(p)),
    },
    {
      name: "delete_podcast_by_id",
      description: "Request the deletion of a podcast by id, optionally with a reason (DELETE /podcasts/{id}).",
      method: "DELETE",
      path: "/podcasts/{id}",
      operationId: "deletePodcastById",
      inputSchema: deletePodcastSchema,
      handler: (input) => run(deletePodcastSchema, input, (p) => client.deletePodcastById(p.id, { reason: p.reason })),
    },
    {
      name: "get_podcast_by_id",
      description: "Fetch detailed metadata and a page of episodes for a podcast (GET /podcasts/{id}).",
      method: "GET",
      path: "/podcasts/{id}",
      operationId: "getPodcastById",
      inputSchema: podcastByIdSchema,
      handler: (input) =>
        run(podcastByIdSchema, input, (p) =>
          client.getPodcastById(p.id, { next_episode_pub_date: p.next_episode_pub_date, sort: p.sort })
        ),
    },
    {
      name: "get_podcast_audience",
      description: "Fetch audience demographics by region for a podcast (GET /podcasts/{id}/audience).",
      method: "GET",
      path: "/podcasts/{id}/audience",
      operationId: "getPodcastAudience",
      inputSchema: podcastIdSchema,
      handler: (input) => run(podcastIdSchema, input, (p) => client.getPodcastAudience(p.id)),
    },
    {
      name: "get_podcast_recommendations",
      description: "Fetch up to 8 podcast recommendations for a podcast id (GET /podcasts/{id}/recommendations).",
      method: "GET",
      path: "/podcasts/{id}/recommendations",
      operationId: "getPodcastRecommendations",
      inputSchema: podcastRecommendationsSchema,
      handler: (input) =>
        run(podcastRecommendationsSchema, input, (p) =>
          client.getPodcastRecommendations(p.id, { safe_mode: p.safe_mode })
        ),
    },
    {
      name: "get_regions",
      description: "Fetch the supported country codes and names for best podcasts (GET /regions).",
      method: "GET",
      path: "/regions",
      operationId: "getRegions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getRegions()),
    },
    {
      name: "get_related_searches",
      description: "Suggest related search terms for a search term (GET /related_searches).",
      method: "GET",
      path: "/related_searches",
      operationId: "getRelatedSearches",
      inputSchema: relatedSearchesSchema,
      handler: (input) => run(relatedSearchesSchema, input, (p) => client.getRelatedSearches(p)),
    },
    {
      name: "search",
      description:
        "Full-text search over episodes, podcasts or curated lists with rich filters (GET /search).",
      method: "GET",
      path: "/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, (p) => client.search(p)),
    },
    {
      name: "spellcheck",
      description: "Suggest spelling corrections for a search term (GET /spellcheck).",
      method: "GET",
      path: "/spellcheck",
      operationId: "spellcheck",
      inputSchema: spellcheckSchema,
      handler: (input) => run(spellcheckSchema, input, (p) => client.spellcheck(p)),
    },
    {
      name: "get_trending_searches",
      description: "Fetch the most recent trending search terms (GET /trending_searches).",
      method: "GET",
      path: "/trending_searches",
      operationId: "getTrendingSearches",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getTrendingSearches()),
    },
    {
      name: "typeahead",
      description: "Suggest search terms, genres and podcasts for a partial query (GET /typeahead).",
      method: "GET",
      path: "/typeahead",
      operationId: "typeahead",
      inputSchema: typeaheadSchema,
      handler: (input) => run(typeaheadSchema, input, (p) => client.typeahead(p)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ListenNotesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ListenNotesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ListenNotesClient());
