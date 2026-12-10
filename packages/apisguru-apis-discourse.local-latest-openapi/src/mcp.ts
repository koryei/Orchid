import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParameterNames,
  type ClientOptions,
  type EndpointSpec,
  type Json,
  type OperationId,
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

/** Semantic MCP server exposing every operation of the Discourse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-discourse.local-latest-openapi";
const SERVER_VERSION = "latest";

/** Operations of the OpenAPI document that accept a request payload. */
const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "createBackup",
  "sendDownloadBackupEmail",
  "createBadge",
  "updateBadge",
  "createGroup",
  "deleteUser",
  "silenceUser",
  "suspendUser",
  "createCategory",
  "updateCategory",
  "updateGroup",
  "removeGroupMembers",
  "addGroupMembers",
  "createInvite",
  "markNotificationsAsRead",
  "performPostAction",
  "createTopicPostPM",
  "deletePost",
  "updatePost",
  "lockPost",
  "sendPasswordResetEmail",
  "updateTopic",
  "updateTopicTimestamp",
  "inviteToTopic",
  "setNotificationLevel",
  "getSpecificPostsFromTopic",
  "updateTopicStatus",
  "createTopicTimer",
  "createTagGroup",
  "updateTagGroup",
  "updateUser",
  "updateAvatar",
  "updateEmail",
  "updateUsername",
  "createUpload",
  "abortMultipart",
  "batchPresignMultipartParts",
  "completeExternalUpload",
  "completeMultipart",
  "createMultipartUpload",
  "generatePresignedPut",
  "createUser",
  "changePassword",
]);

const PAGE_PARAM = z.number().int().min(0).optional();

/** Query-string schemas for the operations that declare query parameters. */
const QUERY_SHAPES: Readonly<Record<string, z.ZodRawShape>> = {
  downloadBackup: {
    token: z.string().min(1).describe("Download token issued by the server"),
  },
  adminListUsers: {
    order: z
      .enum([
        "created",
        "last_emailed",
        "seen",
        "username",
        "email",
        "trust_level",
        "days_visited",
        "posts_read",
        "topics_viewed",
        "posts",
        "read_time",
      ])
      .optional()
      .describe("Sort order of the user list"),
    asc: z.enum(["true"]).optional().describe("Ascending sort flag"),
    page: PAGE_PARAM,
    show_emails: z.boolean().optional(),
  },
  listCategories: {
    include_subcategories: z.boolean().optional(),
  },
  listUsersPublic: {
    period: z.enum(["daily", "weekly", "monthly", "quarterly", "yearly", "all"]),
    order: z.enum([
      "likes_received",
      "likes_given",
      "topic_count",
      "post_count",
      "topics_entered",
      "posts_read",
      "days_visited",
    ]),
    asc: z.enum(["true"]).optional(),
    page: PAGE_PARAM,
  },
  listLatestTopics: {
    order: z
      .string()
      .min(1)
      .optional()
      .describe("default, created, activity, views, posts, category, likes, op_likes, posters"),
    ascending: z.string().min(1).optional().describe("Set to ascending=true to sort ascending"),
  },
  listPosts: {
    before: z.string().min(1).optional().describe("Load posts with an id lower than this value"),
  },
  search: {
    q: z.string().min(1).optional().describe("URL-encoded Discourse search query"),
    page: PAGE_PARAM,
  },
  listTopTopics: {
    period: z.string().min(1).optional().describe("all, yearly, quarterly, monthly, weekly, daily"),
  },
};

/** Body schema shared by every operation that accepts a payload. */
const BODY_SCHEMA = z
  .union([
    z.record(z.unknown()),
    z.array(z.unknown()),
    z.string(),
    z.instanceof(FormData),
    z.instanceof(URLSearchParams),
  ])
  .describe("Payload: JSON object/array, raw string, multipart FormData or URLSearchParams");

/** Convert an OpenAPI operation id to a snake_case MCP tool name. */
export function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function humanize(operationId: string): string {
  const words = toToolName(operationId).split("_").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function buildSchema(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const pathParams = pathParameterNames(spec.path);
  if (pathParams.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of pathParams) {
      pathShape[name] = z
        .union([z.string().min(1), z.number()])
        .describe(`Path parameter \`${name}\` of ${spec.path}`);
    }
    shape.path = z.object(pathShape).strict();
  }
  const queryShape = QUERY_SHAPES[spec.operationId];
  if (queryShape !== undefined) {
    shape.query = z.object(queryShape).strict().optional();
  }
  if (BODY_OPERATIONS.has(spec.operationId)) {
    shape.body = BODY_SCHEMA.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: Json | undefined): McpToolResult {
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

interface ParsedInput {
  readonly path?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

function createTool(client: OrchidClient, spec: EndpointSpec): McpTool {
  const inputSchema = buildSchema(spec);
  return {
    name: toToolName(spec.operationId),
    description: `${humanize(spec.operationId)} (${spec.method} ${spec.path})`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const value = parsed.data as ParsedInput;
      try {
        const data = await client.request(spec.operationId as OperationId, {
          ...(value.path === undefined ? {} : { path: value.path }),
          ...(value.query === undefined ? {} : { query: value.query }),
          ...(value.body === undefined ? {} : { body: value.body }),
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => createTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
      if (tool === undefined) {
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
