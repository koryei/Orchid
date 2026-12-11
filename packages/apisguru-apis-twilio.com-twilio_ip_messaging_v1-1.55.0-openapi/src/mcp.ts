/**
 * Semantic MCP server for the Twilio IP Messaging API (v1).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Hardening (red-team round 1): inputs are depth/size bounded before Zod runs
 * (no ReDoS or deep-nesting stack exhaustion) and prototype-pollution keys are
 * stripped before parsing.
 */
import { z } from "zod";
import { IpMessagingClient, IpMessagingError, type SDKConfig } from "./client";

const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const channelType = z.enum(["public", "private"]);
const credentialType = z.enum(["gcm", "apn", "fcm"]);
const messageOrder = z.enum(["asc", "desc"]);
const roleType = z.enum(["channel", "deployment"]);

const sid = z.string().min(1).max(64).describe("Resource SID, e.g. IS00000000000000000000000000000000.");
const serviceSid = z.string().min(1).max(64).describe("SID of the parent IP Messaging service.");
const channelSid = z.string().min(1).max(64).describe("SID of the parent channel.");
const userSid = z.string().min(1).max(64).describe("SID of the parent user.");

const pageShape = {
  pageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return per page (1-1000, default 50)."),
  page: z.number().int().min(0).optional().describe("Page index, used for client-side paging state."),
  pageToken: z.string().min(1).max(512).optional().describe("Opaque page token provided by the API."),
};

/** Maximum nesting depth accepted from an MCP caller. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum total nodes (objects, arrays and primitives) accepted from a caller. */
export const MAX_INPUT_NODES = 2000;
/** Maximum length of a single string value accepted from a caller. */
export const MAX_INPUT_STRING = 4096;

/** Keys that can rewrite an object's prototype when merged. */
export const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

function unsafeKey(key: string): boolean {
  return UNSAFE_KEYS.includes(key);
}

/**
 * Walks the input iteratively (so a hostile 100k-deep payload costs bounded
 * memory instead of overflowing the stack) and rejects oversized payloads.
 */
export function assertBoundedInput(input: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (!frame) break;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) throw new IpMessagingError("MCP input rejected: payload too large", 0, undefined);
    if (frame.depth > MAX_INPUT_DEPTH) throw new IpMessagingError("MCP input rejected: nesting too deep", 0, undefined);
    const { value, depth } = frame;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) throw new IpMessagingError("MCP input rejected: string too long", 0, undefined);
      continue;
    }
    if (value === null || typeof value !== "object") continue;
    if (seen.has(value)) throw new IpMessagingError("MCP input rejected: cyclic payload", 0, undefined);
    seen.add(value);
    const children: unknown[] = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
    if (children.length > MAX_INPUT_NODES) throw new IpMessagingError("MCP input rejected: payload too large", 0, undefined);
    for (const child of children) stack.push({ value: child, depth: depth + 1 });
  }
}

/**
 * Returns a copy of the input with prototype-polluting keys removed and every
 * object rebuilt on a null prototype, so no attacker key can reach Object.prototype.
 */
export function sanitizeInput<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeInput(item)) as unknown as T;
  const source = value as Record<string, unknown>;
  const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (unsafeKey(key)) continue;
    clean[key] = sanitizeInput(source[key]);
  }
  return clean as T;
}

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDefinition<S extends z.ZodType<unknown>> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (client: IpMessagingClient, input: z.infer<S>) => Promise<unknown>;
}

function defineTool<S extends z.ZodType<unknown>>(definition: ToolDefinition<S>): (client: IpMessagingClient) => MCPTool {
  return (client: IpMessagingClient): MCPTool => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      assertBoundedInput(input);
      const parsed = definition.inputSchema.parse(sanitizeInput(input));
      return definition.run(client, parsed);
    },
  });
}

const listCredential = defineTool({
  name: "ListCredential",
  description: "List the push notification credentials configured on the account.",
  method: "GET",
  path: "/v1/Credentials",
  inputSchema: z.object({ ...pageShape }).strict(),
  run: (client, input) => client.listCredentials(input),
});

const createCredential = defineTool({
  name: "CreateCredential",
  description: "Create a push notification credential for GCM, APN or FCM.",
  method: "POST",
  path: "/v1/Credentials",
  inputSchema: z
    .object({
      type: credentialType.describe("Push service the credential belongs to."),
      apiKey: z.string().max(MAX_INPUT_STRING).optional().describe("API key for the push service."),
      certificate: z.string().max(MAX_INPUT_STRING).optional().describe("APN certificate payload."),
      friendlyName: z.string().max(1024).optional().describe("Human readable name for the credential."),
      privateKey: z.string().max(MAX_INPUT_STRING).optional().describe("Private key paired with the certificate."),
      sandbox: z.boolean().optional().describe("Whether the APN credential targets the sandbox."),
      secret: z.string().max(MAX_INPUT_STRING).optional().describe("Secret for the push service."),
    })
    .strict(),
  run: (client, input) => client.createCredential(input),
});

const deleteCredential = defineTool({
  name: "DeleteCredential",
  description: "Delete a push notification credential by SID.",
  method: "DELETE",
  path: "/v1/Credentials/{Sid}",
  inputSchema: z.object({ sid }).strict(),
  run: (client, input) => client.deleteCredential(input.sid),
});

const fetchCredential = defineTool({
  name: "FetchCredential",
  description: "Fetch a single push notification credential by SID.",
  method: "GET",
  path: "/v1/Credentials/{Sid}",
  inputSchema: z.object({ sid }).strict(),
  run: (client, input) => client.fetchCredential(input.sid),
});

const updateCredential = defineTool({
  name: "UpdateCredential",
  description: "Update the fields of an existing push notification credential.",
  method: "POST",
  path: "/v1/Credentials/{Sid}",
  inputSchema: z
    .object({
      sid,
      apiKey: z.string().max(MAX_INPUT_STRING).optional().describe("API key for the push service."),
      certificate: z.string().max(MAX_INPUT_STRING).optional().describe("APN certificate payload."),
      friendlyName: z.string().max(1024).optional().describe("Human readable name for the credential."),
      privateKey: z.string().max(MAX_INPUT_STRING).optional().describe("Private key paired with the certificate."),
      sandbox: z.boolean().optional().describe("Whether the APN credential targets the sandbox."),
      secret: z.string().max(MAX_INPUT_STRING).optional().describe("Secret for the push service."),
    })
    .strict(),
  run: (client, { sid: credentialSid, ...params }) => client.updateCredential(credentialSid, params),
});

const listService = defineTool({
  name: "ListService",
  description: "List the IP Messaging services owned by the account.",
  method: "GET",
  path: "/v1/Services",
  inputSchema: z.object({ ...pageShape }).strict(),
  run: (client, input) => client.listServices(input),
});

const createService = defineTool({
  name: "CreateService",
  description: "Create a new IP Messaging service with a friendly name.",
  method: "POST",
  path: "/v1/Services",
  inputSchema: z.object({ friendlyName: z.string().min(1).max(1024).describe("Human readable name of the service.") }).strict(),
  run: (client, input) => client.createService(input),
});

const listChannel = defineTool({
  name: "ListChannel",
  description: "List the channels of a service, optionally filtered by channel type.",
  method: "GET",
  path: "/v1/Services/{ServiceSid}/Channels",
  inputSchema: z.object({ serviceSid, type: z.array(channelType).max(2).optional().describe("Only return channels of these types."), ...pageShape }).strict(),
  run: (client, input) => client.listChannels(input.serviceSid, input),
});

const createChannel = defineTool({
  name: "CreateChannel",
  description: "Create a channel inside an IP Messaging service.",
  method: "POST",
  path: "/v1/Services/{ServiceSid}/Channels",
  inputSchema: z
    .object({
      serviceSid,
      attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the channel."),
      friendlyName: z.string().max(1024).optional().describe("Human readable name of the channel."),
      type: channelType.optional().describe("Channel visibility: public or private."),
      uniqueName: z.string().max(256).optional().describe("Unique name of the channel within the service."),
    })
    .strict(),
  run: (client, { serviceSid: serviceSidValue, ...params }) => client.createChannel(serviceSidValue, params),
});

const invitePath = "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites";

const listInvite = defineTool({
  name: "ListInvite",
  description: "List the invites of a channel, optionally filtered by identity.",
  method: "GET",
  path: invitePath,
  inputSchema: z.object({ serviceSid, channelSid, identity: z.array(z.string().max(256)).max(100).optional().describe("Only return invites for these identities."), ...pageShape }).strict(),
  run: (client, input) => client.listInvites(input.serviceSid, input.channelSid, input),
});

const createInvite = defineTool({
  name: "CreateInvite",
  description: "Invite an identity to join a channel, optionally with a role.",
  method: "POST",
  path: invitePath,
  inputSchema: z.object({ serviceSid, channelSid, identity: z.string().min(1).max(256).describe("Identity being invited."), roleSid: z.string().max(64).optional().describe("Role assigned to the invitee.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, channelSid: channelSidValue, ...params }) =>
    client.createInvite(serviceSidValue, channelSidValue, params),
});

const deleteInvite = defineTool({
  name: "DeleteInvite",
  description: "Delete a channel invite by SID.",
  method: "DELETE",
  path: `${invitePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.deleteInvite(input.serviceSid, input.channelSid, input.sid),
});

const fetchInvite = defineTool({
  name: "FetchInvite",
  description: "Fetch a single channel invite by SID.",
  method: "GET",
  path: `${invitePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.fetchInvite(input.serviceSid, input.channelSid, input.sid),
});

const memberPath = "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members";

const listMember = defineTool({
  name: "ListMember",
  description: "List the members of a channel, optionally filtered by identity.",
  method: "GET",
  path: memberPath,
  inputSchema: z.object({ serviceSid, channelSid, identity: z.array(z.string().max(256)).max(100).optional().describe("Only return members with these identities."), ...pageShape }).strict(),
  run: (client, input) => client.listMembers(input.serviceSid, input.channelSid, input),
});

const createMember = defineTool({
  name: "CreateMember",
  description: "Add an identity as a member of a channel, optionally with a role.",
  method: "POST",
  path: memberPath,
  inputSchema: z.object({ serviceSid, channelSid, identity: z.string().min(1).max(256).describe("Identity of the new member."), roleSid: z.string().max(64).optional().describe("Role assigned to the member.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, channelSid: channelSidValue, ...params }) =>
    client.createMember(serviceSidValue, channelSidValue, params),
});

const deleteMember = defineTool({
  name: "DeleteMember",
  description: "Remove a member from a channel by SID.",
  method: "DELETE",
  path: `${memberPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.deleteMember(input.serviceSid, input.channelSid, input.sid),
});

const fetchMember = defineTool({
  name: "FetchMember",
  description: "Fetch a single channel member by SID.",
  method: "GET",
  path: `${memberPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.fetchMember(input.serviceSid, input.channelSid, input.sid),
});

const updateMember = defineTool({
  name: "UpdateMember",
  description: "Update the role or consumed message index of a channel member.",
  method: "POST",
  path: `${memberPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid, lastConsumedMessageIndex: z.number().int().min(0).optional().describe("Index of the last message the member consumed."), roleSid: z.string().max(64).optional().describe("Role assigned to the member.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, channelSid: channelSidValue, sid: memberSid, ...params }) =>
    client.updateMember(serviceSidValue, channelSidValue, memberSid, params),
});

const messagePath = "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages";

const listMessage = defineTool({
  name: "ListMessage",
  description: "List the messages of a channel, optionally ordered ascending or descending.",
  method: "GET",
  path: messagePath,
  inputSchema: z.object({ serviceSid, channelSid, order: messageOrder.optional().describe("Sort order of the returned messages."), ...pageShape }).strict(),
  run: (client, input) => client.listMessages(input.serviceSid, input.channelSid, input),
});

const createMessage = defineTool({
  name: "CreateMessage",
  description: "Send a message into a channel.",
  method: "POST",
  path: messagePath,
  inputSchema: z.object({ serviceSid, channelSid, body: z.string().min(1).max(MAX_INPUT_STRING).describe("Text body of the message."), attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the message."), from: z.string().max(256).optional().describe("Identity of the sender.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, channelSid: channelSidValue, ...params }) =>
    client.createMessage(serviceSidValue, channelSidValue, params),
});

const deleteMessage = defineTool({
  name: "DeleteMessage",
  description: "Delete a channel message by SID.",
  method: "DELETE",
  path: `${messagePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.deleteMessage(input.serviceSid, input.channelSid, input.sid),
});

const fetchMessage = defineTool({
  name: "FetchMessage",
  description: "Fetch a single channel message by SID.",
  method: "GET",
  path: `${messagePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid }).strict(),
  run: (client, input) => client.fetchMessage(input.serviceSid, input.channelSid, input.sid),
});

const updateMessage = defineTool({
  name: "UpdateMessage",
  description: "Update the body or attributes of an existing message.",
  method: "POST",
  path: `${messagePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, channelSid, sid, attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the message."), body: z.string().max(MAX_INPUT_STRING).optional().describe("New text body of the message.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, channelSid: channelSidValue, sid: messageSid, ...params }) =>
    client.updateMessage(serviceSidValue, channelSidValue, messageSid, params),
});

const deleteChannel = defineTool({
  name: "DeleteChannel",
  description: "Delete a channel from a service by SID.",
  method: "DELETE",
  path: "/v1/Services/{ServiceSid}/Channels/{Sid}",
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.deleteChannel(input.serviceSid, input.sid),
});

const fetchChannel = defineTool({
  name: "FetchChannel",
  description: "Fetch a single channel of a service by SID.",
  method: "GET",
  path: "/v1/Services/{ServiceSid}/Channels/{Sid}",
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.fetchChannel(input.serviceSid, input.sid),
});

const updateChannel = defineTool({
  name: "UpdateChannel",
  description: "Update the attributes, friendly name or unique name of a channel.",
  method: "POST",
  path: "/v1/Services/{ServiceSid}/Channels/{Sid}",
  inputSchema: z
    .object({
      serviceSid,
      sid,
      attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the channel."),
      friendlyName: z.string().max(1024).optional().describe("Human readable name of the channel."),
      uniqueName: z.string().max(256).optional().describe("Unique name of the channel within the service."),
    })
    .strict(),
  run: (client, { serviceSid: serviceSidValue, sid: channelSidValue, ...params }) =>
    client.updateChannel(serviceSidValue, channelSidValue, params),
});

const rolePath = "/v1/Services/{ServiceSid}/Roles";

const listRole = defineTool({
  name: "ListRole",
  description: "List the roles defined on a service.",
  method: "GET",
  path: rolePath,
  inputSchema: z.object({ serviceSid, ...pageShape }).strict(),
  run: (client, input) => client.listRoles(input.serviceSid, input),
});

const createRole = defineTool({
  name: "CreateRole",
  description: "Create a role with a set of permissions on a service.",
  method: "POST",
  path: rolePath,
  inputSchema: z.object({ serviceSid, friendlyName: z.string().min(1).max(1024).describe("Human readable name of the role."), type: roleType.describe("Scope of the role: channel or deployment."), permission: z.array(z.string().max(256)).min(1).max(100).describe("Permissions granted by the role.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, ...params }) => client.createRole(serviceSidValue, params),
});

const deleteRole = defineTool({
  name: "DeleteRole",
  description: "Delete a service role by SID.",
  method: "DELETE",
  path: `${rolePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.deleteRole(input.serviceSid, input.sid),
});

const fetchRole = defineTool({
  name: "FetchRole",
  description: "Fetch a single service role by SID.",
  method: "GET",
  path: `${rolePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.fetchRole(input.serviceSid, input.sid),
});

const updateRole = defineTool({
  name: "UpdateRole",
  description: "Replace the permission list of an existing role.",
  method: "POST",
  path: `${rolePath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid, permission: z.array(z.string().max(256)).min(1).max(100).describe("Permissions granted by the role.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, sid: roleSid, ...params }) => client.updateRole(serviceSidValue, roleSid, params),
});

const userPath = "/v1/Services/{ServiceSid}/Users";

const listUser = defineTool({
  name: "ListUser",
  description: "List the users of a service.",
  method: "GET",
  path: userPath,
  inputSchema: z.object({ serviceSid, ...pageShape }).strict(),
  run: (client, input) => client.listUsers(input.serviceSid, input),
});

const createUser = defineTool({
  name: "CreateUser",
  description: "Create a user inside a service with a unique identity.",
  method: "POST",
  path: userPath,
  inputSchema: z.object({ serviceSid, identity: z.string().min(1).max(256).describe("Unique identity of the user."), attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the user."), friendlyName: z.string().max(1024).optional().describe("Human readable name of the user."), roleSid: z.string().max(64).optional().describe("Role assigned to the user.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, ...params }) => client.createUser(serviceSidValue, params),
});

const deleteUser = defineTool({
  name: "DeleteUser",
  description: "Delete a service user by SID.",
  method: "DELETE",
  path: `${userPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.deleteUser(input.serviceSid, input.sid),
});

const fetchUser = defineTool({
  name: "FetchUser",
  description: "Fetch a single service user by SID.",
  method: "GET",
  path: `${userPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid }).strict(),
  run: (client, input) => client.fetchUser(input.serviceSid, input.sid),
});

const updateUser = defineTool({
  name: "UpdateUser",
  description: "Update the attributes, friendly name or role of a user.",
  method: "POST",
  path: `${userPath}/{Sid}`,
  inputSchema: z.object({ serviceSid, sid, attributes: z.string().max(MAX_INPUT_STRING).optional().describe("JSON metadata attached to the user."), friendlyName: z.string().max(1024).optional().describe("Human readable name of the user."), roleSid: z.string().max(64).optional().describe("Role assigned to the user.") }).strict(),
  run: (client, { serviceSid: serviceSidValue, sid: userSidValue, ...params }) => client.updateUser(serviceSidValue, userSidValue, params),
});

const listUserChannel = defineTool({
  name: "ListUserChannel",
  description: "List the channels a user participates in, including unread counts.",
  method: "GET",
  path: "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels",
  inputSchema: z.object({ serviceSid, userSid, ...pageShape }).strict(),
  run: (client, input) => client.listUserChannels(input.serviceSid, input.userSid, input),
});

const deleteService = defineTool({
  name: "DeleteService",
  description: "Delete an IP Messaging service by SID.",
  method: "DELETE",
  path: "/v1/Services/{Sid}",
  inputSchema: z.object({ sid }).strict(),
  run: (client, input) => client.deleteService(input.sid),
});

const fetchService = defineTool({
  name: "FetchService",
  description: "Fetch a single IP Messaging service by SID.",
  method: "GET",
  path: "/v1/Services/{Sid}",
  inputSchema: z.object({ sid }).strict(),
  run: (client, input) => client.fetchService(input.sid),
});

const updateService = defineTool({
  name: "UpdateService",
  description: "Update the configuration of an IP Messaging service, including webhooks and limits.",
  method: "POST",
  path: "/v1/Services/{Sid}",
  inputSchema: z
    .object({
      sid,
      consumptionReportInterval: z.number().int().optional().describe("Interval in minutes between consumption reports."),
      defaultChannelCreatorRoleSid: z.string().max(64).optional().describe("Default role for channel creators."),
      defaultChannelRoleSid: z.string().max(64).optional().describe("Default role assigned to channel members."),
      defaultServiceRoleSid: z.string().max(64).optional().describe("Default role for service-scoped actions."),
      friendlyName: z.string().max(1024).optional().describe("Human readable name of the service."),
      limitsChannelMembers: z.number().int().optional().describe("Maximum members per channel."),
      limitsUserChannels: z.number().int().optional().describe("Maximum channels per user."),
      notificationsAddedToChannelEnabled: z.boolean().optional().describe("Notify when a user is added to a channel."),
      notificationsAddedToChannelTemplate: z.string().max(MAX_INPUT_STRING).optional().describe("Template for the added-to-channel notification."),
      notificationsInvitedToChannelEnabled: z.boolean().optional().describe("Notify when a user is invited to a channel."),
      notificationsInvitedToChannelTemplate: z.string().max(MAX_INPUT_STRING).optional().describe("Template for the invited-to-channel notification."),
      notificationsNewMessageEnabled: z.boolean().optional().describe("Notify on new messages."),
      notificationsNewMessageTemplate: z.string().max(MAX_INPUT_STRING).optional().describe("Template for the new-message notification."),
      notificationsRemovedFromChannelEnabled: z.boolean().optional().describe("Notify when a user is removed from a channel."),
      notificationsRemovedFromChannelTemplate: z.string().max(MAX_INPUT_STRING).optional().describe("Template for the removed-from-channel notification."),
      postWebhookUrl: z.string().max(2048).optional().describe("Webhook called after an event is processed."),
      preWebhookUrl: z.string().max(2048).optional().describe("Webhook called before an event is processed."),
      reachabilityEnabled: z.boolean().optional().describe("Enable reachability indicators."),
      readStatusEnabled: z.boolean().optional().describe("Enable read status tracking."),
      typingIndicatorTimeout: z.number().int().optional().describe("Seconds before a typing indicator expires."),
      webhookFilters: z.array(z.string().max(256)).max(100).optional().describe("Event filters applied to webhooks."),
      webhookMethod: httpMethod.optional().describe("HTTP method used to call webhooks."),
    })
    .strict(),
  run: (client, { sid: serviceSidValue, ...params }) => client.updateService(serviceSidValue, params),
});

const TOOL_FACTORIES = [
  listCredential,
  createCredential,
  deleteCredential,
  fetchCredential,
  updateCredential,
  listService,
  createService,
  listChannel,
  createChannel,
  listInvite,
  createInvite,
  deleteInvite,
  fetchInvite,
  listMember,
  createMember,
  deleteMember,
  fetchMember,
  updateMember,
  listMessage,
  createMessage,
  deleteMessage,
  fetchMessage,
  updateMessage,
  deleteChannel,
  fetchChannel,
  updateChannel,
  listRole,
  createRole,
  deleteRole,
  fetchRole,
  updateRole,
  listUser,
  createUser,
  deleteUser,
  fetchUser,
  updateUser,
  listUserChannel,
  deleteService,
  fetchService,
  updateService,
];

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new IpMessagingClient(config);
  return TOOL_FACTORIES.map((factory) => factory(client));
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
