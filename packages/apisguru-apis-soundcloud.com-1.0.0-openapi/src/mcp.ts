import { z } from "zod";
import { ApiError, OrchidClient, redact, type ClientOptions, type TrackUploadPayload } from "./client";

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

/** Semantic MCP server exposing every operation of the SoundCloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-soundcloud.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Deepest accepted tool input (denial-of-service guard). */
export const MAX_INPUT_DEPTH = 16;
/** Largest accepted tool input, counted in values (denial-of-service guard). */
export const MAX_INPUT_NODES = 512;
/** Longest accepted string field (ReDoS / memory guard). */
export const MAX_INPUT_STRING = 8192;

/**
 * Reject oversized, deeply nested or prototype-polluting tool input BEFORE it
 * reaches a Zod schema, so a hostile payload can never exhaust the parser.
 */
export function assertInputBudget(value: unknown): void {
  let nodes = 0;
  const walk = (entry: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input rejected: too many values");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input rejected: nested too deeply");
    }
    if (typeof entry === "string") {
      if (entry.length > MAX_INPUT_STRING) {
        throw new Error("Input rejected: string too long");
      }
      return;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) walk(item, depth + 1);
      return;
    }
    if (entry !== null && typeof entry === "object") {
      for (const [key, item] of Object.entries(entry)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error(`Input rejected: unsafe key ${key}`);
        }
        walk(item, depth + 1);
      }
    }
  };
  walk(value, 0);
}

const id = z.number().int().positive();
const limit = z.number().int().min(1).max(200);
const offset = z.number().int().min(0);
const access = z.union([
  z.string().min(1).max(64),
  z.array(z.enum(["playable", "preview", "blocked"])).min(1).max(3),
]);
const linkedPartitioning = z.boolean();
const secretToken = z.string().min(1).max(256);
const range = z
  .object({
    from: z.union([z.string().min(1).max(64), z.number()]).optional(),
    to: z.union([z.string().min(1).max(64), z.number()]).optional(),
  })
  .strict();

const empty = z.object({}).strict();
const limitOnly = z.object({ limit: limit.optional() }).strict();
const page = z.object({ limit: limit.optional(), offset: offset.optional() }).strict();
const linked = z.object({ limit: limit.optional(), linked_partitioning: linkedPartitioning.optional() }).strict();
const accessible = z
  .object({ access: access.optional(), limit: limit.optional(), linked_partitioning: linkedPartitioning.optional() })
  .strict();

const title = z.string().max(2048);
const description = z.string().max(8192);
const url = z.string().max(2048);

const playlistPayload = z
  .object({
    playlist: z
      .object({
        title: title.optional(),
        description: description.optional(),
        sharing: z.enum(["public", "private"]).optional(),
        tracks: z.array(z.object({ id: z.union([z.string().max(64), z.number()]) }).strict()).max(1000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const trackMetadataPayload = z
  .object({
    track: z
      .object({
        title: title.optional(),
        description: description.optional(),
        genre: z.string().max(256).optional(),
        tag_list: z.string().max(1024).optional(),
        license: z.string().max(64).optional(),
        permalink: z.string().max(256).optional(),
        purchase_url: url.optional(),
        release: z.string().max(64).optional(),
        release_date: z.string().max(64).optional(),
        sharing: z.enum(["public", "private"]).optional(),
        streamable: z.boolean().optional(),
        downloadable: z.boolean().optional(),
        commentable: z.boolean().optional(),
        embeddable_by: z.enum(["all", "me", "none"]).optional(),
        isrc: z.string().max(32).optional(),
        label_name: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const license = z.enum([
  "no-rights-reserved",
  "all-rights-reserved",
  "cc-by",
  "cc-by-nc",
  "cc-by-nd",
  "cc-by-sa",
  "cc-by-nc-nd",
  "cc-by-nc-sa",
]);

const trackFormPayload = z
  .object({
    "track[title]": title.optional(),
    "track[description]": description.optional(),
    "track[genre]": z.string().max(256).optional(),
    "track[tag_list]": z.string().max(1024).optional(),
    "track[label_name]": z.string().max(256).optional(),
    "track[license]": license.optional(),
    "track[permalink]": z.string().max(256).optional(),
    "track[purchase_url]": url.optional(),
    "track[release]": z.string().max(64).optional(),
    "track[release_date]": z.string().max(64).optional(),
    "track[isrc]": z.string().max(32).optional(),
    "track[sharing]": z.enum(["public", "private"]).optional(),
    "track[embeddable_by]": z.enum(["all", "me", "none"]).optional(),
    "track[streamable]": z.boolean().optional(),
    "track[downloadable]": z.boolean().optional(),
    "track[commentable]": z.boolean().optional(),
    "track[asset_data]": z.string().max(4096).optional(),
    "track[artwork_data]": z.string().max(4096).optional(),
  })
  .strict();

const updateTrackSchema = z
  .object({
    track_id: id,
    payload: trackMetadataPayload.optional(),
    form: trackFormPayload.optional(),
  })
  .strict();

const commentPayload = z
  .object({
    comment: z
      .object({
        body: z.string().min(1).max(8192),
        timestamp: z.union([z.string().max(64), z.number()]).optional(),
      })
      .strict(),
  })
  .strict();

const oauthPayload = z
  .object({
    grant_type: z.enum(["authorization_code", "refresh_token", "client_credentials", "password"]),
    client_id: z.string().min(1).max(256),
    client_secret: z.string().min(1).max(256),
    code: z.string().max(512).optional(),
    redirect_uri: url.optional(),
    refresh_token: z.string().max(512).optional(),
    username: z.string().max(256).optional(),
    password: z.string().max(256).optional(),
  })
  .strict();

const authorizeSchema = z
  .object({
    client_id: z.string().min(1).max(256),
    redirect_uri: z.string().min(1).max(2048),
    response_type: z.enum(["code", "token", "code_and_token"]),
    scope: z.string().min(1).max(256),
    state: z.string().max(256).optional(),
  })
  .strict();

const trackSearchSchema = z
  .object({
    q: z.string().min(1).max(256).optional(),
    ids: z.string().min(1).max(1024).optional(),
    genres: z.string().min(1).max(256).optional(),
    tags: z.string().min(1).max(1024).optional(),
    bpm: range.optional(),
    duration: range.optional(),
    created_at: range.optional(),
    access: access.optional(),
    limit: limit.optional(),
    offset: offset.optional(),
    linked_partitioning: linkedPartitioning.optional(),
  })
  .strict();

const userSearchSchema = z
  .object({
    q: z.string().min(1).max(256).optional(),
    ids: z.string().min(1).max(1024).optional(),
    limit: limit.optional(),
    offset: offset.optional(),
    linked_partitioning: linkedPartitioning.optional(),
  })
  .strict();

const playlistSearchSchema = z
  .object({
    q: z.string().min(1).max(256),
    access: access.optional(),
    limit: limit.optional(),
    offset: offset.optional(),
    linked_partitioning: linkedPartitioning.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text: redact(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redact(error.message) : "Unknown error";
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
  try {
    assertInputBudget(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function formFields(payload: z.infer<typeof trackFormPayload>): TrackUploadPayload {
  const fields: TrackUploadPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value !== undefined) {
      fields[key] = value;
    }
  }
  return fields;
}

/** One table row: a lazily bound MCP tool for a given SDK client. */
type ToolRow = (client: OrchidClient) => McpTool;

/**
 * Describe one OpenAPI operation as a table row.
 *
 * The Zod schema doubles as the runtime validator and the source of the
 * handler's argument types, so no tool is typed out by hand.
 */
function row<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  invoke: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>
): ToolRow {
  return (client) => ({
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, (parsed) => invoke(client, parsed)),
  });
}

const playlistIdSchema = z.object({ playlist_id: id }).strict();
const trackIdSchema = z.object({ track_id: id }).strict();
const userIdSchema = z.object({ user_id: id }).strict();

/** Table of every OpenAPI operation exposed as an MCP tool. */
const TOOL_ROWS: readonly ToolRow[] = [
  row("authorize", "GET /connect — OAuth2 authorization endpoint; redirects the user to delegate account access.", "GET", "/connect", "authorize", authorizeSchema, (client, parsed) => client.authorize(parsed)),
  row("unlike_playlist", "DELETE /likes/playlists/{playlist_id} — unlikes a playlist.", "DELETE", "/likes/playlists/{playlist_id}", "unlikePlaylist", playlistIdSchema, (client, parsed) => client.unlikePlaylist(parsed.playlist_id)),
  row("like_playlist", "POST /likes/playlists/{playlist_id} — likes a playlist.", "POST", "/likes/playlists/{playlist_id}", "likePlaylist", playlistIdSchema, (client, parsed) => client.likePlaylist(parsed.playlist_id)),
  row("unlike_track", "DELETE /likes/tracks/{track_id} — unlikes a track.", "DELETE", "/likes/tracks/{track_id}", "unlikeTrack", trackIdSchema, (client, parsed) => client.unlikeTrack(parsed.track_id)),
  row("like_track", "POST /likes/tracks/{track_id} — likes a track.", "POST", "/likes/tracks/{track_id}", "likeTrack", trackIdSchema, (client, parsed) => client.likeTrack(parsed.track_id)),
  row("get_me", "GET /me — returns the authenticated user's information.", "GET", "/me", "getMe", empty, (client) => client.getMe()),
  row("get_my_activities", "GET /me/activities — returns the authenticated user's activities.", "GET", "/me/activities", "getMyActivities", z.object({ access: access.optional(), limit: limit.optional() }).strict(), (client, parsed) => client.getMyActivities(parsed)),
  row("get_my_own_activities", "GET /me/activities/all/own — recent activities of the authenticated user.", "GET", "/me/activities/all/own", "getMyOwnActivities", z.object({ access: access.optional(), limit: limit.optional() }).strict(), (client, parsed) => client.getMyOwnActivities(parsed)),
  row("get_my_track_activities", "GET /me/activities/tracks — recent track related activities.", "GET", "/me/activities/tracks", "getMyTrackActivities", z.object({ access: access.optional(), limit: limit.optional() }).strict(), (client, parsed) => client.getMyTrackActivities(parsed)),
  row("get_my_connections", "GET /me/connections — connected social accounts of the authenticated user.", "GET", "/me/connections", "getMyConnections", page, (client, parsed) => client.getMyConnections(parsed)),
  row("get_my_connection", "GET /me/connections/{connection_id} — one connected social account.", "GET", "/me/connections/{connection_id}", "getMyConnection", z.object({ connection_id: id }).strict(), (client, parsed) => client.getMyConnection(parsed.connection_id)),
  row("get_my_favorite_ids", "GET /me/favorites/ids — deprecated favourites ids of the authenticated user.", "GET", "/me/favorites/ids", "getMyFavoriteIds", limitOnly, (client, parsed) => client.getMyFavoriteIds(parsed)),
  row("get_my_followers", "GET /me/followers — users who follow the authenticated user.", "GET", "/me/followers", "getMyFollowers", limitOnly, (client, parsed) => client.getMyFollowers(parsed)),
  row("get_my_follower", "GET /me/followers/{follower_id} — deprecated single follower lookup.", "GET", "/me/followers/{follower_id}", "getMyFollower", z.object({ follower_id: id }).strict(), (client, parsed) => client.getMyFollower(parsed.follower_id)),
  row("get_my_followings", "GET /me/followings — users followed by the authenticated user.", "GET", "/me/followings", "getMyFollowings", page, (client, parsed) => client.getMyFollowings(parsed)),
  row("get_my_following_tracks", "GET /me/followings/tracks — recent tracks from followed users.", "GET", "/me/followings/tracks", "getMyFollowingTracks", z.object({ access: access.optional(), limit: limit.optional(), offset: offset.optional() }).strict(), (client, parsed) => client.getMyFollowingTracks(parsed)),
  row("unfollow_user", "DELETE /me/followings/{user_id} — unfollows a user.", "DELETE", "/me/followings/{user_id}", "unfollowUser", userIdSchema, (client, parsed) => client.unfollowUser(parsed.user_id)),
  row("get_my_following", "GET /me/followings/{user_id} — deprecated followed user lookup.", "GET", "/me/followings/{user_id}", "getMyFollowing", userIdSchema, (client, parsed) => client.getMyFollowing(parsed.user_id)),
  row("follow_user", "PUT /me/followings/{user_id} — follows a user.", "PUT", "/me/followings/{user_id}", "followUser", userIdSchema, (client, parsed) => client.followUser(parsed.user_id)),
  row("get_my_liked_tracks", "GET /me/likes/tracks — favourited or liked tracks of the authenticated user.", "GET", "/me/likes/tracks", "getMyLikedTracks", linked, (client, parsed) => client.getMyLikedTracks(parsed)),
  row("get_my_playlists", "GET /me/playlists — playlists (sets) of the authenticated user.", "GET", "/me/playlists", "getMyPlaylists", limitOnly, (client, parsed) => client.getMyPlaylists(parsed)),
  row("get_my_playlist", "GET /me/playlists/{playlist_id} — deprecated own playlist lookup.", "GET", "/me/playlists/{playlist_id}", "getMyPlaylist", playlistIdSchema, (client, parsed) => client.getMyPlaylist(parsed.playlist_id)),
  row("get_my_tracks", "GET /me/tracks — tracks of the authenticated user.", "GET", "/me/tracks", "getMyTracks", linked, (client, parsed) => client.getMyTracks(parsed)),
  row("get_my_track", "GET /me/tracks/{track_id} — deprecated own track lookup.", "GET", "/me/tracks/{track_id}", "getMyTrack", trackIdSchema, (client, parsed) => client.getMyTrack(parsed.track_id)),
  row("exchange_token", "POST /oauth2/token — provisions OAuth2 access tokens after user authorization.", "POST", "/oauth2/token", "exchangeToken", oauthPayload, (client, parsed) => client.exchangeToken(parsed)),
  row("search_playlists", "GET /playlists — performs a playlist search based on a query.", "GET", "/playlists", "searchPlaylists", playlistSearchSchema, (client, parsed) => client.searchPlaylists(parsed)),
  row("create_playlist", "POST /playlists — creates a playlist.", "POST", "/playlists", "createPlaylist", playlistPayload, (client, parsed) => client.createPlaylist(parsed)),
  row("delete_playlist", "DELETE /playlists/{playlist_id} — deletes a playlist.", "DELETE", "/playlists/{playlist_id}", "deletePlaylist", playlistIdSchema, (client, parsed) => client.deletePlaylist(parsed.playlist_id)),
  row("get_playlist", "GET /playlists/{playlist_id} — returns a playlist.", "GET", "/playlists/{playlist_id}", "getPlaylist", z.object({ playlist_id: id, secret_token: secretToken.optional(), access: access.optional() }).strict(), (client, parsed) => client.getPlaylist(parsed.playlist_id, parsed)),
  row("update_playlist", "PUT /playlists/{playlist_id} — updates a playlist.", "PUT", "/playlists/{playlist_id}", "updatePlaylist", z.object({ playlist_id: id, payload: playlistPayload }).strict(), (client, parsed) => client.updatePlaylist(parsed.playlist_id, parsed.payload)),
  row("get_playlist_reposters", "GET /playlists/{playlist_id}/reposters — collection of playlist reposters.", "GET", "/playlists/{playlist_id}/reposters", "getPlaylistReposters", z.object({ playlist_id: id, limit: limit.optional() }).strict(), (client, parsed) => client.getPlaylistReposters(parsed.playlist_id, parsed)),
  row("get_playlist_tracks", "GET /playlists/{playlist_id}/tracks — tracks under a playlist.", "GET", "/playlists/{playlist_id}/tracks", "getPlaylistTracks", z.object({ playlist_id: id, secret_token: secretToken.optional(), access: access.optional(), linked_partitioning: linkedPartitioning.optional() }).strict(), (client, parsed) => client.getPlaylistTracks(parsed.playlist_id, parsed)),
  row("unrepost_playlist", "DELETE /reposts/playlists/{playlist_id} — removes a playlist repost.", "DELETE", "/reposts/playlists/{playlist_id}", "unrepostPlaylist", playlistIdSchema, (client, parsed) => client.unrepostPlaylist(parsed.playlist_id)),
  row("repost_playlist", "POST /reposts/playlists/{playlist_id} — reposts a playlist.", "POST", "/reposts/playlists/{playlist_id}", "repostPlaylist", playlistIdSchema, (client, parsed) => client.repostPlaylist(parsed.playlist_id)),
  row("unrepost_track", "DELETE /reposts/tracks/{track_id} — removes a track repost.", "DELETE", "/reposts/tracks/{track_id}", "unrepostTrack", trackIdSchema, (client, parsed) => client.unrepostTrack(parsed.track_id)),
  row("repost_track", "POST /reposts/tracks/{track_id} — reposts a track.", "POST", "/reposts/tracks/{track_id}", "repostTrack", trackIdSchema, (client, parsed) => client.repostTrack(parsed.track_id)),
  row("resolve_url", "GET /resolve — resolves soundcloud.com URLs to Resource URLs for the API.", "GET", "/resolve", "resolveUrl", z.object({ url: z.string().min(1).max(2048) }).strict(), (client, parsed) => client.resolveUrl(parsed.url)),
  row("search_tracks", "GET /tracks — performs a track search based on a query.", "GET", "/tracks", "searchTracks", trackSearchSchema, (client, parsed) => client.searchTracks(parsed)),
  row("upload_track", "POST /tracks — uploads a new track as multipart form data.", "POST", "/tracks", "uploadTrack", trackFormPayload, (client, parsed) => client.uploadTrack(formFields(parsed))),
  row("delete_track", "DELETE /tracks/{track_id} — deletes a track.", "DELETE", "/tracks/{track_id}", "deleteTrack", trackIdSchema, (client, parsed) => client.deleteTrack(parsed.track_id)),
  row("get_track", "GET /tracks/{track_id} — returns a track.", "GET", "/tracks/{track_id}", "getTrack", z.object({ track_id: id, secret_token: secretToken.optional() }).strict(), (client, parsed) => client.getTrack(parsed.track_id, parsed)),
  row("update_track", "PUT /tracks/{track_id} — updates track metadata via a JSON payload or multipart form fields.", "PUT", "/tracks/{track_id}", "updateTrack", updateTrackSchema, async (client, parsed) => (parsed.form !== undefined ? client.updateTrackData(parsed.track_id, formFields(parsed.form)) : client.updateTrack(parsed.track_id, parsed.payload ?? {}))),
  row("get_track_comments", "GET /tracks/{track_id}/comments — comments posted on a track.", "GET", "/tracks/{track_id}/comments", "getTrackComments", z.object({ track_id: id, limit: limit.optional(), offset: offset.optional(), linked_partitioning: linkedPartitioning.optional() }).strict(), (client, parsed) => client.getTrackComments(parsed.track_id, parsed)),
  row("create_track_comment", "POST /tracks/{track_id}/comments — returns the newly created comment on success.", "POST", "/tracks/{track_id}/comments", "createTrackComment", z.object({ track_id: id, payload: commentPayload }).strict(), (client, parsed) => client.createTrackComment(parsed.track_id, parsed.payload)),
  row("get_track_favoriters", "GET /tracks/{track_id}/favoriters — users who favourited or liked a track.", "GET", "/tracks/{track_id}/favoriters", "getTrackFavoriters", z.object({ track_id: id, limit: limit.optional(), offset: offset.optional() }).strict(), (client, parsed) => client.getTrackFavoriters(parsed.track_id, parsed)),
  row("get_related_tracks", "GET /tracks/{track_id}/related — all related tracks of a track.", "GET", "/tracks/{track_id}/related", "getRelatedTracks", z.object({ track_id: id, access: access.optional(), limit: limit.optional(), offset: offset.optional(), linked_partitioning: linkedPartitioning.optional() }).strict(), (client, parsed) => client.getRelatedTracks(parsed.track_id, parsed)),
  row("get_track_reposters", "GET /tracks/{track_id}/reposters — collection of track reposters.", "GET", "/tracks/{track_id}/reposters", "getTrackReposters", z.object({ track_id: id, limit: limit.optional() }).strict(), (client, parsed) => client.getTrackReposters(parsed.track_id, parsed)),
  row("get_track_streams", "GET /tracks/{track_id}/streams — streamable URLs of a track.", "GET", "/tracks/{track_id}/streams", "getTrackStreams", z.object({ track_id: id, secret_token: secretToken.optional() }).strict(), (client, parsed) => client.getTrackStreams(parsed.track_id, parsed)),
  row("search_users", "GET /users — performs a user search based on a query.", "GET", "/users", "searchUsers", userSearchSchema, (client, parsed) => client.searchUsers(parsed)),
  row("get_user", "GET /users/{user_id} — returns a user.", "GET", "/users/{user_id}", "getUser", userIdSchema, (client, parsed) => client.getUser(parsed.user_id)),
  row("get_user_comments", "GET /users/{user_id}/comments — a user's comments.", "GET", "/users/{user_id}/comments", "getUserComments", z.object({ user_id: id, limit: limit.optional(), offset: offset.optional() }).strict(), (client, parsed) => client.getUserComments(parsed.user_id, parsed)),
  row("get_user_favorites", "GET /users/{user_id}/favorites — deprecated favourited or liked tracks.", "GET", "/users/{user_id}/favorites", "getUserFavorites", z.object({ user_id: id }).merge(linked), (client, parsed) => client.getUserFavorites(parsed.user_id, parsed)),
  row("get_user_followers", "GET /users/{user_id}/followers — a user's followers.", "GET", "/users/{user_id}/followers", "getUserFollowers", z.object({ user_id: id, limit: limit.optional() }).strict(), (client, parsed) => client.getUserFollowers(parsed.user_id, parsed)),
  row("get_user_followings", "GET /users/{user_id}/followings — users a user follows.", "GET", "/users/{user_id}/followings", "getUserFollowings", z.object({ user_id: id, limit: limit.optional() }).strict(), (client, parsed) => client.getUserFollowings(parsed.user_id, parsed)),
  row("get_user_following", "GET /users/{user_id}/followings/{following_id} — deprecated following lookup.", "GET", "/users/{user_id}/followings/{following_id}", "getUserFollowing", z.object({ user_id: id, following_id: id }).strict(), (client, parsed) => client.getUserFollowing(parsed.user_id, parsed.following_id)),
  row("get_user_liked_tracks", "GET /users/{user_id}/likes/tracks — a user's liked tracks.", "GET", "/users/{user_id}/likes/tracks", "getUserLikedTracks", z.object({ user_id: id }).merge(accessible), (client, parsed) => client.getUserLikedTracks(parsed.user_id, parsed)),
  row("get_user_playlists", "GET /users/{user_id}/playlists — a user's playlists.", "GET", "/users/{user_id}/playlists", "getUserPlaylists", z.object({ user_id: id }).merge(accessible), (client, parsed) => client.getUserPlaylists(parsed.user_id, parsed)),
  row("get_user_tracks", "GET /users/{user_id}/tracks — a user's tracks.", "GET", "/users/{user_id}/tracks", "getUserTracks", z.object({ user_id: id }).merge(accessible), (client, parsed) => client.getUserTracks(parsed.user_id, parsed)),
  row("get_user_web_profiles", "GET /users/{user_id}/web-profiles — links a user added to their profile.", "GET", "/users/{user_id}/web-profiles", "getUserWebProfiles", z.object({ user_id: id, limit: limit.optional() }).strict(), (client, parsed) => client.getUserWebProfiles(parsed.user_id, parsed)),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((build) => build(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
