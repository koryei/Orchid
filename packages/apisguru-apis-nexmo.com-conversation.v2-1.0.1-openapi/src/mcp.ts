import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConversationEvent,
  type ConversationSummary,
  type MemberSummary,
  type PagedResponse,
  type UserSummary,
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

/** Semantic MCP server exposing every operation of the Conversation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Flattened, model-friendly view of a paginated API response. */
export interface FlatPage<T> {
  readonly collection: string;
  readonly page_size?: number;
  readonly cursor?: string;
  readonly count: number;
  readonly items: readonly T[];
}

const SERVER_NAME = "apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi";
const SERVER_VERSION = "0.0.1";

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of results returned per page. Default 10, maximum 100.");

const orderSchema = z
  .enum(["asc", "desc"])
  .optional()
  .describe("Show the most (desc) / least (asc) recently created entries first.");

const cursorSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Opaque cursor taken from _links.next.href of a previous response.");

const conversationIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the conversation, e.g. CON-afe887d8-d587-4280-9aae-dfa4c9227d5e.");

const listConversationsSchema = z
  .object({
    pageSize: pageSizeSchema,
    order: orderSchema,
    cursor: cursorSchema,
    dateStart: z
      .string()
      .min(1)
      .optional()
      .describe("Search for conversations created after this ISO8601 date."),
    dateEnd: z
      .string()
      .min(1)
      .optional()
      .describe("Search for conversations created before this ISO8601 date."),
  })
  .strict();

const listEventsSchema = z
  .object({
    conversationId: conversationIdSchema,
    pageSize: pageSizeSchema,
    order: orderSchema,
    cursor: cursorSchema,
    startId: z.string().min(1).optional().describe("The ID to start returning events at."),
    endId: z.string().min(1).optional().describe("The ID to end returning events at."),
    eventType: z
      .string()
      .min(1)
      .optional()
      .describe("The type of event to search for. Does not support custom events."),
  })
  .strict();

const listMembersSchema = z
  .object({
    conversationId: conversationIdSchema,
    pageSize: pageSizeSchema,
    order: orderSchema,
    cursor: cursorSchema,
  })
  .strict();

const listUsersSchema = z
  .object({
    pageSize: pageSizeSchema,
    order: orderSchema,
    cursor: cursorSchema,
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

function flatten<T>(response: PagedResponse<T>, collection: string): FlatPage<T> {
  const items = response._embedded?.data?.[collection] ?? [];
  return {
    collection,
    page_size: response.page_size,
    cursor: response.cursor,
    count: items.length,
    items,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_conversations",
      description:
        "List conversations with optional ISO8601 date filtering and cursor pagination from GET /conversations.",
      method: "GET",
      path: "/conversations",
      operationId: "get-conversations",
      inputSchema: listConversationsSchema,
      handler: (input) =>
        run(
          listConversationsSchema,
          input,
          async (parsed): Promise<FlatPage<ConversationSummary>> =>
            flatten(await client.listConversations(parsed), "conversations")
        ),
    },
    {
      name: "list_events",
      description:
        "List the events of one conversation, filterable by event type and ID range, from GET /conversations/{conversation_id}/events.",
      method: "GET",
      path: "/conversations/{conversation_id}/events",
      operationId: "get-events",
      inputSchema: listEventsSchema,
      handler: (input) =>
        run(
          listEventsSchema,
          input,
          async (parsed): Promise<FlatPage<ConversationEvent>> =>
            flatten(await client.listEvents(parsed), "events")
        ),
    },
    {
      name: "list_members",
      description:
        "List the members of one conversation with cursor pagination from GET /conversations/{conversation_id}/members.",
      method: "GET",
      path: "/conversations/{conversation_id}/members",
      operationId: "get-members",
      inputSchema: listMembersSchema,
      handler: (input) =>
        run(
          listMembersSchema,
          input,
          async (parsed): Promise<FlatPage<MemberSummary>> =>
            flatten(await client.listMembers(parsed), "members")
        ),
    },
    {
      name: "list_users",
      description: "List users with cursor pagination from GET /users.",
      method: "GET",
      path: "/users",
      operationId: "get-users",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(
          listUsersSchema,
          input,
          async (parsed): Promise<FlatPage<UserSummary>> => flatten(await client.listUsers(parsed), "users")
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
