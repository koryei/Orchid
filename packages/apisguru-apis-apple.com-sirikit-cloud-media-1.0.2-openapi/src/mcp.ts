/**
 * Semantic MCP (Model Context Protocol) server surface for the SiriKit Cloud
 * Media API 1.0.2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link SirikitMediaClient}.
 */
import { z } from "zod";
import { SirikitMediaClient } from "./client";
import { toJsonSchema } from "./json-schema";
import type {
  AddMediaIntentHandlingInvocation,
  PlayMediaIntentHandlingInvocation,
  UpdateMediaAffinityIntentHandlingInvocation,
} from "./types";

/** A single MCP tool exposing one SiriKit cloud media operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: SirikitMediaClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: SirikitMediaClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives validated
 * schema output while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: SirikitMediaClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared schemas -------------------------------------------------------

/** `x-applecloudextension-session-id`: 1-128 characters. */
const sessionId = z.string().min(1).max(128).describe("x-applecloudextension-session-id header value");

/** `x-applecloudextension-retry-count`: uint32 >= 1. */
const retryCount = z.number().int().min(1).describe("x-applecloudextension-retry-count header value");

/** `Request-Timeout`: uint32 >= 1. */
const requestTimeout = z.number().int().min(1).describe("Request-Timeout header value in seconds");

/** `User-Agent`: `AppleCloudExtension/<major>.<minor>.<patch>` prefixed string, max 250 chars. */
const userAgent = z
  .string()
  .min(1)
  .max(250)
  .regex(/AppleCloudExtension\/([0-9]+\.[0-9]+\.[0-9]+) *.*/)
  .describe("User-Agent header value");

/** `Accept-Language`. */
const acceptLanguage = z.string().min(1).describe("Accept-Language header value");

/** Reusable header block for the intent and queue operations. */
const commonHeaders = {
  sessionId,
  retryCount: retryCount.optional(),
  userAgent,
  acceptLanguage,
};

/** Entity tag used by conditional configuration requests. */
const extensionConfigTag = z.string().max(1002).describe("If-None-Match entity tag");

/** Media item types understood by Siri. */
const mediaItemType = z.enum([
  "unknown",
  "song",
  "album",
  "artist",
  "genre",
  "playlist",
  "podcastShow",
  "podcastEpisode",
  "podcastPlaylist",
  "musicStation",
  "audioBook",
  "movie",
  "tvShow",
  "tvShowEpisode",
  "musicVideo",
  "podcastStation",
  "radioStation",
  "station",
  "music",
  "algorithmicRadioStation",
  "news",
]);

/** Media item as understood by Siri. */
const mediaItem = z
  .object({
    artist: z.string().max(1000).optional(),
    identifier: z.string().max(250),
    title: z.string().max(1000).optional(),
    type: mediaItemType,
  })
  .strict();

/** Structured media search query. */
const mediaSearch = z
  .object({
    albumName: z.string().optional(),
    artistName: z.string().optional(),
    genreNames: z.array(z.string()).optional(),
    mediaIdentifier: z.string().optional(),
    mediaName: z.string().optional(),
    mediaType: mediaItemType.optional(),
    moodNames: z.array(z.string()).optional(),
    reference: z.enum(["unknown", "currentlyPlaying", "my"]).optional(),
    releaseDate: z
      .object({
        endDateComponents: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
        startDateComponents: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
      })
      .strict()
      .optional(),
    sortOrder: z
      .enum(["unknown", "newest", "oldest", "best", "worst", "popular", "unpopular", "trending", "recommended"])
      .optional(),
  })
  .strict();

/** Media destination of an add-media intent. */
const mediaDestination = z
  .object({
    mediaDestinationType: z.enum(["library", "playlist"]),
    playlistName: z.string().min(1).max(1000).optional(),
  })
  .strict();

/** Player context describing the currently playing queue item. */
const playerContext = z
  .object({
    activityIdentifier: z.string().max(250).optional(),
    contentIdentifier: z.string().min(1).max(1000).optional(),
    offsetInMillis: z.number().int().optional(),
    playbackSpeed: z.number().optional(),
    queueIdentifier: z.string().min(1).max(1024).optional(),
  })
  .strict();

/** Session descriptor sent alongside invocations. */
const session = z
  .object({
    constraints: z
      .object({
        allowExplicitContent: z.boolean().optional(),
        maximumQueueSegmentItemCount: z.number().int().min(50).max(1000).optional(),
        updateUserTasteProfile: z.boolean().optional(),
      })
      .strict(),
    deadline: z.string(),
    identifier: z.string().min(1).max(128),
    playerContext: playerContext.optional(),
    requested: z.string(),
    version: z.string().regex(/[0-9]+\.[0-9]+\.[0-9]+/),
  })
  .strict();

/** User activity forwarded by Siri. */
const userActivity = z
  .object({
    activityType: z.string().max(250),
    persistentIdentifier: z.string().max(250).optional(),
    title: z.string().max(250).optional(),
    userInfo: z.record(z.string(), z.unknown()).optional(),
    version: z.string().max(25).regex(/[0-9]+\.[0-9]+\.[0-9]+/),
  })
  .strict();

/** Add-media intent. */
const addMediaIntent = z
  .object({
    class: z.literal("AddMediaIntent"),
    identifier: z.string(),
    mediaDestination: mediaDestination.optional(),
    mediaItems: z.array(mediaItem).optional(),
    mediaSearch: mediaSearch.optional(),
  })
  .strict();

/** Play-media intent. */
const playMediaIntent = z
  .object({
    class: z.literal("PlayMediaIntent"),
    identifier: z.string(),
    mediaItems: z.array(mediaItem).optional(),
    mediaSearch: mediaSearch.optional(),
    playShuffled: z.boolean().optional(),
    playbackQueueLocation: z.enum(["unknown", "now", "next", "later"]).optional(),
    playbackRepeatMode: z.enum(["unknown", "none", "all", "one"]).optional(),
    playbackSpeed: z.number().optional(),
    resumePlayback: z.boolean().optional(),
  })
  .strict();

/** Update-media-affinity intent. */
const updateMediaAffinityIntent = z
  .object({
    class: z.literal("UpdateMediaAffinityIntent"),
    identifier: z.string(),
    affinityType: z.enum(["unknown", "like", "dislike"]).optional(),
    mediaItems: z.array(mediaItem).optional(),
    mediaSearch: mediaSearch.optional(),
  })
  .strict();

/** Add-media invocation envelope. */
const addMediaInvocation = z
  .object({
    method: z.enum([
      "AddMediaIntentHandling.resolveMediaItems",
      "AddMediaIntentHandling.resolveMediaDestination",
      "AddMediaIntentHandling.confirm",
      "AddMediaIntentHandling.handle",
    ]),
    params: z.object({ intent: addMediaIntent }).strict(),
    session: session.optional(),
  })
  .strict();

/** Play-media invocation envelope. */
const playMediaInvocation = z
  .object({
    method: z.enum([
      "PlayMediaIntentHandling.resolveMediaItems",
      "PlayMediaIntentHandling.resolvePlayShuffled",
      "PlayMediaIntentHandling.resolvePlaybackQueueLocation",
      "PlayMediaIntentHandling.resolvePlaybackRepeatMode",
      "PlayMediaIntentHandling.resolveResumePlayback",
      "PlayMediaIntentHandling.handle",
    ]),
    params: z.object({ intent: playMediaIntent }).strict(),
    session: session.optional(),
  })
  .strict();

/** Update-media-affinity invocation envelope. */
const updateMediaAffinityInvocation = z
  .object({
    method: z.enum([
      "UpdateMediaAffinityIntentHandling.resolveMediaItems",
      "UpdateMediaAffinityIntentHandling.resolveAffinityType",
      "UpdateMediaAffinityIntentHandling.handle",
    ]),
    params: z.object({ intent: updateMediaAffinityIntent }).strict(),
    session: session.optional(),
  })
  .strict();

/** Queue constraints block. */
const constraints = z
  .object({
    allowExplicitContent: z.boolean().optional(),
    maximumQueueSegmentItemCount: z.number().int().min(50).max(1000).optional(),
    updateUserTasteProfile: z.boolean().optional(),
  })
  .strict();

/** Request body of `POST /queues/playMedia`. */
const playMediaRequest = z
  .object({
    constraints,
    userActivity,
    version: z.string().regex(/[0-9]+\.[0-9]+\.[0-9]+/),
  })
  .strict();

/** Request body of `POST /queues/updateActivity`. */
const updateActivityRequest = z
  .object({
    constraints,
    nowPlaying: playerContext.optional(),
    previouslyPlaying: playerContext.optional(),
    report: z.enum([
      "local.playing.elapsed",
      "local.playing.paused",
      "local.playing.continued",
      "local.playing.scrub",
      "local.playing.fastForward",
      "local.playing.fastRewind",
      "local.playing.transitioned.naturally",
      "local.playing.transitioned.skip_next",
      "local.playing.transitioned.skip_previous",
      "local.playing.transitioned.queue_replaced",
      "local.stopped.naturally",
      "local.stopped.skip_past_end",
      "local.command.like",
      "local.command.dislike",
      "local.command.bookmark",
    ]),
    timestamp: z.string(),
    userActivity,
    version: z.string().regex(/[0-9]+\.[0-9]+\.[0-9]+/),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_configuration",
    description:
      "Fetches the extension configuration JOSE document, including intent and queue endpoint URLs. Returns null on 304 Not Modified.",
    method: "GET",
    path: "/configuration",
    inputSchema: z
      .object({
        sessionId,
        requestTimeout,
        userAgent,
        acceptLanguage,
        cacheControl: z.string().min(1),
        retryCount: retryCount.optional(),
        ifNoneMatch: extensionConfigTag.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getConfiguration({
        sessionId: input.sessionId,
        requestTimeout: input.requestTimeout,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
        cacheControl: input.cacheControl,
        retryCount: input.retryCount,
        ifNoneMatch: input.ifNoneMatch,
      }),
  }),
  defineTool({
    name: "handle_add_media_intent",
    description:
      "Dispatches addMedia intent handling invocations (resolveMediaItems, resolveMediaDestination, confirm, handle) and returns the matching responses.",
    method: "POST",
    path: "/intent/addMedia",
    inputSchema: z
      .object({
        ...commonHeaders,
        invocations: z.array(addMediaInvocation).min(1),
      })
      .strict(),
    handler: (input, client) =>
      client.addMedia(input.invocations as AddMediaIntentHandlingInvocation[], {
        sessionId: input.sessionId,
        retryCount: input.retryCount,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
      }),
  }),
  defineTool({
    name: "handle_play_media_intent",
    description:
      "Dispatches playMedia intent handling invocations (media items, shuffle, queue location, repeat mode, resume, handle) and returns the matching responses.",
    method: "POST",
    path: "/intent/playMedia",
    inputSchema: z
      .object({
        ...commonHeaders,
        invocations: z.array(playMediaInvocation).min(1),
      })
      .strict(),
    handler: (input, client) =>
      client.playMedia(input.invocations as PlayMediaIntentHandlingInvocation[], {
        sessionId: input.sessionId,
        retryCount: input.retryCount,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
      }),
  }),
  defineTool({
    name: "handle_update_media_affinity_intent",
    description:
      "Dispatches updateMediaAffinity intent handling invocations (media items, affinity type, handle) and returns the matching responses.",
    method: "POST",
    path: "/intent/updateMediaAffinity",
    inputSchema: z
      .object({
        ...commonHeaders,
        invocations: z.array(updateMediaAffinityInvocation).min(1),
      })
      .strict(),
    handler: (input, client) =>
      client.updateMediaAffinity(input.invocations as UpdateMediaAffinityIntentHandlingInvocation[], {
        sessionId: input.sessionId,
        retryCount: input.retryCount,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
      }),
  }),
  defineTool({
    name: "play_media_on_queue",
    description: "Requests playback for a user activity and returns the resulting playback queue (null on 204).",
    method: "POST",
    path: "/queues/playMedia",
    inputSchema: z
      .object({
        ...commonHeaders,
        request: playMediaRequest,
      })
      .strict(),
    handler: (input, client) =>
      client.playMediaOnQueue(input.request, {
        sessionId: input.sessionId,
        retryCount: input.retryCount,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
      }),
  }),
  defineTool({
    name: "update_activity_on_queue",
    description:
      "Reports a playback activity event (elapsed, paused, scrub, transitions, like/dislike/bookmark) and returns the updated queue (null on 204).",
    method: "POST",
    path: "/queues/updateActivity",
    inputSchema: z
      .object({
        ...commonHeaders,
        request: updateActivityRequest,
      })
      .strict(),
    handler: (input, client) =>
      client.updateActivityOnQueue(input.request, {
        sessionId: input.sessionId,
        retryCount: input.retryCount,
        userAgent: input.userAgent,
        acceptLanguage: input.acceptLanguage,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** JSON Schema of a tool's input, for MCP `tools/list` responses. */
export function toolInputJsonSchema(tool: McpTool): unknown {
  return toJsonSchema(tool.inputSchema);
}

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: SirikitMediaClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
