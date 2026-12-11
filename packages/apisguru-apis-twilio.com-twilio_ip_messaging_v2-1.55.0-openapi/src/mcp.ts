/**
 * Semantic MCP server for the Twilio IP Messaging REST API (v2, 1.55.0).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict, bounded Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 *
 * Denial-of-service hardening: every string, array, number and object accepted
 * from a caller is bounded, arguments are size/depth checked before dispatch,
 * and unknown keys are rejected by strict schemas (so `__proto__`,
 * `constructor.prototype` payloads can never reach the SDK).
 */
import { z } from "zod";
import type { IpMessagingClient } from "./client";
import { IpMessagingClient as IpMessagingClientImpl } from "./client";

/** Maximum accepted length for a free-form text field (attributes, bodies). */
export const MAX_ARG_TEXT = 65_536;

/** Maximum accepted length for a short string field (names, URLs, identities). */
export const MAX_ARG_SHORT = 4_096;

/** Maximum accepted length for an opaque paging/role token. */
export const MAX_ARG_TOKEN = 2_048;

/** Maximum number of entries accepted in a list argument. */
export const MAX_ARG_LIST = 128;

/** Maximum accepted JSON nesting depth of a tool argument object. */
export const MAX_ARG_DEPTH = 8;

/** Maximum accepted serialized size (bytes) of a tool argument object. */
export const MAX_ARG_BYTES = 1_048_576;

/** Bounded free-form text. */
const longText = z.string().max(MAX_ARG_TEXT);

/** Bounded short text. */
const shortText = z.string().max(MAX_ARG_SHORT);

/** Bounded list of short strings. */
const stringList = z.array(z.string().max(MAX_ARG_SHORT)).max(MAX_ARG_LIST);

/** Non-empty resource identifier. */
const sid = z.string().min(1).max(256);

/** Channel identifier (Twilio channel SIDs or arbitrary strings). */
const channelSid = z.string().min(1).max(256);

/** Push service provider. */
const pushService = z.enum(["gcm", "apn", "fcm"]);

/** Channel visibility. */
const channelType = z.enum(["public", "private"]);

/** Header flag enabling webhook delivery. */
const webhookEnabled = z.enum(["true", "false"]);

/** Channel webhook HTTP method. */
const channelWebhookMethod = z.enum(["GET", "POST"]);

/** Channel webhook flavour. */
const channelWebhookType = z.enum(["webhook", "trigger", "studio"]);

/** Message ordering. */
const messageOrder = z.enum(["asc", "desc"]);

/** Role scope. */
const roleType = z.enum(["channel", "deployment"]);

/** Notification level. */
const notificationLevel = z.enum(["default", "muted"]);

/** Service webhook HTTP method. */
const serviceWebhookMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);

/** Paging parameters accepted by every list operation. */
const pageQuery = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).max(1_000_000).optional(),
  PageToken: z.string().max(MAX_ARG_TOKEN).optional(),
};

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

/** Schema for a service-scoped list operation. */
export const serviceListSchema = z.object({ ServiceSid: sid, ...pageQuery }).strict();

/** Schema for a channel-scoped list operation. */
export const channelListSchema = z
  .object({ ServiceSid: sid, ChannelSid: channelSid, ...pageQuery })
  .strict();

/** Schema for a channel-webhook configuration body. */
const channelWebhookConfig = {
  "Configuration.Filters": stringList.optional(),
  "Configuration.FlowSid": shortText.optional(),
  "Configuration.Method": channelWebhookMethod.optional(),
  "Configuration.RetryCount": z.number().int().min(0).max(100).optional(),
  "Configuration.Triggers": stringList.optional(),
  "Configuration.Url": shortText.optional(),
};

/** Credential creation body. */
export const createCredentialSchema = z
  .object({
    Type: pushService,
    ApiKey: shortText.optional(),
    Certificate: longText.optional(),
    FriendlyName: shortText.optional(),
    PrivateKey: longText.optional(),
    Sandbox: z.boolean().optional(),
    Secret: longText.optional(),
  })
  .strict();

/** Credential update body. */
export const updateCredentialSchema = z
  .object({
    ApiKey: shortText.optional(),
    Certificate: longText.optional(),
    FriendlyName: shortText.optional(),
    PrivateKey: longText.optional(),
    Sandbox: z.boolean().optional(),
    Secret: longText.optional(),
  })
  .strict();

/** Service creation body. */
export const createServiceSchema = z.object({ FriendlyName: shortText }).strict();

/** Service update body. */
export const updateServiceSchema = z
  .object({
    ConsumptionReportInterval: z.number().int().min(0).max(86_400).optional(),
    DefaultChannelCreatorRoleSid: shortText.optional(),
    DefaultChannelRoleSid: shortText.optional(),
    DefaultServiceRoleSid: shortText.optional(),
    FriendlyName: shortText.optional(),
    "Limits.ChannelMembers": z.number().int().min(0).max(1_000).optional(),
    "Limits.UserChannels": z.number().int().min(0).max(1_000).optional(),
    "Media.CompatibilityMessage": longText.optional(),
    "Notifications.AddedToChannel.Enabled": z.boolean().optional(),
    "Notifications.AddedToChannel.Sound": shortText.optional(),
    "Notifications.AddedToChannel.Template": longText.optional(),
    "Notifications.InvitedToChannel.Enabled": z.boolean().optional(),
    "Notifications.InvitedToChannel.Sound": shortText.optional(),
    "Notifications.InvitedToChannel.Template": longText.optional(),
    "Notifications.LogEnabled": z.boolean().optional(),
    "Notifications.NewMessage.BadgeCountEnabled": z.boolean().optional(),
    "Notifications.NewMessage.Enabled": z.boolean().optional(),
    "Notifications.NewMessage.Sound": shortText.optional(),
    "Notifications.NewMessage.Template": longText.optional(),
    "Notifications.RemovedFromChannel.Enabled": z.boolean().optional(),
    "Notifications.RemovedFromChannel.Sound": shortText.optional(),
    "Notifications.RemovedFromChannel.Template": longText.optional(),
    PostWebhookRetryCount: z.number().int().min(0).max(10).optional(),
    PostWebhookUrl: shortText.optional(),
    PreWebhookRetryCount: z.number().int().min(0).max(10).optional(),
    PreWebhookUrl: shortText.optional(),
    ReachabilityEnabled: z.boolean().optional(),
    ReadStatusEnabled: z.boolean().optional(),
    TypingIndicatorTimeout: z.number().int().min(0).max(86_400).optional(),
    WebhookFilters: stringList.optional(),
    WebhookMethod: serviceWebhookMethod.optional(),
  })
  .strict();

/** Channel creation body. */
export const createChannelSchema = z
  .object({
    Attributes: longText.optional(),
    CreatedBy: shortText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    FriendlyName: shortText.optional(),
    Type: channelType.optional(),
    UniqueName: shortText.optional(),
  })
  .strict();

/** Channel update body. */
export const updateChannelSchema = z
  .object({
    Attributes: longText.optional(),
    CreatedBy: shortText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    FriendlyName: shortText.optional(),
    UniqueName: shortText.optional(),
  })
  .strict();

/** Invite creation body. */
export const createInviteSchema = z.object({ Identity: shortText, RoleSid: shortText.optional() }).strict();

/** Member creation body. */
export const createMemberSchema = z
  .object({
    Identity: shortText,
    Attributes: longText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    RoleSid: shortText.optional(),
  })
  .strict();

/** Member update body. */
export const updateMemberSchema = z
  .object({
    Attributes: longText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    RoleSid: shortText.optional(),
  })
  .strict();

/** Message creation body. */
export const createMessageSchema = z
  .object({
    Attributes: longText.optional(),
    Body: longText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    From: shortText.optional(),
    LastUpdatedBy: shortText.optional(),
    MediaSid: shortText.optional(),
  })
  .strict();

/** Message update body. */
export const updateMessageSchema = z
  .object({
    Attributes: longText.optional(),
    Body: longText.optional(),
    DateCreated: shortText.optional(),
    DateUpdated: shortText.optional(),
    From: shortText.optional(),
    LastUpdatedBy: shortText.optional(),
  })
  .strict();

/** Channel webhook creation body. */
export const createChannelWebhookSchema = z
  .object({ Type: channelWebhookType, ...channelWebhookConfig })
  .strict();

/** Channel webhook update body. */
export const updateChannelWebhookSchema = z.object({ ...channelWebhookConfig }).strict();

/** Role creation body. */
export const createRoleSchema = z
  .object({ FriendlyName: shortText, Type: roleType, Permission: stringList })
  .strict();

/** Role update body. */
export const updateRoleSchema = z.object({ Permission: stringList }).strict();

/** User creation body. */
export const createUserSchema = z
  .object({
    Identity: shortText,
    Attributes: longText.optional(),
    FriendlyName: shortText.optional(),
    RoleSid: shortText.optional(),
  })
  .strict();

/** User update body. */
export const updateUserSchema = z
  .object({
    Attributes: longText.optional(),
    FriendlyName: shortText.optional(),
    RoleSid: shortText.optional(),
  })
  .strict();

/** User channel update body. */
export const updateUserChannelSchema = z
  .object({
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    NotificationLevel: notificationLevel.optional(),
  })
  .strict();

/** Keys that could pollute an object prototype if merged blindly. */
const POLLUTION_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Reject hostile tool arguments before they reach a Zod schema or the SDK:
 * excessive nesting, excessive serialized size, and prototype-polluting keys.
 */
export function assertSafeArgs(args: unknown): void {
  let bytes = 0;
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_ARG_DEPTH) {
      throw new Error(`Tool arguments exceed the maximum depth of ${MAX_ARG_DEPTH}`);
    }
    if (value === null || value === undefined) {
      bytes += 4;
      return;
    }
    const kind = typeof value;
    if (kind === "string") {
      bytes += (value as string).length;
      return;
    }
    if (kind === "number" || kind === "boolean" || kind === "bigint") {
      bytes += String(value).length;
      return;
    }
    if (Array.isArray(value)) {
      bytes += 2;
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (kind === "object") {
      bytes += 2;
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        if (POLLUTION_KEYS.has(key)) {
          throw new Error(`Illegal object key in tool arguments: ${key}`);
        }
        bytes += key.length + 3;
        walk(item, depth + 1);
      }
      if (bytes > MAX_ARG_BYTES) {
        throw new Error(`Tool arguments exceed the maximum size of ${MAX_ARG_BYTES} bytes`);
      }
      return;
    }
    throw new Error(`Unsupported tool argument type: ${kind}`);
  };
  walk(args, 0);
}

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: IpMessagingClient, args: unknown) => Promise<unknown>;
}

/** Bounded paging schema shared by the list tools. */
const pageSchema = z.object({ ...pageQuery }).strict();

/** Bounded service + paging schema. */
const servicePageSchema = z.object({ ServiceSid: sid, ...pageQuery }).strict();

/** Bounded channel + paging schema. */
const channelPageSchema = z.object({ ServiceSid: sid, ChannelSid: channelSid, ...pageQuery }).strict();

/** Bounded service + channel schema. */
const serviceChannelSchema = z.object({ ServiceSid: sid, ChannelSid: channelSid }).strict();

/** Bounded service + resource schema. */
const serviceSidResourceSchema = z.object({ ServiceSid: sid, Sid: sid }).strict();

/** Bounded service + channel + resource schema. */
const channelResourceSchema = z.object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid }).strict();

/** Bounded user scope schema. */
const userScopeSchema = z.object({ ServiceSid: sid, UserSid: sid }).strict();

/** Bounded user + resource schema. */
const userResourceSchema = z.object({ ServiceSid: sid, UserSid: sid, Sid: sid }).strict();

/** Bounded user + channel schema. */
const userChannelSchema = z.object({ ServiceSid: sid, UserSid: sid, ChannelSid: channelSid }).strict();

/** Optional `X-Twilio-Webhook-Enabled` header accepted by mutation tools. */
const webhookHeader = { "X-Twilio-Webhook-Enabled": webhookEnabled.optional() };

/** Bounded binding-type filter list. */
const bindingTypeList = z.array(pushService).max(MAX_ARG_LIST).optional();

/** Bounded channel-type filter list. */
const channelTypeList = z.array(channelType).max(MAX_ARG_LIST).optional();

/** Bounded identity filter list. */
const identityList = stringList.optional();

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "list_credential",
    description: "List push credentials configured for the account.",
    method: "GET",
    path: "/v2/Credentials",
    operationId: "ListCredential",
    inputSchema: pageSchema,
    handler: async (client, args) => client.listCredentials(pageSchema.parse(args)),
  },
  {
    name: "create_credential",
    description: "Create a push credential (GCM, APN or FCM).",
    method: "POST",
    path: "/v2/Credentials",
    operationId: "CreateCredential",
    inputSchema: createCredentialSchema,
    handler: async (client, args) => client.createCredential(createCredentialSchema.parse(args)),
  },
  {
    name: "delete_credential",
    description: "Delete a push credential by SID.",
    method: "DELETE",
    path: "/v2/Credentials/{Sid}",
    operationId: "DeleteCredential",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: async (client, args) => client.deleteCredential(z.object({ Sid: sid }).strict().parse(args).Sid),
  },
  {
    name: "fetch_credential",
    description: "Fetch a push credential by SID.",
    method: "GET",
    path: "/v2/Credentials/{Sid}",
    operationId: "FetchCredential",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: async (client, args) => client.fetchCredential(z.object({ Sid: sid }).strict().parse(args).Sid),
  },
  {
    name: "update_credential",
    description: "Update a push credential by SID.",
    method: "POST",
    path: "/v2/Credentials/{Sid}",
    operationId: "UpdateCredential",
    inputSchema: z.object({ Sid: sid }).extend(updateCredentialSchema.shape).strict(),
    handler: async (client, args) => {
      const parsed = z.object({ Sid: sid }).extend(updateCredentialSchema.shape).strict().parse(args);
      const { Sid, ...form } = parsed;
      return client.updateCredential(Sid, form);
    },
  },
  {
    name: "list_service",
    description: "List IP Messaging services.",
    method: "GET",
    path: "/v2/Services",
    operationId: "ListService",
    inputSchema: pageSchema,
    handler: async (client, args) => client.listServices(pageSchema.parse(args)),
  },
  {
    name: "create_service",
    description: "Create an IP Messaging service.",
    method: "POST",
    path: "/v2/Services",
    operationId: "CreateService",
    inputSchema: createServiceSchema,
    handler: async (client, args) => client.createService(createServiceSchema.parse(args)),
  },
  {
    name: "list_binding",
    description: "List push bindings of a service, optionally filtered by binding type or identity.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Bindings",
    operationId: "ListBinding",
    inputSchema: z
      .object({ ServiceSid: sid, BindingType: bindingTypeList, Identity: identityList, ...pageQuery })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ...query } = z
        .object({ ServiceSid: sid, BindingType: bindingTypeList, Identity: identityList, ...pageQuery })
        .strict()
        .parse(args);
      return client.listBindings(ServiceSid, query);
    },
  },
  {
    name: "delete_binding",
    description: "Delete a service binding.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Bindings/{Sid}",
    operationId: "DeleteBinding",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.deleteBinding(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "fetch_binding",
    description: "Fetch a service binding.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Bindings/{Sid}",
    operationId: "FetchBinding",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.fetchBinding(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "list_channel",
    description: "List channels of a service, optionally filtered by channel type.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels",
    operationId: "ListChannel",
    inputSchema: z.object({ ServiceSid: sid, Type: channelTypeList, ...pageQuery }).strict(),
    handler: async (client, args) => {
      const { ServiceSid, ...query } = z
        .object({ ServiceSid: sid, Type: channelTypeList, ...pageQuery })
        .strict()
        .parse(args);
      return client.listChannels(ServiceSid, query);
    },
  },
  {
    name: "create_channel",
    description: "Create a channel in a service. Optionally pass the X-Twilio-Webhook-Enabled header.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels",
    operationId: "CreateChannel",
    inputSchema: z.object({ ServiceSid: sid, ...webhookHeader, ...createChannelSchema.shape }).strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ...webhookHeader, ...createChannelSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.createChannel(
        ServiceSid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "list_invite",
    description: "List invites of a channel, optionally filtered by identity.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "ListInvite",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Identity: identityList, ...pageQuery })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...query } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Identity: identityList, ...pageQuery })
        .strict()
        .parse(args);
      return client.listInvites(ServiceSid, ChannelSid, query);
    },
  },
  {
    name: "create_invite",
    description: "Invite an identity to a channel with an optional role.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "CreateInvite",
    inputSchema: z.object({ ServiceSid: sid, ChannelSid: channelSid, ...createInviteSchema.shape }).strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...form } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, ...createInviteSchema.shape })
        .strict()
        .parse(args);
      return client.createInvite(ServiceSid, ChannelSid, form);
    },
  },
  {
    name: "delete_invite",
    description: "Delete a channel invite.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "DeleteInvite",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.deleteInvite(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "fetch_invite",
    description: "Fetch a channel invite.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "FetchInvite",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.fetchInvite(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "list_member",
    description: "List members of a channel, optionally filtered by identity.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "ListMember",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Identity: identityList, ...pageQuery })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...query } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Identity: identityList, ...pageQuery })
        .strict()
        .parse(args);
      return client.listMembers(ServiceSid, ChannelSid, query);
    },
  },
  {
    name: "create_member",
    description: "Add a member to a channel.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "CreateMember",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, ...webhookHeader, ...createMemberSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, ...webhookHeader, ...createMemberSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, ChannelSid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.createMember(
        ServiceSid,
        ChannelSid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "delete_member",
    description: "Remove a member from a channel.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "DeleteMember",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...webhookHeader })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...webhookHeader })
        .strict()
        .parse(args);
      const header = parsed["X-Twilio-Webhook-Enabled"];
      return client.deleteMember(
        parsed.ServiceSid,
        parsed.ChannelSid,
        parsed.Sid,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "fetch_member",
    description: "Fetch a channel member.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "FetchMember",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.fetchMember(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "update_member",
    description: "Update a channel member.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "UpdateMember",
    inputSchema: z
      .object({
        ServiceSid: sid,
        ChannelSid: channelSid,
        Sid: sid,
        ...webhookHeader,
        ...updateMemberSchema.shape,
      })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({
          ServiceSid: sid,
          ChannelSid: channelSid,
          Sid: sid,
          ...webhookHeader,
          ...updateMemberSchema.shape,
        })
        .strict()
        .parse(args);
      const { ServiceSid, ChannelSid, Sid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.updateMember(
        ServiceSid,
        ChannelSid,
        Sid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "list_message",
    description: "List messages of a channel in ascending or descending order.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "ListMessage",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Order: messageOrder.optional(), ...pageQuery })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...query } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Order: messageOrder.optional(), ...pageQuery })
        .strict()
        .parse(args);
      return client.listMessages(ServiceSid, ChannelSid, query);
    },
  },
  {
    name: "create_message",
    description: "Send a message to a channel.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "CreateMessage",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, ...webhookHeader, ...createMessageSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, ...webhookHeader, ...createMessageSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, ChannelSid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.createMessage(
        ServiceSid,
        ChannelSid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "delete_message",
    description: "Delete a channel message.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "DeleteMessage",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...webhookHeader })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...webhookHeader })
        .strict()
        .parse(args);
      const header = parsed["X-Twilio-Webhook-Enabled"];
      return client.deleteMessage(
        parsed.ServiceSid,
        parsed.ChannelSid,
        parsed.Sid,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "fetch_message",
    description: "Fetch a channel message.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "FetchMessage",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.fetchMessage(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "update_message",
    description: "Update a channel message body or attributes.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "UpdateMessage",
    inputSchema: z
      .object({
        ServiceSid: sid,
        ChannelSid: channelSid,
        Sid: sid,
        ...webhookHeader,
        ...updateMessageSchema.shape,
      })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({
          ServiceSid: sid,
          ChannelSid: channelSid,
          Sid: sid,
          ...webhookHeader,
          ...updateMessageSchema.shape,
        })
        .strict()
        .parse(args);
      const { ServiceSid, ChannelSid, Sid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.updateMessage(
        ServiceSid,
        ChannelSid,
        Sid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "list_channel_webhook",
    description: "List webhooks configured on a channel.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    operationId: "ListChannelWebhook",
    inputSchema: channelListSchema,
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...query } = channelListSchema.parse(args);
      return client.listChannelWebhooks(ServiceSid, ChannelSid, query);
    },
  },
  {
    name: "create_channel_webhook",
    description: "Create a webhook on a channel.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    operationId: "CreateChannelWebhook",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, ...createChannelWebhookSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, ...form } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, ...createChannelWebhookSchema.shape })
        .strict()
        .parse(args);
      return client.createChannelWebhook(ServiceSid, ChannelSid, form);
    },
  },
  {
    name: "delete_channel_webhook",
    description: "Delete a channel webhook.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "DeleteChannelWebhook",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.deleteChannelWebhook(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "fetch_channel_webhook",
    description: "Fetch a channel webhook.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "FetchChannelWebhook",
    inputSchema: channelResourceSchema,
    handler: async (client, args) => {
      const parsed = channelResourceSchema.parse(args);
      return client.fetchChannelWebhook(parsed.ServiceSid, parsed.ChannelSid, parsed.Sid);
    },
  },
  {
    name: "update_channel_webhook",
    description: "Update a channel webhook configuration.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "UpdateChannelWebhook",
    inputSchema: z
      .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...updateChannelWebhookSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, ChannelSid, Sid, ...form } = z
        .object({ ServiceSid: sid, ChannelSid: channelSid, Sid: sid, ...updateChannelWebhookSchema.shape })
        .strict()
        .parse(args);
      return client.updateChannelWebhook(ServiceSid, ChannelSid, Sid, form);
    },
  },
  {
    name: "delete_channel",
    description: "Delete a channel from a service.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    operationId: "DeleteChannel",
    inputSchema: z.object({ ServiceSid: sid, Sid: sid, ...webhookHeader }).strict(),
    handler: async (client, args) => {
      const parsed = z.object({ ServiceSid: sid, Sid: sid, ...webhookHeader }).strict().parse(args);
      const header = parsed["X-Twilio-Webhook-Enabled"];
      return client.deleteChannel(
        parsed.ServiceSid,
        parsed.Sid,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "fetch_channel",
    description: "Fetch a channel from a service.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    operationId: "FetchChannel",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.fetchChannel(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "update_channel",
    description: "Update a channel's friendly name, unique name or attributes.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    operationId: "UpdateChannel",
    inputSchema: z
      .object({ ServiceSid: sid, Sid: sid, ...webhookHeader, ...updateChannelSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, Sid: sid, ...webhookHeader, ...updateChannelSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, Sid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.updateChannel(
        ServiceSid,
        Sid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "list_role",
    description: "List roles of a service.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Roles",
    operationId: "ListRole",
    inputSchema: serviceListSchema,
    handler: async (client, args) => {
      const { ServiceSid, ...query } = serviceListSchema.parse(args);
      return client.listRoles(ServiceSid, query);
    },
  },
  {
    name: "create_role",
    description: "Create a role in a service with a set of permissions.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Roles",
    operationId: "CreateRole",
    inputSchema: z.object({ ServiceSid: sid, ...createRoleSchema.shape }).strict(),
    handler: async (client, args) => {
      const { ServiceSid, ...form } = z
        .object({ ServiceSid: sid, ...createRoleSchema.shape })
        .strict()
        .parse(args);
      return client.createRole(ServiceSid, form);
    },
  },
  {
    name: "delete_role",
    description: "Delete a role from a service.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    operationId: "DeleteRole",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.deleteRole(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "fetch_role",
    description: "Fetch a role from a service.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    operationId: "FetchRole",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.fetchRole(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "update_role",
    description: "Replace the permissions of a role.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    operationId: "UpdateRole",
    inputSchema: z.object({ ServiceSid: sid, Sid: sid, ...updateRoleSchema.shape }).strict(),
    handler: async (client, args) => {
      const { ServiceSid, Sid, ...form } = z
        .object({ ServiceSid: sid, Sid: sid, ...updateRoleSchema.shape })
        .strict()
        .parse(args);
      return client.updateRole(ServiceSid, Sid, form);
    },
  },
  {
    name: "list_user",
    description: "List users of a service.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users",
    operationId: "ListUser",
    inputSchema: serviceListSchema,
    handler: async (client, args) => {
      const { ServiceSid, ...query } = serviceListSchema.parse(args);
      return client.listUsers(ServiceSid, query);
    },
  },
  {
    name: "create_user",
    description: "Create a user in a service.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users",
    operationId: "CreateUser",
    inputSchema: z
      .object({ ServiceSid: sid, ...webhookHeader, ...createUserSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, ...webhookHeader, ...createUserSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.createUser(
        ServiceSid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "delete_user",
    description: "Delete a user from a service.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    operationId: "DeleteUser",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.deleteUser(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "fetch_user",
    description: "Fetch a user from a service.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    operationId: "FetchUser",
    inputSchema: serviceSidResourceSchema,
    handler: async (client, args) => {
      const parsed = serviceSidResourceSchema.parse(args);
      return client.fetchUser(parsed.ServiceSid, parsed.Sid);
    },
  },
  {
    name: "update_user",
    description: "Update a user's friendly name, attributes or role.",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    operationId: "UpdateUser",
    inputSchema: z
      .object({ ServiceSid: sid, Sid: sid, ...webhookHeader, ...updateUserSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const parsed = z
        .object({ ServiceSid: sid, Sid: sid, ...webhookHeader, ...updateUserSchema.shape })
        .strict()
        .parse(args);
      const { ServiceSid, Sid, "X-Twilio-Webhook-Enabled": header, ...form } = parsed;
      return client.updateUser(
        ServiceSid,
        Sid,
        form,
        header ? { headers: { "X-Twilio-Webhook-Enabled": header } } : {},
      );
    },
  },
  {
    name: "list_user_binding",
    description: "List bindings of a user, optionally filtered by binding type.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings",
    operationId: "ListUserBinding",
    inputSchema: z
      .object({ ServiceSid: sid, UserSid: sid, BindingType: bindingTypeList, ...pageQuery })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, UserSid, ...query } = z
        .object({ ServiceSid: sid, UserSid: sid, BindingType: bindingTypeList, ...pageQuery })
        .strict()
        .parse(args);
      return client.listUserBindings(ServiceSid, UserSid, query);
    },
  },
  {
    name: "delete_user_binding",
    description: "Delete a user binding.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    operationId: "DeleteUserBinding",
    inputSchema: userResourceSchema,
    handler: async (client, args) => {
      const parsed = userResourceSchema.parse(args);
      return client.deleteUserBinding(parsed.ServiceSid, parsed.UserSid, parsed.Sid);
    },
  },
  {
    name: "fetch_user_binding",
    description: "Fetch a user binding.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    operationId: "FetchUserBinding",
    inputSchema: userResourceSchema,
    handler: async (client, args) => {
      const parsed = userResourceSchema.parse(args);
      return client.fetchUserBinding(parsed.ServiceSid, parsed.UserSid, parsed.Sid);
    },
  },
  {
    name: "list_user_channel",
    description: "List channels a user participates in.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels",
    operationId: "ListUserChannel",
    inputSchema: z.object({ ServiceSid: sid, UserSid: sid, ...pageQuery }).strict(),
    handler: async (client, args) => {
      const { ServiceSid, UserSid, ...query } = z
        .object({ ServiceSid: sid, UserSid: sid, ...pageQuery })
        .strict()
        .parse(args);
      return client.listUserChannels(ServiceSid, UserSid, query);
    },
  },
  {
    name: "delete_user_channel",
    description: "Remove a user from a channel.",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "DeleteUserChannel",
    inputSchema: userChannelSchema,
    handler: async (client, args) => {
      const parsed = userChannelSchema.parse(args);
      return client.deleteUserChannel(parsed.ServiceSid, parsed.UserSid, parsed.ChannelSid);
    },
  },
  {
    name: "fetch_user_channel",
    description: "Fetch a user's channel membership.",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "FetchUserChannel",
    inputSchema: userChannelSchema,
    handler: async (client, args) => {
      const parsed = userChannelSchema.parse(args);
      return client.fetchUserChannel(parsed.ServiceSid, parsed.UserSid, parsed.ChannelSid);
    },
  },
  {
    name: "update_user_channel",
    description: "Update a user's channel membership (consumption index, notification level).",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "UpdateUserChannel",
    inputSchema: z
      .object({ ServiceSid: sid, UserSid: sid, ChannelSid: channelSid, ...updateUserChannelSchema.shape })
      .strict(),
    handler: async (client, args) => {
      const { ServiceSid, UserSid, ChannelSid, ...form } = z
        .object({ ServiceSid: sid, UserSid: sid, ChannelSid: channelSid, ...updateUserChannelSchema.shape })
        .strict()
        .parse(args);
      return client.updateUserChannel(ServiceSid, UserSid, ChannelSid, form);
    },
  },
  {
    name: "delete_service",
    description: "Delete an IP Messaging service.",
    method: "DELETE",
    path: "/v2/Services/{Sid}",
    operationId: "DeleteService",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: async (client, args) => client.deleteService(z.object({ Sid: sid }).strict().parse(args).Sid),
  },
  {
    name: "fetch_service",
    description: "Fetch an IP Messaging service.",
    method: "GET",
    path: "/v2/Services/{Sid}",
    operationId: "FetchService",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: async (client, args) => client.fetchService(z.object({ Sid: sid }).strict().parse(args).Sid),
  },
  {
    name: "update_service",
    description: "Update an IP Messaging service configuration.",
    method: "POST",
    path: "/v2/Services/{Sid}",
    operationId: "UpdateService",
    inputSchema: z.object({ Sid: sid, ...updateServiceSchema.shape }).strict(),
    handler: async (client, args) => {
      const { Sid, ...form } = z.object({ Sid: sid, ...updateServiceSchema.shape }).strict().parse(args);
      return client.updateService(Sid, form);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: IpMessagingClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name.slice(0, 128)}`);
  }
  assertSafeArgs(args);
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: IpMessagingClient = new IpMessagingClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
