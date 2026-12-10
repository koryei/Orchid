import { z } from "zod";
import {
  ApiError,
  DevToClient,
  type CallOptions,
  type ClientOptions,
  type HttpMethod,
  type JsonObject,
  type PathValue,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Forem API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-dev.to-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const positiveInt = (label: string): z.ZodNumber => z.number().int().min(1).describe(label);

const pageSchema = z
  .object({
    page: positiveInt("Pagination page").optional(),
    per_page: z.number().int().min(1).max(1000).describe("Page size").optional(),
  })
  .strict();

const idSchema = z.object({ id: positiveInt("Numeric resource id") }).strict();

const usernameSchema = z
  .object({
    username: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "username must be a plain identifier")
      .describe("User or organization username"),
  })
  .strict();

const placementArea = z.enum([
  "sidebar_left",
  "sidebar_left_2",
  "sidebar_right",
  "feed_first",
  "feed_second",
  "feed_third",
  "post_sidebar",
  "post_comments",
]);

const articleFields = {
  title: z.string().optional(),
  body_markdown: z.string().optional(),
  published: z.boolean().optional(),
  tags: z.string().optional(),
  description: z.string().optional(),
  canonical_url: z.string().nullable().optional(),
  series: z.string().nullable().optional(),
  main_image: z.string().nullable().optional(),
  organization_id: z.number().int().nullable().optional(),
};

const articlePayload = z.object({ article: z.object(articleFields).strict() }).strict();

const pageFields = {
  title: z.string().optional(),
  slug: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "slug must be URL-safe")
    .optional(),
  description: z.string().optional(),
  body_markdown: z.string().nullable().optional(),
  body_json: z.string().nullable().optional(),
  is_top_level_path: z.boolean().optional(),
  template: z.enum(["contained", "full_within_layout", "nav_bar_included", "json"]).optional(),
};

const pageCreate = z.object(pageFields).strict();

const pageUpdate = z.object({ id: positiveInt("Page id"), ...pageFields }).strict();

const displayAdBody = z
  .object({
    name: z.string().min(1),
    body_markdown: z.string().min(1),
    placement_area: placementArea,
    approved: z.boolean().optional(),
    published: z.boolean().optional(),
    display_to: z.enum(["all", "logged_in", "logged_out"]).optional(),
    tag_list: z.string().optional(),
    organization_id: z.number().int().nullable().optional(),
    type_of: z.enum(["in_house", "community", "external"]).optional(),
  })
  .strict();

const displayAdUpdate = z
  .object({
    id: positiveInt("Display ad id"),
    name: z.string().min(1).optional(),
    body_markdown: z.string().min(1).optional(),
    placement_area: placementArea.optional(),
    approved: z.boolean().optional(),
    published: z.boolean().optional(),
    display_to: z.enum(["all", "logged_in", "logged_out"]).optional(),
    tag_list: z.string().optional(),
    organization_id: z.number().int().nullable().optional(),
    type_of: z.enum(["in_house", "community", "external"]).optional(),
  })
  .strict();

const articlesQuery = z
  .object({
    page: positiveInt("Pagination page").optional(),
    per_page: z.number().int().min(1).max(1000).optional(),
    tag: z.string().optional(),
    tags: z.string().optional(),
    tags_exclude: z.string().optional(),
    username: z.string().optional(),
    state: z.enum(["fresh", "rising", "all"]).optional(),
    top: z.number().int().min(1).optional(),
    collection_id: z.number().int().optional(),
  })
  .strict();

const reactionQuery = z
  .object({
    category: z.enum(["like", "unicorn", "exploding_head", "raised_hands", "fire"]),
    reactable_id: z.number().int(),
    reactable_type: z.enum(["Comment", "Article", "User"]),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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

/** A tool definition with its schema erased to `z.ZodTypeAny`. */
interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  /** Validate the raw input and build the SDK call options, or throw. */
  readonly execute: (input: unknown) => CallOptions;
}

function op<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: HttpMethod,
  path: string,
  operationId: string,
  inputSchema: Schema,
  build: (input: z.infer<Schema>) => CallOptions
): ToolDef {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    execute: (input) => build(inputSchema.parse(input)),
  };
}

const asQuery = (input: Record<string, QueryValue>): CallOptions => ({ query: input });

const asPath = (input: Record<string, PathValue>): CallOptions => ({ pathParams: input });

const TOOL_DEFS: readonly ToolDef[] = [
  op(
    "invite_user",
    "Invite a user to the platform by email. Requires a super_admin api-key (POST /api/admin/users).",
    "POST",
    "/api/admin/users",
    "postAdminUsersCreate",
    z.object({ email: z.string().email(), name: z.string().nullable().optional() }).strict(),
    (input) => ({ body: input })
  ),
  op(
    "get_articles",
    "Retrieve a paginated list of published articles, filterable by tag, username, state and collection (GET /api/articles).",
    "GET",
    "/api/articles",
    "getArticles",
    articlesQuery,
    asQuery
  ),
  op(
    "create_article",
    "Create a new article for the authenticated user (POST /api/articles).",
    "POST",
    "/api/articles",
    "createArticle",
    articlePayload,
    (input) => ({ body: input })
  ),
  op(
    "get_latest_articles",
    "Retrieve articles ordered by descending publish date (GET /api/articles/latest).",
    "GET",
    "/api/articles/latest",
    "getLatestArticles",
    pageSchema,
    asQuery
  ),
  op(
    "get_user_articles",
    "Retrieve the authenticated user's published articles (GET /api/articles/me).",
    "GET",
    "/api/articles/me",
    "getUserArticles",
    pageSchema,
    asQuery
  ),
  op(
    "get_user_all_articles",
    "Retrieve all of the authenticated user's articles, published and drafts (GET /api/articles/me/all).",
    "GET",
    "/api/articles/me/all",
    "getUserAllArticles",
    pageSchema,
    asQuery
  ),
  op(
    "get_user_published_articles",
    "Retrieve the authenticated user's published articles (GET /api/articles/me/published).",
    "GET",
    "/api/articles/me/published",
    "getUserPublishedArticles",
    pageSchema,
    asQuery
  ),
  op(
    "get_user_unpublished_articles",
    "Retrieve the authenticated user's unpublished articles (GET /api/articles/me/unpublished).",
    "GET",
    "/api/articles/me/unpublished",
    "getUserUnpublishedArticles",
    pageSchema,
    asQuery
  ),
  op(
    "get_article_by_id",
    "Retrieve a single published article by numeric id (GET /api/articles/{id}).",
    "GET",
    "/api/articles/{id}",
    "getArticleById",
    idSchema,
    asPath
  ),
  op(
    "update_article",
    "Update an existing article by id (PUT /api/articles/{id}).",
    "PUT",
    "/api/articles/{id}",
    "updateArticle",
    z.object({ id: positiveInt("Article id"), article: z.object(articleFields).strict() }).strict(),
    (input) => ({ pathParams: { id: input.id }, body: { article: input.article } })
  ),
  op(
    "unpublish_article",
    "Unpublish an article, optionally recording a moderator note (PUT /api/articles/{id}/unpublish).",
    "PUT",
    "/api/articles/{id}/unpublish",
    "unpublishArticle",
    z.object({ id: positiveInt("Article id"), note: z.string().optional() }).strict(),
    (input) => ({ pathParams: { id: input.id }, query: { note: input.note } })
  ),
  op(
    "get_article_by_path",
    "Retrieve a single published article by username and slug (GET /api/articles/{username}/{slug}).",
    "GET",
    "/api/articles/{username}/{slug}",
    "getArticleByPath",
    z
      .object({
        username: z.string().min(1).max(255),
        slug: z.string().min(1).max(255),
      })
      .strict(),
    asPath
  ),
  op(
    "get_comments",
    "Retrieve threaded comments for an article (a_id) or podcast episode (p_id) (GET /api/comments).",
    "GET",
    "/api/comments",
    "getCommentsByArticleId",
    z.object({ a_id: z.string().optional(), p_id: z.string().optional() }).strict(),
    asQuery
  ),
  op(
    "get_comment_by_id",
    "Retrieve a comment together with its descendants (GET /api/comments/{id}).",
    "GET",
    "/api/comments/{id}",
    "getCommentById",
    idSchema,
    asPath
  ),
  op(
    "list_display_ads",
    "List every display ad (GET /api/display_ads).",
    "GET",
    "/api/display_ads",
    "getDisplayAds",
    emptySchema,
    () => ({})
  ),
  op(
    "create_display_ad",
    "Create a new display ad (POST /api/display_ads).",
    "POST",
    "/api/display_ads",
    "createDisplayAd",
    displayAdBody,
    (input) => ({ body: input })
  ),
  op(
    "get_display_ad",
    "Retrieve a single display ad by id (GET /api/display_ads/{id}).",
    "GET",
    "/api/display_ads/{id}",
    "getDisplayAd",
    idSchema,
    asPath
  ),
  op(
    "update_display_ad",
    "Update the attributes of a display ad by id (PUT /api/display_ads/{id}).",
    "PUT",
    "/api/display_ads/{id}",
    "updateDisplayAd",
    displayAdUpdate,
    (input) => {
      const { id, ...rest } = input;
      return { pathParams: { id }, body: rest as JsonObject };
    }
  ),
  op(
    "unpublish_display_ad",
    "Remove a display ad from rotation by id (PUT /api/display_ads/{id}/unpublish).",
    "PUT",
    "/api/display_ads/{id}/unpublish",
    "unpublishDisplayAd",
    idSchema,
    asPath
  ),
  op(
    "get_followers",
    "List the followers of the authenticated user (GET /api/followers/users).",
    "GET",
    "/api/followers/users",
    "getFollowers",
    pageSchema.extend({ sort: z.string().optional() }),
    asQuery
  ),
  op(
    "get_followed_tags",
    "List the tags followed by the authenticated user (GET /api/follows/tags).",
    "GET",
    "/api/follows/tags",
    "getFollowedTags",
    emptySchema,
    () => ({})
  ),
  op(
    "get_organization",
    "Retrieve a single organization by username (GET /api/organizations/{username}).",
    "GET",
    "/api/organizations/{username}",
    "getOrganization",
    usernameSchema,
    asPath
  ),
  op(
    "get_org_articles",
    "Retrieve an organization's articles with pagination (GET /api/organizations/{username}/articles).",
    "GET",
    "/api/organizations/{username}/articles",
    "getOrgArticles",
    z
      .object({
        username: z.string().min(1).max(255),
        page: positiveInt("Page").optional(),
        per_page: z.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    (input) => ({
      pathParams: { username: input.username },
      query: { page: input.page, per_page: input.per_page },
    })
  ),
  op(
    "get_org_users",
    "Retrieve an organization's users with pagination (GET /api/organizations/{username}/users).",
    "GET",
    "/api/organizations/{username}/users",
    "getOrgUsers",
    z
      .object({
        username: z.string().min(1).max(255),
        page: positiveInt("Page").optional(),
        per_page: z.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    (input) => ({
      pathParams: { username: input.username },
      query: { page: input.page, per_page: input.per_page },
    })
  ),
  op(
    "list_pages",
    "Retrieve details for all page objects (GET /api/pages).",
    "GET",
    "/api/pages",
    "getPages",
    emptySchema,
    () => ({})
  ),
  op(
    "create_page",
    "Create a new page (POST /api/pages).",
    "POST",
    "/api/pages",
    "createPage",
    pageCreate,
    (input) => ({ body: input })
  ),
  op(
    "delete_page",
    "Delete a page by id (DELETE /api/pages/{id}).",
    "DELETE",
    "/api/pages/{id}",
    "deletePage",
    idSchema,
    asPath
  ),
  op(
    "get_page",
    "Retrieve a single page by id (GET /api/pages/{id}).",
    "GET",
    "/api/pages/{id}",
    "getPage",
    idSchema,
    asPath
  ),
  op(
    "update_page",
    "Update a page by id (PUT /api/pages/{id}).",
    "PUT",
    "/api/pages/{id}",
    "updatePage",
    pageUpdate,
    (input) => {
      const { id, ...rest } = input;
      return { pathParams: { id }, body: rest as JsonObject };
    }
  ),
  op(
    "get_podcast_episodes",
    "Retrieve active podcast episodes, optionally filtered by podcast username (GET /api/podcast_episodes).",
    "GET",
    "/api/podcast_episodes",
    "getPodcastEpisodes",
    pageSchema.extend({ username: z.string().optional() }),
    asQuery
  ),
  op(
    "get_profile_image",
    "Retrieve a user's or organization's profile image information by username (GET /api/profile_images/{username}).",
    "GET",
    "/api/profile_images/{username}",
    "getProfileImage",
    usernameSchema,
    asPath
  ),
  op(
    "create_reaction",
    "Create a reaction (like, unicorn, exploding_head, raised_hands, fire) on a Comment, Article or User (POST /api/reactions).",
    "POST",
    "/api/reactions",
    "createReaction",
    reactionQuery,
    asQuery
  ),
  op(
    "toggle_reaction",
    "Toggle a reaction on a Comment, Article or User (POST /api/reactions/toggle).",
    "POST",
    "/api/reactions/toggle",
    "toggleReaction",
    reactionQuery,
    asQuery
  ),
  op(
    "get_readinglist",
    "Retrieve the authenticated user's reading list with pagination (GET /api/readinglist).",
    "GET",
    "/api/readinglist",
    "getReadinglist",
    pageSchema,
    asQuery
  ),
  op(
    "get_tags",
    "Retrieve tags ordered by popularity (GET /api/tags).",
    "GET",
    "/api/tags",
    "getTags",
    pageSchema,
    asQuery
  ),
  op(
    "get_user_me",
    "Retrieve information about the authenticated user (GET /api/users/me).",
    "GET",
    "/api/users/me",
    "getUserMe",
    emptySchema,
    () => ({})
  ),
  op(
    "get_user",
    "Retrieve a single user by numeric id or username (GET /api/users/{id}).",
    "GET",
    "/api/users/{id}",
    "getUser",
    z
      .object({
        id: z
          .string()
          .min(1)
          .max(255)
          .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "id must be a numeric id or username"),
      })
      .strict(),
    asPath
  ),
  op(
    "suspend_user",
    "Suspend a user by id. Requires an admin or moderator api-key (PUT /api/users/{id}/suspend).",
    "PUT",
    "/api/users/{id}/suspend",
    "suspendUser",
    idSchema,
    asPath
  ),
  op(
    "unpublish_user",
    "Unpublish all articles and comments of a user. Requires an admin or moderator api-key (PUT /api/users/{id}/unpublish).",
    "PUT",
    "/api/users/{id}/unpublish",
    "unpublishUser",
    idSchema,
    asPath
  ),
  op(
    "get_videos",
    "Retrieve published articles that are uploaded with a video (GET /api/videos).",
    "GET",
    "/api/videos",
    "videos",
    pageSchema,
    asQuery
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DevToClient): readonly McpTool[] {
  return TOOL_DEFS.map((def): McpTool => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.message));
      }
      try {
        return textResult(await client.call(def.method, def.path, def.execute(parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DevToClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DevToClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DevToClient());

export type { ClientOptions };
