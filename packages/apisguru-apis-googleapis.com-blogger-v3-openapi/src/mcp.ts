import { z } from "zod";
import { ApiError, BloggerClient, type ClientOptions, type Page, type Post } from "./client";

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

const viewSchema = z
  .enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"])
  .describe("Access level used when serializing the response");

const blogIdSchema = z.string().min(1).max(200).describe("ID of the blog");
const pageIdSchema = z.string().min(1).max(200).describe("ID of the page");
const postIdSchema = z.string().min(1).max(200).describe("ID of the post");
const commentIdSchema = z.string().min(1).max(200).describe("ID of the comment");
const userIdSchema = z.string().min(1).max(200).describe("ID of the user");
const postStatusSchema = z.array(z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"]));
const pageStatusSchema = z.array(z.enum(["LIVE", "DRAFT", "SOFT_TRASHED"]));
const commentStatusArraySchema = z.array(z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"]));
const orderBySchema = z.enum(["ORDER_BY_UNSPECIFIED", "PUBLISHED", "UPDATED"]);

/** Google-wide optional query parameters accepted by every operation. */
const common = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().optional().describe("Quota bucket for server-side applications"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const authorBody = z
  .object({
    displayName: z.string().optional(),
    id: z.string().optional(),
    url: z.string().optional(),
    image: z.object({ url: z.string().optional() }).strict().optional(),
  })
  .strict();

const pageBodySchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    etag: z.string().optional(),
    selfLink: z.string().optional(),
    title: z.string().optional(),
    content: z.string().optional(),
    url: z.string().optional(),
    status: z.enum(["LIVE", "DRAFT", "SOFT_TRASHED"]).optional(),
    published: z.string().optional(),
    updated: z.string().optional(),
    trashed: z.string().optional(),
    author: authorBody.optional(),
    blog: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Page resource payload");

const postBodySchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    etag: z.string().optional(),
    selfLink: z.string().optional(),
    title: z.string().optional(),
    content: z.string().optional(),
    url: z.string().optional(),
    titleLink: z.string().optional(),
    customMetaData: z.string().optional(),
    labels: z.array(z.string()).optional(),
    status: z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"]).optional(),
    readerComments: z
      .enum(["ALLOW", "DONT_ALLOW_SHOW_EXISTING", "DONT_ALLOW_HIDE_EXISTING"])
      .optional(),
    published: z.string().optional(),
    updated: z.string().optional(),
    trashed: z.string().optional(),
    author: authorBody.optional(),
    blog: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Post resource payload");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: BloggerClient): readonly McpTool[] {
  return [
    {
      name: "blogs_get_by_url",
      description: "Gets a blog by url (GET /v3/blogs/byurl).",
      method: "GET",
      path: "/v3/blogs/byurl",
      operationId: "blogger.blogs.getByUrl",
      inputSchema: z
        .object({ url: z.string().min(1).describe("URL of the blog"), view: viewSchema.optional(), ...common })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              url: z.string().min(1),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.blogsGetByUrl(parsed)
        ),
    },
    {
      name: "blogs_get",
      description: "Gets a blog by id (GET /v3/blogs/{blogId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}",
      operationId: "blogger.blogs.get",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          maxPosts: z.number().int().optional().describe("Maximum number of posts to include"),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              maxPosts: z.number().int().optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.blogsGet(parsed)
        ),
    },
    {
      name: "comments_list_by_blog",
      description: "Lists comments by blog (GET /v3/blogs/{blogId}/comments).",
      method: "GET",
      path: "/v3/blogs/{blogId}/comments",
      operationId: "blogger.comments.listByBlog",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          endDate: z.string().optional().describe("Latest comment date, RFC 3339"),
          fetchBodies: z.boolean().optional().describe("Include the comment content"),
          maxResults: z.number().int().optional(),
          pageToken: z.string().optional(),
          startDate: z.string().optional().describe("Earliest comment date, RFC 3339"),
          status: commentStatusArraySchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              endDate: z.string().optional(),
              fetchBodies: z.boolean().optional(),
              maxResults: z.number().int().optional(),
              pageToken: z.string().optional(),
              startDate: z.string().optional(),
              status: z.array(z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"])).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsListByBlog(parsed)
        ),
    },
    {
      name: "pages_list",
      description: "Lists pages of a blog (GET /v3/blogs/{blogId}/pages).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pages",
      operationId: "blogger.pages.list",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          fetchBodies: z.boolean().optional(),
          maxResults: z.number().int().optional(),
          pageToken: z.string().optional(),
          status: pageStatusSchema.optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              fetchBodies: z.boolean().optional(),
              maxResults: z.number().int().optional(),
              pageToken: z.string().optional(),
              status: z.array(z.enum(["LIVE", "DRAFT", "SOFT_TRASHED"])).optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pagesList(parsed)
        ),
    },
    {
      name: "pages_insert",
      description: "Inserts a page (POST /v3/blogs/{blogId}/pages).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages",
      operationId: "blogger.pages.insert",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          isDraft: z.boolean().optional(),
          body: pageBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              isDraft: z.boolean().optional(),
              body: pageBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pagesInsert(parsed, parsed.body as Page)
        ),
    },
    {
      name: "pages_delete",
      description: "Deletes a page by blog id and page id (DELETE /v3/blogs/{blogId}/pages/{pageId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.delete",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          pageId: pageIdSchema,
          useTrash: z.boolean().optional().describe("Move to Trash if possible"),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              pageId: z.string().min(1),
              useTrash: z.boolean().optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => {
            await client.pagesDelete(parsed);
            return { deleted: parsed.pageId };
          }
        ),
    },
    {
      name: "pages_get",
      description: "Gets a page by blog id and page id (GET /v3/blogs/{blogId}/pages/{pageId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.get",
      inputSchema: z
        .object({ blogId: blogIdSchema, pageId: pageIdSchema, view: viewSchema.optional(), ...common })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              pageId: z.string().min(1),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pagesGet(parsed)
        ),
    },
    {
      name: "pages_patch",
      description: "Patches a page (PATCH /v3/blogs/{blogId}/pages/{pageId}).",
      method: "PATCH",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.patch",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          pageId: pageIdSchema,
          publish: z.boolean().optional(),
          revert: z.boolean().optional(),
          body: pageBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              pageId: z.string().min(1),
              publish: z.boolean().optional(),
              revert: z.boolean().optional(),
              body: pageBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pagesPatch(parsed, parsed.body as Page)
        ),
    },
    {
      name: "pages_update",
      description: "Updates a page by blog id and page id (PUT /v3/blogs/{blogId}/pages/{pageId}).",
      method: "PUT",
      path: "/v3/blogs/{blogId}/pages/{pageId}",
      operationId: "blogger.pages.update",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          pageId: pageIdSchema,
          publish: z.boolean().optional(),
          revert: z.boolean().optional(),
          body: pageBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              pageId: z.string().min(1),
              publish: z.boolean().optional(),
              revert: z.boolean().optional(),
              body: pageBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pagesUpdate(parsed, parsed.body as Page)
        ),
    },
    {
      name: "pages_publish",
      description: "Publishes a page (POST /v3/blogs/{blogId}/pages/{pageId}/publish).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages/{pageId}/publish",
      operationId: "blogger.pages.publish",
      inputSchema: z.object({ blogId: blogIdSchema, pageId: pageIdSchema, ...common }).strict(),
      handler: (input) =>
        run(
          z.object({ blogId: z.string().min(1), pageId: z.string().min(1), ...common }).strict(),
          input,
          async (parsed) => client.pagesPublish(parsed)
        ),
    },
    {
      name: "pages_revert",
      description:
        "Reverts a published or scheduled page to draft state (POST /v3/blogs/{blogId}/pages/{pageId}/revert).",
      method: "POST",
      path: "/v3/blogs/{blogId}/pages/{pageId}/revert",
      operationId: "blogger.pages.revert",
      inputSchema: z.object({ blogId: blogIdSchema, pageId: pageIdSchema, ...common }).strict(),
      handler: (input) =>
        run(
          z.object({ blogId: z.string().min(1), pageId: z.string().min(1), ...common }).strict(),
          input,
          async (parsed) => client.pagesRevert(parsed)
        ),
    },
    {
      name: "page_views_get",
      description: "Gets page views by blog id (GET /v3/blogs/{blogId}/pageviews).",
      method: "GET",
      path: "/v3/blogs/{blogId}/pageviews",
      operationId: "blogger.pageViews.get",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          range: z.array(z.enum(["all", "30DAYS", "7DAYS"])).optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              range: z.array(z.enum(["all", "30DAYS", "7DAYS"])).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.pageViewsGet(parsed)
        ),
    },
    {
      name: "posts_list",
      description: "Lists posts of a blog (GET /v3/blogs/{blogId}/posts).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts",
      operationId: "blogger.posts.list",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          endDate: z.string().optional(),
          fetchBodies: z.boolean().optional(),
          fetchImages: z.boolean().optional(),
          labels: z.string().optional(),
          maxResults: z.number().int().optional(),
          orderBy: orderBySchema.optional(),
          pageToken: z.string().optional(),
          sortOption: z.enum(["SORT_OPTION_UNSPECIFIED", "DESCENDING", "ASCENDING"]).optional(),
          startDate: z.string().optional(),
          status: postStatusSchema.optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              endDate: z.string().optional(),
              fetchBodies: z.boolean().optional(),
              fetchImages: z.boolean().optional(),
              labels: z.string().optional(),
              maxResults: z.number().int().optional(),
              orderBy: z.enum(["ORDER_BY_UNSPECIFIED", "PUBLISHED", "UPDATED"]).optional(),
              pageToken: z.string().optional(),
              sortOption: z
                .enum(["SORT_OPTION_UNSPECIFIED", "DESCENDING", "ASCENDING"])
                .optional(),
              startDate: z.string().optional(),
              status: z.array(z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"])).optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsList(parsed)
        ),
    },
    {
      name: "posts_insert",
      description: "Inserts a post (POST /v3/blogs/{blogId}/posts).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts",
      operationId: "blogger.posts.insert",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          fetchBody: z.boolean().optional(),
          fetchImages: z.boolean().optional(),
          isDraft: z.boolean().optional(),
          body: postBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              fetchBody: z.boolean().optional(),
              fetchImages: z.boolean().optional(),
              isDraft: z.boolean().optional(),
              body: postBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsInsert(parsed, parsed.body as Post)
        ),
    },
    {
      name: "posts_get_by_path",
      description: "Gets a post by path (GET /v3/blogs/{blogId}/posts/bypath).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/bypath",
      operationId: "blogger.posts.getByPath",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          path: z.string().min(1).describe("Path of the post"),
          maxComments: z.number().int().optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              path: z.string().min(1),
              maxComments: z.number().int().optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsGetByPath(parsed)
        ),
    },
    {
      name: "posts_search",
      description:
        "Searches for posts matching given query terms in the specified blog (GET /v3/blogs/{blogId}/posts/search).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/search",
      operationId: "blogger.posts.search",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          q: z.string().min(1).describe("Query terms"),
          fetchBodies: z.boolean().optional(),
          orderBy: orderBySchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              q: z.string().min(1),
              fetchBodies: z.boolean().optional(),
              orderBy: z.enum(["ORDER_BY_UNSPECIFIED", "PUBLISHED", "UPDATED"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsSearch(parsed)
        ),
    },
    {
      name: "posts_delete",
      description: "Deletes a post by blog id and post id (DELETE /v3/blogs/{blogId}/posts/{postId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.delete",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          useTrash: z.boolean().optional().describe("Move to Trash if possible"),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              useTrash: z.boolean().optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => {
            await client.postsDelete(parsed);
            return { deleted: parsed.postId };
          }
        ),
    },
    {
      name: "posts_get",
      description: "Gets a post by blog id and post id (GET /v3/blogs/{blogId}/posts/{postId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.get",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          fetchBody: z.boolean().optional(),
          fetchImages: z.boolean().optional(),
          maxComments: z.number().int().optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              fetchBody: z.boolean().optional(),
              fetchImages: z.boolean().optional(),
              maxComments: z.number().int().optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsGet(parsed)
        ),
    },
    {
      name: "posts_patch",
      description: "Patches a post (PATCH /v3/blogs/{blogId}/posts/{postId}).",
      method: "PATCH",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.patch",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          fetchBody: z.boolean().optional(),
          fetchImages: z.boolean().optional(),
          maxComments: z.number().int().optional(),
          publish: z.boolean().optional(),
          revert: z.boolean().optional(),
          body: postBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              fetchBody: z.boolean().optional(),
              fetchImages: z.boolean().optional(),
              maxComments: z.number().int().optional(),
              publish: z.boolean().optional(),
              revert: z.boolean().optional(),
              body: postBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsPatch(parsed, parsed.body as Post)
        ),
    },
    {
      name: "posts_update",
      description: "Updates a post by blog id and post id (PUT /v3/blogs/{blogId}/posts/{postId}).",
      method: "PUT",
      path: "/v3/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.posts.update",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          fetchBody: z.boolean().optional(),
          fetchImages: z.boolean().optional(),
          maxComments: z.number().int().optional(),
          publish: z.boolean().optional(),
          revert: z.boolean().optional(),
          body: postBodySchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              fetchBody: z.boolean().optional(),
              fetchImages: z.boolean().optional(),
              maxComments: z.number().int().optional(),
              publish: z.boolean().optional(),
              revert: z.boolean().optional(),
              body: postBodySchema,
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsUpdate(parsed, parsed.body as Post)
        ),
    },
    {
      name: "comments_list",
      description: "Lists comments of a post (GET /v3/blogs/{blogId}/posts/{postId}/comments).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments",
      operationId: "blogger.comments.list",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          endDate: z.string().optional(),
          fetchBodies: z.boolean().optional(),
          maxResults: z.number().int().optional(),
          pageToken: z.string().optional(),
          startDate: z.string().optional(),
          status: z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"]).optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              endDate: z.string().optional(),
              fetchBodies: z.boolean().optional(),
              maxResults: z.number().int().optional(),
              pageToken: z.string().optional(),
              startDate: z.string().optional(),
              status: z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"]).optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsList(parsed)
        ),
    },
    {
      name: "comments_delete",
      description:
        "Deletes a comment by blog id, post id and comment id (DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}).",
      method: "DELETE",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      operationId: "blogger.comments.delete",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          commentId: commentIdSchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              commentId: z.string().min(1),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => {
            await client.commentsDelete(parsed);
            return { deleted: parsed.commentId };
          }
        ),
    },
    {
      name: "comments_get",
      description:
        "Gets a comment by id (GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}).",
      method: "GET",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      operationId: "blogger.comments.get",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          commentId: commentIdSchema,
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              commentId: z.string().min(1),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsGet(parsed)
        ),
    },
    {
      name: "comments_approve",
      description:
        "Marks a comment as not spam (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve",
      operationId: "blogger.comments.approve",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          commentId: commentIdSchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              commentId: z.string().min(1),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsApprove(parsed)
        ),
    },
    {
      name: "comments_remove_content",
      description:
        "Removes the content of a comment (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent",
      operationId: "blogger.comments.removeContent",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          commentId: commentIdSchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              commentId: z.string().min(1),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsRemoveContent(parsed)
        ),
    },
    {
      name: "comments_mark_as_spam",
      description:
        "Marks a comment as spam (POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam",
      operationId: "blogger.comments.markAsSpam",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          commentId: commentIdSchema,
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              commentId: z.string().min(1),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.commentsMarkAsSpam(parsed)
        ),
    },
    {
      name: "posts_publish",
      description: "Publishes a post (POST /v3/blogs/{blogId}/posts/{postId}/publish).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/publish",
      operationId: "blogger.posts.publish",
      inputSchema: z
        .object({
          blogId: blogIdSchema,
          postId: postIdSchema,
          publishDate: z.string().optional().describe("RFC 3339 publication date"),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              blogId: z.string().min(1),
              postId: z.string().min(1),
              publishDate: z.string().optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postsPublish(parsed)
        ),
    },
    {
      name: "posts_revert",
      description:
        "Reverts a published or scheduled post to draft state (POST /v3/blogs/{blogId}/posts/{postId}/revert).",
      method: "POST",
      path: "/v3/blogs/{blogId}/posts/{postId}/revert",
      operationId: "blogger.posts.revert",
      inputSchema: z.object({ blogId: blogIdSchema, postId: postIdSchema, ...common }).strict(),
      handler: (input) =>
        run(
          z.object({ blogId: z.string().min(1), postId: z.string().min(1), ...common }).strict(),
          input,
          async (parsed) => client.postsRevert(parsed)
        ),
    },
    {
      name: "users_get",
      description: "Gets one user by user id (GET /v3/users/{userId}).",
      method: "GET",
      path: "/v3/users/{userId}",
      operationId: "blogger.users.get",
      inputSchema: z.object({ userId: userIdSchema, ...common }).strict(),
      handler: (input) =>
        run(
          z.object({ userId: z.string().min(1), ...common }).strict(),
          input,
          async (parsed) => client.usersGet(parsed)
        ),
    },
    {
      name: "blogs_list_by_user",
      description: "Lists blogs by user (GET /v3/users/{userId}/blogs).",
      method: "GET",
      path: "/v3/users/{userId}/blogs",
      operationId: "blogger.blogs.listByUser",
      inputSchema: z
        .object({
          userId: userIdSchema,
          fetchUserInfo: z.boolean().optional(),
          role: z.array(viewSchema).optional(),
          status: z.array(z.enum(["LIVE", "DELETED"])).optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userId: z.string().min(1),
              fetchUserInfo: z.boolean().optional(),
              role: z.array(z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"])).optional(),
              status: z.array(z.enum(["LIVE", "DELETED"])).optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.blogsListByUser(parsed)
        ),
    },
    {
      name: "blog_user_infos_get",
      description:
        "Gets one blog and user info pair by blog id and user id (GET /v3/users/{userId}/blogs/{blogId}).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}",
      operationId: "blogger.blogUserInfos.get",
      inputSchema: z
        .object({
          userId: userIdSchema,
          blogId: blogIdSchema,
          maxPosts: z.number().int().optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userId: z.string().min(1),
              blogId: z.string().min(1),
              maxPosts: z.number().int().optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.blogUserInfosGet(parsed)
        ),
    },
    {
      name: "post_user_infos_list",
      description:
        "Lists post and user info pairs (GET /v3/users/{userId}/blogs/{blogId}/posts).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}/posts",
      operationId: "blogger.postUserInfos.list",
      inputSchema: z
        .object({
          userId: userIdSchema,
          blogId: blogIdSchema,
          endDate: z.string().optional(),
          fetchBodies: z.boolean().optional(),
          labels: z.string().optional(),
          maxResults: z.number().int().optional(),
          orderBy: orderBySchema.optional(),
          pageToken: z.string().optional(),
          startDate: z.string().optional(),
          status: postStatusSchema.optional(),
          view: viewSchema.optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userId: z.string().min(1),
              blogId: z.string().min(1),
              endDate: z.string().optional(),
              fetchBodies: z.boolean().optional(),
              labels: z.string().optional(),
              maxResults: z.number().int().optional(),
              orderBy: z.enum(["ORDER_BY_UNSPECIFIED", "PUBLISHED", "UPDATED"]).optional(),
              pageToken: z.string().optional(),
              startDate: z.string().optional(),
              status: z.array(z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"])).optional(),
              view: z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]).optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postUserInfosList(parsed)
        ),
    },
    {
      name: "post_user_infos_get",
      description:
        "Gets one post and user info pair by post id and user id (GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}).",
      method: "GET",
      path: "/v3/users/{userId}/blogs/{blogId}/posts/{postId}",
      operationId: "blogger.postUserInfos.get",
      inputSchema: z
        .object({
          userId: userIdSchema,
          blogId: blogIdSchema,
          postId: postIdSchema,
          maxComments: z.number().int().optional(),
          ...common,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userId: z.string().min(1),
              blogId: z.string().min(1),
              postId: z.string().min(1),
              maxComments: z.number().int().optional(),
              ...common,
            })
            .strict(),
          input,
          async (parsed) => client.postUserInfosGet(parsed)
        ),
    },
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BloggerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BloggerClient());

export type { ClientOptions };
