import { z } from "zod";
import { ApiError, MediumClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Medium API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-medium.com-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Hash id assigned by Medium to articles, lists, publications and users. */
const hashIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a Medium hash id like f06086080568")
  .describe("Medium hash id, for example f06086080568");

/** Hyphen separated slug used for topics, tags and publications. */
const slugSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase hyphen-separated slug")
  .describe("Lowercase hyphen-separated slug, for example artificial-intelligence");

/** Medium username chosen by the user. */
const usernameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a Medium username")
  .describe("Medium username, for example nishu-jain");

const countSchema = z.number().int().min(1).max(1500).describe("Maximum number of results");

const modeSchema = z
  .enum(["hot", "new", "top_year", "top_month", "top_week", "top_all_time"])
  .describe("Feed mode: hot, new, top_year, top_month, top_week or top_all_time");

const searchQuerySchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Search query, for example startup");

const emptySchema = z.object({}).strict();

const articleSchema = z.object({ article_id: hashIdSchema }).strict();

const listSchema = z.object({ list_id: hashIdSchema }).strict();

const publicationSchema = z.object({ publication_id: hashIdSchema }).strict();

const userSchema = z.object({ user_id: hashIdSchema }).strict();

const topicSchema = z.object({ topic_slug: slugSchema }).strict();

const tagSchema = z.object({ tag: slugSchema }).strict();

const slugLookupSchema = z.object({ publication_slug: slugSchema }).strict();

const usernameLookupSchema = z.object({ username: usernameSchema }).strict();

const searchSchema = z.object({ query: searchQuerySchema }).strict();

const publicationArticlesSchema = z
  .object({
    publication_id: hashIdSchema,
    from: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[0-9T:\-. ]+$/, "must be an ISO-like date such as 2023-01-31T13:10:00")
      .optional()
      .describe("Only return articles published before this date and time"),
  })
  .strict();

const topWritersSchema = z
  .object({
    topic_slug: slugSchema,
    count: z.number().int().min(1).max(250).optional().describe("Limit the number of writers"),
  })
  .strict();

const topfeedsSchema = z
  .object({
    tag: slugSchema,
    mode: modeSchema,
    after: z.number().int().min(0).max(249).optional().describe("Pagination offset"),
    count: z.number().int().min(1).max(25).optional().describe("Number of feeds to return"),
  })
  .strict();

const followersSchema = z.object({ user_id: hashIdSchema, count: countSchema.optional() }).strict();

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
export function createMcpTools(client: MediumClient): readonly McpTool[] {
  return [
    {
      name: "get_welcome",
      description:
        "Return information about the Medium API itself: name, developer, contact details and documentation links (GET /).",
      method: "GET",
      path: "/",
      operationId: "getWelcome",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getWelcome()),
    },
    {
      name: "get_article_info",
      description:
        "Return article metadata: title, subtitle, tags, topics, publication, clap and voter counts, word count, reading time and language (GET /article/{article_id}).",
      method: "GET",
      path: "/article/{article_id}",
      operationId: "getArticleInfo",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getArticleInfo(parsed.article_id)),
    },
    {
      name: "get_article_content",
      description:
        "Return the textual content of an article for its article id (GET /article/{article_id}/content).",
      method: "GET",
      path: "/article/{article_id}/content",
      operationId: "getArticleContent",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getArticleContent(parsed.article_id)),
    },
    {
      name: "get_article_fans",
      description:
        "Return the user ids of the people who clapped on an article, together with the voter count (GET /article/{article_id}/fans).",
      method: "GET",
      path: "/article/{article_id}/fans",
      operationId: "getArticleFans",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getArticleFans(parsed.article_id)),
    },
    {
      name: "get_article_markdown",
      description:
        "Return the markdown rendering of an article, including headings, emphasis and image links (GET /article/{article_id}/markdown).",
      method: "GET",
      path: "/article/{article_id}/markdown",
      operationId: "getArticleMarkdown",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getArticleMarkdown(parsed.article_id)),
    },
    {
      name: "get_related_articles",
      description:
        "Return five article ids related to the given article, from the same author or publication (GET /article/{article_id}/related).",
      method: "GET",
      path: "/article/{article_id}/related",
      operationId: "getRelatedArticles",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getRelatedArticles(parsed.article_id)),
    },
    {
      name: "get_article_responses",
      description:
        "Return the response ids (which are article ids) written under an article (GET /article/{article_id}/responses).",
      method: "GET",
      path: "/article/{article_id}/responses",
      operationId: "getArticleResponses",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed) => client.getArticleResponses(parsed.article_id)),
    },
    {
      name: "get_latest_posts",
      description:
        "Return the ids of the 25 latest articles for a Medium topic slug such as blockchain or mental-health (GET /latestposts/{topic_slug}).",
      method: "GET",
      path: "/latestposts/{topic_slug}",
      operationId: "getLatestPosts",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (parsed) => client.getLatestPosts(parsed.topic_slug)),
    },
    {
      name: "get_list_info",
      description:
        "Return metadata of a Medium list: name, author, description, thumbnail, counters and timestamps (GET /list/{list_id}).",
      method: "GET",
      path: "/list/{list_id}",
      operationId: "getListInfo",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.getListInfo(parsed.list_id)),
    },
    {
      name: "get_list_articles",
      description: "Return the article ids stored in a Medium list (GET /list/{list_id}/articles).",
      method: "GET",
      path: "/list/{list_id}/articles",
      operationId: "getListArticles",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.getListArticles(parsed.list_id)),
    },
    {
      name: "get_list_responses",
      description:
        "Return the response ids of the comments written on a Medium list (GET /list/{list_id}/responses).",
      method: "GET",
      path: "/list/{list_id}/responses",
      operationId: "getListResponses",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.getListResponses(parsed.list_id)),
    },
    {
      name: "get_publication_id",
      description:
        "Resolve the unique publication id from a publication slug taken from the publication homepage URL (GET /publication/id_for/{publication_slug}).",
      method: "GET",
      path: "/publication/id_for/{publication_slug}",
      operationId: "getPublicationId",
      inputSchema: slugLookupSchema,
      handler: (input) =>
        run(slugLookupSchema, input, async (parsed) =>
          client.getPublicationId(parsed.publication_slug)
        ),
    },
    {
      name: "get_publication_info",
      description:
        "Return publication metadata: name, tagline, description, tags, followers, editors and social handles (GET /publication/{publication_id}).",
      method: "GET",
      path: "/publication/{publication_id}",
      operationId: "getPublicationInfo",
      inputSchema: publicationSchema,
      handler: (input) =>
        run(publicationSchema, input, async (parsed) =>
          client.getPublicationInfo(parsed.publication_id)
        ),
    },
    {
      name: "get_publication_articles",
      description:
        "Return the ids of the latest 25 articles of a publication, optionally only those published before a date (GET /publication/{publication_id}/articles).",
      method: "GET",
      path: "/publication/{publication_id}/articles",
      operationId: "getPublicationArticles",
      inputSchema: publicationArticlesSchema,
      handler: (input) =>
        run(publicationArticlesSchema, input, async (parsed) =>
          client.getPublicationArticles(
            parsed.publication_id,
            parsed.from ? { from: parsed.from } : {}
          )
        ),
    },
    {
      name: "get_publication_newsletter",
      description:
        "Return newsletter metadata of a publication: id, name, description, slug, creator, subscribers and image (GET /publication/{publication_id}/newsletter).",
      method: "GET",
      path: "/publication/{publication_id}/newsletter",
      operationId: "getPublicationNewsletter",
      inputSchema: publicationSchema,
      handler: (input) =>
        run(publicationSchema, input, async (parsed) =>
          client.getPublicationNewsletter(parsed.publication_id)
        ),
    },
    {
      name: "get_related_tags",
      description: "Return the tags related to a given tag (GET /related_tags/{tag}).",
      method: "GET",
      path: "/related_tags/{tag}",
      operationId: "getRelatedTags",
      inputSchema: tagSchema,
      handler: (input) => run(tagSchema, input, async (parsed) => client.getRelatedTags(parsed.tag)),
    },
    {
      name: "search_articles",
      description:
        "Search Medium articles by query and return up to 1000 article ids (GET /search/articles?query={query}).",
      method: "GET",
      path: "/search/articles?query={query}",
      operationId: "searchArticles",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed) => client.searchArticles(parsed.query)),
    },
    {
      name: "search_lists",
      description:
        "Search Medium lists by query and return up to 1000 list ids (GET /search/lists?query={query}).",
      method: "GET",
      path: "/search/lists?query={query}",
      operationId: "searchLists",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, async (parsed) => client.searchLists(parsed.query)),
    },
    {
      name: "search_publications",
      description:
        "Search Medium publications by query and return up to 1000 publication ids (GET /search/publications?query={query}).",
      method: "GET",
      path: "/search/publications?query={query}",
      operationId: "searchPublications",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed) => client.searchPublications(parsed.query)),
    },
    {
      name: "search_tags",
      description:
        "Search Medium tags by query and return up to 1000 tags (GET /search/tags?query={query}).",
      method: "GET",
      path: "/search/tags?query={query}",
      operationId: "searchTags",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, async (parsed) => client.searchTags(parsed.query)),
    },
    {
      name: "search_users",
      description:
        "Search Medium users by query and return up to 1000 user ids (GET /search/users?query={query}).",
      method: "GET",
      path: "/search/users?query={query}",
      operationId: "searchUsers",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, async (parsed) => client.searchUsers(parsed.query)),
    },
    {
      name: "get_top_writers",
      description:
        "Return the ids of the top writers (at most 250) within a topic, optionally limited by count (GET /top_writer/{topic_slug}).",
      method: "GET",
      path: "/top_writer/{topic_slug}",
      operationId: "getTopWriters",
      inputSchema: topWritersSchema,
      handler: (input) =>
        run(topWritersSchema, input, async (parsed) =>
          client.getTopWriters(parsed.topic_slug, parsed.count === undefined ? {} : { count: parsed.count })
        ),
    },
    {
      name: "get_topfeeds",
      description:
        "Return 25 article ids for a tag feed in a given mode (hot, new, top_year, top_month, top_week, top_all_time) with optional pagination (GET /topfeeds/{tag}/{mode}).",
      method: "GET",
      path: "/topfeeds/{tag}/{mode}",
      operationId: "getTopfeeds",
      inputSchema: topfeedsSchema,
      handler: (input) =>
        run(topfeedsSchema, input, async (parsed) =>
          client.getTopfeeds(parsed.tag, parsed.mode, {
            ...(parsed.after === undefined ? {} : { after: parsed.after }),
            ...(parsed.count === undefined ? {} : { count: parsed.count }),
          })
        ),
    },
    {
      name: "get_user_id",
      description:
        "Resolve the unique user id from a Medium username or profile URL (GET /user/id_for/{username}).",
      method: "GET",
      path: "/user/id_for/{username}",
      operationId: "getUserId",
      inputSchema: usernameLookupSchema,
      handler: (input) =>
        run(usernameLookupSchema, input, async (parsed) => client.getUserId(parsed.username)),
    },
    {
      name: "get_user_info",
      description:
        "Return user metadata: full name, bio, follower and following counts, social handle, avatar and flags (GET /user/{user_id}).",
      method: "GET",
      path: "/user/{user_id}",
      operationId: "getUserInfo",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, async (parsed) => client.getUserInfo(parsed.user_id)),
    },
    {
      name: "get_user_articles",
      description: "Return the ids of the articles written by a user (GET /user/{user_id}/articles).",
      method: "GET",
      path: "/user/{user_id}/articles",
      operationId: "getUserArticles",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.getUserArticles(parsed.user_id)),
    },
    {
      name: "get_user_followers",
      description:
        "Return the ids of a user's followers, optionally limited by count (GET /user/{user_id}/followers).",
      method: "GET",
      path: "/user/{user_id}/followers",
      operationId: "getUserFollowers",
      inputSchema: followersSchema,
      handler: (input) =>
        run(followersSchema, input, async (parsed) =>
          client.getUserFollowers(parsed.user_id, parsed.count === undefined ? {} : { count: parsed.count })
        ),
    },
    {
      name: "get_user_following",
      description:
        "Return the ids a user follows, optionally limited by count (GET /user/{user_id}/following).",
      method: "GET",
      path: "/user/{user_id}/following",
      operationId: "getUserFollowing",
      inputSchema: followersSchema,
      handler: (input) =>
        run(followersSchema, input, async (parsed) =>
          client.getUserFollowing(parsed.user_id, parsed.count === undefined ? {} : { count: parsed.count })
        ),
    },
    {
      name: "get_user_interests",
      description: "Return the tags a user follows (GET /user/{user_id}/interests).",
      method: "GET",
      path: "/user/{user_id}/interests",
      operationId: "getUserInterests",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.getUserInterests(parsed.user_id)),
    },
    {
      name: "get_user_lists",
      description: "Return the ids of the lists created by a user (GET /user/{user_id}/lists).",
      method: "GET",
      path: "/user/{user_id}/lists",
      operationId: "getUserLists",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.getUserLists(parsed.user_id)),
    },
    {
      name: "get_user_publications",
      description:
        "Return the ids of the publications where a user is editor or creator (GET /user/{user_id}/publications).",
      method: "GET",
      path: "/user/{user_id}/publications",
      operationId: "getUserPublications",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.getUserPublications(parsed.user_id)),
    },
    {
      name: "get_user_top_articles",
      description:
        "Return the ids of the top 10 articles on a user's profile (GET /user/{user_id}/top_articles).",
      method: "GET",
      path: "/user/{user_id}/top_articles",
      operationId: "getUserTopArticles",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.getUserTopArticles(parsed.user_id)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediumClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediumClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediumClient());

export type { ClientOptions };
