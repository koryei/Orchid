import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AlbumListMessage,
  type AlbumMessage,
  type ArtistListMessage,
  type ArtistMessage,
  type ClientOptions,
  type LyricsMessage,
  type SnippetMessage,
  type SubtitleMessage,
  type TrackListMessage,
  type TrackMessage,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Musixmatch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-musixmatch.com-1.1.0-swagger";
const SERVER_VERSION = "1.1.0";

const formatField = z
  .enum(["json", "jsonp", "xml"])
  .optional()
  .describe("Output format: json, jsonp or xml (default json)");
const callbackField = z.string().min(1).optional().describe("JSONP callback name");
const pageField = z.number().int().min(1).optional().describe("Page number for paginated results");
const pageSizeField = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Page size for paginated results, range 1 to 100");

const albumGetSchema = z
  .object({
    album_id: z.string().min(1).describe("The musiXmatch album id"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const albumTracksGetSchema = z
  .object({
    album_id: z.string().min(1).describe("The musiXmatch album id"),
    f_has_lyrics: z.string().optional().describe("When set, filter only contents with lyrics"),
    page: pageField,
    page_size: pageSizeField,
    format: formatField,
    callback: callbackField,
  })
  .strict();

const artistAlbumsGetSchema = z
  .object({
    artist_id: z.string().min(1).describe("The musiXmatch artist id"),
    s_release_date: z.string().optional().describe("Sort by release date (asc|desc)"),
    g_album_name: z.string().optional().describe("Group by album name"),
    page_size: pageSizeField,
    page: pageField,
    format: formatField,
    callback: callbackField,
  })
  .strict();

const artistGetSchema = z
  .object({
    artist_id: z.string().min(1).describe("The musiXmatch artist id"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const artistRelatedGetSchema = z
  .object({
    artist_id: z.string().min(1).describe("The musiXmatch artist id"),
    page_size: pageSizeField,
    page: pageField,
    format: formatField,
    callback: callbackField,
  })
  .strict();

const artistSearchSchema = z
  .object({
    q_artist: z.string().optional().describe("The song artist"),
    f_artist_id: z.number().optional().describe("When set, filter by this artist id"),
    page: pageField,
    page_size: pageSizeField,
    format: formatField,
    callback: callbackField,
  })
  .strict();

const chartArtistsGetSchema = z
  .object({
    page: pageField,
    page_size: pageSizeField,
    country: z.string().min(2).max(2).optional().describe("A valid ISO 3166 country code (default us)"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const chartTracksGetSchema = z
  .object({
    page: pageField,
    page_size: pageSizeField,
    country: z.string().min(2).max(2).optional().describe("A valid ISO 3166 country code (default us)"),
    f_has_lyrics: z.string().optional().describe("When set, filter only contents with lyrics"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const matcherLyricsGetSchema = z
  .object({
    q_track: z.string().optional().describe("The song title"),
    q_artist: z.string().optional().describe("The song artist"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const matcherSubtitleGetSchema = z
  .object({
    q_track: z.string().optional().describe("The song title"),
    q_artist: z.string().optional().describe("The song artist"),
    f_subtitle_length: z.number().optional().describe("Filter by subtitle length in seconds"),
    f_subtitle_length_max_deviation: z
      .number()
      .optional()
      .describe("Max deviation for a subtitle length in seconds"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const matcherTrackGetSchema = z
  .object({
    q_artist: z.string().optional().describe("The song artist"),
    q_track: z.string().optional().describe("The song title"),
    f_has_lyrics: z.number().optional().describe("When set, filter only contents with lyrics"),
    f_has_subtitle: z.number().optional().describe("When set, filter only contents with subtitles"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const trackIdSchema = z
  .object({
    track_id: z.string().min(1).describe("The musiXmatch track id"),
    format: formatField,
    callback: callbackField,
  })
  .strict();

const trackSearchSchema = z
  .object({
    q_track: z.string().optional().describe("The song title"),
    q_artist: z.string().optional().describe("The song artist"),
    q_lyrics: z.string().optional().describe("Any word in the lyrics"),
    f_artist_id: z.number().optional().describe("When set, filter by this artist id"),
    f_music_genre_id: z.number().optional().describe("When set, filter by this music category id"),
    f_lyrics_language: z.number().optional().describe("Filter by the lyrics language (en, it, ..)"),
    f_has_lyrics: z.number().optional().describe("When set, filter only contents with lyrics"),
    s_artist_rating: z.string().optional().describe("Sort by artist popularity index (asc|desc)"),
    s_track_rating: z.string().optional().describe("Sort by track popularity index (asc|desc)"),
    quorum_factor: z
      .number()
      .min(0.1)
      .max(0.9)
      .optional()
      .describe("Search only part of the query string, allowed range 0.1 to 0.9"),
    page_size: pageSizeField,
    page: pageField,
    format: formatField,
    callback: callbackField,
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
      name: "album_get",
      description: "Get the album object for a Musixmatch album id from GET /album.get.",
      method: "GET",
      path: "/album.get",
      operationId: "album_get",
      inputSchema: albumGetSchema,
      handler: (input) =>
        run(albumGetSchema, input, (parsed): Promise<AlbumMessage> => client.albumGet(parsed)),
    },
    {
      name: "album_tracks_get",
      description: "List the tracks of an album with optional pagination from GET /album.tracks.get.",
      method: "GET",
      path: "/album.tracks.get",
      operationId: "album_tracks_get",
      inputSchema: albumTracksGetSchema,
      handler: (input) =>
        run(
          albumTracksGetSchema,
          input,
          (parsed): Promise<TrackListMessage> => client.albumTracksGet(parsed)
        ),
    },
    {
      name: "artist_albums_get",
      description:
        "List the albums of an artist, sortable by release date and groupable by album name, from GET /artist.albums.get.",
      method: "GET",
      path: "/artist.albums.get",
      operationId: "artist_albums_get",
      inputSchema: artistAlbumsGetSchema,
      handler: (input) =>
        run(
          artistAlbumsGetSchema,
          input,
          (parsed): Promise<AlbumListMessage> => client.artistAlbumsGet(parsed)
        ),
    },
    {
      name: "artist_get",
      description: "Get the artist object for a Musixmatch artist id from GET /artist.get.",
      method: "GET",
      path: "/artist.get",
      operationId: "artist_get",
      inputSchema: artistGetSchema,
      handler: (input) =>
        run(artistGetSchema, input, (parsed): Promise<ArtistMessage> => client.artistGet(parsed)),
    },
    {
      name: "artist_related_get",
      description: "List artists related to the given artist from GET /artist.related.get.",
      method: "GET",
      path: "/artist.related.get",
      operationId: "artist_related_get",
      inputSchema: artistRelatedGetSchema,
      handler: (input) =>
        run(
          artistRelatedGetSchema,
          input,
          (parsed): Promise<ArtistListMessage> => client.artistRelatedGet(parsed)
        ),
    },
    {
      name: "artist_search",
      description: "Search artists by name with pagination from GET /artist.search.",
      method: "GET",
      path: "/artist.search",
      operationId: "artist_search",
      inputSchema: artistSearchSchema,
      handler: (input) =>
        run(
          artistSearchSchema,
          input,
          (parsed): Promise<ArtistListMessage> => client.artistSearch(parsed)
        ),
    },
    {
      name: "chart_artists_get",
      description: "Get the artist chart for a country from GET /chart.artists.get.",
      method: "GET",
      path: "/chart.artists.get",
      operationId: "chart_artists_get",
      inputSchema: chartArtistsGetSchema,
      handler: (input) =>
        run(
          chartArtistsGetSchema,
          input,
          (parsed): Promise<ArtistListMessage> => client.chartArtistsGet(parsed)
        ),
    },
    {
      name: "chart_tracks_get",
      description: "Get the track chart for a country from GET /chart.tracks.get.",
      method: "GET",
      path: "/chart.tracks.get",
      operationId: "chart_tracks_get",
      inputSchema: chartTracksGetSchema,
      handler: (input) =>
        run(
          chartTracksGetSchema,
          input,
          (parsed): Promise<TrackListMessage> => client.chartTracksGet(parsed)
        ),
    },
    {
      name: "matcher_lyrics_get",
      description: "Match lyrics by song title and artist from GET /matcher.lyrics.get.",
      method: "GET",
      path: "/matcher.lyrics.get",
      operationId: "matcher_lyrics_get",
      inputSchema: matcherLyricsGetSchema,
      handler: (input) =>
        run(
          matcherLyricsGetSchema,
          input,
          (parsed): Promise<LyricsMessage> => client.matcherLyricsGet(parsed)
        ),
    },
    {
      name: "matcher_subtitle_get",
      description: "Match a synchronized subtitle by title, artist and length from GET /matcher.subtitle.get.",
      method: "GET",
      path: "/matcher.subtitle.get",
      operationId: "matcher_subtitle_get",
      inputSchema: matcherSubtitleGetSchema,
      handler: (input) =>
        run(
          matcherSubtitleGetSchema,
          input,
          (parsed): Promise<SubtitleMessage> => client.matcherSubtitleGet(parsed)
        ),
    },
    {
      name: "matcher_track_get",
      description: "Match a track by title and artist from GET /matcher.track.get.",
      method: "GET",
      path: "/matcher.track.get",
      operationId: "matcher_track_get",
      inputSchema: matcherTrackGetSchema,
      handler: (input) =>
        run(
          matcherTrackGetSchema,
          input,
          (parsed): Promise<TrackMessage> => client.matcherTrackGet(parsed)
        ),
    },
    {
      name: "track_get",
      description: "Get the track object for a Musixmatch track id from GET /track.get.",
      method: "GET",
      path: "/track.get",
      operationId: "track_get",
      inputSchema: trackIdSchema,
      handler: (input) =>
        run(trackIdSchema, input, (parsed): Promise<TrackMessage> => client.trackGet(parsed)),
    },
    {
      name: "track_lyrics_get",
      description: "Get the lyrics of a track from GET /track.lyrics.get.",
      method: "GET",
      path: "/track.lyrics.get",
      operationId: "track_lyrics_get",
      inputSchema: trackIdSchema,
      handler: (input) =>
        run(
          trackIdSchema,
          input,
          (parsed): Promise<LyricsMessage> => client.trackLyricsGet(parsed)
        ),
    },
    {
      name: "track_search",
      description:
        "Search tracks by title, artist, lyrics words, genre or language with sorting and pagination from GET /track.search.",
      method: "GET",
      path: "/track.search",
      operationId: "track_search",
      inputSchema: trackSearchSchema,
      handler: (input) =>
        run(
          trackSearchSchema,
          input,
          (parsed): Promise<TrackListMessage> => client.trackSearch(parsed)
        ),
    },
    {
      name: "track_snippet_get",
      description: "Get a lyrics snippet for a track from GET /track.snippet.get.",
      method: "GET",
      path: "/track.snippet.get",
      operationId: "track_snippet_get",
      inputSchema: trackIdSchema,
      handler: (input) =>
        run(
          trackIdSchema,
          input,
          (parsed): Promise<SnippetMessage> => client.trackSnippetGet(parsed)
        ),
    },
    {
      name: "track_subtitle_get",
      description: "Get the synchronized subtitle of a track from GET /track.subtitle.get.",
      method: "GET",
      path: "/track.subtitle.get",
      operationId: "track_subtitle_get",
      inputSchema: trackIdSchema,
      handler: (input) =>
        run(
          trackIdSchema,
          input,
          (parsed): Promise<SubtitleMessage> => client.trackSubtitleGet(parsed)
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
