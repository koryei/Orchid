import { z } from "zod";
import {
  ApiError,
  ChatClient,
  type Attachment,
  type ClientOptions,
  type CompleteImportSpaceResponse,
  type Empty,
  type ListMembershipsResponse,
  type ListMessagesResponse,
  type ListReactionsResponse,
  type ListSpacesResponse,
  type Media,
  type Membership,
  type Message,
  type Reaction,
  type Space,
  type UploadAttachmentResponse,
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

/** Semantic MCP server exposing every operation of the Google Chat API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-chat-v1-openapi";
const SERVER_VERSION = "0.0.1";

const altSchema = z.enum(["json", "media", "proto"]);

const userSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    domainId: z.string().optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "HUMAN", "BOT"]).optional(),
    isAnonymous: z.boolean().optional(),
  })
  .passthrough();

const spaceDetailsSchema = z
  .object({
    description: z.string().max(150).optional(),
    guidelines: z.string().max(5000).optional(),
  })
  .passthrough();

const spaceSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().max(128).optional(),
    spaceType: z.enum(["SPACE_TYPE_UNSPECIFIED", "SPACE", "GROUP_CHAT", "DIRECT_MESSAGE"]).optional(),
    spaceHistoryState: z.enum(["HISTORY_STATE_UNSPECIFIED", "HISTORY_OFF", "HISTORY_ON"]).optional(),
    singleUserBotDm: z.boolean().optional(),
    importMode: z.boolean().optional(),
    externalUserAllowed: z.boolean().optional(),
    spaceDetails: spaceDetailsSchema.optional(),
  })
  .passthrough();

const membershipSchema = z
  .object({
    name: z.string().optional(),
    role: z.enum(["MEMBERSHIP_ROLE_UNSPECIFIED", "ROLE_MEMBER", "ROLE_MANAGER"]).optional(),
    member: userSchema.optional(),
  })
  .passthrough();

const threadSchema = z
  .object({
    name: z.string().optional(),
    threadKey: z.string().max(4000).optional(),
  })
  .passthrough();

const messageSchema = z
  .object({
    name: z.string().optional(),
    text: z.string().optional(),
    fallbackText: z.string().optional(),
    thread: threadSchema.optional(),
    clientAssignedMessageId: z.string().optional(),
    privateMessageViewer: userSchema.optional(),
  })
  .passthrough();

const reactionSchema = z
  .object({
    name: z.string().optional(),
    emoji: z
      .object({
        unicode: z.string().optional(),
        customEmoji: z.object({ uid: z.string().optional() }).passthrough().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

function textResult(data: unknown): McpToolResult {
  const text: string = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ChatClient): readonly McpTool[] {
  return [
    {
      name: "media_download",
      description: "Download media such as a message attachment from GET /v1/media/{resourceName}.",
      method: "GET",
      path: "/v1/media/{resourceName}",
      operationId: "chat.media.download",
      inputSchema: z
        .object({
          resourceName: z.string().min(1).describe("Resource name of the media, for example spaces/AAA/messages/BBB/attachments/CCC"),
          alt: altSchema.optional().describe("Data format for the response"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              resourceName: z.string().min(1),
              alt: altSchema.optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Media> => client.mediaDownload(parsed)
        ),
    },
    {
      name: "spaces_list",
      description: "List spaces the caller is a member of from GET /v1/spaces.",
      method: "GET",
      path: "/v1/spaces",
      operationId: "chat.spaces.list",
      inputSchema: z
        .object({
          filter: z.string().optional().describe("Query filter such as space_type = \"SPACE\""),
          pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of spaces to return"),
          pageToken: z.string().optional().describe("Token from a previous list call"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              filter: z.string().optional(),
              pageSize: z.number().int().positive().max(1000).optional(),
              pageToken: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ListSpacesResponse> => client.spacesList(parsed)
        ),
    },
    {
      name: "spaces_create",
      description: "Create a named space from POST /v1/spaces.",
      method: "POST",
      path: "/v1/spaces",
      operationId: "chat.spaces.create",
      inputSchema: z
        .object({
          displayName: z.string().min(1).max(128).describe("Display name of the new space"),
          requestId: z.string().optional().describe("Idempotency key for the request"),
          spaceType: z.enum(["SPACE_TYPE_UNSPECIFIED", "SPACE", "GROUP_CHAT", "DIRECT_MESSAGE"]).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              displayName: z.string().min(1).max(128),
              requestId: z.string().optional(),
              spaceType: z.enum(["SPACE_TYPE_UNSPECIFIED", "SPACE", "GROUP_CHAT", "DIRECT_MESSAGE"]).optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Space> =>
            client.spacesCreate({
              requestId: parsed.requestId,
              body: { displayName: parsed.displayName, spaceType: parsed.spaceType },
            })
        ),
    },
    {
      name: "spaces_find_direct_message",
      description: "Find the existing direct message with a user from GET /v1/spaces:findDirectMessage.",
      method: "GET",
      path: "/v1/spaces:findDirectMessage",
      operationId: "chat.spaces.findDirectMessage",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Resource name of the user, for example users/123456789"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ name: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<Space> => client.spacesFindDirectMessage(parsed)
        ),
    },
    {
      name: "spaces_setup",
      description: "Create a space and add the specified users to it from POST /v1/spaces:setup.",
      method: "POST",
      path: "/v1/spaces:setup",
      operationId: "chat.spaces.setup",
      inputSchema: z
        .object({
          displayName: z.string().min(1).max(128).describe("Display name of the new space"),
          spaceType: z.enum(["SPACE_TYPE_UNSPECIFIED", "SPACE", "GROUP_CHAT", "DIRECT_MESSAGE"]).optional(),
          memberships: z.array(membershipSchema).max(20).optional().describe("Users to invite to the space"),
          requestId: z.string().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              displayName: z.string().min(1).max(128),
              spaceType: z.enum(["SPACE_TYPE_UNSPECIFIED", "SPACE", "GROUP_CHAT", "DIRECT_MESSAGE"]).optional(),
              memberships: z.array(membershipSchema).max(20).optional(),
              requestId: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Space> =>
            client.spacesSetup({
              body: {
                space: { displayName: parsed.displayName, spaceType: parsed.spaceType },
                memberships: parsed.memberships,
                requestId: parsed.requestId,
              },
            })
        ),
    },
    {
      name: "spaces_messages_reactions_delete",
      description: "Delete a reaction to a message from DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "chat.spaces.messages.reactions.delete",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Reaction name: spaces/{space}/messages/{message}/reactions/{reaction}"),
          force: z.boolean().optional().describe("Delete threaded replies of a message as well"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ name: z.string().min(1), force: z.boolean().optional() }).strict(),
          input,
          async (parsed): Promise<Empty> => client.spacesMessagesReactionsDelete(parsed)
        ),
    },
    {
      name: "spaces_messages_attachments_get",
      description: "Get the metadata of a message attachment from GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "chat.spaces.messages.attachments.get",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Attachment name: spaces/*/messages/*/attachments/*"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ name: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<Attachment> => client.spacesMessagesAttachmentsGet(parsed)
        ),
    },
    {
      name: "spaces_messages_patch",
      description: "Update a message with a PATCH request from PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "chat.spaces.messages.patch",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Message name: spaces/{space}/messages/{message}"),
          updateMask: z.string().min(1).describe("Field paths to update, for example text"),
          allowMissing: z.boolean().optional(),
          body: messageSchema.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: z.string().min(1),
              updateMask: z.string().min(1),
              allowMissing: z.boolean().optional(),
              body: messageSchema.optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Message> => client.spacesMessagesPatch(parsed)
        ),
    },
    {
      name: "spaces_messages_update",
      description: "Update a message with a PUT request from PUT /v1/{name}.",
      method: "PUT",
      path: "/v1/{name}",
      operationId: "chat.spaces.messages.update",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Message name: spaces/{space}/messages/{message}"),
          updateMask: z.string().min(1).describe("Field paths to update, for example text"),
          allowMissing: z.boolean().optional(),
          body: messageSchema.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: z.string().min(1),
              updateMask: z.string().min(1),
              allowMissing: z.boolean().optional(),
              body: messageSchema.optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Message> => client.spacesMessagesUpdate(parsed)
        ),
    },
    {
      name: "spaces_complete_import",
      description: "Complete the import process for a space from POST /v1/{name}:completeImport.",
      method: "POST",
      path: "/v1/{name}:completeImport",
      operationId: "chat.spaces.completeImport",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Resource name of the import mode space: spaces/{space}"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ name: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<CompleteImportSpaceResponse> =>
            client.spacesCompleteImport({ name: parsed.name, body: {} })
        ),
    },
    {
      name: "media_upload",
      description: "Upload an attachment into a space from POST /v1/{parent}/attachments:upload.",
      method: "POST",
      path: "/v1/{parent}/attachments:upload",
      operationId: "chat.media.upload",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Space resource name: spaces/{space}"),
          filename: z.string().min(1).describe("Filename of the attachment including its extension"),
          data: z.string().optional().describe("Raw attachment payload"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ parent: z.string().min(1), filename: z.string().min(1), data: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<UploadAttachmentResponse> => client.mediaUpload(parsed)
        ),
    },
    {
      name: "spaces_members_list",
      description: "List memberships in a space from GET /v1/{parent}/members.",
      method: "GET",
      path: "/v1/{parent}/members",
      operationId: "chat.spaces.members.list",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Space resource name: spaces/{space}"),
          filter: z.string().optional(),
          pageSize: z.number().int().positive().max(1000).optional(),
          pageToken: z.string().optional(),
          showGroups: z.boolean().optional(),
          showInvited: z.boolean().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: z.string().min(1),
              filter: z.string().optional(),
              pageSize: z.number().int().positive().max(1000).optional(),
              pageToken: z.string().optional(),
              showGroups: z.boolean().optional(),
              showInvited: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ListMembershipsResponse> => client.spacesMembersList(parsed)
        ),
    },
    {
      name: "spaces_members_create",
      description: "Create a membership in a space from POST /v1/{parent}/members.",
      method: "POST",
      path: "/v1/{parent}/members",
      operationId: "chat.spaces.members.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Space resource name: spaces/{space}"),
          memberName: z.string().min(1).describe("Member resource name such as users/example@gmail.com"),
          role: z.enum(["MEMBERSHIP_ROLE_UNSPECIFIED", "ROLE_MEMBER", "ROLE_MANAGER"]).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: z.string().min(1),
              memberName: z.string().min(1),
              role: z.enum(["MEMBERSHIP_ROLE_UNSPECIFIED", "ROLE_MEMBER", "ROLE_MANAGER"]).optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Membership> =>
            client.spacesMembersCreate({
              parent: parsed.parent,
              body: { member: { name: parsed.memberName }, role: parsed.role },
            })
        ),
    },
    {
      name: "spaces_messages_list",
      description: "List messages in a space from GET /v1/{parent}/messages.",
      method: "GET",
      path: "/v1/{parent}/messages",
      operationId: "chat.spaces.messages.list",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Space resource name: spaces/{space}"),
          filter: z.string().optional(),
          orderBy: z.string().optional(),
          pageSize: z.number().int().positive().max(1000).optional(),
          pageToken: z.string().optional(),
          showDeleted: z.boolean().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: z.string().min(1),
              filter: z.string().optional(),
              orderBy: z.string().optional(),
              pageSize: z.number().int().positive().max(1000).optional(),
              pageToken: z.string().optional(),
              showDeleted: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ListMessagesResponse> => client.spacesMessagesList(parsed)
        ),
    },
    {
      name: "spaces_messages_create",
      description: "Create a message in a space from POST /v1/{parent}/messages.",
      method: "POST",
      path: "/v1/{parent}/messages",
      operationId: "chat.spaces.messages.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Space resource name: spaces/{space}"),
          text: z.string().min(1).describe("Plain-text body of the message"),
          messageId: z.string().regex(/^client-[a-z0-9-]{1,56}$/).optional(),
          messageReplyOption: z
            .enum(["MESSAGE_REPLY_OPTION_UNSPECIFIED", "REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD", "REPLY_MESSAGE_OR_FAIL"])
            .optional(),
          requestId: z.string().optional(),
          threadKey: z.string().max(4000).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: z.string().min(1),
              text: z.string().min(1),
              messageId: z.string().regex(/^client-[a-z0-9-]{1,56}$/).optional(),
              messageReplyOption: z
                .enum(["MESSAGE_REPLY_OPTION_UNSPECIFIED", "REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD", "REPLY_MESSAGE_OR_FAIL"])
                .optional(),
              requestId: z.string().optional(),
              threadKey: z.string().max(4000).optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Message> =>
            client.spacesMessagesCreate({
              parent: parsed.parent,
              messageId: parsed.messageId,
              messageReplyOption: parsed.messageReplyOption,
              requestId: parsed.requestId,
              threadKey: parsed.threadKey,
              body: { text: parsed.text },
            })
        ),
    },
    {
      name: "spaces_messages_reactions_list",
      description: "List reactions to a message from GET /v1/{parent}/reactions.",
      method: "GET",
      path: "/v1/{parent}/reactions",
      operationId: "chat.spaces.messages.reactions.list",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Message resource name: spaces/{space}/messages/{message}"),
          filter: z.string().optional(),
          pageSize: z.number().int().positive().max(200).optional(),
          pageToken: z.string().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: z.string().min(1),
              filter: z.string().optional(),
              pageSize: z.number().int().positive().max(200).optional(),
              pageToken: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ListReactionsResponse> => client.spacesMessagesReactionsList(parsed)
        ),
    },
    {
      name: "spaces_messages_reactions_create",
      description: "Create a reaction on a message from POST /v1/{parent}/reactions.",
      method: "POST",
      path: "/v1/{parent}/reactions",
      operationId: "chat.spaces.messages.reactions.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Message resource name: spaces/{space}/messages/{message}"),
          unicode: z.string().min(1).describe("Unicode emoji used for the reaction"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ parent: z.string().min(1), unicode: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<Reaction> =>
            client.spacesMessagesReactionsCreate({
              parent: parsed.parent,
              body: { emoji: { unicode: parsed.unicode } },
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChatClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChatClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChatClient());

export type { ClientOptions };
