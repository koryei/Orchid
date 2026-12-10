/**
 * Semantic MCP server for the Zeno.fm Aggregators API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool carrying a strict
 * Zod input schema and an executable handler wired to {@link ZenoFmClient}.
 */
import { z } from "zod";
import {
  ZenoFmClient,
  type ClientConfig,
  type Country,
  type CreatePodcastEpisodeParams,
  type CreatePodcastParams,
  type EpisodeListQuery,
  type FilePart,
  type Language,
  type Podcast,
  type PodcastCategory,
  type PodcastDraft,
  type PodcastEpisode,
  type PodcastEpisodeDraft,
  type PodcastEpisodeList,
  type PodcastSearchParams,
  type PodcastSearchResults,
  type StationGenre,
  type StationList,
  type StationListQuery,
  type StationSearchParams,
  type StationSearchResults,
  type UpdatePodcastEpisodeParams,
  type UpdatePodcastParams,
} from "./client.js";

const podcastKey = z
  .string()
  .min(1)
  .describe("Stable key identifying the podcast, e.g. '3f1c9a2b'.");
const episodeKey = z
  .string()
  .min(1)
  .describe("Stable key identifying a podcast episode inside the podcast.");

const filePart = z
  .union([z.instanceof(Blob), z.instanceof(Uint8Array), z.string()])
  .describe("Uploaded file content: a Blob, raw bytes, or a path/label string.");

const podcastFiltersSchema = z
  .object({
    category: z.array(z.string()).optional().describe("Filter by podcast category ids."),
    country: z.array(z.string()).optional().describe("Filter by ISO country codes."),
    language: z.array(z.string()).optional().describe("Filter by language names."),
    podcastType: z.enum(["podcasts", "shows"]).optional().describe("Restrict to podcasts or shows."),
  })
  .strict();

const podcastSearchSchema = z
  .object({
    filters: podcastFiltersSchema.optional(),
    hitsPerPage: z.number().int().min(1).max(1000).optional().describe("Page size, 1-1000."),
    page: z.number().int().min(1).optional().describe("1-based page index."),
    query: z.string().optional().describe("Free-text search query."),
  })
  .strict();

const stationFiltersSchema = z
  .object({
    country: z.array(z.string()).optional().describe("Filter by ISO country codes."),
    genre: z.array(z.string()).optional().describe("Filter by station genres."),
    language: z.array(z.string()).optional().describe("Filter by language names."),
  })
  .strict();

const stationSearchSchema = z
  .object({
    filters: stationFiltersSchema.optional(),
    hitsPerPage: z.number().int().min(1).max(1000).optional().describe("Page size, 1-1000."),
    page: z.number().int().min(1).optional().describe("1-based page index."),
    query: z.string().optional().describe("Free-text search query."),
  })
  .strict();

const podcastDraftSchema = z
  .object({
    author: z.string().optional(),
    block: z.boolean().optional(),
    categories: z.array(z.string()).optional(),
    copyright: z.string().optional(),
    country: z.string().optional(),
    description: z.string().optional(),
    explicit: z.boolean().optional(),
    image: z.string().optional(),
    key: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    language: z.string().optional(),
    link: z.string().optional(),
    ownerEmail: z.string().optional(),
    ownerName: z.string().optional(),
    showType: z.string().optional(),
    subtitle: z.string().optional(),
    summary: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const podcastEpisodeDraftSchema = z
  .object({
    author: z.string().optional(),
    block: z.boolean().optional(),
    description: z.string().optional(),
    duration: z.number().int().optional(),
    episode: z.number().int().optional(),
    episodeType: z.string().optional(),
    explicit: z.boolean().optional(),
    fileUrl: z.string().optional(),
    image: z.string().optional(),
    key: z.string().optional(),
    link: z.string().optional(),
    publishDate: z.string().optional().describe("ISO-8601 date-time of publication."),
    season: z.number().int().optional(),
    size: z.number().int().optional(),
    subtitle: z.string().optional(),
    summary: z.string().optional(),
    tags: z.array(z.string()).optional(),
    title: z.string().optional(),
  })
  .strict();

const episodeListSchema = z
  .object({
    limit: z.union([z.string(), z.number()]).optional().describe("Maximum episodes to return (default '10', max 1000)."),
    offset: z.union([z.string(), z.number()]).optional().describe("Offset into the episode list (default '0')."),
  })
  .strict();

const stationListSchema = z
  .object({
    page: z.union([z.string(), z.number()]).optional().describe("1-based page index (default '1')."),
    hitsPerPage: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Page size, 1-1000 (default '10')."),
  })
  .strict();

const emptySchema = z.object({}).strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ZenoFmClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "zeno_getPodcastCategories",
    description: "List the podcast categories usable as search filters.",
    method: "GET",
    path: "/api/v2/podcasts/categories",
    operationId: "getPodcastCategories",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getPodcastCategories(),
  }),
  defineTool({
    name: "zeno_getPodcastCountries",
    description: "List the countries usable as podcast search filters.",
    method: "GET",
    path: "/api/v2/podcasts/countries",
    operationId: "getPodcastCountries",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getPodcastCountries(),
  }),
  defineTool({
    name: "zeno_createPodcast",
    description: "Create a podcast with its logo upload.",
    method: "POST",
    path: "/api/v2/podcasts/create",
    operationId: "createPodcast",
    inputSchema: z.object({ file_logo: filePart, podcast: podcastDraftSchema }).strict(),
    handler: (input: CreatePodcastParams, { client }) => client.createPodcast(input),
  }),
  defineTool({
    name: "zeno_getPodcastLanguages",
    description: "List the languages usable as podcast search filters.",
    method: "GET",
    path: "/api/v2/podcasts/languages",
    operationId: "getPodcastLanguages",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getPodcastLanguages(),
  }),
  defineTool({
    name: "zeno_searchPodcasts",
    description: "Search podcasts with paging and category/country/language filters.",
    method: "POST",
    path: "/api/v2/podcasts/search",
    operationId: "searchPodcasts",
    inputSchema: podcastSearchSchema,
    handler: (input: PodcastSearchParams, { client }) => client.searchPodcasts(input),
  }),
  defineTool({
    name: "zeno_deletePodcast",
    description: "Delete a podcast by key.",
    method: "DELETE",
    path: "/api/v2/podcasts/{podcastKey}",
    operationId: "deletePodcast",
    inputSchema: z.object({ podcastKey }).strict(),
    handler: (input: { podcastKey: string }, { client }) => client.deletePodcast(input.podcastKey),
  }),
  defineTool({
    name: "zeno_getPodcast",
    description: "Fetch a single podcast by key.",
    method: "GET",
    path: "/api/v2/podcasts/{podcastKey}",
    operationId: "getPodcast",
    inputSchema: z.object({ podcastKey }).strict(),
    handler: (input: { podcastKey: string }, { client }) => client.getPodcast(input.podcastKey),
  }),
  defineTool({
    name: "zeno_updatePodcast",
    description: "Update a podcast, optionally replacing its logo.",
    method: "PUT",
    path: "/api/v2/podcasts/{podcastKey}",
    operationId: "updatePodcast",
    inputSchema: z.object({ podcastKey, podcast: podcastDraftSchema, file_logo: filePart.optional() }).strict(),
    handler: (input: { podcastKey: string } & UpdatePodcastParams, { client }) =>
      client.updatePodcast(input.podcastKey, { podcast: input.podcast, file_logo: input.file_logo }),
  }),
  defineTool({
    name: "zeno_getPodcastEpisodes",
    description: "List the episodes of a podcast with limit/offset paging.",
    method: "GET",
    path: "/api/v2/podcasts/{podcastKey}/episodes",
    operationId: "getPodcastEpisodes",
    inputSchema: z.object({ podcastKey, ...episodeListSchema.shape }).strict(),
    handler: (input: { podcastKey: string } & EpisodeListQuery, { client }) =>
      client.getPodcastEpisodes(input.podcastKey, { limit: input.limit, offset: input.offset }),
  }),
  defineTool({
    name: "zeno_createPodcastEpisode",
    description: "Create a podcast episode with logo and media uploads.",
    method: "POST",
    path: "/api/v2/podcasts/{podcastKey}/episodes/create",
    operationId: "createPodcastEpisode",
    inputSchema: z
      .object({ podcastKey, episode: podcastEpisodeDraftSchema, file_logo: filePart, file_media: filePart })
      .strict(),
    handler: (input: { podcastKey: string } & CreatePodcastEpisodeParams, { client }) =>
      client.createPodcastEpisode(input.podcastKey, {
        episode: input.episode,
        file_logo: input.file_logo,
        file_media: input.file_media,
      }),
  }),
  defineTool({
    name: "zeno_deletePodcastEpisode",
    description: "Delete a podcast episode by podcast key and episode key.",
    method: "DELETE",
    path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
    operationId: "deletePodcast_1",
    inputSchema: z.object({ podcastKey, episodeKey }).strict(),
    handler: (input: { podcastKey: string; episodeKey: string }, { client }) =>
      client.deletePodcastEpisode(input.podcastKey, input.episodeKey),
  }),
  defineTool({
    name: "zeno_getPodcastEpisode",
    description: "Fetch a single podcast episode by podcast key and episode key.",
    method: "GET",
    path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
    operationId: "getPodcastEpisode",
    inputSchema: z.object({ podcastKey, episodeKey }).strict(),
    handler: (input: { podcastKey: string; episodeKey: string }, { client }) =>
      client.getPodcastEpisode(input.podcastKey, input.episodeKey),
  }),
  defineTool({
    name: "zeno_updatePodcastEpisode",
    description: "Update a podcast episode, optionally replacing its logo.",
    method: "PUT",
    path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
    operationId: "updatePodcastEpisode",
    inputSchema: z
      .object({ podcastKey, episodeKey, episode: podcastEpisodeDraftSchema, file_logo: filePart.optional() })
      .strict(),
    handler: (input: { podcastKey: string; episodeKey: string } & UpdatePodcastEpisodeParams, { client }) =>
      client.updatePodcastEpisode(input.podcastKey, input.episodeKey, {
        episode: input.episode,
        file_logo: input.file_logo,
      }),
  }),
  defineTool({
    name: "zeno_getStationCountries",
    description: "List the countries usable as station search filters.",
    method: "GET",
    path: "/api/v2/stations/countries",
    operationId: "getStationCountries",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getStationCountries(),
  }),
  defineTool({
    name: "zeno_getStationGenres",
    description: "List the genres usable as station search filters.",
    method: "GET",
    path: "/api/v2/stations/genres",
    operationId: "getStationGenres",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getStationGenres(),
  }),
  defineTool({
    name: "zeno_getStationLanguages",
    description: "List the languages usable as station search filters.",
    method: "GET",
    path: "/api/v2/stations/languages",
    operationId: "getStationLanguages",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getStationLanguages(),
  }),
  defineTool({
    name: "zeno_getPartnerAggregatorStations",
    description: "List partner aggregator stations with page/hitsPerPage paging.",
    method: "GET",
    path: "/api/v2/stations/list",
    operationId: "getPartnerAggregatorStations",
    inputSchema: stationListSchema,
    handler: (input: StationListQuery, { client }) => client.getPartnerAggregatorStations(input),
  }),
  defineTool({
    name: "zeno_searchStations",
    description: "Search stations with paging and country/genre/language filters.",
    method: "POST",
    path: "/api/v2/stations/search",
    operationId: "searchStations",
    inputSchema: stationSearchSchema,
    handler: (input: StationSearchParams, { client }) => client.searchStations(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ZenoFmClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export type {
  Country,
  Language,
  Podcast,
  PodcastCategory,
  PodcastEpisode,
  PodcastEpisodeList,
  PodcastSearchResults,
  StationGenre,
  StationList,
  StationSearchResults,
  FilePart,
};
