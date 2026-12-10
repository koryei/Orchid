import { z } from "zod";
import { ApiError, OrchidClient, type AuthQuery, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Vestorly API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vestorly.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const authShape = {
  vestorly_auth: z.string().min(1).optional().describe("Vestorly auth token (overrides the client token)"),
  access_token: z.string().min(1).optional().describe("OAuth token (overrides the client token)"),
};

const idSchema = z.object({ id: z.string().min(1).describe("Mongo id of the resource"), ...authShape }).strict();
const listSchema = z.object({ ...authShape }).strict();
const bodyRecord = z.record(z.unknown()).describe("JSON request body");

function authQuery(input: { vestorly_auth?: string; access_token?: string }): AuthQuery {
  return { vestorly_auth: input.vestorly_auth, access_token: input.access_token };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): (client: OrchidClient) => McpTool {
  return (client) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, async (parsed) => def.call(client, parsed)),
  });
}

const TOOL_DEFINITIONS: readonly ((client: OrchidClient) => McpTool)[] = [
  makeTool({
    name: "find_advisor_by_id",
    description: "Returns a single advisor given their ID.",
    method: "GET",
    path: "/advisors/{id}",
    operationId: "findAdvisorByID",
    inputSchema: idSchema,
    call: (client, input) => client.findAdvisorByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_article_phrases",
    description: "Returns phrases used in Categories.",
    method: "GET",
    path: "/article_phrases",
    operationId: "findArticlePhrases",
    inputSchema: z
      .object({
        text_search: z.string().describe("Text to search phrases").optional(),
        size: z.number().int().describe("Number of returned phrases").optional(),
        from: z.number().int().describe("Number of phrases to skip").optional(),
        ...authShape,
      })
      .strict(),
    call: (client, input) =>
      client.findArticlePhrases({
        text_search: input.text_search,
        size: input.size,
        from: input.from,
        ...authQuery(input),
      }),
  }),
  makeTool({
    name: "find_articles",
    description: "Returns all articles.",
    method: "GET",
    path: "/articles",
    operationId: "findArticles",
    inputSchema: z
      .object({
        limit: z.number().int().describe("Limit on the number of articles to return").optional(),
        text_query: z.string().describe("Search query parameter").optional(),
        sort_direction: z.string().describe("Direction of sort (used with sort_by)").optional(),
        sort_by: z.string().describe("Field on model to sort by").optional(),
        ...authShape,
      })
      .strict(),
    call: (client, input) =>
      client.findArticles({
        limit: input.limit,
        text_query: input.text_query,
        sort_direction: input.sort_direction,
        sort_by: input.sort_by,
        ...authQuery(input),
      }),
  }),
  makeTool({
    name: "find_article_by_id",
    description: "Returns a single article.",
    method: "GET",
    path: "/articles/{id}",
    operationId: "findArticleByID",
    inputSchema: idSchema,
    call: (client, input) => client.findArticleByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_custom_feed_filters",
    description: "Returns all Category filters.",
    method: "GET",
    path: "/custom_feed_filters",
    operationId: "findCustomFeedFilters",
    inputSchema: listSchema,
    call: (client, input) => client.findCustomFeedFilters(authQuery(input)),
  }),
  makeTool({
    name: "create_custom_feed_filter",
    description: "Creates a new Category filter.",
    method: "POST",
    path: "/custom_feed_filters",
    operationId: "createCustomFeedFilter",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createCustomFeedFilter(input.body, authQuery(input)),
  }),
  makeTool({
    name: "delete_custom_feed_filter",
    description: "Deletes the Category filter.",
    method: "DELETE",
    path: "/custom_feed_filters/{id}",
    operationId: "deleteCustomFeedFilter",
    inputSchema: idSchema,
    call: (client, input) => client.deleteCustomFeedFilter(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_custom_feed_filter_by_id",
    description: "Returns a single Category filter.",
    method: "GET",
    path: "/custom_feed_filters/{id}",
    operationId: "findCustomFeedFilterByID",
    inputSchema: idSchema,
    call: (client, input) => client.findCustomFeedFilterByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_custom_feed_filter_by_id",
    description: "Updates a Category Feed Filter.",
    method: "PUT",
    path: "/custom_feed_filters/{id}",
    operationId: "updateCustomFeedFilterById",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateCustomFeedFilterById(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_custom_feeds",
    description: "Returns all Categories.",
    method: "GET",
    path: "/custom_feeds",
    operationId: "findCustomFeeds",
    inputSchema: listSchema,
    call: (client, input) => client.findCustomFeeds(authQuery(input)),
  }),
  makeTool({
    name: "create_custom_feed",
    description: "Creates a new Category.",
    method: "POST",
    path: "/custom_feeds",
    operationId: "createCustomFeed",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createCustomFeed(input.body, authQuery(input)),
  }),
  makeTool({
    name: "delete_custom_feed",
    description: "Deletes a Category.",
    method: "DELETE",
    path: "/custom_feeds/{id}",
    operationId: "deleteCustomFeed",
    inputSchema: idSchema,
    call: (client, input) => client.deleteCustomFeed(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_custom_feed_by_id",
    description: "Returns a single Category.",
    method: "GET",
    path: "/custom_feeds/{id}",
    operationId: "findCustomFeedByID",
    inputSchema: idSchema,
    call: (client, input) => client.findCustomFeedByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_category_by_id",
    description: "Updates a Category.",
    method: "PUT",
    path: "/custom_feeds/{id}",
    operationId: "updateCategoryById",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateCategoryById(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_custom_feed_articles",
    description: "Returns Articles by Category.",
    method: "GET",
    path: "/custom_feeds/{id}/articles",
    operationId: "findCustomFeedArticles",
    inputSchema: z
      .object({
        id: z.string().min(1),
        limit: z.number().int().describe("Limit on the number of articles to return").optional(),
        sort_by: z.string().describe("Field on model to sort by").optional(),
        start: z.number().int().describe("Field where the fetch will start from").optional(),
        created_at_gte_days_ago: z.string().describe("Filter retrieved articles since this date").optional(),
        text_query: z.string().describe("Search query parameter").optional(),
        ...authShape,
      })
      .strict(),
    call: (client, input) =>
      client.findCustomFeedArticles(
        input.id,
        {
          limit: input.limit,
          sort_by: input.sort_by,
          start: input.start,
          created_at_gte_days_ago: input.created_at_gte_days_ago,
          text_query: input.text_query,
          ...authQuery(input),
        }
      ),
  }),
  makeTool({
    name: "duplicate_custom_feed",
    description: "Duplicates Category.",
    method: "POST",
    path: "/custom_feeds/{id}/duplicates",
    operationId: "duplicateCustomFeed",
    inputSchema: idSchema,
    call: (client, input) => client.duplicateCustomFeed(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_events",
    description: "Returns all events.",
    method: "GET",
    path: "/events",
    operationId: "findEvents",
    inputSchema: listSchema,
    call: (client, input) => client.findEvents(authQuery(input)),
  }),
  makeTool({
    name: "create_event",
    description: "Creates a new event in the system.",
    method: "POST",
    path: "/events",
    operationId: "createEvent",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createEvent(input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_event_by_id",
    description: "Returns a single event if the user has access.",
    method: "GET",
    path: "/events/{id}",
    operationId: "findEventByID",
    inputSchema: idSchema,
    call: (client, input) => client.findEventByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_groups",
    description: "Returns all groups.",
    method: "GET",
    path: "/groups",
    operationId: "findGroups",
    inputSchema: listSchema,
    call: (client, input) => client.findGroups(authQuery(input)),
  }),
  makeTool({
    name: "create_group",
    description: "Creates a new Group.",
    method: "POST",
    path: "/groups",
    operationId: "createGroup",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createGroup(input.body, authQuery(input)),
  }),
  makeTool({
    name: "delete_group",
    description: "Deletes a Group.",
    method: "DELETE",
    path: "/groups/{id}",
    operationId: "deleteGroup",
    inputSchema: idSchema,
    call: (client, input) => client.deleteGroup(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_group_by_id",
    description: "Returns a single group if user has access.",
    method: "GET",
    path: "/groups/{id}",
    operationId: "findGroupByID",
    inputSchema: idSchema,
    call: (client, input) => client.findGroupByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_group_by_id",
    description: "Updates a Group.",
    method: "PUT",
    path: "/groups/{id}",
    operationId: "updateGroupById",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateGroupById(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_member_events",
    description: "Returns all MemberEvents.",
    method: "GET",
    path: "/member_events",
    operationId: "findMemberEvents",
    inputSchema: listSchema,
    call: (client, input) => client.findMemberEvents(authQuery(input)),
  }),
  makeTool({
    name: "find_member_reports",
    description: "Returns all member reports.",
    method: "GET",
    path: "/member_reports",
    operationId: "findMemberReports",
    inputSchema: listSchema,
    call: (client, input) => client.findMemberReports(authQuery(input)),
  }),
  makeTool({
    name: "find_members",
    description: "Returns all members.",
    method: "GET",
    path: "/members",
    operationId: "findMembers",
    inputSchema: z
      .object({
        start: z.number().int().describe("Skips number of members from start").optional(),
        limit: z.number().int().describe("Number of members to return").optional(),
        ...authShape,
      })
      .strict(),
    call: (client, input) => client.findMembers({ start: input.start, limit: input.limit, ...authQuery(input) }),
  }),
  makeTool({
    name: "create_member",
    description: "Create a new member in the Vestorly Platform.",
    method: "POST",
    path: "/members",
    operationId: "createMember",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createMember(input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_member_by_id",
    description: "Returns a single member.",
    method: "GET",
    path: "/members/{id}",
    operationId: "findMemberByID",
    inputSchema: idSchema,
    call: (client, input) => client.findMemberByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_member_by_id",
    description: "Updates a single member.",
    method: "PUT",
    path: "/members/{id}",
    operationId: "updateMemberByID",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateMemberByID(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_newsletter_settings",
    description: "Returns all newsletter settings.",
    method: "GET",
    path: "/newsletter_settings",
    operationId: "findNewsletterSettings",
    inputSchema: listSchema,
    call: (client, input) => client.findNewsletterSettings(authQuery(input)),
  }),
  makeTool({
    name: "find_newsletter_settings_by_id",
    description: "Returns a single newsletter settings if the user has access.",
    method: "GET",
    path: "/newsletter_settings/{id}",
    operationId: "findNewsletterSettingsByID",
    inputSchema: idSchema,
    call: (client, input) => client.findNewsletterSettingsByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_newsletter_settings_by_id",
    description: "Update a single newsletter setting by ID.",
    method: "PUT",
    path: "/newsletter_settings/{id}",
    operationId: "updateNewsletterSettingsByID",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateNewsletterSettingsByID(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_newsletters",
    description: "Returns all newsletters.",
    method: "GET",
    path: "/newsletters",
    operationId: "findNewsletters",
    inputSchema: listSchema,
    call: (client, input) => client.findNewsletters(authQuery(input)),
  }),
  makeTool({
    name: "get_newsletter_by_id",
    description: "Get a newsletter by ID.",
    method: "GET",
    path: "/newsletters/{id}",
    operationId: "getNewsletterByID",
    inputSchema: idSchema,
    call: (client, input) => client.getNewsletterByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_newsletter_by_id",
    description: "Updates a newsletter.",
    method: "PUT",
    path: "/newsletters/{id}",
    operationId: "updateNewsletterByID",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateNewsletterByID(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_posts",
    description: "Query all posts.",
    method: "GET",
    path: "/posts",
    operationId: "findPosts",
    inputSchema: z
      .object({
        text_query: z.string().describe("Filter post by parameters").optional(),
        external_url: z.string().describe("Filter by External URL").optional(),
        is_published: z.string().describe("Filter by is_published boolean").optional(),
        ...authShape,
      })
      .strict(),
    call: (client, input) =>
      client.findPosts({
        text_query: input.text_query,
        external_url: input.external_url,
        is_published: input.is_published,
        ...authQuery(input),
      }),
  }),
  makeTool({
    name: "create_post",
    description: "Create a new post in the Vestorly Platform.",
    method: "POST",
    path: "/posts",
    operationId: "createPost",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createPost(input.body, authQuery(input)),
  }),
  makeTool({
    name: "get_post_by_id",
    description: "Query all posts.",
    method: "GET",
    path: "/posts/{id}",
    operationId: "getPostByID",
    inputSchema: idSchema,
    call: (client, input) => client.getPostByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_post_by_id",
    description: "Update A Post.",
    method: "PUT",
    path: "/posts/{id}",
    operationId: "updatePostByID",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updatePostByID(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "find_seed_custom_feeds",
    description: "Returns all Categories keywords.",
    method: "GET",
    path: "/seed_custom_feeds",
    operationId: "findSeedCustomFeeds",
    inputSchema: listSchema,
    call: (client, input) => client.findSeedCustomFeeds(authQuery(input)),
  }),
  makeTool({
    name: "create_seed_custom_feed",
    description: "Creates a new Category Keyword.",
    method: "POST",
    path: "/seed_custom_feeds",
    operationId: "createSeedCustomFeed",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createSeedCustomFeed(input.body, authQuery(input)),
  }),
  makeTool({
    name: "delete_seed_custom_feed",
    description: "Deletes a Category keywords.",
    method: "DELETE",
    path: "/seed_custom_feeds/{id}",
    operationId: "deleteSeedCustomFeed",
    inputSchema: idSchema,
    call: (client, input) => client.deleteSeedCustomFeed(input.id, authQuery(input)),
  }),
  makeTool({
    name: "find_seed_custom_feed_by_id",
    description: "Returns a single Category keyword.",
    method: "GET",
    path: "/seed_custom_feeds/{id}",
    operationId: "findSeedCustomFeedByID",
    inputSchema: idSchema,
    call: (client, input) => client.findSeedCustomFeedByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_seed_custom_feed_by_id",
    description: "Updates a Category keywords.",
    method: "PUT",
    path: "/seed_custom_feeds/{id}",
    operationId: "updateSeedCustomFeedById",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateSeedCustomFeedById(input.id, input.body, authQuery(input)),
  }),
  makeTool({
    name: "login",
    description: "Login To Vestorly Platform.",
    method: "POST",
    path: "/sessions",
    operationId: "login",
    inputSchema: z
      .object({
        username: z.string().min(1).describe("Username in the vestorly platform"),
        password: z.string().min(1).describe("Password in Vestorly Platform"),
      })
      .strict(),
    call: (client, input) => client.login({ username: input.username, password: input.password }),
  }),
  makeTool({
    name: "logout",
    description: "Logout of the vestorly platform.",
    method: "DELETE",
    path: "/sessions/{id}",
    operationId: "logout",
    inputSchema: z.object({ id: z.string().min(1), ...authShape }).strict(),
    call: (client, input) =>
      client.logout(input.id, { vestorly_auth: input.vestorly_auth ?? input.access_token }),
  }),
  makeTool({
    name: "find_sources",
    description: "Returns all sources.",
    method: "GET",
    path: "/sources",
    operationId: "findSources",
    inputSchema: listSchema,
    call: (client, input) => client.findSources(authQuery(input)),
  }),
  makeTool({
    name: "create_source",
    description: "Create source.",
    method: "POST",
    path: "/sources",
    operationId: "createSource",
    inputSchema: z.object({ body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.createSource(input.body, authQuery(input)),
  }),
  makeTool({
    name: "get_source_by_id",
    description: "Get Source By ID.",
    method: "GET",
    path: "/sources/{id}",
    operationId: "getSourceByID",
    inputSchema: idSchema,
    call: (client, input) => client.getSourceByID(input.id, authQuery(input)),
  }),
  makeTool({
    name: "update_source_by_id",
    description: "Update Source By ID.",
    method: "PUT",
    path: "/sources/{id}",
    operationId: "updateSourceByID",
    inputSchema: z.object({ id: z.string().min(1), body: bodyRecord, ...authShape }).strict(),
    call: (client, input) => client.updateSourceByID(input.id, input.body, authQuery(input)),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((factory) => factory(client));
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
