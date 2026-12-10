/**
 * Semantic MCP server for the Blogger API v2.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BloggerClient,
  type GetBlogParams,
  type GetCommentParams,
  type GetPageParams,
  type GetPostParams,
  type GetUserParams,
  type JsonObject,
  type ListBlogsParams,
  type ListCommentsParams,
  type ListPagesParams,
  type ListPostsParams,
} from "./client";

/** Query parameters accepted by every Blogger operation. */
const googleApiQueryShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z
    .string()
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Quota bucket for the request, at most 40 characters."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const paginationShape = {
  fetchBodies: z.boolean().optional().describe("Include the resource bodies in the response."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Maximum number of entries to return."),
  pageToken: z.string().optional().describe("Continuation token from a previous response."),
  startDate: z.string().optional().describe("Earliest entry date to return, RFC 3339."),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BloggerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BloggerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: BloggerClient) => Promise<unknown>;
}

let sharedClient: BloggerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BloggerClient {
  if (sharedClient === null) {
    sharedClient = new BloggerClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: BloggerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "blogger_blogs_get",
    description: "Gets a single Blogger blog by its numeric or string blog id.",
    method: "GET",
    path: "/v2/blogs/{blogId}",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.getBlog(input as GetBlogParams),
  }),
  defineTool({
    name: "blogger_pages_list",
    description: "Lists the static pages of a blog, optionally including their bodies.",
    method: "GET",
    path: "/v2/blogs/{blogId}/pages",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      ...paginationShape,
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.listPages(input as ListPagesParams),
  }),
  defineTool({
    name: "blogger_pages_get",
    description: "Gets one static page of a blog by blog id and page id.",
    method: "GET",
    path: "/v2/blogs/{blogId}/pages/{pageId}",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      pageId: z.string().min(1).describe("ID of the page."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.getPage(input as GetPageParams),
  }),
  defineTool({
    name: "blogger_posts_list",
    description: "Lists the posts of a blog with optional paging, date filter and body fetching.",
    method: "GET",
    path: "/v2/blogs/{blogId}/posts",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      ...paginationShape,
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.listPosts(input as ListPostsParams),
  }),
  defineTool({
    name: "blogger_posts_get",
    description: "Gets one post of a blog by blog id and post id.",
    method: "GET",
    path: "/v2/blogs/{blogId}/posts/{postId}",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      postId: z.string().min(1).describe("ID of the post."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.getPost(input as GetPostParams),
  }),
  defineTool({
    name: "blogger_comments_list",
    description: "Lists the comments of a post with optional paging, date filter and body fetching.",
    method: "GET",
    path: "/v2/blogs/{blogId}/posts/{postId}/comments",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      postId: z.string().min(1).describe("ID of the post."),
      ...paginationShape,
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.listComments(input as ListCommentsParams),
  }),
  defineTool({
    name: "blogger_comments_get",
    description: "Gets one comment by blog id, post id and comment id.",
    method: "GET",
    path: "/v2/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    inputSchema: z.object({
      blogId: z.string().min(1).describe("ID of the blog."),
      postId: z.string().min(1).describe("ID of the post."),
      commentId: z.string().min(1).describe("ID of the comment."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.getComment(input as GetCommentParams),
  }),
  defineTool({
    name: "blogger_users_get",
    description: "Gets a Blogger user profile by user id.",
    method: "GET",
    path: "/v2/users/{userId}",
    inputSchema: z.object({
      userId: z.string().min(1).describe("ID of the user."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.getUser(input as GetUserParams),
  }),
  defineTool({
    name: "blogger_blogs_list",
    description: "Lists every blog the given user has authorship or admin rights over.",
    method: "GET",
    path: "/v2/users/{userId}/blogs",
    inputSchema: z.object({
      userId: z.string().min(1).describe("ID of the user."),
      ...googleApiQueryShape,
    }),
    handler: (input, client) => client.listBlogs(input as ListBlogsParams),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: BloggerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
