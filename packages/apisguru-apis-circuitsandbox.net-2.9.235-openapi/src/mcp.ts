import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  bodyFieldsOf,
  endpointOf,
  queryParamsOf,
  type BodyValue,
  type ClientOptions,
  type ParamKind,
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

/** Semantic MCP server exposing every operation of the Circuit REST API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-circuitsandbox.net-2.9.235-openapi";
const SERVER_VERSION = "2.9.235";

/** Human readable description of every tool, keyed by OpenAPI operationId. */
const DESCRIPTIONS: ReadonlyMap<string, string> = new Map<string, string>([
  ["getConversations", "List conversations and communities the authenticated user participates in."],
  ["getConversationsById", "Get conversations by their IDs."],
  ["getCommunityConversations", "List community conversations, optionally including the ones already joined."],
  ["createCommunityConversation", "Create a community conversation with a topic, description and participants."],
  ["updateConversationCommunity", "Update the topic or description of a community conversation."],
  ["joinCommunityConversation", "Join a community conversation as the authenticated user."],
  ["removeParticipantCommunity", "Remove participants from a community conversation."],
  ["addParticipantCommunity", "Add participants to a community conversation."],
  ["getJoinDetailsMultiple", "Get conference join details for several conversations."],
  ["getDirectConversation", "Check whether a 1-to-1 conversation with a user already exists."],
  ["createDirectConversation", "Create or return the 1-to-1 conversation with a user."],
  ["getFavoriteConversations", "List the conversation IDs marked as favorites."],
  ["createGroupConversation", "Create a group conversation with three or more users."],
  ["updateConversationGroup", "Update the topic of a group conversation."],
  ["removeParticipantGroup", "Remove participants from a group conversation."],
  ["addParticipantGroup", "Add participants to a group conversation."],
  ["getConversationsByLabel", "List conversations tagged with a label, page by page."],
  ["getFlagItemConv", "List every flagged message of the authenticated user."],
  ["getSingleConversationtem", "Get a single conversation item by its ID."],
  ["moderateConversation", "Put a conversation into moderated mode."],
  ["resolveInvitationToken", "Resolve an invite token to a conversation."],
  ["searchConversations", "Search conversation content with an optional scope and deep item search."],
  ["unmoderateConversation", "Take a conversation out of moderated mode."],
  ["getConversationbyId", "Get one conversation by its ID."],
  ["undoArchiveConversation", "Unarchive a conversation so that it becomes active again."],
  ["archiveConversation", "Archive a conversation by muting it."],
  ["getJoinDetails", "Get the conference join details of one conversation."],
  ["deleteFavorite", "Remove a conversation from the favorites."],
  ["addFavorite", "Mark a conversation as favorite."],
  ["getConversationItems", "List the items of a conversation, newest first by default."],
  ["assignLabel", "Add a label to a conversation."],
  ["unassignLabel", "Remove a label from a conversation."],
  ["addTextItem", "Post a message to a conversation."],
  ["getFlagItem", "List the flagged messages of a conversation."],
  ["deleteTextItem", "Delete a message from a conversation."],
  ["addTextItemWithParent", "Reply to an existing conversation item."],
  ["updateTextItem", "Update the content or subject of a message."],
  ["unFlagItem", "Remove the flag from a message."],
  ["flagItem", "Flag a message in a conversation."],
  ["unlikeItem", "Remove a like from a message."],
  ["likeItem", "Like a message."],
  ["removeModerators", "Remove moderators from a conversation."],
  ["addModerators", "Add moderators to a conversation."],
  ["getParticipantsByConvId", "Search the participants of a conversation."],
  ["getPinnedConversations", "List the pinned topics of a conversation."],
  ["unPinAConversation", "Unpin a topic of a conversation."],
  ["pinAConversation", "Pin a topic of a conversation."],
  ["getActiveSessions", "List the active real-time call sessions."],
  ["getSpaces", "Get spaces, optionally since a timestamp."],
  ["createSpace", "Create a space with a name, type, access mode and role."],
  ["getDirectory", "Browse the space directory with sorting, filtering and paging."],
  ["existsSpaceName", "Check whether a non-secret space name already exists."],
  ["flagSpaceItem", "Flag a space item."],
  ["getFlaggedItems", "List flagged space items."],
  ["getSpacesByIds", "Get spaces by their IDs."],
  ["deleteSpaceItem", "Delete a space item."],
  ["likeSpaceItem", "Like a space item."],
  ["getLikes", "List the likes of a space item."],
  ["addRecentSpaceSearch", "Record a recent space search of the client."],
  ["cancelSpaceSearch", "Cancel a running space search."],
  ["getRecentSearches", "List the recent space searches of the user."],
  ["startBasicSpacesSearch", "Start a basic search across spaces."],
  ["startDetailedSpaceSearch", "Start a detailed search inside one space."],
  ["updateTopicTags", "Update the tags of a space topic."],
  ["unflagSpaceItem", "Unflag a space item."],
  ["unlikeSpaceItem", "Remove a like from a space item."],
  ["deleteSpace", "Delete a space."],
  ["updateSpace", "Update the name, description, type, role or pictures of a space."],
  ["joinSpace", "Join a space."],
  ["assignLabels", "Assign labels to a space."],
  ["unassignLabels", "Unassign labels from a space."],
  ["leaveSpace", "Leave a space."],
  ["addParticipantsToSpace", "Add users to a space with a given role."],
  ["v2RemoveParticipantsFromSpace", "Remove participants from a space."],
  ["getSpaceParticipants", "List the participants of a space with sorting and filters."],
  ["getPendingParticipants", "List the pending participants of a space."],
  ["getPinnedTopics", "List the pinned topics of a space."],
  ["searchParticipantsToAdd", "Find participants that can be added to a space."],
  ["searchSpaceParticipants", "Search the participants of a space."],
  ["updateReadTimestamp", "Update the read timestamp of a space."],
  ["updateParticipantInSpace", "Update the role of a space participant."],
  ["getParticipantsImportData", "Get the participant import status of a space."],
  ["requestSpaceAcces", "Request access to a space."],
  ["denySpaceAcces", "Deny a pending space access request."],
  ["grantSpaceAcces", "Grant a pending space access request."],
  ["createSpaceTopic", "Create a topic in a space."],
  ["v2GetTopicWithReplies", "Get a space topic together with its replies."],
  ["updateSpaceTopic", "Update a space topic."],
  ["getSpaceReplies", "List the replies of a space topic."],
  ["createReply", "Reply to a space topic."],
  ["updateSpaceReply", "Update a space reply."],
  ["getSpaceTopics", "List the topics of a space."],
  ["v2UpdateWelcomeBoxContent", "Update the welcome box content of a space."],
  ["pinTopic", "Pin a space topic at a position."],
  ["unpinTopic", "Unpin a space topic."],
  ["v2GetDeviceInfos", "Get the telephony device information of the requesting user."],
  ["v2GetTelephonyConversationId", "Get the telephony conversation ID of the requesting client."],
  ["getJournalEntries", "Get the telephony journal entries of a conversation."],
  ["searchUser", "Search users by name."],
  ["getLabel", "List every label of the user."],
  ["addLabel", "Add a label to the user's label list."],
  ["removeLabel", "Remove a label from the user's label list."],
  ["searchUsersList", "Look up multiple users by ID or email address."],
  ["getPresence", "Get the presence state of several users."],
  ["setUserPresence", "Update the presence state of the authenticated user."],
  ["getProfile", "Get the profile of the authenticated user."],
  ["updateProfile", "Update the profile of the authenticated user."],
  ["getSupportInfo", "Get the support information of the tenant."],
  ["getUserByEmailAddress", "Get a user by primary or secondary email address."],
  ["getUserById", "Get the profile of a user by ID or email address."],
  ["getUserPresence", "Get the presence state of one user."],
  ["removeWebHooks", "Unregister every webhook of the authenticated user."],
  ["getWebHook", "List the webhooks registered for the user."],
  ["addWebHook", "Register a webhook with an event filter and a callback URL."],
  ["createIncomingWebhook", "Create an incoming webhook for an existing conversation."],
  ["getIncomingWebhookByUser", "List the incoming webhooks of a user."],
  ["deleteIncomingWebhook", "Delete an incoming webhook."],
  ["postWebhookAsSlackMessage", "Post a Slack-formatted message through an incoming webhook."],
  ["addPresenceWebHook", "Register a presence webhook for a set of users."],
  ["updatePresenceWebHook", "Update a presence webhook registration."],
  ["removeWebHook", "Unregister one webhook."],
  ["getWebHookById", "Get one webhook by its ID."],
  ["updateWebHook", "Update a webhook registration."],
]);

function descriptionOf(operationId: string): string {
  const description = DESCRIPTIONS.get(operationId);
  if (description === undefined) {
    throw new Error(`Missing tool description for operation ${operationId}`);
  }
  return description;
}

/** snake_case tool name derived from an operationId. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function scalarSchema(kind: ParamKind): z.ZodTypeAny {
  switch (kind) {
    case "num":
      return z.number();
    case "bool":
      return z.boolean();
    case "arr":
      return z.array(z.string());
    default:
      return z.string();
  }
}

function describeParam(name: string, kind: ParamKind, where: "query" | "body"): string {
  const type = kind === "arr" ? (where === "query" ? "repeatable string" : "string list") : kind === "num" ? "number" : kind === "bool" ? "boolean" : "string";
  return `${where === "query" ? "Query parameter" : "Form field"} "${name}" (${type})`;
}

function schemaFor(operationId: string): z.ZodTypeAny {
  const op = endpointOf(operationId);
  if (!op) {
    throw new Error(`Unknown operation ${operationId}`);
  }
  const path = op[1];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}" of ${path}`);
  }
  for (const [name, kind, required] of queryParamsOf(operationId)) {
    const base = scalarSchema(kind).describe(describeParam(name, kind, "query"));
    shape[name] = required ? base : base.optional();
  }
  for (const [name, kind, required] of bodyFieldsOf(operationId)) {
    const base = scalarSchema(kind).describe(describeParam(name, kind, "body"));
    shape[name] = required ? base : base.optional();
  }
  return z.object(shape).strict();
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

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return String(value);
}

function toBodyValue(value: unknown): BodyValue {
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => String(entry));
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return String(value);
}

function makeTool(client: OrchidClient, operationId: string): McpTool {
  const op = endpointOf(operationId);
  if (!op) {
    throw new Error(`Unknown operation ${operationId}`);
  }
  const path = op[1];
  const schema: z.ZodTypeAny = schemaFor(operationId);
  const pathNames = new Set(pathParamNames(path));
  const queryNames = new Set(queryParamsOf(operationId).map(([name]) => name));
  return {
    name: toolNameOf(operationId),
    description: descriptionOf(operationId),
    method: op[0],
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(
            parsed.error.issues
              .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
              .join("; ")
          )
        );
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      const query: Record<string, QueryValue | readonly string[]> = {};
      const body: Record<string, BodyValue> = {};
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined) {
          continue;
        }
        if (pathNames.has(key)) {
          pathParams[key] = String(value);
        } else if (queryNames.has(key)) {
          query[key] = Array.isArray(value)
            ? value.map((entry: unknown) => String(entry))
            : toQueryValue(value);
        } else {
          body[key] = toBodyValue(value);
        }
      }
      try {
        const data = await client.call(operationId, { path: pathParams, query, body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue, one tool per OpenAPI operation, bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint.operationId));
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
