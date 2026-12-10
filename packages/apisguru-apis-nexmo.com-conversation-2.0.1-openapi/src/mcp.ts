import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConversationPayload,
  type EventPayload,
  type JsonObject,
  type ListConversationsParams,
  type MemberPayload,
  type MemberUpdatePayload,
  type RecordPayload,
  type UserPayload,
  type UserUpdatePayload,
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

const SERVER_NAME = "apisguru-apis-nexmo.com-conversation-2.0.1-openapi";
const SERVER_VERSION = "2.0.1";

const jsonObjectSchema = z.record(z.unknown()).describe("Free-form JSON object");

const conversationId = z.string().min(1).describe("Conversation ID, e.g. CON-f972836a-550f-45fa-956c-12a2ab5b7d22");
const eventId = z.string().min(1).describe("Event id, a progressive integer encoded as a string");
const memberId = z.string().min(1).describe("Member ID, e.g. MEM-63f61863-4a51-4f6b-86e1-46edebio0391");
const userId = z.string().min(1).describe("User ID, e.g. USR-63f61863-4a51-4f6b-86e1-46edebio0391");
const legId = z.string().min(1).describe("Leg ID");

const conversationPayloadSchema = z
  .object({
    name: z.string().min(1).optional().describe("Unique name for the conversation"),
    display_name: z.string().optional().describe("Human readable conversation name, need not be unique"),
    image_url: z.string().url().optional().describe("Avatar image URL"),
    properties: jsonObjectSchema.optional().describe("Conversation properties, e.g. { ttl: 60 }"),
  })
  .strict();

const listConversationsSchema = z
  .object({
    date_start: z.string().optional().describe("Return records that occurred after this point in time"),
    date_end: z.string().optional().describe("Return records that occurred before this point in time"),
    page_size: z.number().int().min(1).max(100).optional().describe("Amount of records per page"),
    record_index: z.number().int().min(0).optional().describe("Index of the first record to return"),
    order: z.enum(["asc", "desc", "ASC", "DESC"]).optional().describe("Sort order of the records"),
  })
  .strict();

const eventPayloadSchema = z
  .object({
    type: z.string().min(1).describe("Event type, e.g. text"),
    from: z.string().min(1).describe("Member ID of the sender"),
    to: z.string().min(1).optional().describe("Member ID of the recipient"),
    body: jsonObjectSchema.optional().describe("Event body, e.g. { text: \"My Text\" }"),
  })
  .strict();

const memberPayloadSchema = z
  .object({
    user_id: userId,
    channel: jsonObjectSchema.describe("Channel used to reach the member, e.g. { type: \"app\", from: {...} }"),
    action: z.enum(["invite", "join"]).optional().describe("Invite or join the member"),
    member_id: memberId.optional(),
    member_id_inviting: memberId.optional().describe("Member ID of the member sending the invitation"),
    knocking_id: z.string().min(1).optional().describe("Knocker ID of a pre-member"),
    media: jsonObjectSchema.optional().describe("Media settings, e.g. audio_settings"),
  })
  .strict();

const memberUpdateSchema = z
  .object({
    action: z.enum(["invite", "join"]).optional().describe("Invite or join the member"),
    channel: jsonObjectSchema.optional().describe("Channel used to reach the member"),
  })
  .strict();

const recordPayloadSchema = z
  .object({
    action: z.enum(["start", "stop"]).describe("Start or stop the recording"),
    event_method: z.string().optional().describe("HTTP method used to send recording events"),
    event_url: z.array(z.string().url()).optional().describe("Webhook endpoints receiving recording events"),
    format: z.enum(["mp3", "wav"]).optional().describe("Recording format"),
    split: z.string().optional().describe("Record sent and received audio in separate stereo channels"),
  })
  .strict();

const userPayloadSchema = z
  .object({
    name: z.string().min(1).optional().describe("Unique user name"),
    display_name: z.string().optional().describe("Displayed user name, need not be unique"),
    image_url: z.string().url().optional().describe("Avatar image URL"),
  })
  .strict();

const userUpdateSchema = userPayloadSchema
  .extend({ channels: jsonObjectSchema.optional().describe("Channel configuration of the user") })
  .strict();

const emptySchema = z.object({}).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_conversations",
      description: "List all conversations associated with your application (deprecated in the API).",
      method: "GET",
      path: "/conversations",
      operationId: "listConversations",
      inputSchema: listConversationsSchema,
      handler: (input) =>
        run(listConversationsSchema, input, (parsed) =>
          client.listConversations(parsed as ListConversationsParams)
        ),
    },
    {
      name: "create_conversation",
      description: "Create a new conversation with an optional name, display name and properties.",
      method: "POST",
      path: "/conversations",
      operationId: "createConversation",
      inputSchema: conversationPayloadSchema,
      handler: (input) =>
        run(conversationPayloadSchema, input, (parsed) =>
          client.createConversation(parsed as ConversationPayload)
        ),
    },
    {
      name: "retrieve_conversation",
      description: "Retrieve the details of a single conversation by its conversation ID.",
      method: "GET",
      path: "/conversations/{conversation_id}",
      operationId: "retrieveConversation",
      inputSchema: z.object({ conversation_id: conversationId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).strict(), input, (parsed) =>
          client.retrieveConversation(parsed.conversation_id)
        ),
    },
    {
      name: "replace_conversation",
      description: "Update (replace) the mutable fields of an existing conversation.",
      method: "PUT",
      path: "/conversations/{conversation_id}",
      operationId: "replaceConversation",
      inputSchema: z.object({ conversation_id: conversationId }).merge(conversationPayloadSchema),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).merge(conversationPayloadSchema), input, (parsed) => {
          const { conversation_id, ...payload } = parsed;
          return client.replaceConversation(conversation_id, payload as ConversationPayload);
        }),
    },
    {
      name: "delete_conversation",
      description: "Delete a conversation and all of its associated resources.",
      method: "DELETE",
      path: "/conversations/{conversation_id}",
      operationId: "deleteConversation",
      inputSchema: z.object({ conversation_id: conversationId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).strict(), input, (parsed) =>
          client.deleteConversation(parsed.conversation_id)
        ),
    },
    {
      name: "list_events",
      description: "List the events of a conversation in order (deprecated in the API).",
      method: "GET",
      path: "/conversations/{conversation_id}/events",
      operationId: "getEvents",
      inputSchema: z.object({ conversation_id: conversationId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).strict(), input, (parsed) =>
          client.getEvents(parsed.conversation_id)
        ),
    },
    {
      name: "create_event",
      description: "Create a new event (for example a text message) inside a conversation.",
      method: "POST",
      path: "/conversations/{conversation_id}/events",
      operationId: "createEvent",
      inputSchema: z.object({ conversation_id: conversationId }).merge(eventPayloadSchema),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).merge(eventPayloadSchema), input, (parsed) => {
          const { conversation_id, ...payload } = parsed;
          return client.createEvent(conversation_id, payload as EventPayload);
        }),
    },
    {
      name: "retrieve_event",
      description: "Retrieve a single event of a conversation by event ID.",
      method: "GET",
      path: "/conversations/{conversation_id}/events/{event_id}",
      operationId: "getEvent",
      inputSchema: z.object({ conversation_id: conversationId, event_id: eventId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId, event_id: eventId }).strict(), input, (parsed) =>
          client.getEvent(parsed.conversation_id, parsed.event_id)
        ),
    },
    {
      name: "delete_event",
      description: "Delete a single event from a conversation.",
      method: "DELETE",
      path: "/conversations/{conversation_id}/events/{event_id}",
      operationId: "deleteEvent",
      inputSchema: z.object({ conversation_id: conversationId, event_id: eventId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId, event_id: eventId }).strict(), input, (parsed) =>
          client.deleteEvent(parsed.conversation_id, parsed.event_id)
        ),
    },
    {
      name: "list_members",
      description: "List the members of a conversation (deprecated in the API).",
      method: "GET",
      path: "/conversations/{conversation_id}/members",
      operationId: "getMembers",
      inputSchema: z.object({ conversation_id: conversationId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).strict(), input, (parsed) =>
          client.getMembers(parsed.conversation_id)
        ),
    },
    {
      name: "create_member",
      description: "Create a member in a conversation, either joining or inviting a user.",
      method: "POST",
      path: "/conversations/{conversation_id}/members",
      operationId: "createMember",
      inputSchema: z.object({ conversation_id: conversationId }).merge(memberPayloadSchema),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).merge(memberPayloadSchema), input, (parsed) => {
          const { conversation_id, ...payload } = parsed;
          return client.createMember(conversation_id, payload as MemberPayload);
        }),
    },
    {
      name: "retrieve_member",
      description: "Retrieve a single member of a conversation.",
      method: "GET",
      path: "/conversations/{conversation_id}/members/{member_id}",
      operationId: "getMember",
      inputSchema: z.object({ conversation_id: conversationId, member_id: memberId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId, member_id: memberId }).strict(), input, (parsed) =>
          client.getMember(parsed.conversation_id, parsed.member_id)
        ),
    },
    {
      name: "update_member",
      description: "Update the action or channel of an existing conversation member.",
      method: "PUT",
      path: "/conversations/{conversation_id}/members/{member_id}",
      operationId: "updateMember",
      inputSchema: z
        .object({ conversation_id: conversationId, member_id: memberId })
        .merge(memberUpdateSchema),
      handler: (input) =>
        run(
          z.object({ conversation_id: conversationId, member_id: memberId }).merge(memberUpdateSchema),
          input,
          (parsed) => {
            const { conversation_id, member_id, ...payload } = parsed;
            return client.updateMember(conversation_id, member_id, payload as MemberUpdatePayload);
          }
        ),
    },
    {
      name: "delete_member",
      description: "Remove a member from a conversation.",
      method: "DELETE",
      path: "/conversations/{conversation_id}/members/{member_id}",
      operationId: "deleteMember",
      inputSchema: z.object({ conversation_id: conversationId, member_id: memberId }).strict(),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId, member_id: memberId }).strict(), input, (parsed) =>
          client.deleteMember(parsed.conversation_id, parsed.member_id)
        ),
    },
    {
      name: "record_conversation",
      description: "Start or stop recording the audio of a conversation to a webhook.",
      method: "PUT",
      path: "/conversations/{conversation_id}/record",
      operationId: "recordConversation",
      inputSchema: z.object({ conversation_id: conversationId }).merge(recordPayloadSchema),
      handler: (input) =>
        run(z.object({ conversation_id: conversationId }).merge(recordPayloadSchema), input, (parsed) => {
          const { conversation_id, ...payload } = parsed;
          return client.recordConversation(conversation_id, payload as RecordPayload);
        }),
    },
    {
      name: "list_legs",
      description: "List the legs (calls) that took place for your application.",
      method: "GET",
      path: "/legs",
      operationId: "listLegs",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listLegs()),
    },
    {
      name: "delete_leg",
      description: "Delete a leg by its leg ID.",
      method: "DELETE",
      path: "/legs/{leg_id}",
      operationId: "deleteLeg",
      inputSchema: z.object({ leg_id: legId }).strict(),
      handler: (input) =>
        run(z.object({ leg_id: legId }).strict(), input, (parsed) => client.deleteLeg(parsed.leg_id)),
    },
    {
      name: "list_users",
      description: "List the users of your application (deprecated in the API).",
      method: "GET",
      path: "/users",
      operationId: "getUsers",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getUsers()),
    },
    {
      name: "create_user",
      description: "Create a user with an optional name, display name and avatar.",
      method: "POST",
      path: "/users",
      operationId: "createUser",
      inputSchema: userPayloadSchema,
      handler: (input) =>
        run(userPayloadSchema, input, (parsed) => client.createUser(parsed as UserPayload)),
    },
    {
      name: "retrieve_user",
      description: "Retrieve a single user by user ID.",
      method: "GET",
      path: "/users/{user_id}",
      operationId: "getUser",
      inputSchema: z.object({ user_id: userId }).strict(),
      handler: (input) =>
        run(z.object({ user_id: userId }).strict(), input, (parsed) => client.getUser(parsed.user_id)),
    },
    {
      name: "update_user",
      description: "Update the name, display name, avatar or channels of a user.",
      method: "PUT",
      path: "/users/{user_id}",
      operationId: "updateUser",
      inputSchema: z.object({ user_id: userId }).merge(userUpdateSchema),
      handler: (input) =>
        run(z.object({ user_id: userId }).merge(userUpdateSchema), input, (parsed) => {
          const { user_id, ...payload } = parsed;
          return client.updateUser(user_id, payload as UserUpdatePayload);
        }),
    },
    {
      name: "delete_user",
      description: "Delete a user by user ID.",
      method: "DELETE",
      path: "/users/{user_id}",
      operationId: "deleteUser",
      inputSchema: z.object({ user_id: userId }).strict(),
      handler: (input) =>
        run(z.object({ user_id: userId }).strict(), input, (parsed) => client.deleteUser(parsed.user_id)),
    },
    {
      name: "list_user_conversations",
      description: "List every conversation the given user is a member of.",
      method: "GET",
      path: "/users/{user_id}/conversations",
      operationId: "getuserConversations",
      inputSchema: z.object({ user_id: userId }).strict(),
      handler: (input) =>
        run(z.object({ user_id: userId }).strict(), input, (parsed) =>
          client.getuserConversations(parsed.user_id)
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

export type { ClientOptions, JsonObject };
