import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Group,
  type GroupsPage,
  type Post,
  type PostChange,
  type PostDisplay,
  type PostSearchResult,
  type PostsPage,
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

/** Semantic MCP server exposing every operation of the trash nothing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-trashnothing.com-1.3-openapi";
const SERVER_VERSION = "1.3";

const dateTime = z
  .union([z.string().min(1), z.date()])
  .describe("UTC date-time as an ISO 8601 string (eg. 2019-02-03T01:23:53) or a Date");

const postListShape = {
  types: z
    .string()
    .min(1)
    .describe("Comma separated post types to return: offer, taken, wanted, received, admin"),
  sources: z
    .string()
    .min(1)
    .describe("Comma separated post sources: groups, trashnothing, open_archive_groups"),
  sort_by: z
    .enum(["date", "active", "distance", "relevance"])
    .optional()
    .describe("Sort order of the returned posts"),
  group_ids: z.string().optional().describe("Comma separated list of group IDs to retrieve posts from"),
  per_page: z.number().int().min(1).max(100).optional().describe("Number of posts per page (1-100)"),
  page: z.number().int().min(1).optional().describe("Page of posts to return"),
  device_pixel_ratio: z.number().optional().describe("Client device pixel ratio used to size thumbnails"),
  latitude: z.number().optional().describe("Latitude of the point around which to return posts"),
  longitude: z.number().optional().describe("Longitude of the point around which to return posts"),
  radius: z.number().min(0).max(257500).optional().describe("Radius in meters around latitude/longitude"),
  date_min: dateTime.optional(),
  date_max: dateTime.optional(),
  outcomes: z
    .string()
    .optional()
    .describe("Comma separated outcomes (satisfied, withdrawn), or all / not-promised / empty string"),
  user_state: z.string().optional().describe("Only with oauth: viewed, replied or bookmarked"),
  include_reposts: z.number().int().min(0).max(1).optional().describe("1 includes reposts (default), 0 excludes them"),
};

const searchGroupsSchema = z
  .object({
    name: z.string().optional().describe("Group name text to match (case insensitive)"),
    latitude: z.number().optional().describe("Latitude for a nearby group search"),
    longitude: z.number().optional().describe("Longitude for a nearby group search"),
    distance: z.number().gt(0).max(150).optional().describe("Kilometers around latitude/longitude (default 100)"),
    country: z.string().optional().describe("2 letter ISO 3166-1 country code"),
    region: z.string().optional().describe("Region abbreviation (AU, CA, GB, US only)"),
    postal_code: z.string().optional().describe("Postal code (US, CA, AU, GB only); requires country"),
    page: z.number().int().min(1).optional().describe("Page of groups to return"),
    per_page: z.number().int().min(1).max(100).optional().describe("Groups per page (1-100)"),
  })
  .strict();

const groupsByIdsSchema = z
  .object({
    group_ids: z.string().min(1).describe("Comma separated group IDs (only the first 20 are used)"),
  })
  .strict();

const groupIdSchema = z
  .object({
    group_id: z.string().min(1).describe("The ID of the group to retrieve"),
  })
  .strict();

const postsSchema = z.object(postListShape).strict();

const allPostsSchema = z
  .object({
    types: z.string().min(1).describe("Comma separated post types to return: offer, wanted"),
    date_min: dateTime,
    date_max: dateTime,
    per_page: z.number().int().min(1).max(50).optional().describe("Number of posts per page (1-50)"),
    page: z.number().int().min(1).optional().describe("Page of posts to return"),
    device_pixel_ratio: z.number().optional().describe("Client device pixel ratio used to size thumbnails"),
  })
  .strict();

const allChangesSchema = z
  .object({
    date_min: dateTime,
    date_max: dateTime,
    per_page: z.number().int().min(1).max(50).optional().describe("Number of changes per page (1-50)"),
    page: z.number().int().min(1).optional().describe("Page of changes to return"),
  })
  .strict();

const postsByIdsSchema = z
  .object({
    post_ids: z.string().min(1).describe("Comma separated post IDs (only the first 10 are used)"),
  })
  .strict();

const searchPostsSchema = z
  .object({
    search: z.string().min(1).describe("The search query used to find posts"),
    ...postListShape,
  })
  .strict();

const postIdSchema = z
  .object({
    post_id: z.string().min(1).describe("The ID of the post to retrieve"),
  })
  .strict();

const userPostsSchema = z
  .object({
    user_id: z.string().min(1).describe("User ID whose posts to retrieve; use 'me' for the current user"),
    ...postListShape,
  })
  .strict();

const searchUserPostsSchema = z
  .object({
    user_id: z.string().min(1).describe("User ID whose posts to search; use 'me' for the current user"),
    search: z.string().min(1).describe("The search query used to find posts"),
    ...postListShape,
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
      name: "search_groups",
      description: "Search groups by name, location, country, region or postal code from GET /groups.",
      method: "GET",
      path: "/groups",
      operationId: "search_groups",
      inputSchema: searchGroupsSchema,
      handler: (input) =>
        run(searchGroupsSchema, input, (parsed): Promise<GroupsPage> => client.searchGroups(parsed)),
    },
    {
      name: "get_groups_by_ids",
      description: "Retrieve multiple groups by their comma separated IDs from GET /groups/multiple.",
      method: "GET",
      path: "/groups/multiple",
      operationId: "get_groups_by_ids",
      inputSchema: groupsByIdsSchema,
      handler: (input) =>
        run(groupsByIdsSchema, input, (parsed): Promise<Group[]> => client.getGroupsByIds(parsed.group_ids)),
    },
    {
      name: "get_group",
      description: "Retrieve a single group by ID from GET /groups/{group_id}.",
      method: "GET",
      path: "/groups/{group_id}",
      operationId: "get_group",
      inputSchema: groupIdSchema,
      handler: (input) => run(groupIdSchema, input, (parsed): Promise<Group> => client.getGroup(parsed.group_id)),
    },
    {
      name: "get_posts",
      description: "List posts filtered by type, source, group and location from GET /posts.",
      method: "GET",
      path: "/posts",
      operationId: "get_posts",
      inputSchema: postsSchema,
      handler: (input) => run(postsSchema, input, (parsed): Promise<PostsPage> => client.getPosts(parsed)),
    },
    {
      name: "get_all_posts",
      description: "Feed of all publicly published offer and wanted posts from GET /posts/all.",
      method: "GET",
      path: "/posts/all",
      operationId: "get_all_posts",
      inputSchema: allPostsSchema,
      handler: (input) =>
        run(allPostsSchema, input, (parsed): Promise<{ posts: readonly Post[] }> => client.getAllPosts(parsed)),
    },
    {
      name: "get_all_posts_changes",
      description: "Feed of all changes made to public posts in the last 30 days from GET /posts/all/changes.",
      method: "GET",
      path: "/posts/all/changes",
      operationId: "get_all_posts_changes",
      inputSchema: allChangesSchema,
      handler: (input) =>
        run(
          allChangesSchema,
          input,
          (parsed): Promise<{ changes: readonly PostChange[] }> => client.getAllPostsChanges(parsed)
        ),
    },
    {
      name: "get_posts_by_ids",
      description: "Retrieve multiple posts by their comma separated IDs from GET /posts/multiple.",
      method: "GET",
      path: "/posts/multiple",
      operationId: "get_posts_by_ids",
      inputSchema: postsByIdsSchema,
      handler: (input) =>
        run(
          postsByIdsSchema,
          input,
          (parsed): Promise<{ posts: readonly Post[]; not_found: readonly string[]; forbidden: readonly string[] }> =>
            client.getPostsByIds(parsed.post_ids)
        ),
    },
    {
      name: "search_posts",
      description: "Search posts by query string with the same filters as GET /posts.",
      method: "GET",
      path: "/posts/search",
      operationId: "search_posts",
      inputSchema: searchPostsSchema,
      handler: (input) =>
        run(searchPostsSchema, input, (parsed): Promise<PostsPage> => client.searchPosts(parsed)),
    },
    {
      name: "get_post",
      description: "Retrieve a single post by ID from GET /posts/{post_id}.",
      method: "GET",
      path: "/posts/{post_id}",
      operationId: "get_post",
      inputSchema: postIdSchema,
      handler: (input) => run(postIdSchema, input, (parsed): Promise<Post> => client.getPost(parsed.post_id)),
    },
    {
      name: "get_post_and_related_data",
      description:
        "Retrieve a post together with author, group and viewer data for display from GET /posts/{post_id}/display.",
      method: "GET",
      path: "/posts/{post_id}/display",
      operationId: "get_post_and_related_data",
      inputSchema: postIdSchema,
      handler: (input) =>
        run(postIdSchema, input, (parsed): Promise<PostDisplay> => client.getPostAndRelatedData(parsed.post_id)),
    },
    {
      name: "get_user_posts",
      description: "List the posts of a user (use 'me' for the current user) from GET /users/{user_id}/posts.",
      method: "GET",
      path: "/users/{user_id}/posts",
      operationId: "get_user_posts",
      inputSchema: userPostsSchema,
      handler: (input) =>
        run(userPostsSchema, input, (parsed): Promise<PostsPage> => {
          const { user_id: userId, ...params } = parsed;
          return client.getUserPosts(userId, params);
        }),
    },
    {
      name: "search_user_posts",
      description: "Search the posts of a user (use 'me' for the current user) from GET /users/{user_id}/posts/search.",
      method: "GET",
      path: "/users/{user_id}/posts/search",
      operationId: "search_user_posts",
      inputSchema: searchUserPostsSchema,
      handler: (input) =>
        run(searchUserPostsSchema, input, (parsed): Promise<PostsPage> => {
          const { user_id: userId, ...params } = parsed;
          return client.searchUserPosts(userId, params);
        }),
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

export type { ClientOptions, PostSearchResult };
