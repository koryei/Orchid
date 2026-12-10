import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RelationshipAction } from "./client";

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

/** Semantic MCP server exposing every operation of the Instagram API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-instagram.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const id = z.string().min(1);
const count = z.number().int().nonnegative();
const timestamp = z.number().int();

const emptySchema = z.object({}).strict();

const geoMediaSchema = z
  .object({ "geo-id": id.describe("The geography ID"), count: count.optional(), min_id: z.string().optional() })
  .strict();

const locationSearchSchema = z
  .object({
    distance: count.optional().describe("Search radius in meters, default 1000, max 5000"),
    facebook_places_id: z.string().optional(),
    foursquare_id: z.string().optional(),
    foursquare_v2_id: z.string().optional(),
    lat: z.number().optional().describe("Latitude of the center search coordinate"),
    lng: z.number().optional().describe("Longitude of the center search coordinate"),
  })
  .strict();

const locationIdSchema = z.object({ "location-id": id.describe("The location ID") }).strict();

const locationMediaSchema = z
  .object({
    "location-id": id,
    min_timestamp: timestamp.optional(),
    max_timestamp: timestamp.optional(),
    min_id: z.string().optional(),
    max_id: z.string().optional(),
  })
  .strict();

const mediaSearchSchema = z
  .object({
    lat: z.number().describe("Latitude of the center search coordinate"),
    lng: z.number().describe("Longitude of the center search coordinate"),
    min_timestamp: timestamp.optional(),
    max_timestamp: timestamp.optional(),
    distance: count.optional(),
  })
  .strict();

const mediaIdSchema = z.object({ "media-id": id.describe("The ID of the media resource") }).strict();

const commentCreateSchema = z
  .object({ "media-id": id, text: z.string().min(1).max(300).describe("Text to post as a comment") })
  .strict();

const commentDeleteSchema = z
  .object({ "media-id": id, "comment-id": id.describe("The ID of the comment entry") })
  .strict();

const tagSearchSchema = z.object({ q: id.describe("A valid tag name without a leading #") }).strict();

const tagNameSchema = z.object({ "tag-name": id.describe("The tag name") }).strict();

const tagMediaSchema = z
  .object({ "tag-name": id, count: count.optional(), min_tag_id: z.string().optional(), max_tag_id: z.string().optional() })
  .strict();

const userSearchSchema = z.object({ q: id.describe("A query string"), count: count.optional() }).strict();

const pagingSchema = z
  .object({ count: count.optional(), min_id: z.string().optional(), max_id: z.string().optional() })
  .strict();

const selfLikedSchema = z.object({ count: count.optional(), max_like_id: z.string().optional() }).strict();

const userIdSchema = z.object({ "user-id": id.describe("The ID of a user, or self") }).strict();

const userMediaSchema = z
  .object({
    "user-id": id,
    count: count.optional(),
    max_timestamp: timestamp.optional(),
    min_timestamp: timestamp.optional(),
    min_id: z.string().optional(),
    max_id: z.string().optional(),
  })
  .strict();

const relationshipActionSchema = z.enum(["follow", "unfollow", "block", "unblock", "approve", "ignore"]);

const relationshipSetSchema = z
  .object({ "user-id": id, action: relationshipActionSchema.describe("Relationship action to apply") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      name: "get_geography_media_recent",
      description: "Get recent media from a geography subscription you created (GET /geographies/{geo-id}/media/recent).",
      method: "GET",
      path: "/geographies/{geo-id}/media/recent",
      operationId: "getGeographyMediaRecent",
      inputSchema: geoMediaSchema,
      handler: (input) =>
        run(geoMediaSchema, input, (p) =>
          client.getGeographyMediaRecent(p["geo-id"], { count: p.count, min_id: p.min_id })
        ),
    },
    {
      name: "search_locations",
      description: "Search for a location by geographic coordinate (GET /locations/search).",
      method: "GET",
      path: "/locations/search",
      operationId: "searchLocations",
      inputSchema: locationSearchSchema,
      handler: (input) => run(locationSearchSchema, input, (p) => client.searchLocations(p)),
    },
    {
      name: "get_location",
      description: "Get information about a location (GET /locations/{location-id}).",
      method: "GET",
      path: "/locations/{location-id}",
      operationId: "getLocation",
      inputSchema: locationIdSchema,
      handler: (input) => run(locationIdSchema, input, (p) => client.getLocation(p["location-id"])),
    },
    {
      name: "get_location_media_recent",
      description: "Get a list of recent media objects from a given location (GET /locations/{location-id}/media/recent).",
      method: "GET",
      path: "/locations/{location-id}/media/recent",
      operationId: "getLocationMediaRecent",
      inputSchema: locationMediaSchema,
      handler: (input) =>
        run(locationMediaSchema, input, (p) =>
          client.getLocationMediaRecent(p["location-id"], {
            min_timestamp: p.min_timestamp,
            max_timestamp: p.max_timestamp,
            min_id: p.min_id,
            max_id: p.max_id,
          })
        ),
    },
    {
      name: "get_popular_media",
      description: "Get a list of currently popular media (GET /media/popular).",
      method: "GET",
      path: "/media/popular",
      operationId: "getPopularMedia",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getPopularMedia()),
    },
    {
      name: "search_media",
      description: "Search for media in a given area (GET /media/search).",
      method: "GET",
      path: "/media/search",
      operationId: "searchMedia",
      inputSchema: mediaSearchSchema,
      handler: (input) =>
        run(mediaSearchSchema, input, (p) =>
          client.searchMedia({
            lat: p.lat,
            lng: p.lng,
            min_timestamp: p.min_timestamp,
            max_timestamp: p.max_timestamp,
            distance: p.distance,
          })
        ),
    },
    {
      name: "get_media_by_shortcode",
      description: "Get information about a media object by shortcode (GET /media/shortcode/{shortcode}).",
      method: "GET",
      path: "/media/shortcode/{shortcode}",
      operationId: "getMediaByShortcode",
      inputSchema: z.object({ shortcode: id.describe("The short code of the media resource") }).strict(),
      handler: (input) =>
        run(
          z.object({ shortcode: id }).strict(),
          input,
          (p) => client.getMediaByShortcode(p.shortcode)
        ),
    },
    {
      name: "get_media",
      description: "Get information about a media object (GET /media/{media-id}).",
      method: "GET",
      path: "/media/{media-id}",
      operationId: "getMedia",
      inputSchema: mediaIdSchema,
      handler: (input) => run(mediaIdSchema, input, (p) => client.getMedia(p["media-id"])),
    },
    {
      name: "get_media_comments",
      description: "Get a list of recent comments on a media object (GET /media/{media-id}/comments).",
      method: "GET",
      path: "/media/{media-id}/comments",
      operationId: "getMediaComments",
      inputSchema: mediaIdSchema,
      handler: (input) => run(mediaIdSchema, input, (p) => client.getMediaComments(p["media-id"])),
    },
    {
      name: "create_media_comment",
      description: "Create a comment on a media object (POST /media/{media-id}/comments).",
      method: "POST",
      path: "/media/{media-id}/comments",
      operationId: "createMediaComment",
      inputSchema: commentCreateSchema,
      handler: (input) =>
        run(commentCreateSchema, input, (p) => client.createMediaComment(p["media-id"], p.text)),
    },
    {
      name: "delete_media_comment",
      description: "Remove a comment (DELETE /media/{media-id}/comments/{comment-id}).",
      method: "DELETE",
      path: "/media/{media-id}/comments/{comment-id}",
      operationId: "deleteMediaComment",
      inputSchema: commentDeleteSchema,
      handler: (input) =>
        run(commentDeleteSchema, input, (p) => client.deleteMediaComment(p["media-id"], p["comment-id"])),
    },
    {
      name: "delete_media_like",
      description: "Remove a like on this media by the current user (DELETE /media/{media-id}/likes).",
      method: "DELETE",
      path: "/media/{media-id}/likes",
      operationId: "deleteMediaLike",
      inputSchema: mediaIdSchema,
      handler: (input) => run(mediaIdSchema, input, (p) => client.deleteMediaLike(p["media-id"])),
    },
    {
      name: "get_media_likes",
      description: "Get a list of users who have liked this media (GET /media/{media-id}/likes).",
      method: "GET",
      path: "/media/{media-id}/likes",
      operationId: "getMediaLikes",
      inputSchema: mediaIdSchema,
      handler: (input) => run(mediaIdSchema, input, (p) => client.getMediaLikes(p["media-id"])),
    },
    {
      name: "create_media_like",
      description: "Set a like on this media by the current user (POST /media/{media-id}/likes).",
      method: "POST",
      path: "/media/{media-id}/likes",
      operationId: "createMediaLike",
      inputSchema: mediaIdSchema,
      handler: (input) => run(mediaIdSchema, input, (p) => client.createMediaLike(p["media-id"])),
    },
    {
      name: "search_tags",
      description: "Search for tags by name (GET /tags/search).",
      method: "GET",
      path: "/tags/search",
      operationId: "searchTags",
      inputSchema: tagSearchSchema,
      handler: (input) => run(tagSearchSchema, input, (p) => client.searchTags(p.q)),
    },
    {
      name: "get_tag",
      description: "Get information about a tag object (GET /tags/{tag-name}).",
      method: "GET",
      path: "/tags/{tag-name}",
      operationId: "getTag",
      inputSchema: tagNameSchema,
      handler: (input) => run(tagNameSchema, input, (p) => client.getTag(p["tag-name"])),
    },
    {
      name: "get_tag_media_recent",
      description: "Get a list of recently tagged media (GET /tags/{tag-name}/media/recent).",
      method: "GET",
      path: "/tags/{tag-name}/media/recent",
      operationId: "getTagMediaRecent",
      inputSchema: tagMediaSchema,
      handler: (input) =>
        run(tagMediaSchema, input, (p) =>
          client.getTagMediaRecent(p["tag-name"], {
            count: p.count,
            min_tag_id: p.min_tag_id,
            max_tag_id: p.max_tag_id,
          })
        ),
    },
    {
      name: "search_users",
      description: "Search for a user by name (GET /users/search).",
      method: "GET",
      path: "/users/search",
      operationId: "searchUsers",
      inputSchema: userSearchSchema,
      handler: (input) => run(userSearchSchema, input, (p) => client.searchUsers(p.q, { count: p.count })),
    },
    {
      name: "get_self_feed",
      description: "See the authenticated user's feed (GET /users/self/feed).",
      method: "GET",
      path: "/users/self/feed",
      operationId: "getSelfFeed",
      inputSchema: pagingSchema,
      handler: (input) =>
        run(pagingSchema, input, (p) =>
          client.getSelfFeed({ count: p.count, min_id: p.min_id, max_id: p.max_id })
        ),
    },
    {
      name: "get_self_media_liked",
      description: "See the list of media liked by the authenticated user (GET /users/self/media/liked).",
      method: "GET",
      path: "/users/self/media/liked",
      operationId: "getSelfMediaLiked",
      inputSchema: selfLikedSchema,
      handler: (input) =>
        run(selfLikedSchema, input, (p) => client.getSelfMediaLiked({ count: p.count, max_like_id: p.max_like_id })),
    },
    {
      name: "get_self_requested_by",
      description: "List users who requested permission to follow you (GET /users/self/requested-by).",
      method: "GET",
      path: "/users/self/requested-by",
      operationId: "getSelfRequestedBy",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getSelfRequestedBy()),
    },
    {
      name: "get_user",
      description: "Get basic information about a user (GET /users/{user-id}).",
      method: "GET",
      path: "/users/{user-id}",
      operationId: "getUser",
      inputSchema: userIdSchema,
      handler: (input) => run(userIdSchema, input, (p) => client.getUser(p["user-id"])),
    },
    {
      name: "get_user_followed_by",
      description: "Get the list of users this user is followed by (GET /users/{user-id}/followed-by).",
      method: "GET",
      path: "/users/{user-id}/followed-by",
      operationId: "getUserFollowedBy",
      inputSchema: userIdSchema,
      handler: (input) => run(userIdSchema, input, (p) => client.getUserFollowedBy(p["user-id"])),
    },
    {
      name: "get_user_follows",
      description: "Get the list of users this user follows (GET /users/{user-id}/follows).",
      method: "GET",
      path: "/users/{user-id}/follows",
      operationId: "getUserFollows",
      inputSchema: userIdSchema,
      handler: (input) => run(userIdSchema, input, (p) => client.getUserFollows(p["user-id"])),
    },
    {
      name: "get_user_media_recent",
      description: "Get the most recent media published by a user (GET /users/{user-id}/media/recent).",
      method: "GET",
      path: "/users/{user-id}/media/recent",
      operationId: "getUserMediaRecent",
      inputSchema: userMediaSchema,
      handler: (input) =>
        run(userMediaSchema, input, (p) =>
          client.getUserMediaRecent(p["user-id"], {
            count: p.count,
            max_timestamp: p.max_timestamp,
            min_timestamp: p.min_timestamp,
            min_id: p.min_id,
            max_id: p.max_id,
          })
        ),
    },
    {
      name: "get_user_relationship",
      description: "Get information about a relationship to another user (GET /users/{user-id}/relationship).",
      method: "GET",
      path: "/users/{user-id}/relationship",
      operationId: "getUserRelationship",
      inputSchema: userIdSchema,
      handler: (input) => run(userIdSchema, input, (p) => client.getUserRelationship(p["user-id"])),
    },
    {
      name: "set_user_relationship",
      description: "Modify the relationship between the current user and a target user (POST /users/{user-id}/relationship).",
      method: "POST",
      path: "/users/{user-id}/relationship",
      operationId: "setUserRelationship",
      inputSchema: relationshipSetSchema,
      handler: (input) =>
        run(relationshipSetSchema, input, (p) =>
          client.setUserRelationship(p["user-id"], p.action as RelationshipAction)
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
