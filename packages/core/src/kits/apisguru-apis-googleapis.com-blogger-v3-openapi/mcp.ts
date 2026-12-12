/**
 * Semantic MCP server over the Blogger SDK.
 *
 * Every tool is bound to one OpenAPI operation, validates its input with a
 * strict Zod schema after the hostile-input guard ran, and calls the SDK.
 */
import { z } from "zod";
import { ApiError } from "./helpers";
import { BloggerClient } from "./engine";
import { redactError } from "./security";
import type { Page, Post } from "./models";
import {
  blogsGetByUrlSchema,
  blogsGetSchema,
  blogUserInfosGetSchema,
  blogsListByUserSchema,
  commentsApproveSchema,
  commentsDeleteSchema,
  commentsGetSchema,
  commentsListByBlogSchema,
  commentsListSchema,
  commentsMarkAsSpamSchema,
  commentsRemoveContentSchema,
  pageViewsGetSchema,
  pagesDeleteSchema,
  pagesGetSchema,
  pagesInsertSchema,
  pagesListSchema,
  pagesPatchSchema,
  pagesPublishSchema,
  pagesRevertSchema,
  pagesUpdateSchema,
  postsDeleteSchema,
  postsGetByPathSchema,
  postsGetSchema,
  postsInsertSchema,
  postsListSchema,
  postsPatchSchema,
  postsPublishSchema,
  postsRevertSchema,
  postsSearchSchema,
  postsUpdateSchema,
  postUserInfosGetSchema,
  postUserInfosListSchema,
  usersGetSchema,
} from "./mcp-schemas-operations";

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

/** Semantic MCP server exposing every operation of the Blogger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-blogger-v3-openapi";
const SERVER_VERSION = "v3";
const MAX_INPUT_DEPTH = 12;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

/**
 * Reject prototype-pollution keys, control characters in strings, and
 * pathologically deep or cyclic payloads before Zod ever walks the input
 * (denial-of-service guard).
 */
export function assertSafeInput(
  value: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet()
): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (typeof value === "string") {
    if (CONTROL_CHARS.test(value)) {
      throw new Error("Control characters are not allowed");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic input is not supported");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeInput(item, depth + 1, seen);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafeInput((value as Record<string, unknown>)[key], depth + 1, seen);
  }
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactError(error).message;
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
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const result = schema.safeParse(input);
  if (!result.success) {
    return errorResult(new Error(result.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(result.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

/** Bind one tool definition to a Zod schema shared by the schema and handler. */
function tool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input) => run(definition.schema, input, definition.execute),
  };
}

/** Every MCP tool of the Blogger API, bound to `client`. */
export function createMcpTools(client: BloggerClient): readonly McpTool[] {
  return [
    tool({
      name: "blogs_get_by_url",
      description: "Gets a blog by url (GET /v3/blogs/byurl).",
      method: "GET",
      path: "/v3/blogs/byurl",
      operationId: "blogger.blogs.getByUrl",
      schema: blogsGetByUrlSchema,
      execute: async (parsed) => client.blogsGetByUrl(parsed),
    }),
    tool({
      name: "blogs_get",
      description: "Gets a blog by id (GET /v3/blogs/{blogId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}",
      operationId: "blogger.blogs.get",
      schema: blogsGetSchema,
      execute: async (parsed) => client.blogsGet(parsed),
    }),
    tool({
      name: "comments_list_by_blog",
      description: "Lists comments by blog (GET /v3/blogs/{blogId}/comments).",
      method: "GET",
      path: "/v3/blogs/{blogId}/comments",
      operationId: "blogger.comments.listByBlog",
      schema: commentsListByBlogSchema,
      execute: async (parsed) => client.commentsListByBlog(parsed),
    }),
    tool({
      name: "pages_list",
      description: "Lists pages of a blog (GET /v3/blogs/{blogId}/pages).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pages",
      operationId: "blogger.pages.list",
      schema: pagesListSchema,
      execute: async (parsed) => client.pagesList(parsed),
    }),
    tool({
      name: "pages_insert",
      description: "Inserts a page (POST /v3/blogs/{blogId}/pages).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages",
      operationId: "blogger.pages.insert",
      schema: pagesInsertSchema,
      execute: async (parsed) => client.pagesInsert(parsed, parsed.body as Page),
    }),
    tool({
      name: "pages_delete",
      description: "Deletes a page by blog id and page id (DELETE /v3/blogs/{blogId}/pages/{pageId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.delete",
      schema: pagesDeleteSchema,
      execute: async (parsed) => {
        await client.pagesDelete(parsed);
        return { deleted: parsed.pageId };
      },
    }),
    tool({
      name: "pages_get",
      description: "Gets a page by blog id and page id (GET /v3/blogs/{blogId}/pages/{pageId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.get",
      schema: pagesGetSchema,
      execute: async (parsed) => client.pagesGet(parsed),
    }),
    tool({
      name: "pages_patch",
      description: "Patches a page (PATCH /v3/blogs/{blogId}/pages/{pageId}).",
      method: "PATCH",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.patch",
      schema: pagesPatchSchema,
      execute: async (parsed) => client.pagesPatch(parsed, parsed.body as Page),
    }),
    tool({
      name: "pages_update",
      description: "Updates a page by blog id and page id (PUT /v3/blogs/{blogId}/pages/{pageId}).",
      method: "PUT",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.update",
      schema: pagesUpdateSchema,
      execute: async (parsed) => client.pagesUpdate(parsed, parsed.body as Page),
    }),
    tool({
      name: "pages_publish",
      description: "Publishes a page (POST /v3/blogs/{blogId}/pages/{pageId}/publish).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages/{pageId}/publish",
      operationId: "blogger.pages.publish",
      schema: pagesPublishSchema,
      execute: async (parsed) => client.pagesPublish(parsed),
    }),
    tool({
      name: "pages_revert",
      description:
        "Reverts a published or scheduled page to draft state (POST /v3/blogs/{blogId}/pages/{pageId}/revert).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages/{pageId}/revert",
      operationId: "blogger.pages.revert",
      schema: pagesRevertSchema,
      execute: async (parsed) => client.pagesRevert(parsed),
    }),
    tool({
      name: "page_views_get",
      description: "Gets page views by blog id (GET /v3/blogs/{blogId}/pageviews).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pageviews",
      operationId: "blogger.pageViews.get",
      schema: pageViewsGetSchema,
      execute: async (parsed) => client.pageViewsGet(parsed),
    }),
    tool({
      name: "posts_list",
      description: "Lists posts of a blog (GET /v3/blogs/{blogId}/posts).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts",
      operationId: "blogger.posts.list",
      schema: postsListSchema,
      execute: async (parsed) => client.postsList(parsed),
    }),
    tool({
      name: "posts_insert",
      description: "Inserts a post (POST /v3/blogs/{blogId}/posts).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts",
      operationId: "blogger.posts.insert",
      schema: postsInsertSchema,
      execute: async (parsed) => client.postsInsert(parsed, parsed.body as Post),
    }),
    tool({
      name: "posts_get_by_path",
      description: "Gets a post by path (GET /v3/blogs/{blogId}/posts/bypath).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/bypath",
      operationId: "blogger.posts.getByPath",
      schema: postsGetByPathSchema,
      execute: async (parsed) => client.postsGetByPath(parsed),
    }),
    tool({
      name: "posts_search",
      description:
        "Searches for posts matching given query terms in the specified blog (GET /v3/blogs/{blogId}/posts/search).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/search",
      operationId: "blogger.posts.search",
      schema: postsSearchSchema,
      execute: async (parsed) => client.postsSearch(parsed),
    }),
    tool({
      name: "posts_delete",
      description: "Deletes a post by blog id and post id (DELETE /v3/blogs/{blogId}/posts/{postId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.delete",
      schema: postsDeleteSchema,
      execute: async (parsed) => {
        await client.postsDelete(parsed);
        return { deleted: parsed.postId };
      },
    }),
    tool({
      name: "posts_get",
      description: "Gets a post by blog id and post id (GET /v3/blogs/{blogId}/posts/{postId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.get",
      schema: postsGetSchema,
      execute: async (parsed) => client.postsGet(parsed),
    }),
    tool({
      name: "posts_patch",
      description: "Patches a post (PATCH /v3/blogs/{blogId}/posts/{postId}).",
      method: "PATCH",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.patch",
      schema: postsPatchSchema,
      execute: async (parsed) => client.postsPatch(parsed, parsed.body as Post),
    }),
    tool({
      name: "posts_update",
      description: "Updates a post by blog id and post id (PUT /v3/blogs/{blogId}/posts/{postId}).",
      method: "PUT",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.update",
      schema: postsUpdateSchema,
      execute: async (parsed) => client.postsUpdate(parsed, parsed.body as Post),
    }),
    tool({
      name: "comments_list",
      description: "Lists comments of a post (GET /v3/blogs/{blogId}/posts/{postId}/comments).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments",
      operationId: "blogger.comments.list",
      schema: commentsListSchema,
      execute: async (parsed) => client.commentsList(parsed),
    }),
    tool({
      name: "comments_delete",
      description:
        "Deletes a comment by blog id, post id and comment id (DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      operationId: "blogger.comments.delete",
      schema: commentsDeleteSchema,
      execute: async (parsed) => {
        await client.commentsDelete(parsed);
        return { deleted: parsed.commentId };
      },
    }),
    tool({
      name: "comments_get",
      description: "Gets a comment by id (GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      operationId: "blogger.comments.get",
      schema: commentsGetSchema,
      execute: async (parsed) => client.commentsGet(parsed),
    }),
    tool({
      name: "comments_approve",
      description:
        "Marks a comment as not spam (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve",
      operationId: "blogger.comments.approve",
      schema: commentsApproveSchema,
      execute: async (parsed) => client.commentsApprove(parsed),
    }),
    tool({
      name: "comments_remove_content",
      description:
        "Removes the content of a comment (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent",
      operationId: "blogger.comments.removeContent",
      schema: commentsRemoveContentSchema,
      execute: async (parsed) => client.commentsRemoveContent(parsed),
    }),
    tool({
      name: "comments_mark_as_spam",
      description:
        "Marks a comment as spam (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam",
      operationId: "blogger.comments.markAsSpam",
      schema: commentsMarkAsSpamSchema,
      execute: async (parsed) => client.commentsMarkAsSpam(parsed),
    }),
    tool({
      name: "posts_publish",
      description: "Publishes a post (POST /v3/blogs/{blogId}/posts/{postId}/publish).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/publish",
      operationId: "blogger.posts.publish",
      schema: postsPublishSchema,
      execute: async (parsed) => client.postsPublish(parsed),
    }),
    tool({
      name: "posts_revert",
      description:
        "Reverts a published or scheduled post to draft state (POST /v3/blogs/{blogId}/posts/{postId}/revert).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/revert",
      operationId: "blogger.posts.revert",
      schema: postsRevertSchema,
      execute: async (parsed) => client.postsRevert(parsed),
    }),
    tool({
      name: "users_get",
      description: "Gets one user by user id (GET /v3/users/{userId}).",
      method: "GET",
      path: "/v3/users/{userId}",
      operationId: "blogger.users.get",
      schema: usersGetSchema,
      execute: async (parsed) => client.usersGet(parsed),
    }),
    tool({
      name: "blogs_list_by_user",
      description: "Lists blogs by user (GET /v3/users/{userId}/blogs).",
      method: "GET",
      path: "/v3/users/{userId}/blogs",
      operationId: "blogger.blogs.listByUser",
      schema: blogsListByUserSchema,
      execute: async (parsed) => client.blogsListByUser(parsed),
    }),
    tool({
      name: "blog_user_infos_get",
      description:
        "Gets one blog and user info pair by blog id and user id (GET /v3/users/{userId}/blogs/{blogId}).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}",
      operationId: "blogger.blogUserInfos.get",
      schema: blogUserInfosGetSchema,
      execute: async (parsed) => client.blogUserInfosGet(parsed),
    }),
    tool({
      name: "post_user_infos_list",
      description: "Lists post and user info pairs (GET /v3/users/{userId}/blogs/{blogId}/posts).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}/posts",
      operationId: "blogger.postUserInfos.list",
      schema: postUserInfosListSchema,
      execute: async (parsed) => client.postUserInfosList(parsed),
    }),
    tool({
      name: "post_user_infos_get",
      description:
        "Gets one post and user info pair by post id and user id (GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.postUserInfos.get",
      schema: postUserInfosGetSchema,
      execute: async (parsed) => client.postUserInfosGet(parsed),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BloggerClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BloggerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BloggerClient());
