import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Groups } from "./client";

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

/** Semantic MCP server exposing every operation of the Groups Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-groupssettings-v1-openapi";
const SERVER_VERSION = "0.0.1";

const googleQueryShape = {
  alt: z.enum(["atom", "json"]).optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque string representing a user for quota purposes"),
  userIp: z.string().min(1).optional().describe("Deprecated, use quotaUser instead"),
};

const groupIdSchema = z
  .string()
  .min(1)
  .describe("The group's email address")
  .refine((value) => !value.includes("/") && !value.includes("\\") && !value.includes(".."), {
    message: "groupUniqueId must not contain path separators or traversal sequences",
  });

const groupsSchema = z
  .object({
    kind: z.string().optional(),
    email: z.string().optional(),
    name: z.string().max(75).optional().describe("Name of the group, maximum 75 characters"),
    description: z.string().max(300).optional().describe("Description of the group, maximum 300 characters"),
    whoCanJoin: z.string().optional(),
    whoCanViewMembership: z.string().optional(),
    whoCanViewGroup: z.string().optional(),
    whoCanInvite: z.string().optional(),
    whoCanAdd: z.string().optional(),
    allowExternalMembers: z.string().optional(),
    whoCanPostMessage: z.string().optional(),
    allowWebPosting: z.string().optional(),
    primaryLanguage: z.string().optional(),
    maxMessageBytes: z.number().int().optional(),
    isArchived: z.string().optional(),
    archiveOnly: z.string().optional(),
    messageModerationLevel: z.string().optional(),
    spamModerationLevel: z.string().optional(),
    replyTo: z.string().optional(),
    customReplyTo: z.string().optional(),
    includeCustomFooter: z.string().optional(),
    customFooterText: z.string().max(1000).optional(),
    sendMessageDenyNotification: z.string().optional(),
    defaultMessageDenyNotificationText: z.string().max(10000).optional(),
    showInGroupDirectory: z.string().optional(),
    allowGoogleCommunication: z.string().optional(),
    membersCanPostAsTheGroup: z.string().optional(),
    messageDisplayFont: z.string().optional(),
    default_sender: z.string().optional(),
    whoCanContactOwner: z.string().optional(),
    whoCanLeaveGroup: z.string().optional(),
    whoCanApproveMembers: z.string().optional(),
    whoCanBanUsers: z.string().optional(),
    whoCanModerateMembers: z.string().optional(),
    whoCanModerateContent: z.string().optional(),
    whoCanAssistContent: z.string().optional(),
    whoCanDiscoverGroup: z.string().optional(),
    whoCanAddReferences: z.string().optional(),
    whoCanAssignTopics: z.string().optional(),
    whoCanEnterFreeFormTags: z.string().optional(),
    whoCanMarkDuplicate: z.string().optional(),
    whoCanMarkFavoriteReplyOnAnyTopic: z.string().optional(),
    whoCanMarkFavoriteReplyOnOwnTopic: z.string().optional(),
    whoCanMarkNoResponseNeeded: z.string().optional(),
    whoCanModifyTagsAndCategories: z.string().optional(),
    whoCanTakeTopics: z.string().optional(),
    whoCanUnassignTopic: z.string().optional(),
    whoCanUnmarkFavoriteReplyOnAnyTopic: z.string().optional(),
    whoCanApproveMessages: z.string().optional(),
    whoCanDeleteAnyPost: z.string().optional(),
    whoCanDeleteTopics: z.string().optional(),
    whoCanLockTopics: z.string().optional(),
    whoCanMakeTopicsSticky: z.string().optional(),
    whoCanMoveTopicsIn: z.string().optional(),
    whoCanMoveTopicsOut: z.string().optional(),
    whoCanPostAnnouncements: z.string().optional(),
    whoCanHideAbuse: z.string().optional(),
    whoCanModifyMembers: z.string().optional(),
    customRolesEnabledForSettingsToBeMerged: z.string().optional(),
    enableCollaborativeInbox: z.string().optional(),
    favoriteRepliesOnTop: z.string().optional(),
    includeInGlobalAddressList: z.string().optional(),
  })
  .strict()
  .describe("Group settings resource (groupsSettings#groups)");

const getSchema = z.object({ groupUniqueId: groupIdSchema, ...googleQueryShape }).strict();

const patchSchema = z
  .object({ groupUniqueId: groupIdSchema, body: groupsSchema, ...googleQueryShape })
  .strict();

const updateSchema = z
  .object({ groupUniqueId: groupIdSchema, body: groupsSchema, ...googleQueryShape })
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

function queryOf(parsed: {
  alt?: "atom" | "json";
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}): {
  alt?: "atom" | "json";
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
} {
  return {
    alt: parsed.alt,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    userIp: parsed.userIp,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "groups_get",
      description: "Gets one group settings resource by id from GET /{groupUniqueId}.",
      method: "GET",
      path: "/{groupUniqueId}",
      operationId: "groupsSettings.groups.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Groups> =>
          client.getGroup({ groupUniqueId: parsed.groupUniqueId, ...queryOf(parsed) })
        ),
    },
    {
      name: "groups_patch",
      description:
        "Updates an existing group resource with patch semantics from PATCH /{groupUniqueId}.",
      method: "PATCH",
      path: "/{groupUniqueId}",
      operationId: "groupsSettings.groups.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Groups> =>
          client.patchGroup({
            groupUniqueId: parsed.groupUniqueId,
            body: parsed.body as Groups,
            ...queryOf(parsed),
          })
        ),
    },
    {
      name: "groups_update",
      description: "Updates an existing group resource from PUT /{groupUniqueId}.",
      method: "PUT",
      path: "/{groupUniqueId}",
      operationId: "groupsSettings.groups.update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Groups> =>
          client.updateGroup({
            groupUniqueId: parsed.groupUniqueId,
            body: parsed.body as Groups,
            ...queryOf(parsed),
          })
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

export type { ClientOptions, Groups };
