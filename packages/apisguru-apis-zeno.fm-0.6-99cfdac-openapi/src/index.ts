/**
 * Public entry point for the Zeno.fm Aggregators SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  ZenoFmClient,
  buildForm,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  Country,
  CreatePodcastEpisodeParams,
  CreatePodcastParams,
  EndpointSpec,
  EpisodeListQuery,
  FetchLike,
  FilePart,
  HttpMethod,
  Json,
  Language,
  Podcast,
  PodcastCategory,
  PodcastDraft,
  PodcastEpisode,
  PodcastEpisodeDraft,
  PodcastEpisodeList,
  PodcastFilters,
  PodcastSearchParams,
  PodcastSearchResults,
  QueryParams,
  QueryValue,
  RequestOptions,
  Station,
  StationFilters,
  StationGenre,
  StationList,
  StationListQuery,
  StationSearchParams,
  StationSearchResults,
  UpdatePodcastEpisodeParams,
  UpdatePodcastParams,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
