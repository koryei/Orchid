/**
 * Semantic MCP server for the Twilio IP Messaging REST API (v2, 1.55.0).
 *
 * Every OpenAPI operation is exposed as one MCP tool: the strict, bounded Zod
 * input schema is generated from the operation's path parameters plus a small
 * table of extra fields, and the handler is a thin dispatch into the
 * zero-dependency SDK. Nothing here is typed out per operation.
 */
import { z } from "zod";
import {
  MAX_ARG_BYTES,
  MAX_ARG_DEPTH,
  MAX_ARG_LIST,
  MAX_ARG_SHORT,
  MAX_ARG_TEXT,
  MAX_ARG_TOKEN,
  assertSafeArgs,
  buildTools,
  callTool as runTool,
  createServer,
  longText,
  pageQuery,
  shortText,
  stringList,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/mcp-kit";
import type { McpServer, McpTool } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/tool-types";
import { SDK_ENDPOINTS, methodName, pathParamNames } from "./endpoints";
import type { EndpointSpec } from "./endpoints";
import { IpMessagingClient } from "./client";

export { MAX_ARG_BYTES, MAX_ARG_DEPTH, MAX_ARG_LIST, MAX_ARG_SHORT, MAX_ARG_TEXT, MAX_ARG_TOKEN, assertSafeArgs };
export type { McpServer, McpTool };

/** Header flag enabling webhook delivery, accepted by mutation tools. */
const webhookHeader: Record<string, z.ZodTypeAny> = {
  "X-Twilio-Webhook-Enabled": z.enum(["true", "false"]).optional(),
};

/** Channel webhook configuration body. */
const channelWebhookConfig: Record<string, z.ZodTypeAny> = {
  "Configuration.Filters": stringList.optional(),
  "Configuration.FlowSid": shortText.optional(),
  "Configuration.Method": z.enum(["GET", "POST"]).optional(),
  "Configuration.RetryCount": z.number().int().min(0).max(100).optional(),
  "Configuration.Triggers": stringList.optional(),
  "Configuration.Url": shortText.optional(),
};

/**
 * Extra (non-path) schema fields per operation id.
 *
 * `List*` entries document the filter and paging fields of a list operation,
 * `Create*`/`Update*` entries the writable fields of a mutation.
 */
const EXTRA_FIELDS: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  ListCredential: pageQuery,
  ListService: pageQuery,
  ListBinding: { BindingType: z.array(z.enum(["gcm", "apn", "fcm"])).max(MAX_ARG_LIST).optional(), Identity: stringList.optional(), ...pageQuery },
  ListChannel: { Type: z.array(z.enum(["public", "private"])).max(MAX_ARG_LIST).optional(), ...pageQuery },
  ListInvite: { Identity: stringList.optional(), ...pageQuery },
  ListMember: { Identity: stringList.optional(), ...pageQuery },
  ListMessage: { Order: z.enum(["asc", "desc"]).optional(), ...pageQuery },
  ListChannelWebhook: pageQuery,
  ListRole: pageQuery,
  ListUser: pageQuery,
  ListUserBinding: { BindingType: z.array(z.enum(["gcm", "apn", "fcm"])).max(MAX_ARG_LIST).optional(), ...pageQuery },
  ListUserChannel: pageQuery,
  CreateCredential: {
    Type: z.enum(["gcm", "apn", "fcm"]),
    ApiKey: shortText.optional(),
    Certificate: longText.optional(),
    FriendlyName: shortText.optional(),
    PrivateKey: longText.optional(),
    Sandbox: z.boolean().optional(),
    Secret: longText.optional(),
  },
  UpdateCredential: {
    ApiKey: shortText.optional(),
    Certificate: longText.optional(),
    FriendlyName: shortText.optional(),
    PrivateKey: longText.optional(),
    Sandbox: z.boolean().optional(),
    Secret: longText.optional(),
  },
  CreateService: { FriendlyName: shortText },
  UpdateService: {
    ConsumptionReportInterval: z.number().int().min(0).max(86_400).optional(),
    DefaultChannelCreatorRoleSid: shortText.optional(),
    DefaultChannelRoleSid: shortText.optional(),
    DefaultServiceRoleSid: shortText.optional(),
    FriendlyName: shortText.optional(),
    "Limits.ChannelMembers": z.number().int().min(0).max(1_000).optional(),
    "Limits.UserChannels": z.number().int().min(0).max(1_000).optional(),
    "Media.CompatibilityMessage": longText.optional(),
    "Notifications.LogEnabled": z.boolean().optional(),
    "Notifications.NewMessage.Enabled": z.boolean().optional(),
    "Notifications.NewMessage.Template": longText.optional(),
    PostWebhookRetryCount: z.number().int().min(0).max(10).optional(),
    PostWebhookUrl: shortText.optional(),
    PreWebhookRetryCount: z.number().int().min(0).max(10).optional(),
    PreWebhookUrl: shortText.optional(),
    ReachabilityEnabled: z.boolean().optional(),
    ReadStatusEnabled: z.boolean().optional(),
    TypingIndicatorTimeout: z.number().int().min(0).max(86_400).optional(),
    WebhookFilters: stringList.optional(),
    WebhookMethod: z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]).optional(),
  },
  CreateChannel: {
    Attributes: longText.optional(),
    CreatedBy: shortText.optional(),
    FriendlyName: shortText.optional(),
    Type: z.enum(["public", "private"]).optional(),
    UniqueName: shortText.optional(),
    ...webhookHeader,
  },
  UpdateChannel: {
    Attributes: longText.optional(),
    FriendlyName: shortText.optional(),
    UniqueName: shortText.optional(),
    ...webhookHeader,
  },
  CreateInvite: { Identity: shortText, RoleSid: shortText.optional() },
  CreateMember: {
    Identity: shortText,
    Attributes: longText.optional(),
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    RoleSid: shortText.optional(),
    ...webhookHeader,
  },
  UpdateMember: {
    Attributes: longText.optional(),
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    RoleSid: shortText.optional(),
    ...webhookHeader,
  },
  CreateMessage: {
    Attributes: longText.optional(),
    Body: longText.optional(),
    From: shortText.optional(),
    MediaSid: shortText.optional(),
    ...webhookHeader,
  },
  UpdateMessage: {
    Attributes: longText.optional(),
    Body: longText.optional(),
    From: shortText.optional(),
    ...webhookHeader,
  },
  CreateChannelWebhook: { Type: z.enum(["webhook", "trigger", "studio"]), ...channelWebhookConfig },
  UpdateChannelWebhook: { ...channelWebhookConfig },
  CreateRole: { FriendlyName: shortText, Type: z.enum(["channel", "deployment"]), Permission: stringList },
  UpdateRole: { Permission: stringList },
  CreateUser: { Identity: shortText, Attributes: longText.optional(), FriendlyName: shortText.optional(), RoleSid: shortText.optional(), ...webhookHeader },
  UpdateUser: { Attributes: longText.optional(), FriendlyName: shortText.optional(), RoleSid: shortText.optional(), ...webhookHeader },
  UpdateUserChannel: {
    LastConsumedMessageIndex: z.number().int().min(0).nullable().optional(),
    LastConsumptionTimestamp: shortText.optional(),
    NotificationLevel: z.enum(["default", "muted"]).optional(),
  },
  DeleteChannel: webhookHeader,
  DeleteMember: webhookHeader,
  DeleteMessage: webhookHeader,
};

/** Schema fields of one operation. */
function extraFor(endpoint: EndpointSpec): Record<string, z.ZodTypeAny> {
  return EXTRA_FIELDS[endpoint.operationId] ?? {};
}

/** Split parsed arguments into path params, header options and the payload. */
function invoke(
  client: IpMessagingClient,
  endpoint: EndpointSpec,
  params: Record<string, unknown>
): Promise<unknown> {
  const pathArgs = pathParamNames(endpoint.path).map((key) => params[key] as string);
  const header = params["X-Twilio-Webhook-Enabled"];
  const options = header ? { headers: { "X-Twilio-Webhook-Enabled": String(header) } } : {};
  const payload: Record<string, unknown> = {};
  for (const key of Object.keys(extraFor(endpoint))) {
    if (key !== "X-Twilio-Webhook-Enabled" && params[key] !== undefined) payload[key] = params[key];
  }
  const table = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const method = table[methodName(endpoint.operationId)];
  if (!method) {
    return Promise.reject(new Error(`No SDK method for ${endpoint.operationId}`));
  }
  const verb = endpoint.operationId.charAt(0);
  if (verb === "L" || verb === "C" || verb === "U") {
    return method.call(client, ...pathArgs, payload, options);
  }
  return method.call(client, ...pathArgs, options);
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool<IpMessagingClient>[] = buildTools<IpMessagingClient, EndpointSpec>(
  SDK_ENDPOINTS,
  EXTRA_FIELDS,
  invoke
);

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool<IpMessagingClient> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export function callTool(client: IpMessagingClient, name: string, args: unknown): Promise<unknown> {
  return runTool(MCP_TOOLS, client, name, args);
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: IpMessagingClient = new IpMessagingClient()): McpServer<IpMessagingClient> {
  return createServer(MCP_TOOLS, client);
}

/** Empty argument schema, exported for tooling. */
export const emptyInputSchema = z.object({}).strict();

/** Service-scoped list schema, exported for tooling and tests. */
export const serviceListSchema = z.object({ ServiceSid: z.string().max(256), ...pageQuery }).strict();

/** Channel-scoped list schema, exported for tooling and tests. */
export const channelListSchema = z
  .object({ ServiceSid: z.string().max(256), ChannelSid: z.string().max(256), ...pageQuery })
  .strict();
