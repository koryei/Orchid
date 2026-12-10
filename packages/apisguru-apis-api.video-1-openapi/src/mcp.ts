import { z } from "zod";
import {
  ApiVideoClient,
  type ClientOptions,
  type JsonObject,
} from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolConfig<T> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<T>;
  run: (input: T, client: ApiVideoClient) => Promise<unknown>;
}

const paginationShape = {
  currentPage: z.number().int().min(1).optional().describe("Page index to return, starting at 1."),
  pageSize: z.number().int().min(1).max(100).optional().describe("Results per page, from 1 to 100."),
};

const fileShape = {
  file: z.string().min(1).describe("Raw file contents to send in the multipart upload."),
  fileName: z.string().min(1).optional().describe("File name reported in the multipart upload."),
};

const metadataShape = z
  .array(z.object({ key: z.string(), value: z.string() }).strict())
  .describe("Key/value metadata pairs attached to the resource.");

function buildForm(input: { file: string; fileName?: string }): FormData {
  const form = new FormData();
  form.append("file", new Blob([input.file]), input.fileName ?? "upload.bin");
  return form;
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  function defineTool<T>(config: ToolConfig<T>): McpTool {
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: config.inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = config.inputSchema.parse(input);
        const client = new ApiVideoClient(options);
        return config.run(parsed, client);
      },
    };
  }

  return [
    defineTool({
      name: "getAccount",
      description: "Show the account attached to the bearer token.",
      method: "GET",
      path: "/account",
      operationId: "GET_account",
      inputSchema: z.object({}).strict(),
      run: (_input, client) => client.getAccount(),
    }),
    defineTool({
      name: "getLiveStreamAnalytics",
      description: "List player sessions recorded for one live stream.",
      method: "GET",
      path: "/analytics/live-streams/{liveStreamId}",
      operationId: "GET_analytics-live-streams-liveStreamId",
      inputSchema: z
        .object({
          liveStreamId: z.string().min(1).describe("Unique identifier of the live stream."),
          period: z.string().min(1).optional().describe("Day, week, month, year or date range filter."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) =>
        client.getLiveStreamAnalytics(input.liveStreamId, {
          period: input.period,
          currentPage: input.currentPage,
          pageSize: input.pageSize,
        }),
    }),
    defineTool({
      name: "listPlayerSessionEvents",
      description: "List the engagement events emitted during one player session.",
      method: "GET",
      path: "/analytics/sessions/{sessionId}/events",
      operationId: "GET_analytics-sessions-sessionId-events",
      inputSchema: z
        .object({
          sessionId: z.string().min(1).describe("Unique identifier of the player session."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) =>
        client.listPlayerSessionEvents(input.sessionId, {
          currentPage: input.currentPage,
          pageSize: input.pageSize,
        }),
    }),
    defineTool({
      name: "listSessions",
      description: "List the player sessions recorded for one video.",
      method: "GET",
      path: "/analytics/videos/{videoId}",
      operationId: "GET_analytics-videos-videoId",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          period: z.string().min(1).optional().describe("Day, week, month, year or date range filter."),
          metadata: z.array(z.string()).optional().describe("Metadata key/value filters."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) =>
        client.listSessions(input.videoId, {
          period: input.period,
          metadata: input.metadata,
          currentPage: input.currentPage,
          pageSize: input.pageSize,
        }),
    }),
    defineTool({
      name: "authenticate",
      description: "Exchange an API key for an access token and a refresh token.",
      method: "POST",
      path: "/auth/api-key",
      operationId: "POST_auth-api-key",
      inputSchema: z
        .object({ apiKey: z.string().min(1).describe("api.video API key to exchange.") })
        .strict(),
      run: (input, client) => client.authenticate({ apiKey: input.apiKey }),
    }),
    defineTool({
      name: "refreshAccessToken",
      description: "Exchange a refresh token for a new access token.",
      method: "POST",
      path: "/auth/refresh",
      operationId: "POST_auth-refresh",
      inputSchema: z
        .object({ refreshToken: z.string().min(1).describe("Refresh token from the previous login.") })
        .strict(),
      run: (input, client) => client.refresh({ refreshToken: input.refreshToken }),
    }),
    defineTool({
      name: "listLiveStreams",
      description: "List every live stream, optionally filtered by name or stream key.",
      method: "GET",
      path: "/live-streams",
      operationId: "GET_live-streams",
      inputSchema: z
        .object({
          streamKey: z.string().optional().describe("Filter by stream key."),
          name: z.string().optional().describe("Filter by live stream name."),
          sortBy: z.string().optional().describe("One of createdAt, publishedAt or name."),
          sortOrder: z.enum(["asc", "desc"]).optional().describe("Sort direction."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) => client.listLiveStreams(input as JsonObject),
    }),
    defineTool({
      name: "createLiveStream",
      description: "Create a live stream and obtain its RTMP stream key.",
      method: "POST",
      path: "/live-streams",
      operationId: "POST_live-streams",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Name of the live stream."),
          playerId: z.string().optional().describe("Player to attach to the live stream."),
          public: z.boolean().optional().describe("Whether the stream can be viewed by everyone."),
          record: z.boolean().optional().describe("Whether the stream is recorded."),
        })
        .strict(),
      run: (input, client) => client.createLiveStream(input),
    }),
    defineTool({
      name: "deleteLiveStream",
      description: "Delete one live stream by identifier.",
      method: "DELETE",
      path: "/live-streams/{liveStreamId}",
      operationId: "DELETE_live-streams-liveStreamId",
      inputSchema: z
        .object({ liveStreamId: z.string().min(1).describe("Unique identifier of the live stream.") })
        .strict(),
      run: (input, client) => client.deleteLiveStream(input.liveStreamId),
    }),
    defineTool({
      name: "getLiveStream",
      description: "Show one live stream with its ingestion and playback details.",
      method: "GET",
      path: "/live-streams/{liveStreamId}",
      operationId: "GET_live-streams-liveStreamId",
      inputSchema: z
        .object({ liveStreamId: z.string().min(1).describe("Unique identifier of the live stream.") })
        .strict(),
      run: (input, client) => client.getLiveStream(input.liveStreamId),
    }),
    defineTool({
      name: "updateLiveStream",
      description: "Update the player, name, visibility or recording flag of a live stream.",
      method: "PATCH",
      path: "/live-streams/{liveStreamId}",
      operationId: "PATCH_live-streams-liveStreamId",
      inputSchema: z
        .object({
          liveStreamId: z.string().min(1).describe("Unique identifier of the live stream."),
          name: z.string().optional().describe("New live stream name."),
          playerId: z.string().optional().describe("New player identifier."),
          public: z.boolean().optional().describe("Whether the stream can be viewed by everyone."),
          record: z.boolean().optional().describe("Whether the stream is recorded."),
        })
        .strict(),
      run: ({ liveStreamId, ...payload }, client) => client.updateLiveStream(liveStreamId, payload),
    }),
    defineTool({
      name: "deleteLiveStreamThumbnail",
      description: "Delete the thumbnail of a live stream.",
      method: "DELETE",
      path: "/live-streams/{liveStreamId}/thumbnail",
      operationId: "DELETE_live-streams-liveStreamId-thumbnail",
      inputSchema: z
        .object({ liveStreamId: z.string().min(1).describe("Unique identifier of the live stream.") })
        .strict(),
      run: (input, client) => client.deleteLiveStreamThumbnail(input.liveStreamId),
    }),
    defineTool({
      name: "uploadLiveStreamThumbnail",
      description: "Upload a thumbnail image for a live stream.",
      method: "POST",
      path: "/live-streams/{liveStreamId}/thumbnail",
      operationId: "POST_live-streams-liveStreamId-thumbnail",
      inputSchema: z
        .object({
          liveStreamId: z.string().min(1).describe("Unique identifier of the live stream."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) => client.uploadLiveStreamThumbnail(input.liveStreamId, buildForm(input)),
    }),
    defineTool({
      name: "listPlayers",
      description: "List every player configured on the account.",
      method: "GET",
      path: "/players",
      operationId: "GET_players",
      inputSchema: z
        .object({
          sortBy: z.enum(["createdAt", "updatedAt"]).optional().describe("Field used for sorting."),
          sortOrder: z.enum(["asc", "desc"]).optional().describe("Sort direction."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) => client.listPlayers(input as JsonObject),
    }),
    defineTool({
      name: "createPlayer",
      description: "Create a player with custom colors and behaviour flags.",
      method: "POST",
      path: "/players",
      operationId: "POST_players",
      inputSchema: z
        .object({
          backgroundBottom: z.string().optional(),
          backgroundText: z.string().optional(),
          backgroundTop: z.string().optional(),
          enableApi: z.boolean().optional(),
          enableControls: z.boolean().optional(),
          forceAutoplay: z.boolean().optional(),
          forceLoop: z.boolean().optional(),
          hideTitle: z.boolean().optional(),
          link: z.string().optional(),
          linkHover: z.string().optional(),
          text: z.string().optional(),
          trackBackground: z.string().optional(),
          trackPlayed: z.string().optional(),
          trackUnplayed: z.string().optional(),
        })
        .strict(),
      run: (input, client) => client.createPlayer(input),
    }),
    defineTool({
      name: "deletePlayer",
      description: "Delete one player by identifier.",
      method: "DELETE",
      path: "/players/{playerId}",
      operationId: "DELETE_players-playerId",
      inputSchema: z
        .object({ playerId: z.string().min(1).describe("Unique identifier of the player.") })
        .strict(),
      run: (input, client) => client.deletePlayer(input.playerId),
    }),
    defineTool({
      name: "getPlayer",
      description: "Show one player configuration.",
      method: "GET",
      path: "/players/{playerId}",
      operationId: "GET_players-playerId",
      inputSchema: z
        .object({ playerId: z.string().min(1).describe("Unique identifier of the player.") })
        .strict(),
      run: (input, client) => client.getPlayer(input.playerId),
    }),
    defineTool({
      name: "updatePlayer",
      description: "Update the colors and behaviour flags of a player.",
      method: "PATCH",
      path: "/players/{playerId}",
      operationId: "PATCH_players-playerId",
      inputSchema: z
        .object({
          playerId: z.string().min(1).describe("Unique identifier of the player."),
          backgroundBottom: z.string().optional(),
          backgroundText: z.string().optional(),
          backgroundTop: z.string().optional(),
          enableApi: z.boolean().optional(),
          enableControls: z.boolean().optional(),
          forceAutoplay: z.boolean().optional(),
          forceLoop: z.boolean().optional(),
          hideTitle: z.boolean().optional(),
          link: z.string().optional(),
          linkHover: z.string().optional(),
          text: z.string().optional(),
          trackBackground: z.string().optional(),
          trackPlayed: z.string().optional(),
          trackUnplayed: z.string().optional(),
        })
        .strict(),
      run: ({ playerId, ...payload }, client) => client.updatePlayer(playerId, payload),
    }),
    defineTool({
      name: "deletePlayerLogo",
      description: "Delete the logo of a player.",
      method: "DELETE",
      path: "/players/{playerId}/logo",
      operationId: "DELETE_players-playerId-logo",
      inputSchema: z
        .object({ playerId: z.string().min(1).describe("Unique identifier of the player.") })
        .strict(),
      run: (input, client) => client.deletePlayerLogo(input.playerId),
    }),
    defineTool({
      name: "uploadPlayerLogo",
      description: "Upload a logo image for a player.",
      method: "POST",
      path: "/players/{playerId}/logo",
      operationId: "POST_players-playerId-logo",
      inputSchema: z
        .object({
          playerId: z.string().min(1).describe("Unique identifier of the player."),
          ...fileShape,
          link: z.string().min(1).describe("Path the logo is served from."),
        })
        .strict(),
      run: (input, client) => {
        const form = buildForm(input);
        form.append("link", input.link);
        return client.uploadPlayerLogo(input.playerId, form);
      },
    }),
    defineTool({
      name: "uploadWithToken",
      description: "Upload a video file using a delegated upload token.",
      method: "POST",
      path: "/upload",
      operationId: "POST_upload",
      inputSchema: z
        .object({
          token: z.string().min(1).describe("Delegated upload token."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) => client.uploadWithToken(input.token, buildForm(input)),
    }),
    defineTool({
      name: "listUploadTokens",
      description: "List the active delegated upload tokens.",
      method: "GET",
      path: "/upload-tokens",
      operationId: "GET_upload-tokens",
      inputSchema: z
        .object({
          sortBy: z.enum(["createdAt", "ttl"]).optional().describe("Field used for sorting."),
          sortOrder: z.enum(["asc", "desc"]).optional().describe("Sort direction."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) => client.listUploadTokens(input as JsonObject),
    }),
    defineTool({
      name: "createUploadToken",
      description: "Generate a delegated upload token with an optional time to live.",
      method: "POST",
      path: "/upload-tokens",
      operationId: "POST_upload-tokens",
      inputSchema: z
        .object({
          ttl: z
            .number()
            .int()
            .min(0)
            .max(2147483647)
            .optional()
            .describe("Lifetime in seconds, 0 means no expiration."),
        })
        .strict(),
      run: (input, client) => client.createUploadToken(input),
    }),
    defineTool({
      name: "deleteUploadToken",
      description: "Delete a delegated upload token.",
      method: "DELETE",
      path: "/upload-tokens/{uploadToken}",
      operationId: "DELETE_upload-tokens-uploadToken",
      inputSchema: z
        .object({ uploadToken: z.string().min(1).describe("Identifier of the upload token.") })
        .strict(),
      run: (input, client) => client.deleteUploadToken(input.uploadToken),
    }),
    defineTool({
      name: "getUploadToken",
      description: "Show the details of one delegated upload token.",
      method: "GET",
      path: "/upload-tokens/{uploadToken}",
      operationId: "GET_upload-tokens-uploadToken",
      inputSchema: z
        .object({ uploadToken: z.string().min(1).describe("Identifier of the upload token.") })
        .strict(),
      run: (input, client) => client.getUploadToken(input.uploadToken),
    }),
    defineTool({
      name: "listVideos",
      description: "List the videos on the account with optional filters.",
      method: "GET",
      path: "/videos",
      operationId: "LIST-videos",
      inputSchema: z
        .object({
          title: z.string().optional().describe("Exact title fragment to match."),
          tags: z.array(z.string()).optional().describe("Tags that must all be present."),
          metadata: z.array(z.string()).optional().describe("Metadata filters."),
          description: z.string().optional().describe("Description fragment to match."),
          liveStreamId: z.string().optional().describe("Filter by originating live stream."),
          sortBy: z.string().optional().describe("One of publishedAt or title."),
          sortOrder: z.string().optional().describe("One of asc or desc."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) => client.listVideos(input as JsonObject),
    }),
    defineTool({
      name: "createVideo",
      description: "Create a video container, optionally ingesting from a remote source URL.",
      method: "POST",
      path: "/videos",
      operationId: "POST-video",
      inputSchema: z
        .object({
          title: z.string().min(1).describe("Title of the new video."),
          description: z.string().optional().describe("Short description of the video."),
          source: z.string().optional().describe("Remote URL to ingest the video from."),
          playerId: z.string().optional().describe("Player associated with the video."),
          public: z.boolean().optional().describe("Whether the video is publicly reachable."),
          mp4Support: z.boolean().optional().describe("Whether an mp4 rendition is generated."),
          panoramic: z.boolean().optional().describe("Whether the video is a 360 video."),
          tags: z.array(z.string()).optional().describe("Tags used to categorise the video."),
          metadata: metadataShape.optional(),
          publishedAt: z.string().optional().describe("ISO-8601 publication timestamp."),
        })
        .strict(),
      run: (input, client) => client.createVideo(input),
    }),
    defineTool({
      name: "deleteVideo",
      description: "Delete one video by identifier.",
      method: "DELETE",
      path: "/videos/{videoId}",
      operationId: "DELETE-video",
      inputSchema: z
        .object({ videoId: z.string().min(1).describe("Unique identifier of the video.") })
        .strict(),
      run: (input, client) => client.deleteVideo(input.videoId),
    }),
    defineTool({
      name: "getVideo",
      description: "Show one video with its assets and metadata.",
      method: "GET",
      path: "/videos/{videoId}",
      operationId: "GET-video",
      inputSchema: z
        .object({ videoId: z.string().min(1).describe("Unique identifier of the video.") })
        .strict(),
      run: (input, client) => client.getVideo(input.videoId),
    }),
    defineTool({
      name: "updateVideo",
      description: "Update the title, description, tags, metadata or player of a video.",
      method: "PATCH",
      path: "/videos/{videoId}",
      operationId: "PATCH-video",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          title: z.string().optional(),
          description: z.string().optional(),
          playerId: z.string().optional(),
          public: z.boolean().optional(),
          mp4Support: z.boolean().optional(),
          panoramic: z.boolean().optional(),
          tags: z.array(z.string()).optional(),
          metadata: metadataShape.optional(),
        })
        .strict(),
      run: ({ videoId, ...payload }, client) => client.updateVideo(videoId, payload),
    }),
    defineTool({
      name: "listCaptions",
      description: "List the captions attached to a video.",
      method: "GET",
      path: "/videos/{videoId}/captions",
      operationId: "GET_videos-videoId-captions",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) =>
        client.listCaptions(input.videoId, {
          currentPage: input.currentPage,
          pageSize: input.pageSize,
        }),
    }),
    defineTool({
      name: "deleteCaption",
      description: "Delete the caption of a video for one language.",
      method: "DELETE",
      path: "/videos/{videoId}/captions/{language}",
      operationId: "DELETE_videos-videoId-captions-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
        })
        .strict(),
      run: (input, client) => client.deleteCaption(input.videoId, input.language),
    }),
    defineTool({
      name: "getCaption",
      description: "Show the caption of a video for one language.",
      method: "GET",
      path: "/videos/{videoId}/captions/{language}",
      operationId: "GET_videos-videoId-captions-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
        })
        .strict(),
      run: (input, client) => client.getCaption(input.videoId, input.language),
    }),
    defineTool({
      name: "updateCaption",
      description: "Mark a caption as the default one for playback.",
      method: "PATCH",
      path: "/videos/{videoId}/captions/{language}",
      operationId: "PATCH_videos-videoId-captions-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
          default: z.boolean().optional().describe("Whether the caption is shown by default."),
        })
        .strict(),
      run: ({ videoId, language, ...payload }, client) =>
        client.updateCaption(videoId, language, payload),
    }),
    defineTool({
      name: "uploadCaption",
      description: "Upload a VTT caption file for a video and language.",
      method: "POST",
      path: "/videos/{videoId}/captions/{language}",
      operationId: "POST_videos-videoId-captions-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) =>
        client.uploadCaption(input.videoId, input.language, buildForm(input)),
    }),
    defineTool({
      name: "listChapters",
      description: "List the chapters attached to a video.",
      method: "GET",
      path: "/videos/{videoId}/chapters",
      operationId: "GET_videos-videoId-chapters",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) =>
        client.listChapters(input.videoId, {
          currentPage: input.currentPage,
          pageSize: input.pageSize,
        }),
    }),
    defineTool({
      name: "deleteChapter",
      description: "Delete the chapter of a video for one language.",
      method: "DELETE",
      path: "/videos/{videoId}/chapters/{language}",
      operationId: "DELETE_videos-videoId-chapters-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
        })
        .strict(),
      run: (input, client) => client.deleteChapter(input.videoId, input.language),
    }),
    defineTool({
      name: "getChapter",
      description: "Show the chapter of a video for one language.",
      method: "GET",
      path: "/videos/{videoId}/chapters/{language}",
      operationId: "GET_videos-videoId-chapters-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
        })
        .strict(),
      run: (input, client) => client.getChapter(input.videoId, input.language),
    }),
    defineTool({
      name: "uploadChapter",
      description: "Upload a VTT chapter file for a video and language.",
      method: "POST",
      path: "/videos/{videoId}/chapters/{language}",
      operationId: "POST_videos-videoId-chapters-language",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          language: z.string().min(1).describe("BCP 47 language code."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) =>
        client.uploadChapter(input.videoId, input.language, buildForm(input)),
    }),
    defineTool({
      name: "uploadVideoSource",
      description: "Upload the source file for an existing video container.",
      method: "POST",
      path: "/videos/{videoId}/source",
      operationId: "POST_videos-videoId-source",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) => client.uploadVideoSource(input.videoId, buildForm(input)),
    }),
    defineTool({
      name: "getVideoStatus",
      description: "Show the ingest and encoding status of a video.",
      method: "GET",
      path: "/videos/{videoId}/status",
      operationId: "GET-video-status",
      inputSchema: z
        .object({ videoId: z.string().min(1).describe("Unique identifier of the video.") })
        .strict(),
      run: (input, client) => client.getVideoStatus(input.videoId),
    }),
    defineTool({
      name: "pickThumbnail",
      description: "Use a frame of the video as its thumbnail.",
      method: "PATCH",
      path: "/videos/{videoId}/thumbnail",
      operationId: "PATCH_videos-videoId-thumbnail",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          timecode: z.string().min(1).describe("Frame to use, such as 00:01:00.000."),
        })
        .strict(),
      run: (input, client) => client.pickThumbnail(input.videoId, { timecode: input.timecode }),
    }),
    defineTool({
      name: "uploadVideoThumbnail",
      description: "Upload a thumbnail image for a video.",
      method: "POST",
      path: "/videos/{videoId}/thumbnail",
      operationId: "POST_videos-videoId-thumbnail",
      inputSchema: z
        .object({
          videoId: z.string().min(1).describe("Unique identifier of the video."),
          ...fileShape,
        })
        .strict(),
      run: (input, client) => client.uploadVideoThumbnail(input.videoId, buildForm(input)),
    }),
    defineTool({
      name: "listWebhooks",
      description: "List the configured webhooks, optionally filtered by event.",
      method: "GET",
      path: "/webhooks",
      operationId: "LIST-webhooks",
      inputSchema: z
        .object({
          events: z.string().optional().describe("Webhook event to filter on."),
          ...paginationShape,
        })
        .strict(),
      run: (input, client) => client.listWebhooks(input as JsonObject),
    }),
    defineTool({
      name: "createWebhook",
      description: "Register a webhook for one or more api.video events.",
      method: "POST",
      path: "/webhooks",
      operationId: "POST-webhooks",
      inputSchema: z
        .object({
          events: z.array(z.string().min(1)).min(1).describe("Events that trigger the webhook."),
          url: z.string().min(1).describe("HTTP or HTTPS endpoint that receives notifications."),
        })
        .strict(),
      run: (input, client) => client.createWebhook(input),
    }),
    defineTool({
      name: "deleteWebhook",
      description: "Delete one webhook by identifier.",
      method: "DELETE",
      path: "/webhooks/{webhookId}",
      operationId: "DELETE-webhook",
      inputSchema: z
        .object({ webhookId: z.string().min(1).describe("Unique identifier of the webhook.") })
        .strict(),
      run: (input, client) => client.deleteWebhook(input.webhookId),
    }),
    defineTool({
      name: "getWebhook",
      description: "Show the details of one webhook.",
      method: "GET",
      path: "/webhooks/{webhookId}",
      operationId: "GET-Webhook",
      inputSchema: z
        .object({ webhookId: z.string().min(1).describe("Unique identifier of the webhook.") })
        .strict(),
      run: (input, client) => client.getWebhook(input.webhookId),
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
