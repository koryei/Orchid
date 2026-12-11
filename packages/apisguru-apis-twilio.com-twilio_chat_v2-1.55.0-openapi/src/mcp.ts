import { z } from "zod";
import { ApiError, TwilioChatClient, type FormBody, type PathValue, type QueryInput } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Chat v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const text = z.string();
const dateTime = z.string().describe("ISO 8601 timestamp");

const sidSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:@+-]*$/, "must be a resource SID, unique name or identity")
  .describe("Resource SID, unique name or identity");

const pageShape = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("Resources per page (max 1000)"),
  Page: z.number().int().min(0).optional().describe("Page index for client state"),
  PageToken: z.string().optional().describe("Page token provided by the API"),
};

const bindingTypeShape = {
  BindingType: z.array(z.enum(["gcm", "apn", "fcm"])).optional().describe("Push technology filter"),
};

const identityFilterShape = {
  Identity: z.array(z.string()).optional().describe("User identity values to filter on"),
};

const channelTypeShape = {
  Type: z.array(z.enum(["public", "private"])).optional().describe("Channel visibility filter"),
};

const messageOrderShape = {
  Order: z.enum(["asc", "desc"]).optional().describe("Sort order of returned messages"),
};

const webhookHeaderShape = {
  "X-Twilio-Webhook-Enabled": z.enum(["true", "false"]).optional().describe("Twilio webhook header"),
};

const credentialForm = {
  ApiKey: text.optional().describe("[GCM only] API key of the project"),
  Certificate: text.optional().describe("[APN only] URL encoded certificate"),
  FriendlyName: text.optional().describe("Descriptive name, up to 64 characters"),
  PrivateKey: text.optional().describe("[APN only] URL encoded private key"),
  Sandbox: z.boolean().optional().describe("[APN only] send to sandbox APNs"),
  Secret: text.optional().describe("[FCM only] server key of the project"),
};

const credentialCreateForm = {
  ...credentialForm,
  Type: z.enum(["gcm", "apn", "fcm"]).describe("Push-notification service type"),
};

const serviceCreateForm = {
  FriendlyName: text.min(1).describe("Descriptive string for the new Service"),
};

const serviceUpdateForm = {
  ConsumptionReportInterval: z.number().int().optional(),
  DefaultChannelCreatorRoleSid: text.optional(),
  DefaultChannelRoleSid: text.optional(),
  DefaultServiceRoleSid: text.optional(),
  FriendlyName: text.optional(),
  "Limits.ChannelMembers": z.number().int().min(0).max(1000).optional(),
  "Limits.UserChannels": z.number().int().min(0).max(1000).optional(),
  "Media.CompatibilityMessage": text.optional(),
  "Notifications.AddedToChannel.Enabled": z.boolean().optional(),
  "Notifications.AddedToChannel.Sound": text.optional(),
  "Notifications.AddedToChannel.Template": text.optional(),
  "Notifications.InvitedToChannel.Enabled": z.boolean().optional(),
  "Notifications.InvitedToChannel.Sound": text.optional(),
  "Notifications.InvitedToChannel.Template": text.optional(),
  "Notifications.LogEnabled": z.boolean().optional(),
  "Notifications.NewMessage.BadgeCountEnabled": z.boolean().optional(),
  "Notifications.NewMessage.Enabled": z.boolean().optional(),
  "Notifications.NewMessage.Sound": text.optional(),
  "Notifications.NewMessage.Template": text.optional(),
  "Notifications.RemovedFromChannel.Enabled": z.boolean().optional(),
  "Notifications.RemovedFromChannel.Sound": text.optional(),
  "Notifications.RemovedFromChannel.Template": text.optional(),
  PostWebhookRetryCount: z.number().int().optional(),
  PostWebhookUrl: text.optional(),
  PreWebhookRetryCount: z.number().int().optional(),
  PreWebhookUrl: text.optional(),
  ReachabilityEnabled: z.boolean().optional(),
  ReadStatusEnabled: z.boolean().optional(),
  TypingIndicatorTimeout: z.number().int().optional(),
  WebhookFilters: z.array(text).optional(),
  WebhookMethod: z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]).optional(),
};

const channelCreateForm = {
  Attributes: text.optional().describe("JSON string of application-specific data"),
  CreatedBy: text.optional().describe("Identity of the creating User"),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  FriendlyName: text.optional(),
  Type: z.enum(["public", "private"]).optional(),
  UniqueName: text.optional(),
};

const channelUpdateForm = {
  Attributes: text.optional(),
  CreatedBy: text.optional(),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  FriendlyName: text.optional(),
  UniqueName: text.optional(),
};

const inviteCreateForm = {
  Identity: text.min(1).describe("Identity of the invited User"),
  RoleSid: text.optional().describe("Role assigned to the new member"),
};

const memberCreateForm = {
  Attributes: text.optional(),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  Identity: text.min(1).describe("Identity of the User joining the Channel"),
  LastConsumedMessageIndex: z.number().int().nullable().optional(),
  LastConsumptionTimestamp: dateTime.optional(),
  RoleSid: text.optional(),
};

const memberUpdateForm = {
  Attributes: text.optional(),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  LastConsumedMessageIndex: z.number().int().nullable().optional(),
  LastConsumptionTimestamp: dateTime.optional(),
  RoleSid: text.optional(),
};

const messageCreateForm = {
  Attributes: text.optional(),
  Body: text.optional().describe("Message content"),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  From: text.optional().describe("Identity of the message author"),
  LastUpdatedBy: text.optional(),
  MediaSid: text.optional().describe("SID of the Media to attach"),
};

const messageUpdateForm = {
  Attributes: text.optional(),
  Body: text.optional(),
  DateCreated: dateTime.optional(),
  DateUpdated: dateTime.optional(),
  From: text.optional(),
  LastUpdatedBy: text.optional(),
};

const webhookConfigForm = {
  "Configuration.Filters": z.array(text).optional(),
  "Configuration.FlowSid": text.optional(),
  "Configuration.Method": z.enum(["GET", "POST"]).optional(),
  "Configuration.RetryCount": z.number().int().min(0).max(3).optional(),
  "Configuration.Triggers": z.array(text).optional(),
  "Configuration.Url": text.optional(),
};

const webhookCreateForm = {
  ...webhookConfigForm,
  Type: z.enum(["webhook", "trigger", "studio"]).describe("Type of webhook"),
};

const roleCreateForm = {
  FriendlyName: text.min(1).describe("Descriptive name of the role"),
  Permission: z.array(text).min(1).describe("Permissions granted to the role"),
  Type: z.enum(["channel", "deployment"]).describe("Type of role"),
};

const roleUpdateForm = {
  Permission: z.array(text).describe("Replacement permission list"),
};

const userCreateForm = {
  Attributes: text.optional(),
  FriendlyName: text.optional(),
  Identity: text.min(1).describe("Unique identity of the User within the Service"),
  RoleSid: text.optional(),
};

const userUpdateForm = {
  Attributes: text.optional(),
  FriendlyName: text.optional(),
  RoleSid: text.optional(),
};

const userChannelUpdateForm = {
  LastConsumedMessageIndex: z.number().int().nullable().optional(),
  LastConsumptionTimestamp: dateTime.optional(),
  NotificationLevel: z.enum(["default", "muted"]).optional(),
};

interface OperationDef {
  readonly name: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly query?: z.ZodRawShape;
  readonly form?: z.ZodRawShape;
  readonly header?: z.ZodRawShape;
}

/** Every operation of the OpenAPI document, in document order. */
const OPERATIONS: readonly OperationDef[] = [
  {
    name: "list_credential",
    operationId: "ListCredential",
    method: "GET",
    path: "/v2/Credentials",
    description: "List the push-notification credentials of the account (GET /v2/Credentials).",
    query: pageShape,
  },
  {
    name: "create_credential",
    operationId: "CreateCredential",
    method: "POST",
    path: "/v2/Credentials",
    description: "Create a push-notification credential for GCM, FCM or APN (POST /v2/Credentials).",
    form: credentialCreateForm,
  },
  {
    name: "delete_credential",
    operationId: "DeleteCredential",
    method: "DELETE",
    path: "/v2/Credentials/{Sid}",
    description: "Delete a push-notification credential by SID (DELETE /v2/Credentials/{Sid}).",
  },
  {
    name: "fetch_credential",
    operationId: "FetchCredential",
    method: "GET",
    path: "/v2/Credentials/{Sid}",
    description: "Fetch one push-notification credential by SID (GET /v2/Credentials/{Sid}).",
  },
  {
    name: "update_credential",
    operationId: "UpdateCredential",
    method: "POST",
    path: "/v2/Credentials/{Sid}",
    description: "Update a push-notification credential by SID (POST /v2/Credentials/{Sid}).",
    form: credentialForm,
  },
  {
    name: "list_service",
    operationId: "ListService",
    method: "GET",
    path: "/v2/Services",
    description: "List the chat Services of the account, the top level scope of all chat resources (GET /v2/Services).",
    query: pageShape,
  },
  {
    name: "create_service",
    operationId: "CreateService",
    method: "POST",
    path: "/v2/Services",
    description: "Create a chat Service that scopes channels, roles, users and bindings (POST /v2/Services).",
    form: serviceCreateForm,
  },
  {
    name: "list_binding",
    operationId: "ListBinding",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Bindings",
    description: "List the push bindings of a Service, optionally filtered by push type or identity (GET /v2/Services/{ServiceSid}/Bindings).",
    query: { ...bindingTypeShape, ...identityFilterShape, ...pageShape },
  },
  {
    name: "delete_binding",
    operationId: "DeleteBinding",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Bindings/{Sid}",
    description: "Delete a push binding from a Service (DELETE /v2/Services/{ServiceSid}/Bindings/{Sid}).",
  },
  {
    name: "fetch_binding",
    operationId: "FetchBinding",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Bindings/{Sid}",
    description: "Fetch one push binding of a Service (GET /v2/Services/{ServiceSid}/Bindings/{Sid}).",
  },
  {
    name: "list_channel",
    operationId: "ListChannel",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels",
    description: "List the Channels (chat rooms) of a Service, optionally filtered by visibility (GET /v2/Services/{ServiceSid}/Channels).",
    query: { ...channelTypeShape, ...pageShape },
  },
  {
    name: "create_channel",
    operationId: "CreateChannel",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels",
    description: "Create a Channel inside a Service (POST /v2/Services/{ServiceSid}/Channels).",
    form: channelCreateForm,
    header: webhookHeaderShape,
  },
  {
    name: "list_invite",
    operationId: "ListInvite",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    description: "List the pending invitations of a Channel (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites).",
    query: { ...identityFilterShape, ...pageShape },
  },
  {
    name: "create_invite",
    operationId: "CreateInvite",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    description: "Invite a User to a Channel (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites).",
    form: inviteCreateForm,
  },
  {
    name: "delete_invite",
    operationId: "DeleteInvite",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    description: "Delete a pending Channel invitation (DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}).",
  },
  {
    name: "fetch_invite",
    operationId: "FetchInvite",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    description: "Fetch one Channel invitation (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}).",
  },
  {
    name: "list_member",
    operationId: "ListMember",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    description: "List the Members joined to a Channel (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members).",
    query: { ...identityFilterShape, ...pageShape },
  },
  {
    name: "create_member",
    operationId: "CreateMember",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    description: "Join a User to a Channel as Member (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members).",
    form: memberCreateForm,
    header: webhookHeaderShape,
  },
  {
    name: "delete_member",
    operationId: "DeleteMember",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    description: "Remove a Member from a Channel (DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}).",
    header: webhookHeaderShape,
  },
  {
    name: "fetch_member",
    operationId: "FetchMember",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    description: "Fetch one Channel Member by SID or identity (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}).",
  },
  {
    name: "update_member",
    operationId: "UpdateMember",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    description: "Update a Channel Member, for example its role or last consumed message index (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}).",
    form: memberUpdateForm,
    header: webhookHeaderShape,
  },
  {
    name: "list_message",
    operationId: "ListMessage",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    description: "List the Messages of a Channel in ascending or descending order (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages).",
    query: { ...messageOrderShape, ...pageShape },
  },
  {
    name: "create_message",
    operationId: "CreateMessage",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    description: "Send a Message into a Channel (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages).",
    form: messageCreateForm,
    header: webhookHeaderShape,
  },
  {
    name: "delete_message",
    operationId: "DeleteMessage",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    description: "Delete a Message from a Channel (DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}).",
    header: webhookHeaderShape,
  },
  {
    name: "fetch_message",
    operationId: "FetchMessage",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    description: "Fetch one Message of a Channel (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}).",
  },
  {
    name: "update_message",
    operationId: "UpdateMessage",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    description: "Update the body or attributes of a Message (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}).",
    form: messageUpdateForm,
    header: webhookHeaderShape,
  },
  {
    name: "list_channel_webhook",
    operationId: "ListChannelWebhook",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    description: "List the Webhooks configured on a Channel (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks).",
    query: pageShape,
  },
  {
    name: "create_channel_webhook",
    operationId: "CreateChannelWebhook",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    description: "Create a Webhook on a Channel (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks).",
    form: webhookCreateForm,
  },
  {
    name: "delete_channel_webhook",
    operationId: "DeleteChannelWebhook",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    description: "Delete a Channel Webhook (DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}).",
  },
  {
    name: "fetch_channel_webhook",
    operationId: "FetchChannelWebhook",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    description: "Fetch one Channel Webhook (GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}).",
  },
  {
    name: "update_channel_webhook",
    operationId: "UpdateChannelWebhook",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    description: "Update the configuration of a Channel Webhook (POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}).",
    form: webhookConfigForm,
  },
  {
    name: "delete_channel",
    operationId: "DeleteChannel",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    description: "Delete a Channel from a Service (DELETE /v2/Services/{ServiceSid}/Channels/{Sid}).",
    header: webhookHeaderShape,
  },
  {
    name: "fetch_channel",
    operationId: "FetchChannel",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    description: "Fetch one Channel by SID or unique name (GET /v2/Services/{ServiceSid}/Channels/{Sid}).",
  },
  {
    name: "update_channel",
    operationId: "UpdateChannel",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{Sid}",
    description: "Update a Channel's friendly name, unique name or attributes (POST /v2/Services/{ServiceSid}/Channels/{Sid}).",
    form: channelUpdateForm,
    header: webhookHeaderShape,
  },
  {
    name: "list_role",
    operationId: "ListRole",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Roles",
    description: "List the Roles of a Service (GET /v2/Services/{ServiceSid}/Roles).",
    query: pageShape,
  },
  {
    name: "create_role",
    operationId: "CreateRole",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Roles",
    description: "Create a Role granting permissions to channel or deployment principals (POST /v2/Services/{ServiceSid}/Roles).",
    form: roleCreateForm,
  },
  {
    name: "delete_role",
    operationId: "DeleteRole",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    description: "Delete a Role from a Service (DELETE /v2/Services/{ServiceSid}/Roles/{Sid}).",
  },
  {
    name: "fetch_role",
    operationId: "FetchRole",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    description: "Fetch one Role of a Service (GET /v2/Services/{ServiceSid}/Roles/{Sid}).",
  },
  {
    name: "update_role",
    operationId: "UpdateRole",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Roles/{Sid}",
    description: "Replace the permissions of a Role (POST /v2/Services/{ServiceSid}/Roles/{Sid}).",
    form: roleUpdateForm,
  },
  {
    name: "list_user",
    operationId: "ListUser",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users",
    description: "List the Users of a Service (GET /v2/Services/{ServiceSid}/Users).",
    query: pageShape,
  },
  {
    name: "create_user",
    operationId: "CreateUser",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users",
    description: "Create a User inside a Service (POST /v2/Services/{ServiceSid}/Users).",
    form: userCreateForm,
    header: webhookHeaderShape,
  },
  {
    name: "delete_user",
    operationId: "DeleteUser",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    description: "Delete a User from a Service by SID or identity (DELETE /v2/Services/{ServiceSid}/Users/{Sid}).",
  },
  {
    name: "fetch_user",
    operationId: "FetchUser",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    description: "Fetch one User by SID or identity (GET /v2/Services/{ServiceSid}/Users/{Sid}).",
  },
  {
    name: "update_user",
    operationId: "UpdateUser",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users/{Sid}",
    description: "Update a User's friendly name, attributes or role (POST /v2/Services/{ServiceSid}/Users/{Sid}).",
    form: userUpdateForm,
    header: webhookHeaderShape,
  },
  {
    name: "list_user_binding",
    operationId: "ListUserBinding",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings",
    description: "List the push bindings of one User (GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings).",
    query: { ...bindingTypeShape, ...pageShape },
  },
  {
    name: "delete_user_binding",
    operationId: "DeleteUserBinding",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    description: "Delete a push binding of one User (DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}).",
  },
  {
    name: "fetch_user_binding",
    operationId: "FetchUserBinding",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    description: "Fetch one push binding of a User (GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}).",
  },
  {
    name: "list_user_channel",
    operationId: "ListUserChannel",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels",
    description: "List all Channels of one User (GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels).",
    query: pageShape,
  },
  {
    name: "delete_user_channel",
    operationId: "DeleteUserChannel",
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    description: "Remove a User from a Channel (DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}).",
    header: webhookHeaderShape,
  },
  {
    name: "fetch_user_channel",
    operationId: "FetchUserChannel",
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    description: "Fetch one User Channel membership (GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}).",
  },
  {
    name: "update_user_channel",
    operationId: "UpdateUserChannel",
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    description: "Update the notification level or read horizon of a User Channel (POST /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}).",
    form: userChannelUpdateForm,
  },
  {
    name: "delete_service",
    operationId: "DeleteService",
    method: "DELETE",
    path: "/v2/Services/{Sid}",
    description: "Delete a chat Service (DELETE /v2/Services/{Sid}).",
  },
  {
    name: "fetch_service",
    operationId: "FetchService",
    method: "GET",
    path: "/v2/Services/{Sid}",
    description: "Fetch one chat Service (GET /v2/Services/{Sid}).",
  },
  {
    name: "update_service",
    operationId: "UpdateService",
    method: "POST",
    path: "/v2/Services/{Sid}",
    description: "Update a chat Service's limits, webhooks, notifications and media settings (POST /v2/Services/{Sid}).",
    form: serviceUpdateForm,
  },
];

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const serialized = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: serialized }] };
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

function pathKeys(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

function buildTool(client: TwilioChatClient, def: OperationDef): McpTool {
  const keys = pathKeys(def.path);
  const shape: z.ZodRawShape = {};
  for (const key of keys) {
    shape[key] = sidSchema;
  }
  const queryKeys = Object.keys(def.query ?? {});
  const formKeys = Object.keys(def.form ?? {});
  const headerKeys = Object.keys(def.header ?? {});
  for (const key of queryKeys) shape[key] = (def.query ?? {})[key] as z.ZodTypeAny;
  for (const key of formKeys) shape[key] = (def.form ?? {})[key] as z.ZodTypeAny;
  for (const key of headerKeys) shape[key] = (def.header ?? {})[key] as z.ZodTypeAny;

  const schema = z.object(shape).strict();

  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const values = parsed as Record<string, unknown>;
        const pathParams: Record<string, PathValue> = {};
        for (const key of keys) {
          pathParams[key] = String(values[key]);
        }
        const query: Record<string, unknown> = {};
        for (const key of queryKeys) {
          if (values[key] !== undefined) query[key] = values[key];
        }
        const form: Record<string, unknown> = {};
        for (const key of formKeys) {
          if (values[key] !== undefined) form[key] = values[key];
        }
        const header: Record<string, string> = {};
        for (const key of headerKeys) {
          if (values[key] !== undefined) header[key] = String(values[key]);
        }
        return client.request<unknown>(def.method, def.path, {
          pathParams,
          query: query as QueryInput,
          form: form as FormBody,
          header,
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TwilioChatClient): readonly McpTool[] {
  return OPERATIONS.map((def) => buildTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TwilioChatClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TwilioChatClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TwilioChatClient());

/** Maximum accepted length of one MCP string argument. */
const MCP_MAX_STRING = 8192;
/** Maximum accepted nesting depth of MCP arguments. */
const MCP_MAX_DEPTH = 6;
/** Maximum accepted number of values in MCP arguments. */
const MCP_MAX_NODES = 500;
/** Maximum accepted length of one MCP array argument. */
const MCP_MAX_ARRAY = 200;
/** Keys that would pollute a prototype if copied into a request map. */
const MCP_UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Remove credentials from text that is about to leave the process (tool
 * output, error messages, logs). Never echoes the matched secret back.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/Basic\s+[A-Za-z0-9+/=]+/g, "Basic [REDACTED]")
    .replace(/(\b(?:auth[_-]?token|api[_-]?key|secret|password)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/**
 * Reject oversized, over-nested or prototype-polluting MCP arguments before
 * they reach a Zod schema, the SDK or the network.
 */
export function assertSafeMcpInput(value: unknown, depth = 0, budget = { nodes: MCP_MAX_NODES }): void {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("MCP input exceeds the maximum allowed size");
  }
  if (depth > MCP_MAX_DEPTH) {
    throw new Error("MCP input exceeds the maximum allowed depth");
  }
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string") {
    if (value.length > MCP_MAX_STRING) {
      throw new Error("MCP input string too long");
    }
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error("MCP input number must be finite");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MCP_MAX_ARRAY) {
      throw new Error("MCP input array too long");
    }
    for (const item of value) {
      assertSafeMcpInput(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (MCP_UNSAFE_KEYS.has(key) || /[\r\n\0]/.test(key)) {
        throw new Error(`Unsafe MCP input key rejected: ${key.replace(/[^\w$]/g, "?")}`);
      }
      assertSafeMcpInput(record[key], depth + 1, budget);
    }
    return;
  }
  throw new Error("Unsupported MCP input value");
}

/**
 * Semantic MCP server hardened against hostile input: arguments are size,
 * depth and prototype checked, and every outgoing text block is redacted.
 */
export function createSecureMcpServer(client: TwilioChatClient): McpServer {
  const inner = createMcpServer(client);
  const callTool = async (name: string, input: unknown): Promise<McpToolResult> => {
    try {
      assertSafeMcpInput(input);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid MCP input";
      return { content: [{ type: "text", text: redactSecrets(message) }], isError: true };
    }
    const result = await inner.callTool(name, input);
    const content = result.content.map((entry) => ({ type: entry.type, text: redactSecrets(entry.text) }));
    return result.isError === true ? { content, isError: true } : { content };
  };
  return {
    name: inner.name,
    version: inner.version,
    tools: inner.tools,
    listTools: () => inner.listTools(),
    callTool,
  };
}

/** Default hardened server instance (100% of OpenAPI operations). */
export const SECURE_MCP_SERVER: McpServer = createSecureMcpServer(new TwilioChatClient());
