import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type TrackUploadPayload } from "./client";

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

const id = z.number().int().positive();
const limit = z.number().int().min(1).max(200);
const offset = z.number().int().min(0);
const access = z.union([z.string().min(1), z.array(z.enum(["playable", "preview", "blocked"])).min(1)]);
const linkedPartitioning = z.boolean();
const secretToken = z.string().min(1);
const range = z
  .object({
    from: z.union([z.string().min(1), z.number()]).optional(),
    to: z.union([z.string().min(1), z.number()]).optional(),
  })
  .strict();

const empty = z.object({}).strict();
const limitOnly = z.object({ limit: limit.optional() }).strict();
const page = z.object({ limit: limit.optional(), offset: offset.optional() }).strict();
const linked = z.object({ limit: limit.optional(), linked_partitioning: linkedPartitioning.optional() }).strict();
const accessible = z
  .object({ access: access.optional(), limit: limit.optional(), linked_partitioning: linkedPartitioning.optional() })
  .strict();

const playlistPayload = z
  .object({
    playlist: z
      .object({
        title: z.string().optional(),
        description: z.string().optional(),
        sharing: z.enum(["public", "private"]).optional(),
        tracks: z.array(z.object({ id: z.union([z.string(), z.number()]) }).strict()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const trackMetadataPayload = z
  .object({
    track: z
      .object({
        title: z.string().optional(),
        description: z.string().optional(),
        genre: z.string().optional(),
        tag_list: z.string().optional(),
        license: z.string().optional(),
        permalink: z.string().optional(),
        purchase_url: z.string().optional(),
        release: z.string().optional(),
        release_date: z.string().optional(),
        sharing: z.enum(["public", "private"]).optional(),
        streamable: z.boolean().optional(),
        downloadable: z.boolean().optional(),
        commentable: z.boolean().optional(),
        embeddable_by: z.enum(["all", "me", "none"]).optional(),
        isrc: z.string().optional(),
        label_name: z.string().optional(),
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
    "track[title]": z.string().optional(),
    "track[description]": z.string().optional(),
    "track[genre]": z.string().optional(),
    "track[tag_list]": z.string().optional(),
    "track[label_name]": z.string().optional(),
    "track[license]": license.optional(),
    "track[permalink]": z.string().optional(),
    "track[purchase_url]": z.string().optional(),
    "track[release]": z.string().optional(),
    "track[release_date]": z.string().optional(),
    "track[isrc]": z.string().optional(),
    "track[sharing]": z.enum(["public", "private"]).optional(),
    "track[embeddable_by]": z.enum(["all", "me", "none"]).optional(),
    "track[streamable]": z.boolean().optional(),
    "track[downloadable]": z.boolean().optional(),
    "track[commentable]": z.boolean().optional(),
    "track[asset_data]": z.string().optional(),
    "track[artwork_data]": z.string().optional(),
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
        body: z.string().min(1),
        timestamp: z.union([z.string(), z.number()]).optional(),
      })
      .strict(),
  })
  .strict();

const oauthPayload = z
  .object({
    grant_type: z.enum(["authorization_code", "refresh_token", "client_credentials", "password"]),
    client_id: z.string().min(1),
    client_secret: z.string().min(1),
    code: z.string().optional(),
    redirect_uri: z.string().optional(),
    refresh_token: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
  })
  .strict();

const authorizeSchema = z
  .object({
    client_id: z.string().min(1),
    redirect_uri: z.string().min(1),
    response_type: z.enum(["code", "token", "code_and_token"]),
    scope: z.string().min(1),
    state: z.string().optional(),
  })
  .strict();

const trackSearchSchema = z
  .object({
    q: z.string().min(1).optional(),
    ids: z.string().min(1).optional(),
    genres: z.string().min(1).optional(),
    tags: z.string().min(1).optional(),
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
    q: z.string().min(1).optional(),
    ids: z.string().min(1).optional(),
    limit: limit.optional(),
    offset: offset.optional(),
    linked_partitioning: linkedPartitioning.optional(),
  })
  .strict();

const playlistSearchSchema = z
  .object({
    q: z.string().min(1),
    access: access.optional(),
    limit: limit.optional(),
    offset: offset.optional(),
    linked_partitioning: linkedPartitioning.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tool = <Schema extends z.ZodTypeAny>(
    name: string,
    description: string,
    method: string,
    path: string,
    operationId: string,
    inputSchema: Schema,
    invoke: (parsed: z.infer<Schema>) => Promise<unknown>
  ): McpTool => ({
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, invoke),
  });

  const playlistId = z.object({ playlist_id: id }).strict();
  const trackId = z.object({ track_id: id }).strict();
  const userId = z.object({ user_id: id }).strict();

  return [
    tool(
      "authorize",
      "GET /connect — OAuth2 authorization endpoint; redirects the user to delegate account access.",
      "GET",
      "/connect",
      "authorize",
      authorizeSchema,
      (parsed) => client.authorize(parsed)
    ),
    tool(
      "unlike_playlist",
      "DELETE /likes/playlists/{playlist_id} — unlikes a playlist.",
      "DELETE",
      "/likes/playlists/{playlist_id}",
      "unlikePlaylist",
      playlistId,
      (parsed) => client.unlikePlaylist(parsed.playlist_id)
    ),
    tool(
      "like_playlist",
      "POST /likes/playlists/{playlist_id} — likes a playlist.",
      "POST",
      "/likes/playlists/{playlist_id}",
      "likePlaylist",
      playlistId,
      (parsed) => client.likePlaylist(parsed.playlist_id)
    ),
    tool(
      "unlike_track",
      "DELETE /likes/tracks/{track_id} — unlikes a track.",
      "DELETE",
      "/likes/tracks/{track_id}",
      "unlikeTrack",
      trackId,
      (parsed) => client.unlikeTrack(parsed.track_id)
    ),
    tool(
      "like_track",
      "POST /likes/tracks/{track_id} — likes a track.",
      "POST",
      "/likes/tracks/{track_id}",
      "likeTrack",
      trackId,
      (parsed) => client.likeTrack(parsed.track_id)
    ),
    tool("get_me", "GET /me — returns the authenticated user's information.", "GET", "/me", "getMe", empty, () =>
      client.getMe()
    ),
    tool(
      "get_my_activities",
      "GET /me/activities — returns the authenticated user's activities.",
      "GET",
      "/me/activities",
      "getMyActivities",
      z.object({ access: access.optional(), limit: limit.optional() }).strict(),
      (parsed) => client.getMyActivities(parsed)
    ),
    tool(
      "get_my_own_activities",
      "GET /me/activities/all/own — recent activities of the authenticated user.",
      "GET",
      "/me/activities/all/own",
      "getMyOwnActivities",
      z.object({ access: access.optional(), limit: limit.optional() }).strict(),
      (parsed) => client.getMyOwnActivities(parsed)
    ),
    tool(
      "get_my_track_activities",
      "GET /me/activities/tracks — recent track related activities.",
      "GET",
      "/me/activities/tracks",
      "getMyTrackActivities",
      z.object({ access: access.optional(), limit: limit.optional() }).strict(),
      (parsed) => client.getMyTrackActivities(parsed)
    ),
    tool(
      "get_my_connections",
      "GET /me/connections — connected social accounts of the authenticated user.",
      "GET",
      "/me/connections",
      "getMyConnections",
      page,
      (parsed) => client.getMyConnections(parsed)
    ),
    tool(
      "get_my_connection",
      "GET /me/connections/{connection_id} — one connected social account.",
      "GET",
      "/me/connections/{connection_id}",
      "getMyConnection",
      z.object({ connection_id: id }).strict(),
      (parsed) => client.getMyConnection(parsed.connection_id)
    ),
    tool(
      "get_my_favorite_ids",
      "GET /me/favorites/ids — deprecated favourites ids of the authenticated user.",
      "GET",
      "/me/favorites/ids",
      "getMyFavoriteIds",
      limitOnly,
      (parsed) => client.getMyFavoriteIds(parsed)
    ),
    tool(
      "get_my_followers",
      "GET /me/followers — users who follow the authenticated user.",
      "GET",
      "/me/followers",
      "getMyFollowers",
      limitOnly,
      (parsed) => client.getMyFollowers(parsed)
    ),
    tool(
      "get_my_follower",
      "GET /me/followers/{follower_id} — deprecated single follower lookup.",
      "GET",
      "/me/followers/{follower_id}",
      "getMyFollower",
      z.object({ follower_id: id }).strict(),
      (parsed) => client.getMyFollower(parsed.follower_id)
    ),
    tool(
      "get_my_followings",
      "GET /me/followings — users followed by the authenticated user.",
      "GET",
      "/me/followings",
      "getMyFollowings",
      page,
      (parsed) => client.getMyFollowings(parsed)
    ),
    tool(
      "get_my_following_tracks",
      "GET /me/followings/tracks — recent tracks from followed users.",
      "GET",
      "/me/followings/tracks",
      "getMyFollowingTracks",
      z.object({ access: access.optional(), limit: limit.optional(), offset: offset.optional() }).strict(),
      (parsed) => client.getMyFollowingTracks(parsed)
    ),
    tool(
      "unfollow_user",
      "DELETE /me/followings/{user_id} — unfollows a user.",
      "DELETE",
      "/me/followings/{user_id}",
      "unfollowUser",
      userId,
      (parsed) => client.unfollowUser(parsed.user_id)
    ),
    tool(
      "get_my_following",
      "GET /me/followings/{user_id} — deprecated followed user lookup.",
      "GET",
      "/me/followings/{user_id}",
      "getMyFollowing",
      userId,
      (parsed) => client.getMyFollowing(parsed.user_id)
    ),
    tool(
      "follow_user",
      "PUT /me/followings/{user_id} — follows a user.",
      "PUT",
      "/me/followings/{user_id}",
      "followUser",
      userId,
      (parsed) => client.followUser(parsed.user_id)
    ),
    tool(
      "get_my_liked_tracks",
      "GET /me/likes/tracks — favourited or liked tracks of the authenticated user.",
      "GET",
      "/me/likes/tracks",
      "getMyLikedTracks",
      linked,
      (parsed) => client.getMyLikedTracks(parsed)
    ),
    tool(
      "get_my_playlists",
      "GET /me/playlists — playlists (sets) of the authenticated user.",
      "GET",
      "/me/playlists",
      "getMyPlaylists",
      limitOnly,
      (parsed) => client.getMyPlaylists(parsed)
    ),
    tool(
      "get_my_playlist",
      "GET /me/playlists/{playlist_id} — deprecated own playlist lookup.",
      "GET",
      "/me/playlists/{playlist_id}",
      "getMyPlaylist",
      playlistId,
      (parsed) => client.getMyPlaylist(parsed.playlist_id)
    ),
    tool(
      "get_my_tracks",
      "GET /me/tracks — tracks of the authenticated user.",
      "GET",
      "/me/tracks",
      "getMyTracks",
      linked,
      (parsed) => client.getMyTracks(parsed)
    ),
    tool(
      "get_my_track",
      "GET /me/tracks/{track_id} — deprecated own track lookup.",
      "GET",
      "/me/tracks/{track_id}",
      "getMyTrack",
      trackId,
      (parsed) => client.getMyTrack(parsed.track_id)
    ),
    tool(
      "exchange_token",
      "POST /oauth2/token — provisions OAuth2 access tokens after user authorization.",
      "POST",
      "/oauth2/token",
      "exchangeToken",
      oauthPayload,
      (parsed) => client.exchangeToken(parsed)
    ),
    tool(
      "search_playlists",
      "GET /playlists — performs a playlist search based on a query.",
      "GET",
      "/playlists",
      "searchPlaylists",
      playlistSearchSchema,
      (parsed) => client.searchPlaylists(parsed)
    ),
    tool(
      "create_playlist",
      "POST /playlists — creates a playlist.",
      "POST",
      "/playlists",
      "createPlaylist",
      playlistPayload,
      (parsed) => client.createPlaylist(parsed)
    ),
    tool(
      "delete_playlist",
      "DELETE /playlists/{playlist_id} — deletes a playlist.",
      "DELETE",
      "/playlists/{playlist_id}",
      "deletePlaylist",
      playlistId,
      (parsed) => client.deletePlaylist(parsed.playlist_id)
    ),
    tool(
      "get_playlist",
      "GET /playlists/{playlist_id} — returns a playlist.",
      "GET",
      "/playlists/{playlist_id}",
      "getPlaylist",
      z.object({ playlist_id: id, secret_token: secretToken.optional(), access: access.optional() }).strict(),
      (parsed) => client.getPlaylist(parsed.playlist_id, parsed)
    ),
    tool(
      "update_playlist",
      "PUT /playlists/{playlist_id} — updates a playlist.",
      "PUT",
      "/playlists/{playlist_id}",
      "updatePlaylist",
      z.object({ playlist_id: id, payload: playlistPayload }).strict(),
      (parsed) => client.updatePlaylist(parsed.playlist_id, parsed.payload)
    ),
    tool(
      "get_playlist_reposters",
      "GET /playlists/{playlist_id}/reposters — collection of playlist reposters.",
      "GET",
      "/playlists/{playlist_id}/reposters",
      "getPlaylistReposters",
      z.object({ playlist_id: id, limit: limit.optional() }).strict(),
      (parsed) => client.getPlaylistReposters(parsed.playlist_id, parsed)
    ),
    tool(
      "get_playlist_tracks",
      "GET /playlists/{playlist_id}/tracks — tracks under a playlist.",
      "GET",
      "/playlists/{playlist_id}/tracks",
      "getPlaylistTracks",
      z
        .object({
          playlist_id: id,
          secret_token: secretToken.optional(),
          access: access.optional(),
          linked_partitioning: linkedPartitioning.optional(),
        })
        .strict(),
      (parsed) => client.getPlaylistTracks(parsed.playlist_id, parsed)
    ),
    tool(
      "unrepost_playlist",
      "DELETE /reposts/playlists/{playlist_id} — removes a playlist repost.",
      "DELETE",
      "/reposts/playlists/{playlist_id}",
      "unrepostPlaylist",
      playlistId,
      (parsed) => client.unrepostPlaylist(parsed.playlist_id)
    ),
    tool(
      "repost_playlist",
      "POST /reposts/playlists/{playlist_id} — reposts a playlist.",
      "POST",
      "/reposts/playlists/{playlist_id}",
      "repostPlaylist",
      playlistId,
      (parsed) => client.repostPlaylist(parsed.playlist_id)
    ),
    tool(
      "unrepost_track",
      "DELETE /reposts/tracks/{track_id} — removes a track repost.",
      "DELETE",
      "/reposts/tracks/{track_id}",
      "unrepostTrack",
      trackId,
      (parsed) => client.unrepostTrack(parsed.track_id)
    ),
    tool(
      "repost_track",
      "POST /reposts/tracks/{track_id} — reposts a track.",
      "POST",
      "/reposts/tracks/{track_id}",
      "repostTrack",
      trackId,
      (parsed) => client.repostTrack(parsed.track_id)
    ),
    tool(
      "resolve_url",
      "GET /resolve — resolves soundcloud.com URLs to Resource URLs for the API.",
      "GET",
      "/resolve",
      "resolveUrl",
      z.object({ url: z.string().min(1) }).strict(),
      (parsed) => client.resolveUrl(parsed.url)
    ),
    tool(
      "search_tracks",
      "GET /tracks — performs a track search based on a query.",
      "GET",
      "/tracks",
      "searchTracks",
      trackSearchSchema,
      (parsed) => client.searchTracks(parsed)
    ),
    tool(
      "upload_track",
      "POST /tracks — uploads a new track as multipart form data.",
      "POST",
      "/tracks",
      "uploadTrack",
      trackFormPayload,
      (parsed) => client.uploadTrack(formFields(parsed))
    ),
    tool(
      "delete_track",
      "DELETE /tracks/{track_id} — deletes a track.",
      "DELETE",
      "/tracks/{track_id}",
      "deleteTrack",
      trackId,
      (parsed) => client.deleteTrack(parsed.track_id)
    ),
    tool(
      "get_track",
      "GET /tracks/{track_id} — returns a track.",
      "GET",
      "/tracks/{track_id}",
      "getTrack",
      z.object({ track_id: id, secret_token: secretToken.optional() }).strict(),
      (parsed) => client.getTrack(parsed.track_id, parsed)
    ),
    tool(
      "update_track",
      "PUT /tracks/{track_id} — updates track metadata via a JSON payload or multipart form fields.",
      "PUT",
      "/tracks/{track_id}",
      "updateTrack",
      updateTrackSchema,
      async (parsed) =>
        parsed.form !== undefined
          ? client.updateTrackData(parsed.track_id, formFields(parsed.form))
          : client.updateTrack(parsed.track_id, parsed.payload ?? {})
    ),
    tool(
      "get_track_comments",
      "GET /tracks/{track_id}/comments — comments posted on a track.",
      "GET",
      "/tracks/{track_id}/comments",
      "getTrackComments",
      z
        .object({
          track_id: id,
          limit: limit.optional(),
          offset: offset.optional(),
          linked_partitioning: linkedPartitioning.optional(),
        })
        .strict(),
      (parsed) => client.getTrackComments(parsed.track_id, parsed)
    ),
    tool(
      "create_track_comment",
      "POST /tracks/{track_id}/comments — returns the newly created comment on success.",
      "POST",
      "/tracks/{track_id}/comments",
      "createTrackComment",
      z.object({ track_id: id, payload: commentPayload }).strict(),
      (parsed) => client.createTrackComment(parsed.track_id, parsed.payload)
    ),
    tool(
      "get_track_favoriters",
      "GET /tracks/{track_id}/favoriters — users who favourited or liked a track.",
      "GET",
      "/tracks/{track_id}/favoriters",
      "getTrackFavoriters",
      z.object({ track_id: id, limit: limit.optional(), offset: offset.optional() }).strict(),
      (parsed) => client.getTrackFavoriters(parsed.track_id, parsed)
    ),
    tool(
      "get_related_tracks",
      "GET /tracks/{track_id}/related — all related tracks of a track.",
      "GET",
      "/tracks/{track_id}/related",
      "getRelatedTracks",
      z
        .object({
          track_id: id,
          access: access.optional(),
          limit: limit.optional(),
          offset: offset.optional(),
          linked_partitioning: linkedPartitioning.optional(),
        })
        .strict(),
      (parsed) => client.getRelatedTracks(parsed.track_id, parsed)
    ),
    tool(
      "get_track_reposters",
      "GET /tracks/{track_id}/reposters — collection of track reposters.",
      "GET",
      "/tracks/{track_id}/reposters",
      "getTrackReposters",
      z.object({ track_id: id, limit: limit.optional() }).strict(),
      (parsed) => client.getTrackReposters(parsed.track_id, parsed)
    ),
    tool(
      "get_track_streams",
      "GET /tracks/{track_id}/streams — streamable URLs of a track.",
      "GET",
      "/tracks/{track_id}/streams",
      "getTrackStreams",
      z.object({ track_id: id, secret_token: secretToken.optional() }).strict(),
      (parsed) => client.getTrackStreams(parsed.track_id, parsed)
    ),
    tool(
      "search_users",
      "GET /users — performs a user search based on a query.",
      "GET",
      "/users",
      "searchUsers",
      userSearchSchema,
      (parsed) => client.searchUsers(parsed)
    ),
    tool(
      "get_user",
      "GET /users/{user_id} — returns a user.",
      "GET",
      "/users/{user_id}",
      "getUser",
      userId,
      (parsed) => client.getUser(parsed.user_id)
    ),
    tool(
      "get_user_comments",
      "GET /users/{user_id}/comments — a user's comments.",
      "GET",
      "/users/{user_id}/comments",
      "getUserComments",
      z.object({ user_id: id, limit: limit.optional(), offset: offset.optional() }).strict(),
      (parsed) => client.getUserComments(parsed.user_id, parsed)
    ),
    tool(
      "get_user_favorites",
      "GET /users/{user_id}/favorites — deprecated favourited or liked tracks.",
      "GET",
      "/users/{user_id}/favorites",
      "getUserFavorites",
      z.object({ user_id: id }).merge(linked),
      (parsed) => client.getUserFavorites(parsed.user_id, parsed)
    ),
    tool(
      "get_user_followers",
      "GET /users/{user_id}/followers — a user's followers.",
      "GET",
      "/users/{user_id}/followers",
      "getUserFollowers",
      z.object({ user_id: id, limit: limit.optional() }).strict(),
      (parsed) => client.getUserFollowers(parsed.user_id, parsed)
    ),
    tool(
      "get_user_followings",
      "GET /users/{user_id}/followings — users a user follows.",
      "GET",
      "/users/{user_id}/followings",
      "getUserFollowings",
      z.object({ user_id: id, limit: limit.optional() }).strict(),
      (parsed) => client.getUserFollowings(parsed.user_id, parsed)
    ),
    tool(
      "get_user_following",
      "GET /users/{user_id}/followings/{following_id} — deprecated following lookup.",
      "GET",
      "/users/{user_id}/followings/{following_id}",
      "getUserFollowing",
      z.object({ user_id: id, following_id: id }).strict(),
      (parsed) => client.getUserFollowing(parsed.user_id, parsed.following_id)
    ),
    tool(
      "get_user_liked_tracks",
      "GET /users/{user_id}/likes/tracks — a user's liked tracks.",
      "GET",
      "/users/{user_id}/likes/tracks",
      "getUserLikedTracks",
      z.object({ user_id: id }).merge(accessible),
      (parsed) => client.getUserLikedTracks(parsed.user_id, parsed)
    ),
    tool(
      "get_user_playlists",
      "GET /users/{user_id}/playlists — a user's playlists.",
      "GET",
      "/users/{user_id}/playlists",
      "getUserPlaylists",
      z.object({ user_id: id }).merge(accessible),
      (parsed) => client.getUserPlaylists(parsed.user_id, parsed)
    ),
    tool(
      "get_user_tracks",
      "GET /users/{user_id}/tracks — a user's tracks.",
      "GET",
      "/users/{user_id}/tracks",
      "getUserTracks",
      z.object({ user_id: id }).merge(accessible),
      (parsed) => client.getUserTracks(parsed.user_id, parsed)
    ),
    tool(
      "get_user_web_profiles",
      "GET /users/{user_id}/web-profiles — links a user added to their profile.",
      "GET",
      "/users/{user_id}/web-profiles",
      "getUserWebProfiles",
      z.object({ user_id: id, limit: limit.optional() }).strict(),
      (parsed) => client.getUserWebProfiles(parsed.user_id, parsed)
    ),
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
