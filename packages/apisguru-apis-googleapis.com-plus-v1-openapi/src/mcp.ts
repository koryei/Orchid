import { z } from "zod";
import {
  ApiError,
  PlusClient,
  type Activity,
  type ActivityFeed,
  type Comment,
  type CommentFeed,
  type Person,
  type PeopleFeed,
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

/** Semantic MCP server exposing every operation of the Google+ API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-plus-v1-openapi";
const SERVER_VERSION = "1.0.0";

const altSchema = z.literal("json").optional().describe("Data format for the response");
const fieldsSchema = z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response");
const keySchema = z.string().min(1).optional().describe("API key identifying the project for quota and reports");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");
const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentations and line breaks");
const quotaUserSchema = z.string().max(40).optional().describe("Opaque string representing a user for quota purposes (max 40 chars)");
const userIpSchema = z.string().min(1).optional().describe("Deprecated; use quotaUser instead");
const pageTokenSchema = z.string().min(1).optional().describe("Continuation token from a previous nextPageToken");
const languageSchema = z.string().min(1).optional().describe("Preferred language for the request");
const querySchema = z.string().min(1).describe("Full-text search query string");

const commonShape = {
  alt: altSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  userIp: userIpSchema,
};

const searchActivitiesSchema = z
  .object({
    query: querySchema,
    language: languageSchema,
    maxResults: z.number().int().min(1).max(20).optional().describe("Maximum number of activities to include (1-20)"),
    orderBy: z.enum(["best", "recent"]).optional().describe("How to order search results"),
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const getActivitySchema = z
  .object({
    activityId: z.string().min(1).describe("The ID of the activity to get"),
    ...commonShape,
  })
  .strict();

const listCommentsSchema = z
  .object({
    activityId: z.string().min(1).describe("The ID of the activity to get comments for"),
    maxResults: z.number().int().min(0).max(500).optional().describe("Maximum number of comments to include (0-500)"),
    pageToken: pageTokenSchema,
    sortOrder: z.enum(["ascending", "descending"]).optional().describe("The order in which to sort the list of comments"),
    ...commonShape,
  })
  .strict();

const listPeopleByActivitySchema = z
  .object({
    activityId: z.string().min(1).describe("The ID of the activity to get the list of people for"),
    collection: z.enum(["plusoners", "resharers"]).describe("The collection of people to list"),
    maxResults: z.number().int().min(1).max(100).optional().describe("Maximum number of people to include (1-100)"),
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const getCommentSchema = z
  .object({
    commentId: z.string().min(1).describe("The ID of the comment to get"),
    ...commonShape,
  })
  .strict();

const searchPeopleSchema = z
  .object({
    query: querySchema,
    language: languageSchema,
    maxResults: z.number().int().min(1).max(50).optional().describe("Maximum number of people to include (1-50)"),
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const getPersonSchema = z
  .object({
    userId: z.string().min(1).describe('The ID of the person, or "me" for the authenticated user'),
    ...commonShape,
  })
  .strict();

const listActivitiesSchema = z
  .object({
    userId: z.string().min(1).describe('The ID of the user, or "me" for the authenticated user'),
    collection: z.enum(["public"]).describe("The collection of activities to list"),
    maxResults: z.number().int().min(1).max(100).optional().describe("Maximum number of activities to include (1-100)"),
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const listPeopleSchema = z
  .object({
    userId: z.string().min(1).describe('The ID of the user, or "me" for the authenticated user'),
    collection: z.enum(["connected", "visible"]).describe("The collection of people to list"),
    maxResults: z.number().int().min(1).max(100).optional().describe("Maximum number of people to include (1-100)"),
    orderBy: z.enum(["alphabetical", "best"]).optional().describe("The order to return people in"),
    pageToken: pageTokenSchema,
    ...commonShape,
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
export function createMcpTools(client: PlusClient): readonly McpTool[] {
  return [
    {
      name: "search_activities",
      description: "Search public activities on Google+ by full-text query (GET /activities).",
      method: "GET",
      path: "/activities",
      operationId: "plus.activities.search",
      inputSchema: searchActivitiesSchema,
      handler: (input) =>
        run(searchActivitiesSchema, input, async (parsed): Promise<ActivityFeed> =>
          client.searchActivities({
            query: parsed.query,
            language: parsed.language,
            maxResults: parsed.maxResults,
            orderBy: parsed.orderBy,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "get_activity",
      description: "Fetch a single Google+ activity by its ID (GET /activities/{activityId}).",
      method: "GET",
      path: "/activities/{activityId}",
      operationId: "plus.activities.get",
      inputSchema: getActivitySchema,
      handler: (input) =>
        run(getActivitySchema, input, async (parsed): Promise<Activity> =>
          client.getActivity({
            activityId: parsed.activityId,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "list_comments",
      description: "List the comments posted in reply to an activity (GET /activities/{activityId}/comments).",
      method: "GET",
      path: "/activities/{activityId}/comments",
      operationId: "plus.comments.list",
      inputSchema: listCommentsSchema,
      handler: (input) =>
        run(listCommentsSchema, input, async (parsed): Promise<CommentFeed> =>
          client.listComments({
            activityId: parsed.activityId,
            maxResults: parsed.maxResults,
            pageToken: parsed.pageToken,
            sortOrder: parsed.sortOrder,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "list_people_by_activity",
      description:
        "List the people who +1'd or reshared an activity (GET /activities/{activityId}/people/{collection}).",
      method: "GET",
      path: "/activities/{activityId}/people/{collection}",
      operationId: "plus.people.listByActivity",
      inputSchema: listPeopleByActivitySchema,
      handler: (input) =>
        run(listPeopleByActivitySchema, input, async (parsed): Promise<PeopleFeed> =>
          client.listPeopleByActivity({
            activityId: parsed.activityId,
            collection: parsed.collection,
            maxResults: parsed.maxResults,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "get_comment",
      description: "Fetch a single comment by its ID (GET /comments/{commentId}).",
      method: "GET",
      path: "/comments/{commentId}",
      operationId: "plus.comments.get",
      inputSchema: getCommentSchema,
      handler: (input) =>
        run(getCommentSchema, input, async (parsed): Promise<Comment> =>
          client.getComment({
            commentId: parsed.commentId,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "search_people",
      description: "Search all public Google+ profiles by full-text query (GET /people).",
      method: "GET",
      path: "/people",
      operationId: "plus.people.search",
      inputSchema: searchPeopleSchema,
      handler: (input) =>
        run(searchPeopleSchema, input, async (parsed): Promise<PeopleFeed> =>
          client.searchPeople({
            query: parsed.query,
            language: parsed.language,
            maxResults: parsed.maxResults,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "get_person",
      description: 'Get a person\'s profile by ID, or "me" for the authenticated user (GET /people/{userId}).',
      method: "GET",
      path: "/people/{userId}",
      operationId: "plus.people.get",
      inputSchema: getPersonSchema,
      handler: (input) =>
        run(getPersonSchema, input, async (parsed): Promise<Person> =>
          client.getPerson({
            userId: parsed.userId,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "list_activities",
      description: "List a user's public activities (GET /people/{userId}/activities/{collection}).",
      method: "GET",
      path: "/people/{userId}/activities/{collection}",
      operationId: "plus.activities.list",
      inputSchema: listActivitiesSchema,
      handler: (input) =>
        run(listActivitiesSchema, input, async (parsed): Promise<ActivityFeed> =>
          client.listActivities({
            userId: parsed.userId,
            collection: parsed.collection,
            maxResults: parsed.maxResults,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "list_people",
      description:
        "List the people a user has in a circle or who are visible to them (GET /people/{userId}/people/{collection}).",
      method: "GET",
      path: "/people/{userId}/people/{collection}",
      operationId: "plus.people.list",
      inputSchema: listPeopleSchema,
      handler: (input) =>
        run(listPeopleSchema, input, async (parsed): Promise<PeopleFeed> =>
          client.listPeople({
            userId: parsed.userId,
            collection: parsed.collection,
            maxResults: parsed.maxResults,
            orderBy: parsed.orderBy,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PlusClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PlusClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PlusClient());

export type { Activity, ActivityFeed, Comment, CommentFeed, Person, PeopleFeed };
