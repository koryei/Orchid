/**
 * Semantic MCP (Model Context Protocol) server surface for the WhatsApp Business API 1.0.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link WhatsAppClient}.
 */
import { z } from "zod";
import { WhatsAppClient } from "./client";

/** A single MCP tool exposing one WhatsApp Business API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: WhatsAppClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: WhatsAppClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: WhatsAppClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const groupId = z.string().min(1).max(128).describe("WhatsApp group identifier");
const mediaId = z.string().min(1).max(128).describe("Media identifier returned by upload_media");
const messageId = z.string().min(1).max(128).describe("Message identifier from a webhook event");
const providerName = z.string().min(1).max(128).describe("Media provider name");
const username = z.string().min(1).max(128).describe("WhatsApp Business API user name");
const password = z.string().min(1).max(256).describe("User password");
const formatQuery = z.string().max(32).optional().describe("Response format, e.g. prometheus");
const waIds = z.array(z.string().min(1)).min(1).describe("WhatsApp IDs of the target participants");

const binaryText = z.string().min(1).describe("Raw certificate or media payload");
const fileInput = z.instanceof(Blob).describe("Binary file payload");

const requestCodeSchema = z
  .object({
    cc: z.string().min(1).describe("Numerical country code"),
    phone_number: z.string().min(1).describe("Phone number without country code or plus symbol"),
    method: z.enum(["sms", "voice"]).describe("How to receive the registration code"),
    cert: z.string().min(1).describe("Base64 encoded Verified Name certificate"),
    pin: z.string().min(4).max(12).optional().describe("Existing two-step verification PIN"),
  })
  .strict();

const setShardsSchema = z
  .object({
    cc: z.string().min(1).describe("Numerical country code"),
    phone_number: z.string().min(1).describe("Phone number without country code"),
    pin: z.string().min(4).max(12).describe("Two-step verification PIN"),
    shards: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8), z.literal(16), z.literal(32)]),
  })
  .strict();

const checkContactSchema = z
  .object({
    contacts: z.array(z.string().min(1)).min(1).describe("Phone numbers in any standard format"),
    blocking: z.enum(["no_wait", "wait"]).optional().describe("Wait for processing or answer immediately"),
  })
  .strict();

const contactResult = z.object({
  input: z.string().optional(),
  status: z.enum(["processing", "valid", "invalid"]).optional(),
  wa_id: z.string().optional(),
});

const groupRecord = z.object({ id: z.string().optional(), creation_time: z.number().optional() });
const groupInfo = z.object({
  subject: z.string().optional(),
  creator: z.string().optional(),
  creation_time: z.number().optional(),
  admins: z.array(z.string()).optional(),
  participants: z.array(z.string()).optional(),
});
const groupInvite = z.object({ link: z.string().optional() });

const envelopeFields = { meta: z.unknown().optional(), errors: z.array(z.unknown()).optional() };

const mediaProviderSchema = z
  .object({
    name: z.string().min(1).describe("Provider name"),
    type: z.string().min(1).describe("Provider type, e.g. www"),
    config: z
      .object({
        bearer: z.string().optional().describe("Bearer auth token"),
        basic: z.object({ username: z.string().optional(), password: z.string().optional() }).strict().optional(),
      })
      .strict(),
  })
  .strict();

const applicationSettingsSchema = z
  .object({
    callback_backoff_delay_ms: z.string().optional(),
    callback_persist: z.boolean().optional(),
    heartbeat_interval: z.number().int().optional(),
    max_callback_backoff_delay_ms: z.string().optional(),
    media: z.object({ auto_download: z.array(z.string()) }).strict().optional(),
    on_call_pager: z.string().optional(),
    pass_through: z.boolean().optional(),
    sent_status: z.boolean().optional(),
    unhealthy_interval: z.number().int().optional(),
    webhooks: z
      .object({
        url: z.string().optional(),
        max_concurrent_requests: z.union([z.literal(6), z.literal(12), z.literal(18), z.literal(24)]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const businessProfileSchema = z
  .object({
    address: z.string().max(256).describe("Business address"),
    description: z.string().max(256).describe("Business description"),
    email: z.string().max(128).describe("Contact email"),
    vertical: z.string().max(128).describe("Industry vertical"),
    websites: z.array(z.string()).max(2).describe("Up to two website URLs"),
  })
  .strict();

const sendMessageSchema = z
  .object({
    to: z.string().min(1).describe("Recipient WhatsApp ID or group ID"),
    recipient_type: z.enum(["individual", "group"]).optional(),
    type: z
      .enum(["audio", "contacts", "document", "hsm", "image", "location", "text", "video", "voice"])
      .optional()
      .describe("Message content type"),
    preview_url: z.boolean().optional().describe("Render a link preview for URLs in text messages"),
    text: z.object({ body: z.string() }).strict().optional(),
    image: z.record(z.string(), z.unknown()).optional(),
    audio: z.record(z.string(), z.unknown()).optional(),
    video: z.record(z.string(), z.unknown()).optional(),
    document: z.record(z.string(), z.unknown()).optional(),
    contacts: z.array(z.record(z.string(), z.unknown())).optional(),
    location: z
      .object({ longitude: z.string(), latitude: z.string(), name: z.string(), address: z.string() })
      .strict()
      .optional(),
    hsm: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const userRecord = z.object({ username: z.string().optional() });

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  // registration & account
  defineTool({
    name: "request_code",
    description: "Requests a registration code by SMS or voice for a phone number.",
    method: "POST",
    path: "/account",
    inputSchema: requestCodeSchema,
    handler: (input, client) => client.requestCode(input),
  }),
  defineTool({
    name: "set_shards",
    description: "Sets the number of application shards for the account.",
    method: "POST",
    path: "/account/shards",
    inputSchema: setShardsSchema,
    handler: (input, client) => client.setShards(input),
  }),
  defineTool({
    name: "register_account",
    description: "Registers the account with the code received by SMS or voice.",
    method: "POST",
    path: "/account/verify",
    inputSchema: z.object({ code: z.string().min(1).describe("Registration code") }).strict(),
    handler: (input, client) => client.registerAccount(input),
  }),
  // certificates
  defineTool({
    name: "upload_certificate",
    description: "Uploads an external client certificate as plain text.",
    method: "POST",
    path: "/certificates/external",
    inputSchema: z.object({ certificate: binaryText }).strict(),
    handler: (input, client) => client.uploadCertificate(input.certificate),
  }),
  defineTool({
    name: "download_ca_certificate",
    description: "Downloads the CA certificate used for the client certificate chain.",
    method: "GET",
    path: "/certificates/external/ca",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.downloadCaCertificate(),
  }),
  defineTool({
    name: "delete_webhook_ca_certificate",
    description: "Deletes the webhook CA certificate.",
    method: "DELETE",
    path: "/certificates/webhooks/ca",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.deleteWebhookCaCertificate(),
  }),
  defineTool({
    name: "download_webhook_ca_certificate",
    description: "Downloads the webhook CA certificate.",
    method: "GET",
    path: "/certificates/webhooks/ca",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.downloadWebhookCaCertificate(),
  }),
  defineTool({
    name: "upload_webhook_ca_certificate",
    description: "Uploads the webhook CA certificate as plain text.",
    method: "POST",
    path: "/certificates/webhooks/ca",
    inputSchema: z.object({ certificate: binaryText.optional() }).strict(),
    handler: (input, client) => client.uploadWebhookCaCertificate(input.certificate),
  }),
  // contacts
  defineTool({
    name: "check_contact",
    description: "Checks whether phone numbers are valid WhatsApp users.",
    method: "POST",
    path: "/contacts",
    inputSchema: checkContactSchema,
    handler: (input, client) => client.checkContact(input),
  }),
  // groups
  defineTool({
    name: "get_all_groups",
    description: "Lists every group the account belongs to.",
    method: "GET",
    path: "/groups",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getAllGroups(),
  }),
  defineTool({
    name: "create_group",
    description: "Creates a group with the given subject.",
    method: "POST",
    path: "/groups",
    inputSchema: z.object({ subject: z.string().min(1).describe("Group subject") }).strict(),
    handler: (input, client) => client.createGroup(input),
  }),
  defineTool({
    name: "get_group_info",
    description: "Fetches information about a group.",
    method: "GET",
    path: "/groups/{GroupId}",
    inputSchema: z.object({ GroupId: groupId }).strict(),
    handler: (input, client) => client.getGroupInfo(input.GroupId),
  }),
  defineTool({
    name: "update_group_info",
    description: "Updates the subject of a group.",
    method: "PUT",
    path: "/groups/{GroupId}",
    inputSchema: z.object({ GroupId: groupId, subject: z.string().min(1).describe("New group subject") }).strict(),
    handler: (input, client) => client.updateGroupInfo(input.GroupId, { subject: input.subject }),
  }),
  defineTool({
    name: "demote_group_admin",
    description: "Demotes group administrators back to participants.",
    method: "DELETE",
    path: "/groups/{GroupId}/admins",
    inputSchema: z.object({ GroupId: groupId, wa_ids: waIds }).strict(),
    handler: (input, client) => client.demoteGroupAdmin(input.GroupId, { wa_ids: input.wa_ids }),
  }),
  defineTool({
    name: "promote_to_group_admin",
    description: "Promotes group participants to administrators.",
    method: "PATCH",
    path: "/groups/{GroupId}/admins",
    inputSchema: z.object({ GroupId: groupId, wa_ids: waIds }).strict(),
    handler: (input, client) => client.promoteToGroupAdmin(input.GroupId, { wa_ids: input.wa_ids }),
  }),
  defineTool({
    name: "delete_group_icon",
    description: "Deletes the icon of a group.",
    method: "DELETE",
    path: "/groups/{GroupId}/icon",
    inputSchema: z.object({ GroupId: groupId, file: fileInput.optional() }).strict(),
    handler: (input, client) => client.deleteGroupIcon(input.GroupId, input.file),
  }),
  defineTool({
    name: "get_group_icon_binary",
    description: "Downloads the binary icon of a group.",
    method: "GET",
    path: "/groups/{GroupId}/icon",
    inputSchema: z.object({ GroupId: groupId }).strict(),
    handler: (input, client) => client.getGroupIconBinary(input.GroupId),
  }),
  defineTool({
    name: "set_group_icon",
    description: "Uploads a new icon for a group.",
    method: "POST",
    path: "/groups/{GroupId}/icon",
    inputSchema: z.object({ GroupId: groupId, file: fileInput.optional() }).strict(),
    handler: (input, client) => client.setGroupIcon(input.GroupId, input.file),
  }),
  defineTool({
    name: "delete_group_invite",
    description: "Revokes the invite link of a group.",
    method: "DELETE",
    path: "/groups/{GroupId}/invite",
    inputSchema: z.object({ GroupId: groupId }).strict(),
    handler: (input, client) => client.deleteGroupInvite(input.GroupId),
  }),
  defineTool({
    name: "get_group_invite",
    description: "Fetches the invite link of a group.",
    method: "GET",
    path: "/groups/{GroupId}/invite",
    inputSchema: z.object({ GroupId: groupId }).strict(),
    handler: (input, client) => client.getGroupInvite(input.GroupId),
  }),
  defineTool({
    name: "leave_group",
    description: "Leaves a group.",
    method: "POST",
    path: "/groups/{GroupId}/leave",
    inputSchema: z.object({ GroupId: groupId }).strict(),
    handler: (input, client) => client.leaveGroup(input.GroupId),
  }),
  defineTool({
    name: "remove_group_participant",
    description: "Removes participants from a group.",
    method: "DELETE",
    path: "/groups/{GroupId}/participants",
    inputSchema: z.object({ GroupId: groupId, wa_ids: waIds }).strict(),
    handler: (input, client) => client.removeGroupParticipant(input.GroupId, { wa_ids: input.wa_ids }),
  }),
  // health
  defineTool({
    name: "check_health",
    description: "Returns the health of the gateway nodes.",
    method: "GET",
    path: "/health",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.checkHealth(),
  }),
  defineTool({
    name: "get_metrics",
    description: "Returns Prometheus or JSON application metrics.",
    method: "GET",
    path: "/metrics",
    inputSchema: z.object({ format: formatQuery }).strict(),
    handler: (input, client) => client.getMetrics(input.format),
  }),
  // media & messages
  defineTool({
    name: "upload_media",
    description: "Uploads media and returns its identifier for later messages.",
    method: "POST",
    path: "/media",
    inputSchema: z
      .object({ file: fileInput, contentType: z.string().min(1).optional().describe("Media MIME type") })
      .strict(),
    handler: (input, client) =>
      input.contentType === undefined ? client.uploadMedia(input.file) : client.uploadMedia(input.file, input.contentType),
  }),
  defineTool({
    name: "delete_media",
    description: "Deletes stored media by identifier.",
    method: "DELETE",
    path: "/media/{MediaId}",
    inputSchema: z.object({ MediaId: mediaId }).strict(),
    handler: (input, client) => client.deleteMedia(input.MediaId),
  }),
  defineTool({
    name: "download_media",
    description: "Downloads stored media by identifier.",
    method: "GET",
    path: "/media/{MediaId}",
    inputSchema: z.object({ MediaId: mediaId }).strict(),
    handler: (input, client) => client.downloadMedia(input.MediaId),
  }),
  defineTool({
    name: "send_message",
    description: "Sends a text, media, location, contact or template message.",
    method: "POST",
    path: "/messages",
    inputSchema: sendMessageSchema,
    handler: (input, client) => client.sendMessage(input),
  }),
  defineTool({
    name: "mark_message_as_read",
    description: "Marks a message as read.",
    method: "PUT",
    path: "/messages/{MessageID}",
    inputSchema: z.object({ MessageID: messageId, status: z.string().min(1).describe("New status, e.g. read") }).strict(),
    handler: (input, client) => client.markMessageAsRead(input.MessageID, { status: input.status }),
  }),
  // settings
  defineTool({
    name: "disable_two_step",
    description: "Disables two-step verification.",
    method: "DELETE",
    path: "/settings/account/two-step",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.disableTwoStep(),
  }),
  defineTool({
    name: "enable_two_step",
    description: "Enables two-step verification with a six digit PIN.",
    method: "POST",
    path: "/settings/account/two-step",
    inputSchema: z.object({ pin: z.string().min(4).max(12).describe("Two-step verification PIN") }).strict(),
    handler: (input, client) => client.enableTwoStep(input),
  }),
  defineTool({
    name: "reset_application_settings",
    description: "Resets application settings to their defaults.",
    method: "DELETE",
    path: "/settings/application",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.resetApplicationSettings(),
  }),
  defineTool({
    name: "get_application_settings",
    description: "Reads the current application settings.",
    method: "GET",
    path: "/settings/application",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getApplicationSettings(),
  }),
  defineTool({
    name: "update_application_settings",
    description: "Updates application settings; omitted fields are left unchanged.",
    method: "PATCH",
    path: "/settings/application",
    inputSchema: z.object({ settings: applicationSettingsSchema }).strict(),
    handler: (input, client) => client.updateApplicationSettings(input.settings),
  }),
  defineTool({
    name: "get_media_providers",
    description: "Lists the configured media providers.",
    method: "GET",
    path: "/settings/application/media/providers",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getMediaProviders(),
  }),
  defineTool({
    name: "update_media_providers",
    description: "Replaces the media provider configuration.",
    method: "POST",
    path: "/settings/application/media/providers",
    inputSchema: z.object({ providers: z.array(mediaProviderSchema).min(1) }).strict(),
    handler: (input, client) => client.updateMediaProviders(input.providers),
  }),
  defineTool({
    name: "delete_media_providers",
    description: "Deletes a media provider by name.",
    method: "DELETE",
    path: "/settings/application/media/providers/{ProviderName}",
    inputSchema: z.object({ ProviderName: providerName }).strict(),
    handler: (input, client) => client.deleteMediaProviders(input.ProviderName),
  }),
  defineTool({
    name: "backup_settings",
    description: "Backs up settings encrypted with the supplied password.",
    method: "POST",
    path: "/settings/backup",
    inputSchema: z.object({ password: z.string().min(1).describe("Backup encryption password") }).strict(),
    handler: (input, client) => client.backupSettings(input),
  }),
  defineTool({
    name: "get_business_profile",
    description: "Reads the business profile.",
    method: "GET",
    path: "/settings/business/profile",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getBusinessProfile(),
  }),
  defineTool({
    name: "update_business_profile",
    description: "Updates the business profile.",
    method: "POST",
    path: "/settings/business/profile",
    inputSchema: businessProfileSchema,
    handler: (input, client) => client.updateBusinessProfile(input),
  }),
  defineTool({
    name: "get_profile_about",
    description: "Reads the profile About text.",
    method: "GET",
    path: "/settings/profile/about",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getProfileAbout(),
  }),
  defineTool({
    name: "update_profile_about",
    description: "Updates the profile About text.",
    method: "PATCH",
    path: "/settings/profile/about",
    inputSchema: z.object({ text: z.string().max(139).describe("About text, at most 139 characters") }).strict(),
    handler: (input, client) => client.updateProfileAbout(input),
  }),
  defineTool({
    name: "delete_profile_photo",
    description: "Deletes the profile photo.",
    method: "DELETE",
    path: "/settings/profile/photo",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.deleteProfilePhoto(),
  }),
  defineTool({
    name: "get_profile_photo",
    description: "Downloads the profile photo, optionally as a link.",
    method: "GET",
    path: "/settings/profile/photo",
    inputSchema: z.object({ format: formatQuery }).strict(),
    handler: (input, client) => client.getProfilePhoto(input.format),
  }),
  defineTool({
    name: "update_profile_photo",
    description: "Uploads a new profile photo.",
    method: "POST",
    path: "/settings/profile/photo",
    inputSchema: z.object({ file: fileInput.optional() }).strict(),
    handler: (input, client) => client.updateProfilePhoto(input.file),
  }),
  defineTool({
    name: "restore_settings",
    description: "Restores settings from an encrypted backup.",
    method: "POST",
    path: "/settings/restore",
    inputSchema: z
      .object({
        password: z.string().min(1).describe("Password used for the backup"),
        data: z.string().min(1).describe("Backup payload returned by backup_settings"),
      })
      .strict(),
    handler: (input, client) => client.restoreSettings(input),
  }),
  // stats & support
  defineTool({
    name: "get_app_stats",
    description: "Returns application statistics.",
    method: "GET",
    path: "/stats/app",
    inputSchema: z.object({ format: formatQuery }).strict(),
    handler: (input, client) => client.getAppStats(input.format),
  }),
  defineTool({
    name: "get_db_stats",
    description: "Returns database statistics.",
    method: "GET",
    path: "/stats/db",
    inputSchema: z.object({ format: formatQuery }).strict(),
    handler: (input, client) => client.getDbStats(input.format),
  }),
  defineTool({
    name: "get_support_info",
    description: "Returns support information for the deployment.",
    method: "GET",
    path: "/support",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getSupportInfo(),
  }),
  // users
  defineTool({
    name: "create_user",
    description: "Creates a WhatsApp Business API user.",
    method: "POST",
    path: "/users",
    inputSchema: z.object({ username, password }).strict(),
    handler: (input, client) => client.createUser(input),
  }),
  defineTool({
    name: "login_user",
    description: "Logs a user in and returns a bearer token.",
    method: "POST",
    path: "/users/login",
    inputSchema: z
      .object({ new_password: z.string().min(1).optional().describe("Admin password to set on first login") })
      .strict(),
    handler: (input, client) =>
      input.new_password === undefined ? client.loginUser() : client.loginUser({ new_password: input.new_password }),
  }),
  defineTool({
    name: "logout_user",
    description: "Invalidates the current bearer token.",
    method: "POST",
    path: "/users/logout",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.logoutUser(),
  }),
  defineTool({
    name: "delete_user",
    description: "Deletes a user by name.",
    method: "DELETE",
    path: "/users/{UserUsername}",
    inputSchema: z.object({ UserUsername: username }).strict(),
    handler: (input, client) => client.deleteUser(input.UserUsername),
  }),
  defineTool({
    name: "get_user",
    description: "Fetches a user together with its roles.",
    method: "GET",
    path: "/users/{UserUsername}",
    inputSchema: z.object({ UserUsername: username }).strict(),
    handler: (input, client) => client.getUser(input.UserUsername),
  }),
  defineTool({
    name: "update_user",
    description: "Updates the password of a user.",
    method: "PUT",
    path: "/users/{UserUsername}",
    inputSchema: z.object({ UserUsername: username, password }).strict(),
    handler: (input, client) => client.updateUser(input.UserUsername, { password: input.password }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: WhatsAppClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
